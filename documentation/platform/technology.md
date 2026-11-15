# Technology

The ground the app stands on: where it runs, how it is built and tested, and the facilities every part shares.

## Where it runs

The app runs in the browser alone; its server delivers the app's own files and nothing else.
The hosted app's traffic goes from the browser to Anthropic through the SDK, and to OpenAI for the speech by plain fetch, each with the key the person brings; a key is stored in the browser and travels to its provider alone.
What a reply embeds, an image, a sound, a video, is loaded by the browser from the address the reply names, and a link opens on the person's click.
Whether a provider can be reached is learnt from the outcome of each request: neither an HTTP status nor an error type means no connection, a 401 means the key is rejected.

## Target platform

The app is made for a desktop or laptop with a screen, a keyboard and a mouse; a tablet works, with quirks.
The supported browsers are a recent Firefox and Chrome; Safari works as well.
A hotkey that uses Ctrl works with Cmd, so the hotkeys are the same on macOS.

## Build

The app is a TypeScript project, type-checked by `tsc` and bundled by Vite; `npm run build` bundles only when the type check passes.
The result is a static site with relative paths, so it serves from any path.
Before a build and before the dev server starts, a script converts the PNG sources under `assets/` to AVIF under `generated/`, re-encoding the changed ones alone.
The build emits the manual as one self-contained HTML page beside the app, and writes `otis_server_version.json` beside `index.html`: the Otis version, the commit the build was made from and whether the tree was clean, so the server states which commit it runs.
Three scripts run by hand:

- the favicons
- the share images
- the web fonts

## Delivering an update

An open page keeps the version it loaded; a new version arrives with the next load.
`index.html` and the version file are served with no-cache through the `.htaccess` the build places beside them, and the hashed files cache long, since a changed file gets a new name.
A background check for a new version is not built: it would serve the page kept open across releases alone, and the next load serves everyone else.
A release that raises the database version asks once, at the next load (`data_and_storage.md`).

## Themes and fonts

The theme is a preference with `light` as its default; its id goes to the document root, and the stylesheets select their colour tokens by it.
The app ships its own font faces as woff2 files under content-hashed names, registered at boot:

- Atkinson Hyperlegible
- Fira Code
- DejaVu Serif, DejaVu Sans and DejaVu Sans Mono
- Noto Color Emoji

The reading font, the code font and the text size are preferences written to the document root.
The router applies theme, fonts and document language on each navigation, and the Appearance page applies them live.

## Diagnostics log

The log records, each entry a markdown block:

- the requests to the model and their responses
- each tool call
- each speech request
- the start and the outcome of a turn
- the onboarding steps
- uncaught errors
- the preference fallbacks
- the events of the version check

The entries live in their own database, `otis_dio_log`, which keeps the most recent ones; the dev server writes them to files under `logs/` as well.
Ctrl+Shift+F, or Cmd+Shift+F, opens the export on any page, an overlay that copies the log or saves it as a file, and the Configuration hub opens the same overlay with a button; the overlay opens when the app failed to render too, so a halt can be reported.

## Markdown rendering

Otis's replies and the other markdown shown in the app render through one pipeline:

1. markdown-it, with its TeX plugin, parses the markdown
2. KaTeX typesets the formulas
3. DOMPurify sanitises the HTML

Model output is untrusted, so the last step is the security boundary.
The same parser's token stream feeds the spoken text, so the screen and the speech read one parse.

## Console helpers

The console helpers are the builder's tools under the one name `otis` in the browser console; they stand outside the app and outside the seam's guarantees, and the documentation reasons as if they did not exist.
Two console lines per model response, the usage block with its cache counts and the cache check, what the cache clock said against what the cache did, are for the builder as well.

## Testing

The tests run on Vitest in jsdom, under `tests/`, with one setup file that stubs what jsdom lacks; `tsc` type-checks them with the rest of the project, so a test is held to the same types as the code.
A test that needs a database imports `fake-indexeddb/auto`.
`npm test` runs the suite once.
