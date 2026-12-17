"use strict";
/**
 * Yoraito Desktop: one catalogue for the Yoraito tools on this computer.
 *
 * The platform installs and opens module apps. A module keeps its own engine and its own data folder;
 * the catalogue, updates and the Claude extension are shared. Standalone downloads remain available.
 */
const { app, BrowserWindow, ipcMain, shell } = require("electron");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { downloadInstaller } = require("./installer");

const TOOLS = path.join(__dirname, "tools.json");
let window = null;

function expand(value) {
  return value
    .replace(/%LOCALAPPDATA%/g, process.env.LOCALAPPDATA || "")
    .replace(/%USERPROFILE%/g, process.env.USERPROFILE || os.homedir())
    .replace(/^~(?=$|\/)/, os.homedir());
}

function installedPath(tool) {
  const list = (tool.paths || {})[process.platform === "win32" ? "win" : "mac"] || [];
  for (const candidate of list) {
    const resolved = expand(candidate);
    if (resolved && fs.existsSync(resolved)) return resolved;
  }
  return null;
}

function mcpCommand(tool) {
  const mcp = tool.mcp;
  if (!mcp) return null;
  const candidate = (mcp[process.platform === "win32" ? "win" : "mac"] || "").trim();
  if (!candidate) return null;
  const command = expand(candidate);
  if (!fs.existsSync(command)) return null;
  return { command, args: mcp.args || [] };
}

function catalogue() {
  const data = JSON.parse(fs.readFileSync(TOOLS, "utf8"));
  return {
    version: app.getVersion(),
    claudeUrl: data.claudeUrl,
    excelUrl: data.excelUrl,
    tools: data.tools.map((tool) => {
      const bundled = Boolean(modulePath(tool));
      return {
        ...tool,
        installed: installedPath(tool),
        mcp: mcpCommand(tool),
        bundled,
        installable: bundled || (process.platform === "win32" && Boolean(downloadSpec(tool))),
      };
    }),
  };
}

function appsDir(tool) {
  return path.join(process.env.YORAITO_HOME || path.join(os.homedir(), ".yoraito"), "apps", tool.id);
}

function modulePath(tool) {
  const file = (tool.installers || {})[process.platform === "win32" ? "win" : "mac"];
  if (!file) return null;
  const base = app.isPackaged ? path.join(process.resourcesPath, "modules") : path.join(__dirname, "modules");
  const found = path.join(base, file);
  return fs.existsSync(found) ? found : null;
}

function downloadSpec(tool) {
  const spec = (tool.downloads || {})[process.platform === "win32" ? "win" : "mac"];
  if (!spec || !spec.url || !spec.sha256 || !spec.file) return null;
  return spec;
}

function createWindow() {
  window = new BrowserWindow({
    width: 980,
    height: 720,
    minWidth: 760,
    minHeight: 560,
    title: "Yoraito Desktop",
    icon: path.join(__dirname, "assets", "icon.png"),
    backgroundColor: "#10192E",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  window.setMenuBarVisibility(false);
  window.loadFile(path.join(__dirname, "hub.html"));
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });
  window.on("closed", () => { window = null; });
}

function openTool(tool) {
  const target = installedPath(tool);
  if (!target) return { ok: false, error: "not_installed" };
  if (process.platform === "darwin" && target.endsWith(".app")) {
    spawn("open", [target], { detached: true, stdio: "ignore" }).unref();
  } else {
    spawn(target, [], { detached: true, stdio: "ignore" }).unref();
  }
  return { ok: true, target };
}

function spawnDetached(file, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, { detached: true, stdio: "ignore" });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
}

async function installTool(tool, onProgress) {
  // A tool whose release page is not public yet would open a GitHub 404 for anyone outside the organization.
  if (tool.public === false) return { ok: false, reason: "not_public", error: "This tool is not public yet." };
  const bundled = modulePath(tool);
  if (process.platform === "darwin" && bundled && bundled.endsWith(".zip")) {
    shell.openPath(bundled);
    return { ok: true, opened: bundled };
  }

  let installer = bundled;
  let downloaded = false;
  if (!installer) {
    const spec = downloadSpec(tool);
    if (process.platform !== "win32" || !spec) {
      shell.openExternal(tool.downloadUrl);
      return { ok: true, opened: tool.downloadUrl };
    }
    try {
      const dir = path.join(app.getPath("temp"), "yoraito-desktop");
      installer = await downloadInstaller(spec, dir, (received, total) => {
        if (onProgress) onProgress({ phase: "downloading", received, total });
      });
      downloaded = true;
    } catch (err) {
      return { ok: false, error: err.message || "The installer could not be downloaded." };
    }
  }

  const args = ((tool.installArgs || {})[process.platform === "win32" ? "win" : "mac"] || []);
  if (args.length) {
    try {
      if (onProgress) onProgress({ phase: "installing" });
      await spawnDetached(installer, args);
      return { ok: true, started: path.basename(installer), downloaded };
    } catch (err) {
      return { ok: false, error: err.message || "The installer could not be started." };
    }
  }
  // A portable module: copy it into the user's app folder, then open it from the catalogue path.
  const target = appsDir(tool);
  fs.mkdirSync(target, { recursive: true });
  const destination = path.join(target, path.basename(installer));
  fs.copyFileSync(installer, destination);
  try { fs.chmodSync(destination, 0o755); } catch { /* Windows ignores mode */ }
  try {
    await spawnDetached(destination, []);
    return { ok: true, copied: destination, downloaded };
  } catch (err) {
    return { ok: false, error: err.message || "The program could not be started." };
  }
}

ipcMain.handle("tools:list", () => catalogue());
ipcMain.handle("tools:open", (_event, id) => {
  const tool = catalogue().tools.find((item) => item.id === id);
  if (!tool) return { ok: false, error: "unknown_tool" };
  return openTool(tool);
});
ipcMain.handle("tools:install", async (event, id) => {
  const tool = catalogue().tools.find((item) => item.id === id);
  if (!tool) return { ok: false, error: "unknown_tool" };
  return installTool(tool, (update) => {
    if (!event.sender.isDestroyed()) event.sender.send("install:progress", { id, ...update });
  });
});
ipcMain.handle("app:external", (_event, url) => {
  if (typeof url === "string" && url.startsWith("https://")) shell.openExternal(url);
  return { ok: true };
});
ipcMain.handle("app:version", () => app.getVersion());

app.requestSingleInstanceLock();
app.on("second-instance", () => {
  if (window) { if (window.isMinimized()) window.restore(); window.focus(); }
});
app.whenReady().then(createWindow);
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
app.on("activate", () => { if (!window) createWindow(); });

module.exports = { catalogue, installTool, modulePath, downloadSpec };
