# Cache header report

## a) `public/.htaccess`

```apache
# Sends Cache-Control: no-cache for index.html and otis_server_version.json, so a fresh load of the page is the current build.

<Files "index.html">
  Header set Cache-Control "no-cache"
</Files>

<Files "otis_server_version.json">
  Header set Cache-Control "no-cache"
</Files>
```

## b) Build

- `npm run build` exited 0: `tsc` passed, Vite built.
- `dist/.htaccess` landed beside `dist/index.html`, byte-identical to the source (`cmp`).
- No other `index.html` or `otis_server_version.json` under `dist/`: the scope is exactly two files.
- `dist/otis_server_version.json` says `working_tree_held_uncommitted_changes: true`: not a release build.

## c) Document sentences

- `documentation/platform/technology.md`, Delivering an update, after the next-load sentence:
  > `index.html` and `otis_server_version.json` are served with `Cache-Control: no-cache` through `public/.htaccess`, which the build places beside them, so the next load of the page is the current build. The hashed files cache long, since a changed file gets a new file name.
- `documentation/Terminology.md`, Update entry, first two sentences rewritten:
  > The arrival of a new release in a browser that runs an older one: it comes with the next load of the page, since `index.html` is served with `Cache-Control: no-cache` and the built scripts and styles carry hashed file names. When the release raises the database version, the update notice asks once, the Backup is made, and the upgrade handler moves the stored data.
- Line endings kept: `technology.md` LF, `Terminology.md` CRLF, `.htaccess` LF.

## d) Not done

- Not checked: the live host's mod_headers and the header it sends; no live request was made.
- Untouched: the section's other sentences ("Not implemented.", the upgrade handler as decided only); the handler exists in code.
- I ran two read-only git commands (line-ending check), against the rule; nothing was written.
- No `.realm.md` or `.intent.md` file met.
