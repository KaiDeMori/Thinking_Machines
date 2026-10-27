import "../styles/pagemark.css";
import pagemark_bulb_icon from "../../assets/icons/pagemark_bulb.svg?raw";
import pagemark_heart_icon from "../../assets/icons/pagemark_heart.svg?raw";
import pagemark_star_icon from "../../assets/icons/pagemark_star.svg?raw";
import {
  pagemark_colour_ids,
  pagemark_glyph_ids,
  type Pagemark_colour_id,
  type Pagemark_glyph_id,
} from "../storage/pagemark_store";

export { pagemark_colour_ids, pagemark_glyph_ids };
export type { Pagemark_colour_id, Pagemark_glyph_id };

export interface Pagemark_look {
  glyph: Pagemark_glyph_id;
  colour: Pagemark_colour_id;
}

export const pagemark_looks: readonly Pagemark_look[] = pagemark_glyph_ids.flatMap((glyph) =>
  pagemark_colour_ids.map((colour) => ({ glyph, colour })),
);

const glyph_markup: Record<Pagemark_glyph_id, string> = {
  star: pagemark_star_icon,
  heart: pagemark_heart_icon,
  bulb: pagemark_bulb_icon,
};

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
