"use strict";

const grid = document.getElementById("grid");
let catalogue = null;

function status(tool) {
  return tool.installed
    ? `<span class="status ready">Installed</span>`
    : `<span class="status missing">Not installed</span>`;
}

function card(tool) {
  const unavailable = tool.public === false && !tool.installed;
  // An installed tool already has Open; its second button opens the release page (what changed, newer builds)
  // instead of repeating "Open" and silently re-running the installer.
  const label = unavailable ? "Not public yet" : tool.installed ? "Release page" : tool.installable ? "Install" : tool.kind === "Workspace" ? "Get YoraitoWork" : tool.kind === "CLI / MCP" ? "Get" : "Get installer";
  // Category and kind can be the same word (YoraitoWork is a Workspace of kind Workspace): show it once.
  const meta = [...new Set([tool.category, tool.kind].filter(Boolean))].join(" · ");
  return `<article class="card">
    <div class="meta">${meta}</div>
    <h2>${tool.name}</h2>
    <div class="version">v${tool.version}</div>
    <p>${tool.description}</p>
    <div class="actions">
      <button data-open="${tool.id}" ${tool.installed ? "" : "disabled"}>Open</button>
      <button class="secondary" ${tool.installed ? `data-release="${tool.id}"` : `data-install="${tool.id}"`} ${unavailable ? "disabled" : ""}>${label}</button>
      ${status(tool)}
    </div>
  </article>`;
}

async function render() {
  catalogue = await window.yoraito.tools();
  grid.innerHTML = catalogue.tools.map(card).join("");
  document.getElementById("fine").textContent =
    `Yoraito Desktop ${catalogue.version}. Each tool keeps its own data on this computer (most under ~/.yoraito). ` +
    `Install downloads the official installer from its GitHub release, checks its SHA-256, and runs it; nothing is uploaded by this window.`;
}

// A silent install takes longer than one look: check again until the tool shows as installed (two minutes at most).
let watch = null;
function watchInstall(id) {
  clearInterval(watch);
  const started = Date.now();
  watch = setInterval(async () => {
    await render();
    const tool = catalogue.tools.find((item) => item.id === id);
    if ((tool && tool.installed) || Date.now() - started > 120000) clearInterval(watch);
  }, 3000);
}
// Back from an installer or a browser download: show what is installed now.
window.addEventListener("focus", () => { render(); });

if (window.yoraito.onInstallProgress) {
  window.yoraito.onInstallProgress((info) => {
    const button = grid.querySelector(`[data-install="${info.id}"]`);
    if (!button) return;
    if (info.phase === "downloading") {
      const progress = info.total
        ? `${Math.min(100, Math.round((info.received / info.total) * 100))}%`
        : `${Math.round(info.received / (1024 * 1024))} MB`;
      button.textContent = `Downloading… ${progress}`;
    } else if (info.phase === "installing") {
      button.textContent = "Installing…";
    }
  });
}

grid.addEventListener("click", async (event) => {
  const open = event.target.closest("[data-open]");
  const install = event.target.closest("[data-install]");
  const release = event.target.closest("[data-release]");
  if (open) {
    const result = await window.yoraito.open(open.dataset.open);
    if (!result.ok) await window.yoraito.install(open.dataset.open);
  }
  if (install) {
    clearInterval(watch);
    watch = null;
    install.disabled = true;
    install.textContent = "Starting…";
    const result = await window.yoraito.install(install.dataset.install);
    if (result && result.ok) {
      setTimeout(render, 1200);
      watchInstall(install.dataset.install);
    } else {
      install.disabled = false;
      install.textContent = result && result.error ? "Install failed — retry" : "Install";
      if (result && result.error) document.getElementById("fine").textContent = result.error;
      setTimeout(render, 6000);
    }
  }
  if (release) {
    const tool = catalogue.tools.find((item) => item.id === release.dataset.release);
    const url = tool && (tool.releaseUrl || tool.downloadUrl);
    if (url) await window.yoraito.openExternal(url);
  }
});

document.getElementById("claude").addEventListener("click", (event) => {
  event.preventDefault();
  if (catalogue && catalogue.claudeUrl) window.yoraito.openExternal(catalogue.claudeUrl);
});
document.getElementById("excel").addEventListener("click", (event) => {
  event.preventDefault();
  if (catalogue && catalogue.excelUrl) window.yoraito.openExternal(catalogue.excelUrl);
});
document.getElementById("labs").addEventListener("click", (event) => {
  event.preventDefault();
  window.yoraito.openExternal("https://yoraito.ai/labs");
});

render();
