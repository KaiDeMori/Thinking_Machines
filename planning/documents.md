# Bring-your-own-docs & the PDF problem

Letting the user bring their own material in as context for the conversation. Both intake paths are handled **natively** by Anthropic (see [model_providers.md](model_providers.md)).

## Two intake paths  [decided]

1. **Upload a file** (PDF, image, markdown, text, …) → via the Anthropic **Files API** (upload once, reference by `file_id`). Claude reads PDFs, images, and notebooks directly.
2. **Provide a URL** → handed to the model, which retrieves it with the native **`web_fetch`** server-side tool.

The browser never fetches arbitrary origins itself (CORS) — it doesn't need to. The model does the fetching server-side.

## Trust, not guardrails  [decided]

Uploaded/fetched content becomes model context, which in theory enables prompt injection. We **do not** defend against the user — trust is the foundation (see [philosophy.md](philosophy.md)). The only acceptable limits are gentle **silly-mistake safeguards** (e.g. a file-size or character-count cap), and only to prevent accidents, never to hinder.

## PDFs & formats  [decided]

Ground rule: **if a better format exists (e.g. arXiv), use it before the PDF.** 😅

Claude reads PDFs and rendered images **directly** via the Files API / document blocks, and `web_fetch` retrieves PDFs behind URLs. Direct reading is the path.
