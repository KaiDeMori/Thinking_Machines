import { notify_pagemarks_changed } from "../pagemark_tab/pagemark_tab_host";
import { read_conversation_by_id } from "../storage/conversation_store";
import {
  delete_pagemark,
  set_pagemark,
  type Pagemark_colour_id,
  type Pagemark_glyph_id,
} from "../storage/pagemark_store";
import { register_otis_console } from "./otis_console";

async function turn_id_of_page(conversation_id: string, page: number): Promise<string> {
  const conversation = await read_conversation_by_id(conversation_id);
  if (!conversation) throw new Error(`No conversation with the id '${conversation_id}'.`);
  const complete_turns = conversation.turns.filter((turn) => turn.turn_status === "complete");
  const turn = complete_turns[page - 1];
  if (!turn) throw new Error(`The conversation has ${complete_turns.length} pages; there is no page ${page}.`);
  return turn.turn_id;
}

async function set_pagemark_on_page(
  conversation_id: string,
  page: number,
  colour: Pagemark_colour_id = "yellow",
  label?: string,
  glyph: Pagemark_glyph_id = "star",
): Promise<string> {
  const turn_id = await turn_id_of_page(conversation_id, page);
  await set_pagemark({
    conversation_id,
    turn_id,
    glyph,
    colour,
    ...(label ? { label } : {}),
    created_at: new Date().toISOString(),
  });
  notify_pagemarks_changed();
  return `pagemark set on page ${page}`;
}

async function delete_pagemark_of_page(conversation_id: string, page: number): Promise<string> {
  const turn_id = await turn_id_of_page(conversation_id, page);
  await delete_pagemark(conversation_id, turn_id);
  notify_pagemarks_changed();
  return `pagemark deleted from page ${page}`;
}

export function install_pagemark_console_helper(): void {
  register_otis_console({ set_pagemark: set_pagemark_on_page, delete_pagemark: delete_pagemark_of_page });
}
