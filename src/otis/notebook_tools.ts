import type Anthropic from "@anthropic-ai/sdk";

import type { Tool_dispatch, Tool_result_payload } from "../anthropic/anthropic_client_seam";
import type { Tool_bundle } from "./tool_composition";
import {
  delete_notebook_page,
  is_reserved_page_title,
  notebook_reserved_page_title,
  read_notebook,
  write_notebook_page,
} from "../storage/notebook_store";

// The notebook_* tools Otis uses to keep its own read of the person. Two halves: the tool schemas
// below (passed to the model), and the pure rule logic `evaluate_notebook_tool` that decides each
// call's plain-language result + what to persist. The rules — create-before-write, the protected
// reserved page, whole-page writes — surface as plain error messages when broken, so a model that
// forgot a rule can see the way forward in the result it reads back.
// The dispatch performs the decided effect against the store; the decision itself stays pure and
// unit-testable without any storage.

export const notebook_tools: Anthropic.Tool[] = [
  {
    name: "notebook_page_titles",
    description: "List the titles of every page in your notebook. Cheap orientation before acting.",
    strict: true,
    input_schema: { type: "object", additionalProperties: false, properties: {}, required: [] },
  },
  {
    name: "notebook_read_page",
    description: "Read the full markdown of one notebook page by its exact title.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: { page_title: { type: "string" } },
      required: ["page_title"],
    },
  },
  {
    name: "notebook_create_page",
    description:
      "Create a new, empty page with the given title. A page must be created before it can be written — start one only on purpose, never for trivia.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: { page_title: { type: "string" } },
      required: ["page_title"],
    },
  },
  {
    name: "notebook_write_page",
    description:
      "Replace a page's entire contents with full_page_content. The page must already exist. A write is the whole page, never an append — integrate what is worth keeping, don't accumulate.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        page_title: { type: "string" },
        full_page_content: { type: "string" },
      },
      required: ["page_title", "full_page_content"],
    },
  },
  {
    name: "notebook_delete_page",
    description: "Delete a notebook page by its exact title.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      properties: { page_title: { type: "string" } },
      required: ["page_title"],
    },
  },
];

// What one tool call changes in the store, decided purely and performed by the dispatch.
export type Notebook_effect =
  | { kind: "none" }
  | { kind: "write"; page_title: string; content: string }
  | { kind: "delete"; page_title: string };

export interface Notebook_tool_evaluation {
  result: Tool_result_payload;
  effect: Notebook_effect;
}

const no_effect: Notebook_effect = { kind: "none" };

const missing_title: Notebook_tool_evaluation = {
  result: { text: "A page_title is required.", is_error: true },
  effect: no_effect,
};

// Pure: given the current pages and one tool_use, decide the result the model reads and what to
// persist. No I/O.
export function evaluate_notebook_tool(
  pages: Record<string, string>,
  tool_use: Anthropic.ToolUseBlock,
): Notebook_tool_evaluation {
  const input = (tool_use.input ?? {}) as Record<string, unknown>;
  const page_title = typeof input.page_title === "string" ? input.page_title : "";

  switch (tool_use.name) {
    case "notebook_page_titles":
      return { result: list_titles(pages), effect: no_effect };
    case "notebook_read_page":
      return { result: read_page(pages, page_title), effect: no_effect };
    case "notebook_create_page":
      return create_page(pages, page_title);
    case "notebook_write_page": {
      const content = typeof input.full_page_content === "string" ? input.full_page_content : "";
      return write_page(pages, page_title, content);
    }
    case "notebook_delete_page":
      return delete_page(pages, page_title);
    default:
      return { result: { text: `Unknown tool '${tool_use.name}'.`, is_error: true }, effect: no_effect };
  }
}

