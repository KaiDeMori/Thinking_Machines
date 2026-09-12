// Written through the scrolling element rather than window.scrollTo, which the test DOM leaves unimplemented.
export function scroll_viewport_to_top(): void {
  const scrolling_element = document.scrollingElement ?? document.documentElement;
  scrolling_element.scrollTop = 0;
}
