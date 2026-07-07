/** The emblems draw their cloud through the worlds' own SVG filter kinds — feTurbulence +
 *  feDisplacementMap for turbulence, feGaussianBlur + feColorMatrix for goo — applied to the
 *  canvas via `context.filter = url(#id)`. The filter parameters now come from the thumbnail
 *  params layer (they vary per style), so the DOM filter elements are configured per capture
 *  rather than fixed. */

export interface Turbulence_filter_spec {
  blur: number;
  base_frequency: string;
  octaves: number;
  displacement: number;
}

export interface Goo_filter_spec {
  blur: number;
  alpha_scale: number;
  alpha_offset: number;
}

/** The cloud's effect for one style, resolved to a concrete canvas filter. */
export type Thumbnail_cloud_filter =
  | { kind: "none" }
  | { kind: "blur"; std_deviation: number }
  | { kind: "turbulence"; spec: Turbulence_filter_spec }
  | { kind: "goo"; spec: Goo_filter_spec };

const turbulence_filter_id = "thumb-turbulence";
const goo_filter_id = "thumb-goo";

interface Filter_elements {
  turbulence_blur: Element;
  turbulence_noise: Element;
  turbulence_displacement: Element;
  goo_blur: Element;
  goo_matrix: Element;
}

let elements: Filter_elements | null = null;

/** Injects the two filter skeletons once and keeps references to the primitives that carry the
 *  tunable parameters. A no-op without a document. */
function ensure_filter_elements(): Filter_elements | null {
  if (elements || typeof document === "undefined") return elements;
  const markup = `<svg width="0" height="0" style="position: absolute" xmlns="http://www.w3.org/2000/svg"><defs>
    <filter id="${turbulence_filter_id}" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">
      <feGaussianBlur id="thumb-turbulence-blur" in="SourceGraphic" stdDeviation="2" result="softened" />
      <feTurbulence id="thumb-turbulence-noise" type="fractalNoise" baseFrequency="0.03 0.04" numOctaves="4" seed="7" stitchTiles="noStitch" result="noise" />
      <feDisplacementMap id="thumb-turbulence-displacement" in="softened" in2="noise" scale="12" xChannelSelector="R" yChannelSelector="G" />
    </filter>
    <filter id="${goo_filter_id}" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">
      <feGaussianBlur id="thumb-goo-blur" in="SourceGraphic" stdDeviation="4" result="blurred" />
      <feColorMatrix id="thumb-goo-matrix" in="blurred" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" />
    </filter>
  </defs></svg>`;
  const wrapper = document.createElement("div");
  wrapper.innerHTML = markup;
  const svg = wrapper.firstElementChild;
  if (!svg) return null;
  document.body.append(svg);
  elements = {
    turbulence_blur: svg.querySelector("#thumb-turbulence-blur")!,
    turbulence_noise: svg.querySelector("#thumb-turbulence-noise")!,
    turbulence_displacement: svg.querySelector("#thumb-turbulence-displacement")!,
    goo_blur: svg.querySelector("#thumb-goo-blur")!,
    goo_matrix: svg.querySelector("#thumb-goo-matrix")!,
  };
  return elements;
}

/** Resolves a cloud filter to the string for `context.filter`, configuring the DOM filter with
 *  this style's parameters where the effect is an SVG filter. */
export function filter_css(filter: Thumbnail_cloud_filter): string {
  switch (filter.kind) {
    case "none":
      return "none";
    case "blur":
      return `blur(${filter.std_deviation.toFixed(2)}px)`;
    case "turbulence": {
      const configured = ensure_filter_elements();
      if (!configured) return "none";
      configured.turbulence_blur.setAttribute("stdDeviation", String(filter.spec.blur));
      configured.turbulence_noise.setAttribute("baseFrequency", filter.spec.base_frequency);
      configured.turbulence_noise.setAttribute("numOctaves", String(filter.spec.octaves));
      configured.turbulence_displacement.setAttribute("scale", String(filter.spec.displacement));
      return `url(#${turbulence_filter_id})`;
    }
    case "goo": {
      const configured = ensure_filter_elements();
      if (!configured) return "none";
      configured.goo_blur.setAttribute("stdDeviation", String(filter.spec.blur));
      configured.goo_matrix.setAttribute(
        "values",
        `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${filter.spec.alpha_scale} ${filter.spec.alpha_offset}`,
      );
      return `url(#${goo_filter_id})`;
    }
  }
}
