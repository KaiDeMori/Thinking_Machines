import "../styles/theme_tokens.css";
import "../styles/app.css";
import "../styles/otis_reply.css";
import "../styles/turn_prompt.css";
import "../styles/pagemark_tab.css";
import next_page_icon from "../../assets/icons/next_page.svg?raw";

import { register_bundled_fonts } from "../fonts/bundled_fonts";
import { apply_font } from "../fonts/font_application";
import { render_markdown_to_safe_html } from "../markdown/render_markdown";
import { create_turn_prompt } from "../pages/turn_prompt";
import { default_theme_id, theme_ids } from "../theme/theme_catalog";
import { pagemark_looks, render_pagemark, type Pagemark_look } from "../ui/pagemark";

/**
 * The pagemark tab mock-up, a dev page: the pagemarks by conversation, and the page of the selected
 * one, with made-up content and nothing behind it. Open it on the dev server at
 * `src/dev/pagemark_tab_mockup.html`.
 */
register_bundled_fonts();
apply_font();
document.documentElement.dataset.theme = default_theme_id;

const controls = document.getElementById("mockup_controls");
const mount = document.getElementById("pagemark_tab_mount");
if (!controls || !mount) throw new Error("The mock-up page is missing its mount points.");

for (const theme_id of theme_ids) {
  const theme_button = document.createElement("button");
  theme_button.type = "button";
  theme_button.textContent = theme_id;
  theme_button.dataset.selected = String(theme_id === default_theme_id);
  theme_button.addEventListener("click", () => {
    document.documentElement.dataset.theme = theme_id;
    for (const other of controls.querySelectorAll<HTMLButtonElement>("[data-theme-button]")) {
      other.dataset.selected = String(other === theme_button);
    }
  });
  theme_button.dataset.themeButton = "";
  controls.append(theme_button);
}

interface Mock_pagemark {
  page: number;
  look: Pagemark_look;
  label?: string;
  prompt: string;
  reply: string;
}

interface Mock_conversation {
  title: string;
  pagemarks: Mock_pagemark[];
}

const mock_conversations: Mock_conversation[] = [
  {
    title: "Black holes and what falls in",
    pagemarks: [
      {
        page: 7,
        look: pagemark_looks[0]!,
        label: "the table",
        prompt: "Can you put the three observers side by side, in a table?",
        reply: `Here they are, one row each:

| Observer | What they see | When |
|---|---|---|
| Far away | The rock slows, reddens, fades | Never crosses |
| On the rock | Nothing special at the horizon | Finite time |
| The hole | Radiates, shrinks | Longer than the universe is old |

The table hides one thing: the rows don't disagree. They answer different questions.`,
      },
      {
        page: 42,
        look: pagemark_looks[2]!,
        prompt: "So where does the information go?",
        reply: `Nobody knows, and that's the honest state of it. Three camps:

- It's lost, and quantum mechanics has to give a little.
- It comes out in the radiation, scrambled past recognition.
- It stays at the horizon in some form we haven't got the words for.

Which one you lean to says more about which principle you'd rather keep.`,
      },
    ],
  },
  {
    title: "Sourdough, third attempt",
    pagemarks: [
      {
        page: 3,
        look: pagemark_looks[1]!,
        label: "hydration",
        prompt: "What hydration should I start with?",
        reply: `Start at seventy percent. It's forgiving: wet enough to open up, dry enough to shape without a fight.

Go up only once a loaf at seventy comes out the way you want twice in a row.`,
      },
    ],
  },
  {
    title: "A letter to my grandmother",
    pagemarks: [
      {
        page: 11,
        look: pagemark_looks[0]!,
        label: "the ending",
        prompt: "How do I end it without it sounding final?",
        reply: `End on a small thing you'll do, not on a feeling. "I'll plant the bulbs you gave me this weekend" says more than "I think of you often", and it leaves a door open: she'll want to know if they came up.`,
      },
      {
        page: 12,
        look: pagemark_looks[1]!,
        prompt: "Read it back to me once more?",
        reply: `Here it is, whole, with the ending we found. Read it aloud once before you send it; the ear catches what the eye forgives.`,
      },
      {
        page: 15,
        look: pagemark_looks[2]!,
        label: "her reply",
        prompt: "She wrote back. Can I show you?",
        reply: `Please. And take your time with it; a reply like that is read more than once.`,
      },
    ],
  },
];

const tab = document.createElement("div");
tab.className = "pagemark-tab";

const list = document.createElement("aside");
list.className = "pagemark-tab-list";
const list_heading = document.createElement("h1");
list_heading.textContent = "Pagemarks";
list.append(list_heading);

const page = document.createElement("main");
page.className = "pagemark-tab-page";
const page_heading = document.createElement("p");
page_heading.className = "pagemark-tab-page-heading";
const turn_prompt = create_turn_prompt();
const reply = document.createElement("div");
reply.className = "otis-reply";
page.append(page_heading, turn_prompt.element, reply);

const entry_buttons: HTMLButtonElement[] = [];

function show_page(conversation: Mock_conversation, pagemark: Mock_pagemark, entry: HTMLButtonElement): void {
  for (const button of entry_buttons) {
    if (button === entry) button.dataset.selected = "";
    else delete button.dataset.selected;
  }
  page_heading.replaceChildren(
    render_pagemark(pagemark.look, pagemark.label),
    `${conversation.title} · page ${pagemark.page}${pagemark.label ? ` · ${pagemark.label}` : ""}`,
  );
  turn_prompt.show_prompt(pagemark.prompt);
  reply.innerHTML = render_markdown_to_safe_html(pagemark.reply);
}

for (const conversation of mock_conversations) {
  const section = document.createElement("section");
  section.className = "pagemark-tab-conversation";
  const heading = document.createElement("h2");
  heading.textContent = conversation.title;
  const entries = document.createElement("ul");
  for (const pagemark of conversation.pagemarks) {
    const item = document.createElement("li");
    const entry = document.createElement("button");
    entry.type = "button";
    entry.className = "pagemark-tab-entry";
    const page_number = document.createElement("span");
    page_number.className = "pagemark-tab-entry-page";
    page_number.textContent = String(pagemark.page);
    const label = document.createElement("span");
    label.className = "pagemark-tab-entry-label";
    label.textContent = pagemark.label ?? "";
    if (pagemark.label) label.title = pagemark.label;
    entry.append(render_pagemark(pagemark.look), page_number, label);
    entry.addEventListener("click", () => show_page(conversation, pagemark, entry));
    entry_buttons.push(entry);
    const jump = document.createElement("button");
    jump.type = "button";
    jump.className = "pagemark-tab-jump";
    jump.title = "Open this page in Otis";
    // Bundled icon markup, not model output, so it needs no sanitising.
    jump.innerHTML = next_page_icon;
    item.append(entry, jump);
    entries.append(item);
  }
  section.append(heading, entries);
  list.append(section);
}

const first = mock_conversations[0]!;
show_page(first, first.pagemarks[0]!, entry_buttons[0]!);

tab.append(list, page);
mount.append(tab);
