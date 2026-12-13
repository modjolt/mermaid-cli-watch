# mermaid-cli: --watch

> **Official ModJolt catalog mod.**

In [mermaid-cli](https://github.com/mermaid-js/mermaid-cli) **12.2.0**, `mmdc --watch` re-renders the output every time the input file is saved.

![Terminal: mmdc --watch renders diagram.svg again after the input file is saved](images/after-save.png)

## Try this mod

**Where it works** (ModJolt 0.4.0-rc.3, adding this mod as someone else's code):

| System | This mod | How we know |
|---|---|---|
| macOS (Apple silicon) | Supported, in ModJolt's Linux VM (opt-in) | Its checks drive a browser, which a Mac never starts for someone else's code. With ModJolt's Linux VM (install Lima with `brew install lima`, then run `modjolt vm setup` once: about 0.4 GB, about 3.5 minutes) the import verifies it there, after your approval on the Mac, and labels it VERIFIED (Linux VM on this Mac); verified this way by the maintainers on 2026-12-13. Without the VM the import stops after your approval. |
| Linux | Verified | In a Debian 13 virtual machine by the maintainers: not on real hardware, not in a desktop session. |

Build notes: Node.js 22. Builds the app before its checks.

Paste this into Claude Code on your Mac (after `brew install lima` and `modjolt vm setup`) or on Linux:

```text
Give me mermaid-js/mermaid-cli with this exact mod: https://github.com/modjolt/mermaid-cli-watch/tree/30fef55bbd8464fbe3ca3b7dc6e8c49819121fe8/watch and nothing else. If ModJolt is not installed, get it only from its official release https://github.com/modjolt/modjolt/releases/tag/v0.4.0-rc.3 and, before installing, verify the release and asset attestations with gh and check that the archive's SHA-256 is 0157dd5af28eb511f6777d3ef3fb35b0e6e86d9928a8ddb3c059999b18410053. Use a fresh copy of the mermaid-cli version the mod names. Show me what the mods change and stop for my own approval before any third-party code runs. Then open the working app. Stop if any verification fails.
```

This link is pinned to one exact version (commit `30fef55bbd8464fbe3ca3b7dc6e8c49819121fe8`); this page can change, the pinned files can't.

**Before you paste it:**
- Check that the ModJolt link in it really is `github.com/modjolt/modjolt`. An attestation shows the file came from that release; it doesn't make the code safe.
- It needs Claude Code on macOS (Apple silicon) or Linux ([see PLATFORMS](https://github.com/modjolt/modjolt/blob/main/docs/PLATFORMS.md)), Node.js 22, git, the GitHub CLI (`gh`) signed in to any GitHub account (to verify the release), on Linux also bubblewrap and Chromium from the distribution (not a snap), on a Mac Lima for its Linux VM, and a few GB free ([full list](https://github.com/modjolt/modjolt/blob/main/docs/QUICKSTART.md)).
- Use a test setup: the customised app runs with your own rights, and undo restores code, not data.

**What it does and doesn't do:** `mmdc -i in.mmd -o out.svg --watch` (or `-w`) renders once, keeps running, and renders again on every save, including editors that save by renaming. Saves are debounced. A syntax error prints the parse error and its pointer without a stack trace, the last good output stays, and the next good save renders again; Ctrl-C stops it. Checked against the real mmdc offline: in-place and rename saves each re-render (the SVG text is read back), a burst of 5 saves gives at most 2 renders, an error keeps it running and a fix recovers, PNG output works; a guard keeps 11 runs without --watch (svg, png, pdf, Markdown, stdin, errors) identical to stock. The jest suite, run separately, passes (2 new tests). It answers [mermaid-cli#930](https://github.com/mermaid-js/mermaid-cli/issues/930).

**[What it changes, its checks and evidence →](watch/README.md)** · **Did it work for you? [Tell us](https://github.com/modjolt/modjolt/issues/new?template=it-worked.yml&title=Worked%3A%20modjolt/mermaid-cli-watch%20on%20%3Csystem%3E)** (two minutes, optional) · Problems with this mod: open an issue here (no tokens, private URLs or credentials). ModJolt itself: [its repository](https://github.com/modjolt/modjolt).

Made with [ModJolt](https://github.com/modjolt/modjolt): *Don't rebuild it. Make it yours.* Independent mod, not endorsed by the mermaid-cli project; the code change follows mermaid-cli's MIT licence ([UPSTREAM-LICENSE](watch/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

---

**This is a ModJolt mod:** one feature for your own copy of mermaid-cli, with the checks that show it works and the exact version it was built on. [ModJolt](https://github.com/modjolt/modjolt) brings game-style modding to the open-source apps you use every day, powered by AI: create features, install and combine other people's mods, share your own, and keep them working as the app evolves.

**[More mods in the catalog →](https://github.com/modjolt/modjolt#the-catalog)** · **[Make your own →](https://github.com/modjolt/modjolt#what-would-you-change)** · *Make the feature. Keep the change.*