// Reads the current notebook, applies the decided effect, and returns the result string +
// is_error the model reads back. Bound to one user; the loop calls it sequentially, so the
// read-then-write never races.
export function create_notebook_dispatch(user_id: string): Tool_dispatch {
  return async (tool_use) => {
    const notebook = await read_notebook(user_id);
    const { result, effect } = evaluate_notebook_tool(notebook?.pages ?? {}, tool_use);
    if (effect.kind === "write") {
      await write_notebook_page(user_id, effect.page_title, effect.content);
    } else if (effect.kind === "delete") {
      await delete_notebook_page(user_id, effect.page_title);
    }
    return result;
  };
}

// The notebook capability as one composable bundle, bound to the user whose notebook it reads and
// writes. A turn site combines it with whatever other bundles it wants via compose_tool_bundles.
export function notebook_tool_bundle(user_id: string): Tool_bundle {
  return { tools: notebook_tools, dispatch: create_notebook_dispatch(user_id) };
}

function has_page(pages: Record<string, string>, page_title: string): boolean {
  return Object.prototype.hasOwnProperty.call(pages, page_title);
}

function list_titles(pages: Record<string, string>): Tool_result_payload {
  const titles = Object.keys(pages);
  if (titles.length === 0) return { text: "Your notebook has no pages yet.", is_error: false };
  return { text: titles.map((title) => `- ${title}`).join("\n"), is_error: false };
}

function read_page(pages: Record<string, string>, page_title: string): Tool_result_payload {
  if (!page_title.trim()) return missing_title.result;
  const target = is_reserved_page_title(page_title) ? notebook_reserved_page_title : page_title;
  if (!has_page(pages, target)) {
    return {
      text: `No page titled '${page_title}'. Use notebook_page_titles to see what exists.`,
      is_error: true,
    };
  }
  const content = pages[target];
  return { text: content === "" ? "(This page is empty.)" : content, is_error: false };
}

function create_page(pages: Record<string, string>, page_title: string): Notebook_tool_evaluation {
  if (!page_title.trim()) return missing_title;
  if (is_reserved_page_title(page_title)) {
    return {
      result: {
        text: `The '${notebook_reserved_page_title}' page already exists — it's the notebook's reserved page, always present.`,
        is_error: true,
      },
      effect: no_effect,
    };
  }
  if (has_page(pages, page_title)) {
    return {
      result: {
        text: `A page titled '${page_title}' already exists. Read it with notebook_read_page, or write to it.`,
        is_error: true,
      },
      effect: no_effect,
    };
  }
  return {
    result: {
      text: `Created the empty page '${page_title}'. Write its contents with notebook_write_page.`,
      is_error: false,
    },
    effect: { kind: "write", page_title, content: "" },
  };
}

function write_page(
  pages: Record<string, string>,
  page_title: string,
  content: string,
): Notebook_tool_evaluation {
  if (!page_title.trim()) return missing_title;
  const is_reserved_page = is_reserved_page_title(page_title);
  // The reserved page is seeded and always writable; every other page must be created first.
  if (!is_reserved_page && !has_page(pages, page_title)) {
    return {
      result: {
        text: `No page titled '${page_title}'. Create it first with notebook_create_page, then write.`,
        is_error: true,
      },
      effect: no_effect,
    };
  }
  // A reserved-page write always lands on the canonical key, so a stray capital can never fork it.
  const target = is_reserved_page ? notebook_reserved_page_title : page_title;
  return {
    result: { text: `Wrote '${target}'.`, is_error: false },
    effect: { kind: "write", page_title: target, content },
  };
}

function delete_page(pages: Record<string, string>, page_title: string): Notebook_tool_evaluation {
  if (!page_title.trim()) return missing_title;
  if (is_reserved_page_title(page_title)) {
    return {
      result: {
        text: `The '${notebook_reserved_page_title}' page can't be deleted — it's the notebook's reserved page, always present.`,
        is_error: true,
      },
      effect: no_effect,
    };
  }
  if (!has_page(pages, page_title)) {
    return {
      result: { text: `No page titled '${page_title}' to delete.`, is_error: true },
      effect: no_effect,
    };
  }
  return {
    result: { text: `Deleted '${page_title}'.`, is_error: false },
    effect: { kind: "delete", page_title },
  };
}
