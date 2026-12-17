"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { allowedUrl, downloadInstaller } = require("./installer");

test("only GitHub HTTPS installer addresses are allowed", () => {
  assert.equal(allowedUrl("https://github.com/YoraitoAI/yoraito-tax/releases/download/v1/tax-setup.exe"), true);
  assert.equal(allowedUrl("https://release-assets.githubusercontent.com/file"), true);
  assert.equal(allowedUrl("http://github.com/file"), false);
  assert.equal(allowedUrl("https://example.com/file"), false);
  assert.equal(allowedUrl("not a url"), false);
});

test("a verified installer is downloaded once and reused from the cache", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "yoraito-desktop-test-"));
  try {
    const bytes = Buffer.from("test installer bytes");
    const sha256 = crypto.createHash("sha256").update(bytes).digest("hex");
    const spec = {
      file: "test-setup.exe",
      url: "https://github.com/YoraitoAI/test/releases/download/v1/test-setup.exe",
      sha256,
    };
    let calls = 0;
    const fakeDownload = async (_url, dest) => {
      calls += 1;
      fs.writeFileSync(dest, bytes);
    };
    const first = await downloadInstaller(spec, dir, undefined, fakeDownload);
    assert.equal(calls, 1);
    assert.equal(fs.readFileSync(first, "utf8"), "test installer bytes");
    const second = await downloadInstaller(spec, dir, undefined, fakeDownload);
    assert.equal(calls, 1);
    assert.equal(second, first);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a checksum mismatch fails and leaves no installer behind", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "yoraito-desktop-test-"));
  try {
    const spec = {
      file: "bad-setup.exe",
      url: "https://github.com/YoraitoAI/test/releases/download/v1/bad-setup.exe",
      sha256: "0".repeat(64),
    };
    const fakeDownload = async (_url, dest) => fs.writeFileSync(dest, "tampered bytes");
    await assert.rejects(() => downloadInstaller(spec, dir, undefined, fakeDownload), /checksum/i);
    assert.deepEqual(fs.readdirSync(dir), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
