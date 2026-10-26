import "../styles/pagemark.css";
import pagemark_icon from "../../assets/icons/pagemark.svg?raw";

/**
 * A pagemark's look: its glyph and its colour. The glyph ids name the pagemark glyphs the artist
 * draws, one so far; the colour ids name the pagemark colours, whose values the stylesheet gives per
 * theme. The label is not part of the look: it is the person's text, shown as the tooltip.
 */
export const pagemark_glyph_ids = ["star"] as const;
export type Pagemark_glyph_id = (typeof pagemark_glyph_ids)[number];

export const pagemark_colour_ids = ["yellow", "blue", "rose"] as const;
export type Pagemark_colour_id = (typeof pagemark_colour_ids)[number];

export interface Pagemark_look {
  glyph: Pagemark_glyph_id;
  colour: Pagemark_colour_id;
}

// Every look there is, in the order the dialog's row shows them; the first is the one the row starts on.
export const pagemark_looks: readonly Pagemark_look[] = pagemark_glyph_ids.flatMap((glyph) =>
  pagemark_colour_ids.map((colour) => ({ glyph, colour })),
);

const glyph_markup: Record<Pagemark_glyph_id, string> = { star: pagemark_icon };

/** The pagemark as it shows beside a page: the glyph in its colour, the label as the tooltip. */
export function render_pagemark(look: Pagemark_look, label?: string): HTMLElement {
  const element = document.createElement("span");
  element.className = "pagemark";
  element.dataset.glyph = look.glyph;
  element.dataset.colour = look.colour;
  // Bundled icon markup, not model output, so it needs no sanitising.
  element.innerHTML = glyph_markup[look.glyph];
  if (label) element.title = label;
  return element;
}
