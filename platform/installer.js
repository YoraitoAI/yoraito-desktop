"use strict";
/**
 * Download a release installer from GitHub and verify it before running it.
 *
 * The catalogue lists the direct asset URL, file name and SHA-256 for each tool. The download is
 * written to a .part file, checked against that checksum, then moved into place. A verified file
 * already in the cache is reused; a mismatch removes the partial file and fails the install.
 */
const crypto = require("node:crypto");
const fs = require("node:fs");
const https = require("node:https");
const path = require("node:path");

function allowedUrl(raw) {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && (url.hostname === "github.com" || url.hostname.endsWith(".githubusercontent.com"));
  } catch {
    return false;
  }
}

function sha256File(file) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(file);
    stream.on("error", reject);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

function downloadToFile(url, dest, onProgress, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 5) return reject(new Error("The download redirected too many times."));
    if (!allowedUrl(url)) return reject(new Error("The installer address is not a GitHub release."));
    const parsed = new URL(url);
    const req = https.get(parsed, { headers: { "User-Agent": "Yoraito-Desktop" } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode)) {
        const location = res.headers.location;
        res.resume();
        if (!location) return reject(new Error("The download redirect had no address."));
        return downloadToFile(new URL(location, parsed).toString(), dest, onProgress, redirects + 1).then(resolve, reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`The download failed (HTTP ${res.statusCode}).`));
      }
      const total = Number(res.headers["content-length"] || 0);
      let received = 0;
      const out = fs.createWriteStream(dest);
      res.on("data", (chunk) => {
        received += chunk.length;
        if (onProgress) onProgress(received, total);
      });
      res.on("error", (err) => { out.destroy(); reject(err); });
      out.on("error", (err) => { res.destroy(); reject(err); });
      out.on("finish", resolve);
      res.pipe(out);
    });
    req.on("error", reject);
    req.setTimeout(60000, () => req.destroy(new Error("The download timed out.")));
  });
}

async function downloadInstaller(spec, dir, onProgress, download = downloadToFile) {
  if (!spec || !spec.url || !spec.sha256 || !spec.file) throw new Error("This tool has no installer download.");
  if (!/^[A-Za-z0-9._-]+$/.test(spec.file) || spec.file !== path.basename(spec.file)) {
    throw new Error("The installer name is not valid.");
  }
  const expected = String(spec.sha256).toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(expected)) throw new Error("The installer checksum is not valid.");
  if (!allowedUrl(spec.url)) throw new Error("The installer address is not a GitHub release.");

  fs.mkdirSync(dir, { recursive: true });
  const dest = path.join(dir, spec.file);
  if (fs.existsSync(dest) && (await sha256File(dest)) === expected) return dest;
  fs.rmSync(dest, { force: true });

  const part = `${dest}.part`;
  fs.rmSync(part, { force: true });
  try {
    await download(spec.url, part, onProgress);
    const actual = await sha256File(part);
    if (actual !== expected) throw new Error("The downloaded installer did not match its SHA-256 checksum.");
    fs.renameSync(part, dest);
    return dest;
  } catch (err) {
    fs.rmSync(part, { force: true });
    throw err;
  }
}

module.exports = { allowedUrl, sha256File, downloadToFile, downloadInstaller };
