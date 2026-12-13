# mermaid-js/mermaid-cli: mmdc --watch: render the diagram again every time you save it

_In the author's words:_ mermaid-cli issue #930 '--watch flag': 'It would be nice if i could set mmdc to watch a file and re-render it when its saved (basically local live preview)'. Add -w/--watch: after the first render mmdc keeps running, watches the input file and re-renders the output whenever it is saved (debounced, also for editors that save by replacing the file); a render error such as a syntax error is reported and mmdc keeps watching and recovers on the next good save; Ctrl-C stops it. Without --watch nothing changes.

## What it does

**Benefit:** `mmdc -i diagram.mmd -o diagram.svg --watch` (or `-w`) keeps running and writes the SVG, PNG or PDF again **every time you save the input file**. Point an image viewer or a Markdown preview at the output and you have a live preview while you edit in vim, nano, helix or any editor, without nodemon or a second tool.

- The first render happens at once; after that each save renders again, using the browser it started once (no Chrome start-up per save).
- Saves are debounced (100 ms), so one save renders once, also for editors that save by writing a new file and renaming it over the old one.
- A render error (for example a syntax error) is printed as the parse error with its pointer to the mistake, without the browser's stack frames. `mmdc` keeps watching, the last good output file stays as it was, and the next good save renders again.
- Ctrl-C stops it and the browser it started (exit status 130, like other watch tools).
- Works for every input `mmdc` takes from a file: `.mmd`, and `.md` with several charts. `--watch` needs `-i <file>` (stdin can't be watched) and refuses `-o -` (stdout).
- Without `--watch`, `mmdc` behaves exactly as stock 12.2.0 (checked, see below). `mmdc --help` lists the new option.

Answers [mermaid-js/mermaid-cli#930 "--watch flag"](https://github.com/mermaid-js/mermaid-cli/issues/930) (also asked as [#1011 "Hot reload"](https://github.com/mermaid-js/mermaid-cli/issues/1011)).

![Saving the file renders it again: the activated mmdc after a save that added a step](images/after-save.png)

![A syntax error is reported, mmdc keeps watching, and the last good SVG stays](images/syntax-error.png)

- **Verified on:** mermaid-cli **12.2.0** (commit `a5372aa93ff4`, released 2026-11-02, the latest release), macOS (darwin-arm64), **Node 22.22.1** (the package asks for Node >= 22.13), Google Chrome 158 through puppeteer 25. This changes your own copy of mermaid-cli (the `mmdc` you run from it), not the npm package or the Docker image you may already use.

**Checks** (offline, in a temporary folder, driving the real `mmdc` command):

- `watch-rerenders` (proof, fails without the mod: stock says `error: unknown option '--watch'`): starts `mmdc -i diagram.mmd -o diagram.svg --watch`; the SVG's visible text shows the first diagram; an in-place save and then a save by rename each change the SVG's text to the new labels (the old ones gone); a burst of 5 saves 30 ms apart gives at most 2 renders and the last content; a syntax error is printed (`Parse error`), the process is still running 2 s later and the SVG is unchanged; the fixed file renders again; Ctrl-C (SIGINT) ends it with status 130 and no browser left running; `-w` with a PNG output re-renders too; `--watch` without `-i` exits 1 with a message.
- `concise-error` (proof, fails without the mod): while watching, a syntax error shows the parse error and its `----^` pointer, and no stack-frame lines or install paths.
- `stock-unchanged` (guard): without `--watch`, 11 runs give the same exit code, stdout, stderr message and output file bytes (PDF creation dates normalised) as stock 12.2.0 run side by side, and as a stock baseline recorded twice (identical, `checks/stock-outputs.json`): SVG, PNG and PDF output, the default output name, config + background + theme + quiet, a Markdown file with 2 charts, stdin to stdout, a syntax error, a missing input file, a bad output extension, `--version`.
- The app's own tests: the whole jest suite (3 suites) passes on untouched 12.2.0 (421 tests, about 150 s) and with the mod (423 tests: the mod adds two, "should render again when the input changes with --watch" and "should refuse --watch without an input file"). Inside ModJolt's sandbox only the 2 browser-free suites can run (`modjolt test`, 7 tests, pass on both); the browser suite was run outside it.

**Limits**

- Only the input file is watched. A change to `--configFile`, `--cssFile` or an icon pack needs a restart.
- Nothing is served: it writes the output file, and your viewer reloads it (many image viewers and Markdown previews do this by themselves).
- If the input file is deleted, it waits; it renders again when the file comes back.
- On a network or container-mounted folder, file change events may not arrive (Node's `fs.watch`), so the output may not update there.
- The checks start Chrome with a puppeteer config of their own (`-p`), because ModJolt's check browser accepts only a short list of Chrome switches; normal use needs no config.

## Get this feature

_No link to this mod has been added yet, so there is no request to paste. Its author adds one when they publish it (`modjolt export watch --url <its GitHub address, pinned to a commit>`)._

## What changes

- `README.md`
- `src-test/test.js`
- `src/index.js`

Flagged by the automatic screen (shown again before you approve):

- runs other programs or evaluates code (src-test/test.js): the two added tests start `node src/cli.js`, as the suite's other CLI tests do

## Compatibility and verification

| Field | Value |
|---|---|
| Upstream source | https://github.com/mermaid-js/mermaid-cli.git |
| Base / mod version | 12.2.0 (`a5372aa93ff4`) / mod `e0c34be2b7b9` |
| Last tested | VERIFIED on 12.2.0 · darwin-arm64 · Node 22.22.1 · Chrome 158 · 2026-12-13 |
| Behavioral checks | `watch-rerenders`, `concise-error` (fail without the mod, pass with it); guards: `stock-unchanged` (must not change) |
| Application regression coverage | run by the author on 2026-12-13: full jest suite passes on untouched 12.2.0 (3 suites, 421 tests) and with the mod (423 tests, 2 added), run outside the sandbox; `modjolt test` (the 2 browser-free suites, 7 tests) passes on both |
| Runtime | `modjolt use --link` gives you a command that runs the last verified copy |
| Permissions and trust | Someone else's code. Nothing of it runs before your own approval. Its checks, dependency install and build then run in the macOS sandbox: your home folder, other projects and drives closed, writes only inside the app copy, no network (the dependency download alone reaches package registries, with no install scripts). The app then runs with your own rights |
| Dependencies | none |

Author-reported evidence; your agent runs every check again on your copy before the mod is used. A passing check proves the behaviour it tests, not that the code is safe or bug-free. This is not a security certification.

## Make it yours

```text
Extend this mod with my idea: <your idea>. Keep watch as a pinned parent, verify my new behavior independently and prepare my extension for sharing without publishing it yet.
```

## Update or remove

Ask your agent to update mermaid-js/mermaid-cli or remove this mod. An update carries the mod to the new release and checks it again; if it cannot be made green, your copy stays as it was. `modjolt undo` goes back one step. This covers the app's code only; data the app stored while the mod ran stays.

## Credits and license

- mermaid-cli is made by the mermaid-js contributors (MIT). The request is #930 by ldaughma (2025-07-02), with 11 thumbs-up; #1011 by kqvanity asks for the same.
- No upstream pull request for this existed when the mod was made (checked 2026-12-13). The option follows mmdc's own conventions (commander option, `-w` short form, errors printed in red); if upstream adds a native `--watch`, this mod can be retired.
- Upstream: [mermaid-js/mermaid-cli](https://github.com/mermaid-js/mermaid-cli.git), MIT; its notice: [UPSTREAM-LICENSE](UPSTREAM-LICENSE). The code change is a modification of mermaid-js/mermaid-cli and is shared under its licence.
- This mod: ModJolt
- Independent mod, not endorsed by the mermaid-js/mermaid-cli project. Made with ModJolt (this line may be removed; licence notices stay).
