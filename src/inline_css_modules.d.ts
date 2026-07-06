/** Vite's `?inline` import: the stylesheet as a string, not injected into the document.
 *  The cloud worlds use it to carry their sheets into their shadow roots. */
declare module "*.css?inline" {
  const css_text: string;
  export default css_text;
}
