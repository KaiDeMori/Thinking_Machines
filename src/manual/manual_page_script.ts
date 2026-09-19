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

  tocbot.init({
    tocSelector: ".manual-toc",
    contentSelector: ".manual-article",
    headingSelector: "h2, h3, h4, h5, h6",
    orderedList: false,
    collapseDepth: 3,
    headingsOffset: scroll_margin + 1,
    scrollSmooth: false,
  });
});
