/** The emblems draw their cloud through the same SVG filter kinds the worlds use — feTurbulence +
 *  feDisplacementMap for turbulence, feGaussianBlur + feColorMatrix for goo — applied to the
 *  canvas via `context.filter = url(#id)`. The parameters are thumbnail-scaled: the emblem cloud
 *  is a fraction of a scene cloud, so the noise wavelength shortens (higher base frequency) and
 *  the displacement drops to keep the same edge character at 128 px. These are the knobs to tune
 *  by eye in the gallery. */

interface Turbulence_spec {
  blur: number;
  base_frequency: string;
  octaves: number;
  displacement: number;
}

interface Goo_spec {
  blur: number;
  alpha_scale: number;
  alpha_offset: number;
}

// Scene uses baseFrequency 0.01 0.014 and displacement 42 on a ~210 px cloud; shortened and
// shrunk here for the smaller emblem cloud.
const clouds_turbulence: Turbulence_spec = {
  blur: 2,
  base_frequency: "0.03 0.04",
  octaves: 4,
  displacement: 12,
};

// Scene blurs by 12 then ramps alpha 20×−10 to melt the puffs into one blob; less blur here for
// the smaller puffs, the steep alpha ramp kept.
const clouds_goo: Goo_spec = {
  blur: 4,
  alpha_scale: 18,
  alpha_offset: -7,
};

// Scene uses displacement 150 on a ~320 px cloud; the emblem keeps the dramatic displaced edge at
// a fraction of the size.
const fractal_turbulence: Turbulence_spec = {
  blur: 3,
  base_frequency: "0.04 0.055",
  octaves: 4,
  displacement: 30,
};

export const clouds_turbulence_filter_id = "thumb-clouds-turbulence";
export const clouds_goo_filter_id = "thumb-clouds-goo";
export const fractal_turbulence_filter_id = "thumb-fractal-turbulence";

function turbulence_filter_markup(id: string, spec: Turbulence_spec): string {
  return `
    <filter id="${id}" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation="${spec.blur}" result="softened" />
      <feTurbulence type="fractalNoise" baseFrequency="${spec.base_frequency}" numOctaves="${spec.octaves}" seed="7" stitchTiles="noStitch" result="noise" />
      <feDisplacementMap in="softened" in2="noise" scale="${spec.displacement}" xChannelSelector="R" yChannelSelector="G" />
    </filter>`;
}

function goo_filter_markup(id: string, spec: Goo_spec): string {
  return `
    <filter id="${id}" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation="${spec.blur}" result="blurred" />
      <feColorMatrix in="blurred" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${spec.alpha_scale} ${spec.alpha_offset}" />
    </filter>`;
}

let injected = false;

/** Injects the emblem filter defs into the document once, so a canvas can reference them by id.
 *  A no-op without a document. */
export function ensure_thumbnail_filters(): void {
  if (injected || typeof document === "undefined") return;
  const markup = `<svg width="0" height="0" style="position: absolute" xmlns="http://www.w3.org/2000/svg"><defs>
    ${turbulence_filter_markup(clouds_turbulence_filter_id, clouds_turbulence)}
    ${goo_filter_markup(clouds_goo_filter_id, clouds_goo)}
    ${turbulence_filter_markup(fractal_turbulence_filter_id, fractal_turbulence)}
  </defs></svg>`;
  const wrapper = document.createElement("div");
  wrapper.innerHTML = markup;
  const svg = wrapper.firstElementChild;
  if (svg) {
    document.body.append(svg);
    injected = true;
  }
}
