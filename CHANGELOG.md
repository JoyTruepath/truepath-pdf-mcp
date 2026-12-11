# Changelog

## 0.3.3 — 2026-12-11

**Hardening of the tools that write files.** Upgrade recommended. No change to tool names, arguments or results on success.

- **A failing call leaves nothing behind.** `to_images`, `extract_images`, `merge` and `pages` created their output directory before reading the source PDF, so a call on a missing or invalid PDF (or, for `pages`, an invalid `reorder`) still created the directory. `split` wrote the files for the ranges before a bad one and then failed. Every writing tool now reads and validates its sources and arguments first, and creates the directory only when it is about to write.
- **`basename` names a file, not a path.** In `split`, `to_images` and `extract_images`, a `basename` such as `../x` put the generated files outside `outputDir`. A `/` or `\` in `basename` is now refused, and every generated path is checked to sit directly inside the output directory.
- **New [SECURITY.md](SECURITY.md):** how to report a vulnerability privately, and what the server is trusted to do. In short: it is a local stdio server that reads and writes as you, for your own MCP client, so it must not be exposed over a network. Within that setup neither issue above let a caller do anything it couldn't already do, since an absolute `outputDir` anywhere you can write is the intended use; they are fixed because the tools should do what their arguments say and nothing else.
- New `npm test` (`test/output-paths.test.mjs`, 25 cases). Run against 0.3.2, 21 of them fail.

Thanks to Tongzhao Liu for reporting the `to_images` case.

## 0.3.2 — 2026-09-27

**Security update — upgrade recommended.** No tool changes.

- **`pdfjs-dist` 6.0.227 → 6.3.289** ([GHSA-hq66-cqwq-w95j](https://github.com/advisories/GHSA-hq66-cqwq-w95j): arbitrary JavaScript execution upon opening a malicious PDF; affects `>=5.6.83 <6.2.108`; severity high). This server opens untrusted PDFs, so we take PDF.js advisories straight away. As far as we can tell 0.3.1 was not exposed: the advisory needs PDF.js scripting enabled, and this server never enables it (it doesn't use the viewer or the annotation layer). The minimum is now `^6.3.289`, so a fresh `npx` install can't resolve to an affected version.
- **`@modelcontextprotocol/sdk` 1.29.0 → 1.32.2** (minimum now `^1.32.2`). 1.31.0 and 1.32.0 fix five SDK advisories ([GHSA-22jm-h49p-29qw](https://github.com/advisories/GHSA-22jm-h49p-29qw), [GHSA-46jr-4wx8-v453](https://github.com/advisories/GHSA-46jr-4wx8-v453), [GHSA-6prh-2h8m-c8cw](https://github.com/advisories/GHSA-6prh-2h8m-c8cw), [GHSA-6qxp-vccf-f47h](https://github.com/advisories/GHSA-6qxp-vccf-f47h), [GHSA-rvq5-wwqv-78pq](https://github.com/advisories/GHSA-rvq5-wwqv-78pq)) in the HTTP transports, OAuth, bearer auth and experimental tasks, none of which this stdio server uses. The lockfile also moved the SDK's transitive dependencies to patched releases: `proxy-addr` (critical), `body-parser`, `fast-uri` and `ip-address` (high), and `hono`, `@hono/node-server` and `qs` (moderate). They come in through the SDK (its HTTP transport, rate limiter and JSON-schema validator), not this server's own code, and a stdio session loads only `fast-uri` of them; `npm audit` now reports 0 vulnerabilities.
- **`zod` 4.4.3 → 4.6.7** (minimum now `^4.6.7`; [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5): validating a very large array of invalid elements could exhaust memory; affects `<4.6.6`; severity high). This one is reachable in principle, because tool arguments are validated with zod: an MCP client could send a huge array to `split`, `merge` or `pages`. Over stdio the only sender is your own MCP client.
- **Node.js 22.13 or newer is now required** (`engines`, README). PDF.js 6 already needed it; every earlier 0.3.x already ran on PDF.js 6, so this corrects the stated requirement rather than raising the real one.
- The smoke test now fails when `open_in_truepath` fails (it used to report PASS), says "8 of 9" when that step is skipped, and has `SMOKE_SKIP_OPEN` / `SMOKE_REQUIRE_OPEN` switches; the release check requires all 9.
- Verified with the release checklist: clean install, build, and the 9-tool smoke test. The eight file tools return identical results to 0.3.1 on the sample document.

## 0.3.1 — 2026-07-06

**`open_in_truepath` now converts on the not-installed path.** When the handoff to the [TruePath PDF Mac app](https://joytruepath.com/truepath-pdf) fails because the app isn't installed (no `truepath://` handler registered — e.g. the app is absent or older than v1.0.1), the tool no longer just errors. It returns a single, non-nagging line pointing to the download:

> "This opens the file in the TruePath PDF app for a visual edit, but it doesn't seem to be installed. Get it here: …"

The link routes to the product hub page (DMG + Lemon Squeezy doors), UTM-attributed to the MCP channel. The pitch is only emitted for the default `truepath://` handoff — a custom `scheme` (re-branded engine) gets a plain failure, and no other tool is touched.

## 0.3.0 — 2026-06-21

**Free tier complete — 9 of 9 tools.** Adds the GUI-handoff piece.

- `open_in_truepath` — hand a local PDF to the [TruePath PDF Mac app](https://joytruepath.com/truepath-pdf) via its `truepath://open?path=…` URL scheme. Fire-and-forget: macOS launches (or routes to) the app and the in-app handler opens the file. Optional `scheme` param for re-branded engines (e.g. `yochenpdf` for the Yochen core build).

Requires the TruePath PDF Mac app v1.0.1+ (the v1.0.0 build in the App Store does not register the `truepath://` handler — wait for the 1.0.1 update, or build from source).

End-to-end verified: SDK Client → MCP `open_in_truepath` → `/usr/bin/open "truepath://open?path=…"` → app launches → PDF window appears.

## 0.2.0 — 2026-06-21

**Free tier complete (8 of 9 tools).** Day-3/4 from the v1 plan: page-level editing and rasterisation.

New tools:
- `split` — split one PDF into N by page ranges
- `merge` — combine N PDFs into one, preserving order
- `pages` — delete / rotate / reorder in a single pass
- `to_images` — render pages to PNG or JPG at chosen DPI
- `extract_images` — pull embedded images out as PNGs

The only remaining free-tier tool is `open_in_truepath` (URL-scheme handoff to the [TruePath PDF Mac app](https://joytruepath.com/truepath-pdf)) — landing alongside a v1.0.x app update that wires the `truepath://` handler.

Dependencies added: `pdf-lib` (MIT, for page writes) and `@napi-rs/canvas` (MIT, NAPI canvas for rasterisation and image extraction).

## 0.1.0 — 2026-06-21

Initial scaffold. Three day-1 tools shipping end-to-end over stdio:
- `get_info`, `extract_text`, `search`

Stack: TypeScript 6 (ES2022, NodeNext), `@modelcontextprotocol/sdk` 1.29, `pdfjs-dist` 6 (legacy build, no worker), `zod` 4.
