# anthropic_experiments

Throwaway spikes that de-risk technical unknowns before any real app code is written. Nothing here ships — each experiment answers one question and records the answer.

---

## HandOver note — START HERE

**Next task: build `browser_direct_call/index.html` and find out whether a static browser page can call the Anthropic API directly.**

This is the single load-bearing `[open]` risk for the whole project. The app is a **static client with no server-side** (`../documentation/technology.md`) and it talks **only to Anthropic** (`../documentation/model_providers.md`). If the browser cannot reach the Anthropic API directly, the entire architecture needs rethinking — so we test this *first*, in isolation, before building anything else.

Before starting, skim:
- `../documentation/INDEX.md` — the map of the whole plan.
- `../documentation/model_providers.md` → §*SDK & static-client access* (the `[open]` item).
- `../documentation/technology.md` → §*The static-client constraint*.

When the experiment resolves, **update the `[open]` browser-access notes in both of those files** and fill in the *Findings* section below.

---

## The experiment: `browser_direct_call`

**Question:** Can a static page, served over `http://localhost` with no backend, successfully `POST https://api.anthropic.com/v1/messages` and render the reply?

**Build:** one file — `browser_direct_call/index.html`. No CSS, no framework, no build step, no dependencies. Vanilla HTML + an inline `<script>` using `fetch()`.

**UI (bare minimum):**
- a text input to paste the API key at runtime (never hardcode, never commit a key),
- a **Send** button,
- a `<pre>` that dumps the response text, or the full error.

**Request shape:**
- `POST https://api.anthropic.com/v1/messages`
- headers:
  - `content-type: application/json`
  - `x-api-key: <pasted key>`
  - `anthropic-version: 2023-06-01`
  - `anthropic-dangerous-direct-browser-access: true` ← the header that opts into browser-origin calls. **This is the thing we are testing.** (Verify the exact header against current Anthropic docs; the official JS SDK sets it via a `dangerouslyAllowBrowser: true` option.)
- body — the cheapest possible request, using our testing model:
  ```json
  { "model": "claude-haiku-4-5", "max_tokens": 16, "messages": [{ "role": "user", "content": "Reply with one word: hello" }] }
  ```
- read `data.content[0].text` (guard `type === "text"`); on failure print `response.status` + the raw body.

**Reference sketch** (adapt; the next agent owns the final file):
```html
<!doctype html>
<meta charset="utf-8" />
<input id="key" placeholder="sk-ant-... (paste, do not commit)" size="60" />
<button id="go">Send</button>
<pre id="out"></pre>
<script>
  document.getElementById("go").onclick = async () => {
    const out = document.getElementById("out");
    out.textContent = "calling...";
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": document.getElementById("key").value.trim(),
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model: "claude-haiku-4-5",
          max_tokens: 16,
          messages: [{ role: "user", content: "Reply with one word: hello" }],
        }),
      });
      const data = await res.json();
      out.textContent = res.ok
        ? data.content?.[0]?.text ?? JSON.stringify(data, null, 2)
        : "HTTP " + res.status + "\n" + JSON.stringify(data, null, 2);
    } catch (e) {
      out.textContent = "FETCH FAILED (likely CORS): " + e;
    }
  };
</script>
```

---

## How to run

Serve over http so the page has a real http origin (don't rely on `file://`):
- `python -m http.server 8000` from the repo root, then open
  `http://localhost:8000/anthropic_experiments/browser_direct_call/`
- or `npx serve`, or any static server.

Paste a real Anthropic key, click **Send**.

---

## What to watch for

- **Success:** HTTP 200, a one-word reply rendered → browser-direct access works. Record exactly what made it work.
- **CORS block (the failure that would sink the static-client plan):** `fetch` throws a `TypeError`, the devtools console shows an `Access-Control-Allow-Origin` / preflight error, and you get **no** readable HTTP status in JS.
- Custom headers trigger a **CORS preflight** (`OPTIONS`) — confirm Anthropic answers it. Test **with** the `anthropic-dangerous-direct-browser-access` header, then once **without** it, to confirm the header is actually required.
- **401** = bad/empty key — but the request *reached* Anthropic, so CORS is fine (a good sign). **400** = malformed body. Neither is a CORS failure (a CORS failure yields no HTTP status at all).
- Optionally try `file://` (open the file directly) and note any difference — `file://` sends `Origin: null` and may behave differently. The representative case is http-served.

---

## Definition of done

1. State plainly: **"a static page can / cannot call Anthropic directly from the browser,"** with the exact header/setup that made it work (or the exact error that blocked it).
2. Record the result + gotchas in *Findings* below.
3. Update the `[open]` browser-access notes in `../documentation/model_providers.md` and `../documentation/technology.md`.

## Stretch (only after the above works)

- Repeat with the official `@anthropic-ai/sdk` and its browser-access option (verify the exact option name in the SDK docs — it sets the same header), since the real app will use the SDK.
- Try a streaming request.

---

## Findings

**Result (2026-06-21): YES — a static page can call the Anthropic Messages API directly from the browser.** The single load-bearing `[open]` risk for the static-client architecture clears.

What made it work:
- Served the repo over `http://localhost:5500` via the VS Code **LiveServer** extension; opened `browser_direct_call/index.html` in a dev Chrome with a dedicated profile (see `../.vscode/launch.json`).
- Plain `fetch()` — no SDK, no build step, no dependencies.
- The request carried `anthropic-dangerous-direct-browser-access: true` (this is what the official JS SDK sets via `dangerouslyAllowBrowser: true`).
- `POST https://api.anthropic.com/v1/messages`, model `claude-haiku-4-5`, `max_tokens: 16` → **HTTP 200**, reply rendered ("Hello").

The header is required *and* sufficient:
- **With** the header → 200 + reply. CORS preflight is answered; the request reaches Anthropic.
- **Without** the header → `fetch` throws `TypeError: Failed to fetch`, **no HTTP status reaches JavaScript** — the CORS-block signature. The devtools console shows the generic CORS error and points at the missing header.

Gotchas worth remembering:
- A CORS block yields *no* HTTP status in JS. That's distinct from a 401 (bad/empty key) or 400 (malformed body), both of which mean the request *did* reach Anthropic — i.e. CORS is fine and only the request is wrong.
- The API key lives in the browser. Accepted for this app (bring-your-own-key; cost capped by provider-side budgets) — see `../documentation/model_providers.md`.

Stretch goals — **done (2026-06-21):** the official `@anthropic-ai/sdk` also works browser-direct, loaded as an ESM module from a CDN (no build step) with `dangerouslyAllowBrowser: true` (which is what makes the SDK send the required header). Both a non-streaming call (HTTP 200, reply rendered) and a streaming call (token-by-token, then `[stream complete]` with usage) succeeded against `claude-haiku-4-5`. Spike file: `sdk_and_streaming.html`. Streaming is confirmed functional but **Otis does not need it** — recorded only to show the path is open.
