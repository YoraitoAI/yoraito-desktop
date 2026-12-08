# Yoraito Desktop

One catalogue and installer for the Yoraito tools. The 2.1 catalogue lists Model Diff, Sync, Reporting,
Tax, Recon, Cap Table and Evidence. Model Diff and Sync are bundled in the platform installer; the
other tools open their signed release page so the platform installer stays small.

## Two editions

- **Yoraito Desktop** — the full platform. One installer, one catalogue, every module.
- **Standalone tools** — Model Diff and Sync remain available as focused installers.

Both use the same engine and the same `~/.yoraito/<tool>` data folder. There is no migration.

## Modules

`tools.json` lists the modules. The catalogue detects installed copies and offers **Open**, **Install**
for a bundled module, or **Get installer** for a module downloaded from its release page. When the module
installers are placed in `platform/modules/`, they are bundled into the platform installer and installed
silently on click. Without them, the button opens the release page.

## Build

Put the standalone installers in `platform/modules/`:

```text
yoraito-model-diff-windows-x64.exe
yoraito-sync-setup.exe
```

Then:

```bash
cd platform
npm ci
python build.py
```

The result is in `release-desktop/`; a SHA-256 file is written beside it. Windows installers are built on
Windows; macOS DMGs on macOS.

## Adding a tool

1. Add a tool to `tools.json` (paths, installer filename, release URL).
2. Put its installer in `platform/modules/`.
3. Bump the platform version.
4. Build and test Install/Open on a clean machine.

The shell never launches a tool's backend itself; module apps own their engines and windows. That keeps the
platform small and lets standalone editions and the platform share one codebase.
