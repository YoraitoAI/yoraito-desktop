# Yoraito Desktop

One catalogue and installer for the Yoraito tools. The 2.1 catalogue lists Model Diff, Sync, Reporting,
Tax, Recon, Cap Table, Expenses, YoraitoWork and Evidence. Model Diff and Sync are bundled in the
platform installer; the other public tools download their official Windows installer from the GitHub
release page on demand, verify its SHA-256, and run it.

## Two editions

- **Yoraito Desktop** — the full platform. One installer, one catalogue, every module.
- **Standalone tools** — Model Diff and Sync remain available as focused installers.

Both use the same engine and the same `~/.yoraito/<tool>` data folder. There is no migration.

## Modules

`tools.json` lists the modules. The catalogue detects installed copies and offers **Open**, **Install**
or **Release page**. Model Diff and Sync come from `platform/modules/`; every other public tool has a
`downloads.win` entry (direct asset URL, file name and SHA-256) and is downloaded to the temp folder,
checked and run when **Install** is clicked. Without a bundled file or download entry, the button opens
the release page. Evidence is not public yet.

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

1. Add a tool to `tools.json` (paths, installer filename, release URL, and its `downloads.win` asset URL
   and SHA-256).
2. Put its installer in `platform/modules/` to bundle it; otherwise Desktop downloads and verifies it on Install.
3. Bump the platform version.
4. Build and test Install/Open on a clean machine.

The shell never launches a tool's backend itself; module apps own their engines and windows. That keeps the
platform small and lets standalone editions and the platform share one codebase.
