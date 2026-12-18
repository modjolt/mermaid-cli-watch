# mermaid-cli: --watch

<!-- modjolt:generated start -->
<img src="images/modjolt-mark.png" alt="ModJolt" width="160">

**Official [ModJolt](https://github.com/modjolt/modjolt) mod.** ModJolt: you describe the feature you want in an app, Claude Code builds it, and ModJolt keeps it working when the app updates. Not endorsed by the mermaid-cli project.

![Terminal: mmdc --watch renders diagram.svg again after the input file is saved](images/after-save.png)

In [mermaid-cli](https://github.com/mermaid-js/mermaid-cli) **12.2.0**, `mmdc --watch` re-renders the output every time the input file is saved.

**Asked for in** [mermaid-cli #930](https://github.com/mermaid-js/mermaid-cli/issues/930) ([our answer](https://github.com/mermaid-js/mermaid-cli/issues/930#issuecomment-7670475343)), [mermaid-cli #1011](https://github.com/mermaid-js/mermaid-cli/issues/1011).

## Install

**Runs on macOS.** Its checks need a browser, so they do not run on a Mac: ModJolt adds the mod and marks it NOT CHECKED ON THIS MAC. It also runs on Linux. Checked on Debian, in a virtual machine.

**1.** Once, in Claude Code:

```text
/plugin install modjolt --marketplace modjolt/modjolt
```

**2.** Paste:

```text
Give me mermaid-js/mermaid-cli with this exact mod: https://github.com/modjolt/mermaid-cli-watch/tree/30fef55bbd8464fbe3ca3b7dc6e8c49819121fe8/watch and nothing else. Use ModJolt from its Claude Code plugin; if ModJolt is not installed, stop and ask me to run /plugin install modjolt --marketplace modjolt/modjolt first. Use a fresh copy of the mermaid-cli version the mod names. Show me what the mod changes and stop for my own approval before any third-party code runs. Then open the working app.
```

Nothing from the mod runs until you approve it in your own terminal. The link is pinned to commit `30fef55bbd8464fbe3ca3b7dc6e8c49819121fe8`.

## What it does and does not do

`mmdc -i in.mmd -o out.svg --watch` (or `-w`) renders once, keeps running, and renders again on every save, including editors that save by renaming. Saves are debounced. A syntax error prints the parse error and its pointer without a stack trace, the last good output stays, and the next good save renders again; Ctrl-C stops it. Checked against the real mmdc offline: in-place and rename saves each re-render (the SVG text is read back), a burst of 5 saves gives at most 2 renders, an error keeps it running and a fix recovers, PNG output works; a guard keeps 11 runs without --watch (svg, png, pdf, Markdown, stdin, errors) identical to stock. The jest suite, run separately, passes (2 new tests). It answers [mermaid-cli#930](https://github.com/mermaid-js/mermaid-cli/issues/930).

**Create.** Ask Claude to extend this mod and keep these checks. That stays on your machine until you share it.

**Share.** A mod you publish is a community mod under your name. It is not an official ModJolt mod.

## Checks and the tested code

| | Application runtime | Check record |
|---|---|---|
| macOS | Native. Installed, built and the feature tried on a Mac, 2026-12-15, with ModJolt 0.4.0-rc.6. | Its checks need a browser and do not run on a Mac when you add the mod. See Linux. |
| Linux | The app runs on Linux. | Debian 13 virtual machine. Code: mermaid-cli 12.2.0, mod tree `30fef55bbd8464fbe3ca3b7dc6e8c49819121fe8`. Evidence: `watch/images/after-save.png` in that tree. Checks: `watch-rerenders`, `concise-error` and `stock-unchanged`. |

Checked with Node.js 22. Builds the app before its checks. It draws with a browser and the isolated install downloads none, so on a Mac start it with your own: `PUPPETEER_EXECUTABLE_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`.

## Licence

Independent mod, not endorsed by the mermaid-cli project; the code change follows mermaid-cli's MIT licence ([UPSTREAM-LICENSE](watch/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

Made with [ModJolt](https://github.com/modjolt/modjolt). Make the feature. Keep the change. Share the feature, not the fork.
<!-- modjolt:generated end -->
