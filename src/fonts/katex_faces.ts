import type { Font_face_selector } from "./bundled_fonts";

// KaTeX's own stylesheet declares these faces and their sources, so this list only names them for the startup warming; it must mirror the stylesheet's @font-face rules.
export const katex_faces: readonly Font_face_selector[] = [
  { family: "KaTeX_AMS", weight: 400, style: "normal" },

  { family: "KaTeX_Caligraphic", weight: 400, style: "normal" },
  { family: "KaTeX_Caligraphic", weight: 700, style: "normal" },

  { family: "KaTeX_Fraktur", weight: 400, style: "normal" },
  { family: "KaTeX_Fraktur", weight: 700, style: "normal" },

  { family: "KaTeX_Main", weight: 400, style: "normal" },
  { family: "KaTeX_Main", weight: 700, style: "normal" },
  { family: "KaTeX_Main", weight: 400, style: "italic" },
  { family: "KaTeX_Main", weight: 700, style: "italic" },

  { family: "KaTeX_Math", weight: 400, style: "italic" },
  { family: "KaTeX_Math", weight: 700, style: "italic" },

  { family: "KaTeX_SansSerif", weight: 400, style: "normal" },
  { family: "KaTeX_SansSerif", weight: 700, style: "normal" },
  { family: "KaTeX_SansSerif", weight: 400, style: "italic" },

  { family: "KaTeX_Script", weight: 400, style: "normal" },

  { family: "KaTeX_Size1", weight: 400, style: "normal" },
  { family: "KaTeX_Size2", weight: 400, style: "normal" },
  { family: "KaTeX_Size3", weight: 400, style: "normal" },
  { family: "KaTeX_Size4", weight: 400, style: "normal" },

  { family: "KaTeX_Typewriter", weight: 400, style: "normal" },
];
