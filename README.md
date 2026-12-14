# yoraito-desktop

## Install Yoraito Desktop (Windows)

1. Open the [Yoraito Desktop releases](https://github.com/YoraitoAI/yoraito-desktop/releases) and pick the **newest** release
   at the top of the list. The newest builds are marked *Pre-release*; the one labelled *Latest* can be older.
2. Under **Assets**, download `Yoraito-Desktop-Setup-<version>.exe`.
3. Double-click it. The installer is not signed yet, so Windows may show **"Windows protected your PC"**: click
   **More info**, then **Run anyway**. On a PC with *Smart App Control* turned on, Windows blocks unsigned installers
   with no way past the warning; install on a PC where it is off, or ask your IT team.
4. Yoraito Desktop opens when it finishes and adds a Start menu and desktop shortcut. It installs for your user only and
   needs no administrator rights.
5. Optional, to check the download: in PowerShell run `Get-FileHash .\Yoraito-Desktop-Setup-<version>.exe` and compare the
   result with the `.sha256` file next to the installer on the release page.

Each tool keeps its data in `%USERPROFILE%\.yoraito\<tool>`; uninstalling (Settings > Apps) keeps that folder.

The rest of this page is for developers packaging a Yoraito tool.


## Yoraito Desktop

`platform/` is the Yoraito Desktop 2.1 catalogue: one installer that detects, installs and opens
Model Diff and Sync, lists Reporting, Tax, Recon, Cap Table and Evidence with links to their
releases, and points at the one Claude Desktop extension for all the tools. See [platform/README.md](platform/README.md).
The rest of this repository is the shared packaging template for individual tools.

The shared Windows packaging for Yoraito tools. There are two ways to ship a tool, depending on what it is:

| Kind of tool | What to copy | Installer |
|---|---|---|
| A web app in its own window (model-diff, recon) | `desktop/` and `packaging/third_party_notices.py` | NSIS, made by electron-builder from `desktop/tool.json` |
| One exe with its own window or tray icon, no Electron (yoraito-sync) | `packaging/` | Inno Setup, from `packaging/installer.iss.template` |

## A web app in its own window (Electron)

The code in `desktop/` is the same for every tool. What differs is in one file, `desktop/tool.json`: the tool's name, id, port, health route, the links it may open, and how to package its backend.

1. Copy `desktop/` into the tool's repository as `desktop/`, and `packaging/third_party_notices.py` as `packaging/third_party_notices.py`.
2. Edit `desktop/tool.json` (every field is described in [PLACEHOLDERS.md](PLACEHOLDERS.md)). Replace `desktop/assets/icon.ico` with the tool's icon, or keep the placeholder.
3. In the tool's Python environment, with PyInstaller installed: `python desktop/build_desktop.py`
4. The installer, its checksum and short release notes are in `release/`.

The backend has to follow a short contract: an ASGI app, a health route, background work in its lifespan. See [docs/DESKTOP.md](docs/DESKTOP.md).

To try the template as it is, `example/hello_app.py` is a minimal backend, and `desktop/tool.json` points at it:

```
pip install fastapi uvicorn "pyinstaller>=6"
python desktop/build_desktop.py
```

## One exe without Electron (Inno Setup)

1. Copy `packaging/installer.iss.template` to `packaging/installer.iss` in the tool's repository and fill in the four `#define` lines at the top. `AppId` must be a new GUID; the script refuses to compile with the placeholder or with Yoraito Sync's id.
2. Build the exe to `dist\<ToolId>.exe`, and the notices with `python packaging/third_party_notices.py dist/THIRD-PARTY-NOTICES.txt --package <python package>`.
3. `iscc /DAppVersion=<version> packaging\installer.iss` writes `dist\<ToolId>-setup.exe`.

## Getting later fixes

Tools copy these files, so a fix here doesn't reach them by itself. Because everything tool-specific is in `desktop/tool.json` (or the `#define` block of `installer.iss`), updating a tool means copying the other files again; nothing in them needs editing. A Copier template or versioned packages would automate that later.

## Data

Every tool keeps its data in its own folder, `%USERPROFILE%\.yoraito\<id>` (or `%YORAITO_HOME%\<id>`): the layout yoraito-core's `paths` module uses. Electron's own profile and the logs are in that folder too, so two Yoraito tools can run side by side. Uninstalling keeps the folder.

## License

MIT, see [LICENSE](LICENSE).

## Yoraito Core

No core code belongs in this template. Document the packaging contract against `yoraito_core.paths` and `yoraito_core.installkey` so every tool uses the same data folder and per-install key. See `yoraito-core/docs/ADOPTION.md` and `docs/GENERICITY.md`.

See [docs/CORE-CONTRACT.md](docs/CORE-CONTRACT.md) for the contract a tool must provide.
