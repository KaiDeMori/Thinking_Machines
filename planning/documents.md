# Bring-your-own-docs & the PDF problem

Letting the user bring their own material in as context for the conversation.

## Two intake paths  [decided]

1. **Upload a file** (PDF, markdown, text, …) → parse → store structured in the DB (see [data_and_storage.md](data_and_storage.md)).
2. **Provide a URL** → fetch → parse the same way.

Both need a parser/fetcher that extracts the relevant information and stores it in a structured form.

> **Note on fetching:** a pure browser client cannot fetch arbitrary third-party URLs (CORS), and cannot verify citations by fetching them. The resolution is to **delegate fetching/verification to the model provider's server-side web/fetch tools** — the model fetches, not our page. This keeps the app a static client. It only works on the frontier-model path; local models get a reduced feature set. See [model_providers.md](model_providers.md).

## Trust, not guardrails  [decided]

Uploaded/fetched content becomes model context, which in theory enables prompt injection. We **do not** defend against the user — trust is the foundation (see [philosophy.md](philosophy.md)). The only acceptable limits are gentle **silly-mistake safeguards** (e.g. a file-size or character-count cap), and only to prevent accidents, never to hinder.

## The old PDF problem  [leaning]

Ground rule: **if a better format exists (e.g. arXiv), never look at the PDF.** 😅

Beyond that, to be settled by experiment:

- Give Soki a tool to **convert PDF → markdown** for easier digestion (libraries exist; results vary, but it beats raw PDF as a starting point).
- For vision-capable models, also provide a **rendered image** of the PDF.
- Some provider endpoints may already "understand" PDFs directly — investigate before building our own pipeline.

See also [future_ideas.md](future_ideas.md) for PDF tooling.
