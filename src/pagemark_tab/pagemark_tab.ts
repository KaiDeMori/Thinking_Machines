import "../styles/pagemark_tab.css";
import "../styles/otis_reply.css";
import "../styles/turn_prompt.css";

import { create_turn_prompt } from "../pages/turn_prompt";
import { render_pagemark, type Pagemark_look } from "../ui/pagemark";

export interface Pagemark_tab_page {
  page: number;
  look: Pagemark_look;
  label?: string;
  prompt: string;
  // Rendered through the markdown pipeline, sanitising step included, before it reaches the tab.
  reply_html: string;
}

export interface Pagemark_tab_conversation {
  conversation_id: string;
  title: string;
  pagemarks: Pagemark_tab_page[];
}

export interface Pagemark_tab_text {
  heading: string;
  nothing_yet: string;
  open_in_otis: string;
  page: (page: number) => string;
}

export interface Pagemark_tab {
  element: HTMLElement;
  render(conversations: readonly Pagemark_tab_conversation[]): void;
}

const jump_character = "↩︎";

interface Entry {
  conversation: Pagemark_tab_conversation;
  pagemark: Pagemark_tab_page;
  button: HTMLButtonElement;
}

export function create_pagemark_tab(config: {
  text: Pagemark_tab_text;
  on_open_page: (conversation_id: string, page: number) => void;
}): Pagemark_tab {
  const element = document.createElement("div");
  element.className = "pagemark-tab";

  const list = document.createElement("aside");
  list.className = "pagemark-tab-list";
  const list_heading = document.createElement("h1");
  list_heading.textContent = config.text.heading;
  const conversations_container = document.createElement("div");
  list.append(list_heading, conversations_container);

  const page = document.createElement("main");
  page.className = "pagemark-tab-page";
  const page_heading = document.createElement("p");
  page_heading.className = "pagemark-tab-page-heading";
  const turn_prompt = create_turn_prompt();
  const reply = document.createElement("div");
  reply.className = "otis-reply";
  const nothing_yet = document.createElement("p");
  nothing_yet.className = "pagemark-tab-empty";
  nothing_yet.textContent = config.text.nothing_yet;

  element.append(list, page);

  let selected: { conversation_id: string; page: number } | null = null;
  let entries: Entry[] = [];

  function show_page(entry: Entry): void {
    selected = { conversation_id: entry.conversation.conversation_id, page: entry.pagemark.page };
    for (const other of entries) {
      if (other === entry) other.button.dataset.selected = "";
      else delete other.button.dataset.selected;
    }
    const label_part = entry.pagemark.label ? ` · ${entry.pagemark.label}` : "";
    page_heading.replaceChildren(
      render_pagemark(entry.pagemark.look, entry.pagemark.label),
      ` ${entry.conversation.title} · ${config.text.page(entry.pagemark.page)}${label_part}`,
    );
    turn_prompt.show_prompt(entry.pagemark.prompt);
    reply.innerHTML = entry.pagemark.reply_html;
    page.replaceChildren(page_heading, turn_prompt.element, reply);
  }

  function show_nothing(): void {
    selected = null;
    reply.replaceChildren();
    page.replaceChildren(nothing_yet);
  }

  function build_entry(conversation: Pagemark_tab_conversation, pagemark: Pagemark_tab_page): HTMLLIElement {
    const item = document.createElement("li");
    const jump = document.createElement("button");
    jump.type = "button";
    jump.className = "pagemark-tab-jump";
    jump.title = config.text.open_in_otis;
    jump.textContent = jump_character;
    jump.addEventListener("click", () => config.on_open_page(conversation.conversation_id, pagemark.page));
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pagemark-tab-entry";
    const page_number = document.createElement("span");
    page_number.className = "pagemark-tab-entry-page";
    page_number.textContent = String(pagemark.page);
    const label = document.createElement("span");
    label.className = "pagemark-tab-entry-label";
    label.textContent = pagemark.label ?? "";
    if (pagemark.label) label.title = pagemark.label;
    button.append(render_pagemark(pagemark.look), page_number, label);
    const entry: Entry = { conversation, pagemark, button };
    button.addEventListener("click", () => show_page(entry));
    entries.push(entry);
    item.append(jump, button);
    return item;
  }

  function render(conversations: readonly Pagemark_tab_conversation[]): void {
    conversations_container.replaceChildren();
    entries = [];
    for (const conversation of conversations) {
      if (conversation.pagemarks.length === 0) continue;
      const section = document.createElement("section");
      section.className = "pagemark-tab-conversation";
      const heading = document.createElement("h2");
      heading.textContent = conversation.title;
      const items = document.createElement("ul");
      for (const pagemark of conversation.pagemarks) items.append(build_entry(conversation, pagemark));
      section.append(heading, items);
      conversations_container.append(section);
    }
    const kept =
      selected === null
        ? undefined
        : entries.find(
            (entry) =>
              entry.conversation.conversation_id === selected?.conversation_id && entry.pagemark.page === selected.page,
          );
    const shown = kept ?? entries[0];
    if (shown) show_page(shown);
    else show_nothing();
  }

  show_nothing();
  return { element, render };
}
