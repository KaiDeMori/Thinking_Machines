# Cache TTL: when is the timer reset?

## TL;DR

- The timer is anchored to the **start** of the request that writes or reads the cache entry.
- A cache read (hit) restarts the timer. It costs nothing extra, on the 5-minute and on the 1-hour TTL.
- Generation time (thinking, output) counts against the lifetime.
  The response arriving does **not** reset the timer.
- Choose the TTL by the **start-to-start** gap between requests that share the prefix.

## Provenance

- Source: skill `claude-api`, files `shared/prompt-caching.md` and `shared/cost-optimization.md`.
  Load the skill to get its base directory.
  Sections are cited by name, not by line number.
- Read on 2026-10-21. The sections "Choosing the TTL", "Concurrent-request timing" and "Pre-warming the cache" were read in full.
  The rest of the files was only searched, not read end to end.
  "Not found" below means "not found in the passages read".
- Tags:
  - **[stated]**: taken from the skill.
  - **[derived]**: follows from stated rules. The skill does not say it in so many words.

## 1. Rules

1. **[stated]** Default TTL is 5 minutes: `cache_control: {"type": "ephemeral"}`.
   One hour: `cache_control: {"type": "ephemeral", "ttl": "1h"}`.
2. **[stated]** "A cache read refreshes the entry's timer at no additional cost, on either TTL."
3. **[stated]** "The lifetime is measured from the **start** of the request that writes or reads the entry - generation time counts against it."
4. **[stated]** Example from the skill: a 4-minute generation leaves about 1 minute for the next request to start before a 5-minute entry expires.

## 2. What moves the timer and what does not

| Event | Timer | Basis |
|---|---|---|
| Request starts and writes the entry | Starts. Anchor = this request's start. | stated |
| Later request starts and reads the entry (hit) | Restarts. Anchor = the later request's start. | stated |
| Request is generating (thinking, output) | Keeps running. Counts against the lifetime. | stated |
| First token streams, or the response ends | No effect. | derived |
| Entry already expired, next request arrives | Miss. That request writes a new entry. New timer from its start. | derived |

## 3. Worked example: 30-minute generation

Assumptions: single request A, same prefix in follow-up B, network latency ignored.

```
t = 0 min      A starts          writes the entry, timer starts here
t = 0-30 min   Claude thinks     nothing resets the timer
t = 30 min     A's response      timer is NOT reset
t = 31 min     B starts          first possible reset
```

| TTL | Entry expires at | When A's response arrives (t = 30) | B at t = 31 |
|---|---|---|---|
| 5-minute | t = 5 | expired 25 min ago | cold miss. B writes again, new timer from t = 31 |
| 1-hour | t = 60 | 30 min left | hit. Timer restarts from t = 31, entry lives until t = 91 |

A-to-B gap is 31 minutes, which falls in the "5-60 minutes" row of section 4.

## 4. Choosing the TTL (stated)

| Start-to-start gap between requests sharing the prefix | TTL |
|---|---|
| Under 5 minutes (continuous traffic, agent turns well under 5 minutes) | 5-minute. Every request refreshes it. Strictly cheaper. |
| 5-60 minutes (user replies after 20 minutes, generation runs past 5 minutes) | 1-hour. The only window where the 2x write pays off. |
| Over an hour | Neither helps directly. Re-warm on a schedule or accept the cold miss. |

Requests that share a prefix and start less than 5 minutes apart keep the 5-minute cache warm indefinitely.
The 1-hour TTL then only adds the doubled write price.

## 5. Estimating hit rate (stated, `shared/cost-optimization.md`)

- With timestamps: sort them. Count a hit whenever the gap to the **previous** request is `<= TTL` (reads refresh the entry). Run it once per TTL the platform offers.
- With only aggregate volume: hit rate ~ `1 - e^(-lambda * TTL)`, lambda = requests per second.
- Both beat comparing the average gap to the TTL, which ignores burstiness.

## 6. Prices (stated, `shared/prompt-caching.md` Economics)

- Cache reads: ~0.1x base input.
  0.025x on Claude Fable 5.1 and Claude Mythos 5.1.
  0.05x on Claude Opus 5.5.
- Cache writes: 1.25x (5-minute TTL), 2x (1-hour TTL).
- Break-even at 0.1x reads:
  - 5-minute: 2 requests. 1.25 + 0.1 = 1.35x vs 2x uncached.
  - 1-hour: at least 3 requests. 2 + 0.2 = 2.2x vs 3x uncached.
- Cheaper reads move every break-even. Recompute for the model in use.

## 7. A separate clock: readability (stated)

- An entry becomes **readable** only after the first response **begins streaming**.
- Parallel requests with an identical prefix all pay full price. None can read what the others are still writing.
- Fan-out pattern: send 1 request, await its first streamed token, then fire the rest.
- This is independent of the TTL timer. It does not matter for sequential requests.

## 8. Open points (not found in the passages read)

- **Expiry boundary.** `shared/prompt-caching.md` says "less than 5 minutes apart". `shared/cost-optimization.md` and the "Pre-warming the cache" skip table count a hit at gap `<= TTL`. Keep a margin.
- **Thinking and readability.** Does the thinking phase count as "begins streaming" for the readability clock? Not stated.
- **Multiple breakpoints.** Which entries are refreshed on a partial-prefix hit? Not found. Read `shared/prompt-caching.md` before relying on any assumption.

## 9. Related

- `cache_TTL_0_token_refresh.md`: keeping an entry alive with `max_tokens: 0` requests.
