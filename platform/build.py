"""Build the Yoraito Desktop catalogue installer.

    python platform/build.py

The installer contains the catalogue and, when present, the module installers in
``platform/modules/``. Put the standalone installers there before building:

    Yoraito-Setup-0.1.0-alpha.4.exe  (Model Diff, NSIS)
    yoraito-sync-setup.exe     (Sync, Inno Setup)

Without them the catalogue still builds and links to the releases.
"""
from __future__ import annotations

import hashlib
import json
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RELEASE = ROOT.parent / "release-desktop"
NPX = "npx.cmd" if __import__("sys").platform == "win32" else "npx"
NPM = "npm.cmd" if __import__("sys").platform == "win32" else "npm"


def run(cmd, cwd):
    print(f"\n> {' '.join(cmd)}   (in {cwd})", flush=True)
    subprocess.run(cmd, cwd=str(cwd), check=True)


def main() -> None:
    tools = json.loads((ROOT / "tools.json").read_text(encoding="utf-8"))
    version = tools["version"]
    modules = sorted((ROOT / "modules").glob("*")) if (ROOT / "modules").exists() else []
    print(f"Modules bundled: {', '.join(p.name for p in modules) if modules else 'none (release links only)'}")
    if not (ROOT / "node_modules" / "electron-builder").exists():
        run([NPM, "ci"], ROOT)
    RELEASE.mkdir(exist_ok=True)
    config = {
        "appId": "ai.yoraito.desktop",
        "productName": "Yoraito Desktop",
        "directories": {"output": str(RELEASE), "buildResources": "assets"},
        "files": ["main.js", "preload.js", "hub.html", "hub.js", "tools.json", "assets/**", "package.json"],
        "extraResources": [{"from": "modules", "to": "modules"}] if modules else [],
        "extraMetadata": {"version": version, "description": tools.get("description", "")},
        "asar": True,
        "win": {"target": [{"target": "nsis", "arch": ["x64"]}], "icon": "assets/icon.ico"},
        "nsis": {
            "oneClick": False,
            "perMachine": False,
            "allowToChangeInstallationDirectory": True,
            "artifactName": f"Yoraito-Desktop-Setup-${{version}}.${{ext}}",
            "deleteAppDataOnUninstall": False,
        },
        "mac": {"target": ["dmg"], "category": "public.app-category.finance", "icon": "assets/icon.png"},
    }
    config_path = ROOT / "electron-builder.json"
    config_path.write_text(json.dumps(config, indent=2), encoding="utf-8")
    args = [NPX, "electron-builder", "--config", str(config_path), "--publish", "never"]
    run(args, ROOT)
    candidates = sorted(RELEASE.glob("Yoraito Desktop*.*")) + sorted(RELEASE.glob("Yoraito-Desktop*.*"))
    installer = next((p for p in candidates if p.suffix in (".exe", ".dmg", ".zip")), None)
    if installer:
        checksum = hashlib.sha256(installer.read_bytes()).hexdigest()
        (installer.with_suffix(installer.suffix + ".sha256")).write_text(
            f"{checksum} *{installer.name}\n", encoding="ascii")
        print(f"\nInstaller: {installer}\nSHA-256: {checksum}")
    else:
        print("No installer artifact found; check electron-builder output.")


if __name__ == "__main__":
    main()
