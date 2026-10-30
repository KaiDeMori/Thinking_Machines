import "../styles/theme_tokens.css";
import "../styles/app.css";
import "../styles/pre_alpha_banner.css";

import { shelf_title_of } from "../conversation_history/shelf";
import { register_bundled_fonts } from "../fonts/bundled_fonts";
import { apply_font } from "../fonts/font_application";
import { current_UI_strings } from "../localisation/current_UI_strings";
import { apply_document_language } from "../localisation/document_language";
import { render_markdown_to_safe_html } from "../markdown/render_markdown";
import { reply_text_of_transcript } from "../otis/transcript_text";
import { read_conversation_by_id } from "../storage/conversation_store";
import { read_all_pagemarks, type Stored_pagemark } from "../storage/pagemark_store";
import { install_storage_failure_halt } from "../storage_failure_halt";
import { apply_theme } from "../theme/theme_application";
import { create_pagemark_tab, type Pagemark_tab_conversation, type Pagemark_tab_page } from "./pagemark_tab";
import { listen_to_pagemark_tab, post_pagemark_tab_message } from "./pagemark_tab_bridge";

const mount = document.getElementById("pagemark_tab_mount");
if (mount) void start(mount);

async function start(mount_point: HTMLElement): Promise<void> {
  register_bundled_fonts();
  apply_theme();
  apply_font();
  apply_document_language();
  const text = current_UI_strings().pagemark_tab;

  if (window.opener === null) {
    const notice = document.createElement("p");
    notice.className = "pagemark-tab-notice";
    notice.textContent = text.open_from_otis;
    mount_point.replaceChildren(notice);
    return;
  }

  install_storage_failure_halt(mount_point);
  const tab = create_pagemark_tab({
    text,
    on_open_page: (conversation_id, page) => {
      post_pagemark_tab_message({ kind: "open_page", conversation_id, page });
      try {
        (window.opener as Window).focus();
      } catch {
        // A browser may keep the focus here; the message has gone out either way.
      }
    },
  });
  mount_point.replaceChildren(tab.element);
  await refresh();
  listen_to_pagemark_tab((message) => {
    if (message.kind === "pagemarks_changed") void refresh();
  });

  async function refresh(): Promise<void> {
    tab.render(await read_pagemark_tab_conversations());
  }
}

async function read_pagemark_tab_conversations(): Promise<Pagemark_tab_conversation[]> {
  const pagemarks_by_conversation = new Map<string, Stored_pagemark[]>();
  for (const pagemark of await read_all_pagemarks()) {
    const pagemarks = pagemarks_by_conversation.get(pagemark.conversation_id) ?? [];
    pagemarks.push(pagemark);
    pagemarks_by_conversation.set(pagemark.conversation_id, pagemarks);
  }

  const conversations: Pagemark_tab_conversation[] = [];
  for (const [conversation_id, pagemarks] of pagemarks_by_conversation) {
    const conversation = await read_conversation_by_id(conversation_id);
    if (conversation === null) continue;
    const complete_turns = conversation.turns.filter((turn) => turn.turn_status === "complete");
    const pages: Pagemark_tab_page[] = [];
    for (const pagemark of pagemarks) {
      const index = complete_turns.findIndex((turn) => turn.turn_id === pagemark.turn_id);
      const turn = complete_turns[index];
      if (turn === undefined) continue;
      pages.push({
        page: index + 1,
        look: { glyph: pagemark.glyph, colour: pagemark.colour },
        ...(pagemark.label === undefined ? {} : { label: pagemark.label }),
        prompt: turn.user_prompt,
        reply_html: render_markdown_to_safe_html(reply_text_of_transcript(turn.messages)),
      });
    }
    pages.sort((first, second) => first.page - second.page);
    conversations.push({ conversation_id, title: shelf_title_of(conversation), pagemarks: pages });
  }
  return conversations;
}
