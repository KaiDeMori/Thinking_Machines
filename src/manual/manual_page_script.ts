// This script is inlined into the manual document as a classic script at the head, after the tocbot script, so it has no imports and no exports: the theme is applied before the first paint, the navigation once the document is parsed.

declare const tocbot: typeof import("tocbot").default;

const dark_scheme_query = window.matchMedia("(prefers-color-scheme: dark)");

function apply_system_theme(): void {
  document.documentElement.dataset.theme = dark_scheme_query.matches ? "dark" : "light";
}

apply_system_theme();
dark_scheme_query.addEventListener("change", apply_system_theme);

document.addEventListener("DOMContentLoaded", () => {
  const navigation = document.querySelector<HTMLElement>(".manual-navigation");
  navigation?.querySelector<HTMLButtonElement>(".manual-navigation-toggle")?.addEventListener("click", () => {
    navigation.classList.toggle("open");
  });

  // A heading jumped to by its anchor rests below the top edge by its scroll margin, so the current-section detection must look that far down or it would name the section before it.
  const first_heading = document.querySelector<HTMLElement>(".manual-article h2");
  const scroll_margin = first_heading === null ? 0 : parseFloat(getComputedStyle(first_heading).scrollMarginTop);

  // tocbot's own collapsing follows the scroll position and would undo a click, so it is switched off by a depth beyond the deepest heading level; collapsing by click is added below.
  tocbot.init({
    tocSelector: ".manual-toc",
    contentSelector: ".manual-article",
    headingSelector: "h2, h3, h4, h5, h6",
    orderedList: false,
    collapseDepth: 7,
    headingsOffset: scroll_margin + 1,
    scrollSmooth: false,
  });

  const toc = document.querySelector<HTMLElement>(".manual-toc");
  const chevron_icon = navigation?.querySelector("svg");
  if (toc === null || chevron_icon === null || chevron_icon === undefined) return;

  for (const branch of toc.querySelectorAll<HTMLLIElement>(".toc-list-item:has(> .toc-list)")) {
    branch.classList.add("manual-branch");
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "manual-branch-toggle";
    toggle.append(chevron_icon.cloneNode(true));
    toggle.addEventListener("click", () => branch.classList.toggle("collapsed"));
    branch.prepend(toggle);
  }

  // When the highlight moves to another section, that section's branch opens; a branch collapsed by hand while its section stays current stays collapsed.
  let active_link = toc.querySelector(".is-active-link");
  new MutationObserver(() => {
    const next_active_link = toc.querySelector(".is-active-link");
    if (next_active_link === active_link) return;
    active_link = next_active_link;
    let branch = active_link?.parentElement?.closest("li") ?? null;
    while (branch !== null) {
      branch.classList.remove("collapsed");
      branch = branch.parentElement?.closest("li") ?? null;
    }
  }).observe(toc, { subtree: true, attributes: true, attributeFilter: ["class"] });
});
