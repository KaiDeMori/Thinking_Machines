import "../styles/theme_tokens.css";
import "../styles/app.css";

import { register_bundled_fonts } from "../fonts/bundled_fonts";
import { apply_font } from "../fonts/font_application";
import { render_markdown_to_safe_html } from "../markdown/render_markdown";
import { create_pagemark_tab, type Pagemark_tab_conversation } from "../pagemark_tab/pagemark_tab";
import { default_theme_id, theme_ids } from "../theme/theme_catalog";
import { pagemark_looks } from "../ui/pagemark";

/**
 * The pagemarks tab mock-up, a dev page: the pagemarks tab with made-up content and nothing behind it.
 * Open it on the dev server at `src/dev/pagemark_tab_mockup.html`.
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

function page_of(page: number, look_index: number, prompt: string, reply: string, label?: string) {
  return {
    page,
    look: pagemark_looks[look_index]!,
    ...(label === undefined ? {} : { label }),
    prompt,
    reply_html: render_markdown_to_safe_html(reply),
  };
}

const mock_conversations: Pagemark_tab_conversation[] = [
  {
    conversation_id: "mock_black_holes",
    title: "Black holes and what falls in",
    pagemarks: [
      page_of(
        7,
        0,
        "Can you put the three observers side by side, in a table?",
        `Here they are, one row each:

| Observer | What they see | When |
|---|---|---|
| Far away | The rock slows, reddens, fades | Never crosses |
| On the rock | Nothing special at the horizon | Finite time |
| The hole | Radiates, shrinks | Longer than the universe is old |

The table hides one thing: the rows don't disagree. They answer different questions.`,
        "the table",
      ),
      page_of(
        42,
        2,
        "So where does the information go?",
        `Nobody knows, and that's the honest state of it. Three camps:

- It's lost, and quantum mechanics has to give a little.
- It comes out in the radiation, scrambled past recognition.
- It stays at the horizon in some form we haven't got the words for.

Which one you lean to says more about which principle you'd rather keep.`,
      ),
    ],
  },
  {
    conversation_id: "mock_sourdough",
    title: "Sourdough, third attempt",
    pagemarks: [
      page_of(
        3,
        1,
        "What hydration should I start with?",
        `Start at seventy percent. It's forgiving: wet enough to open up, dry enough to shape without a fight.

Go up only once a loaf at seventy comes out the way you want twice in a row.`,
        "hydration",
      ),
    ],
  },
  {
    conversation_id: "mock_letter",
    title: "A letter to my grandmother",
    pagemarks: [
      page_of(
        11,
        0,
        "How do I end it without it sounding final?",
        `End on a small thing you'll do, not on a feeling. "I'll plant the bulbs you gave me this weekend" says more than "I think of you often", and it leaves a door open: she'll want to know if they came up.`,
        "the ending",
      ),
      page_of(
        12,
        1,
        "Read it back to me once more?",
        `Here it is, whole, with the ending we found. Read it aloud once before you send it; the ear catches what the eye forgives.`,
      ),
      page_of(
        15,
        2,
        "She wrote back. Can I show you?",
        `Please. And take your time with it; a reply like that is read more than once.`,
        "her reply",
      ),
    ],
  },
];

const tab = create_pagemark_tab({
  text: {
    heading: "Pagemarks",
    nothing_yet: "No pagemarks yet.",
    open_in_otis: "Open this page in Otis",
    page: (page) => `page ${page}`,
  },
  on_open_page: (conversation_id, page) => console.log(`open ${conversation_id}, page ${page}`),
});
mount.append(tab.element);
tab.render(mock_conversations);
