# Model providers

Otis talks to Anthropic's models from the browser, through the official SDK and with the key the person brings; OpenAI is the speech provider, by plain fetch, with a key of its own.
The decisions that span several files.

## Models

The first defaults are hand-edited constants, the same in every build; which models they are is decided by real-world testing and is out of scope here.
The default conversation settings, the model and the reasoning effort, are per install, validated on read and falling back to the constants, so a stale or hand-edited value never reaches a request.
A conversation stores the version it was started with and runs on the version of that model family, so a model update changes one line of `otis_model_by_family` and no stored data.
Every request made inside a turn, the ruse generator's steps and the fetch request among them, runs on the conversation's model.
A model that new conversations no longer offer can stay stored-only, so the conversations started on it keep running on it.
The auxiliary model serves the side-calls and the taxonomy proposal and is never selectable.
The model ids are typed as two tiers, the one that carries online tools and the one that does not, so a call that needs online tools cannot be handed a model without them.
The connection test lists the account's models, fails when the default's or the auxiliary model is missing, and keeps the catalog for the session, so the model control shows names rather than ids.

## Thinking

One shared builder makes the thinking configuration for every call on the Otis model, and the display is stamped explicitly, so a change of the provider's default alters nothing here.
The calls on the auxiliary model carry no thinking parameter.
One output cap serves every call on the Otis model, the most every Otis model generates in one request, since the cap bounds the thinking and the reply together: a cap is a ceiling and never a spend, while a cap hit discards a paid reply as truncated.
Thinking blocks round-trip byte-identical because a transcript is replayed as one opaque array and never rebuilt block by block; a redacted block rides along the same way.
On Fable a thinking block's signature is bound to the request prefix that produced it, so the app never rebuilds a message, and every replaying request asks the server to drop a stale block rather than fail, which the diagnostics log reports.

## The call seam

Every request goes through the SDK's beta namespace, and one module holds the SDK's surface, so a promotion out of beta is a one-file change.
The tool loop runs the dispatches of a round one at a time, so tools that write the same store cannot race, and stops after a bounded number of rounds; a paused turn is re-called with no new message.
Every request is sent as a stream, and the SDK accumulates its events into the complete message, since the SDK refuses a request without streaming whose output cap could outlast its timeout; the reply still waits behind the thinking time and Show me, so the rounds run inside the wait and only the final text is stored.
A deterministic step, the ruse generator's audits, the taxonomy proposal, the fetch request, is one request and one response, and a non-final answer is that caller's own transient failure.

## Caching

Caching on and the TTL are two entries, so switching caching off and on keeps the TTL last chosen.
A cache marker stands on the last system block, the recovery point shared by every conversation with the same prose and tools, and one travels with the request; the prefix is append-only within a conversation, so the travelling marker reads the whole replayed conversation on every turn.
The settings are read fresh on every turn, so a change applies from the next turn on.
A keep-warm re-sends a conversation's last request byte for byte with no output, so the server restarts the cache timer and generates nothing.
Every response's usage is recorded verbatim, guarded so a failed record never touches the turn, and no cost is computed at write time; the ledger is the app's own, since the API offers none.

## Response classification

A reply is classified once by its stop reason and a thrown request once by its status, or by its error type when the error arrives during the stream, and each caller interprets the state for its own situation.
A refusal is deterministic, so it is never retried; a 400 that says the prompt is too long reads as the context exhausted, so the person reads the one notice for both.
A refusal on Fable is decided by a classifier that reads the request before any output, tool descriptions included and weighed above the system text, so a new or changed tool description is probed before it goes into the code.

## Custom tools and structured outputs

A custom tool is code-first: the method and its strict schema are the single source, and the description is the prompt-facing text.
Every custom tool is direct-only on purpose: few calls per turn, reasoning between the calls, and visible entries in the chat argue against programmatic calling.
Document citations and a structured output exclude each other in one call; citations from the online tools combine with one, so an audit step is one call.

## Server-side tools

The native web search and web fetch run on Anthropic's side the moment Otis calls them, so the app cannot interpose on a search; they travel coupled with the online realm, never bare, so the request cannot hold the tools without the rules that discipline them.
In Otis's turn the custom web fetch takes the native one's place, with the same name and input, so a page reaches Otis through the app's own request and its seam; the native fetch runs inside those requests alone.
A page is fetched only for a URL that stands verbatim in the conversation, whole, and a PDF is answered with one sentence and nothing of its content.
What a search returns in encrypted form is never rendered, only round-tripped verbatim, and a citation belongs to the text block that carries it.
Code execution runs in a sandbox on Anthropic's side, so Otis computes exactly; the app sends the name and the type, and the conversation turn alone carries it.

## The API key

The Anthropic key is per install and travels to Anthropic alone.
Only a 401 removes the key.

### Field checks

The field's checks name only what copying the key again can fix:

- the other provider's key
- a value that is no key at all

Anthropic changes the shape of its keys.
Anthropic's answer to `Test` decides the rest.

### 401 and 403

A key the provider rejects with 401 is removed once and announced once, whichever request met the rejection first.
After the removal, the field shows the notice until a key is stored again.

A 403 removes nothing, since a denied resource is not a wrong key.

### No HTTP status

A request that fails without any HTTP status removes nothing.
The browser may have hidden Anthropic's answer, and the page cannot tell that from a missing connection.
An error event during a stream is the exception: it names its error type, so it counts as Anthropic's answer and sends no probe.

After such a failure, the model catalog, a turn and `Test` send a request without the key.
That request is sent in `no-cors` mode, which resolves on any answer:

- Without an answer, Anthropic cannot be reached, and nothing changes.
- With an answer, the stored key counts as not accepted.

### Not accepted

A key that counts as not accepted stays, since nothing confirms it invalid.
A stored key is announced once per key and page load.

- The model catalog opens the technical configuration once.
- A page opens the technical configuration after every request it waits on, while the key is stored.
- `Test` reports the key as not accepted.

## Context window

The whole conversation is replayed on every request, and nothing is ever summarised or cut: an overflow tells the person that the conversation has outgrown its window and a new one is the way forward.
The window of the Otis models is one constant, and a turn stores the size of the request that produced its reply, so the next user message can carry the context window mark at half the window and at eighty percent, once each.

## The speech provider

OpenAI serves the speech of Read aloud, in `src/openai/` beside the Anthropic code, with its own key guard, connection outcome and seam, so the two providers share no type.
The OpenAI key is optional and per install, and the features that need it read the availability map rather than the key.
