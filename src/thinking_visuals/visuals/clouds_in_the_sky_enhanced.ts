import type { Active_thinking_visual } from "../thinking_visual";

interface Cloud_spec {
  left_percent: number;
  top_percent: number;
  scale: number;
  flip: 1 | -1;
}

interface Puff_spec {
  left_percent: number;
  top_percent: number;
  width_percent: number;
  is_shade?: boolean;
}

const far_layer_clouds: Cloud_spec[] = [
  { left_percent: 12, top_percent: 16, scale: 0.7, flip: 1 },
  { left_percent: 40, top_percent: 10, scale: 0.55, flip: -1 },
  { left_percent: 70, top_percent: 20, scale: 0.78, flip: 1 },
];

const near_layer_clouds: Cloud_spec[] = [
  { left_percent: 20, top_percent: 30, scale: 1.2, flip: -1 },
  { left_percent: 52, top_percent: 18, scale: 1.5, flip: 1 },
  { left_percent: 84, top_percent: 32, scale: 1.0, flip: -1 },
];

const cloud_puffs: Puff_spec[] = [
  { left_percent: 52, top_percent: 70, width_percent: 80, is_shade: true },
  { left_percent: 26, top_percent: 64, width_percent: 46 },
  { left_percent: 74, top_percent: 64, width_percent: 46 },
  { left_percent: 50, top_percent: 66, width_percent: 64 },
  { left_percent: 40, top_percent: 48, width_percent: 42 },
  { left_percent: 63, top_percent: 50, width_percent: 40 },
];

const hills_markup = `
<svg class="clouds-scene__hills" viewBox="0 0 100 100" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="clouds-scene-hill-far" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9cbb72" />
      <stop offset="1" stop-color="#6f9a4e" />
    </linearGradient>
    <linearGradient id="clouds-scene-hill-near" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#86c23a" />
      <stop offset="1" stop-color="#4c8a26" />
    </linearGradient>
  </defs>
  <path d="M0,76 C22,70 44,67 64,68 C82,69 92,70 100,67 L100,100 L0,100 Z" fill="url(#clouds-scene-hill-far)" />
  <path d="M0,73 C14,60 30,55 46,58 C64,62 82,73 100,71 L100,100 L0,100 Z" fill="url(#clouds-scene-hill-near)" />
</svg>`;

function build_cloud(spec: Cloud_spec, index: number): HTMLDivElement {
  const cloud = document.createElement("div");
  cloud.className = "clouds-scene__cloud";
  cloud.style.left = `${spec.left_percent}%`;
  cloud.style.top = `${spec.top_percent}%`;
  cloud.style.setProperty("--cloud-scale", String(spec.scale));
  cloud.style.setProperty("--cloud-flip", String(spec.flip));
  cloud.style.setProperty("--breathe-delay", `-${(index * 2.3).toFixed(2)}s`);
  cloud.style.setProperty("--breathe-duration", `${6 + index * 1.6}s`);

  for (const puff_spec of cloud_puffs) {
    const puff = document.createElement("div");
    puff.className = puff_spec.is_shade
      ? "clouds-scene__puff clouds-scene__puff--shade"
      : "clouds-scene__puff";
    puff.style.left = `${puff_spec.left_percent}%`;
    puff.style.top = `${puff_spec.top_percent}%`;
    puff.style.width = `${puff_spec.width_percent}%`;
    cloud.append(puff);
  }

  return cloud;
}

function build_cloud_group(specs: Cloud_spec[]): HTMLDivElement {
  const group = document.createElement("div");
  group.className = "clouds-scene__group";
  specs.forEach((spec, index) => {
    group.append(build_cloud(spec, index));
  });
  return group;
}

function build_cloud_layer(depth_modifier: string, specs: Cloud_spec[]): HTMLDivElement {
  const layer = document.createElement("div");
  layer.className = `clouds-scene__layer clouds-scene__layer--${depth_modifier}`;

  const track = document.createElement("div");
  track.className = "clouds-scene__track";
  track.append(build_cloud_group(specs), build_cloud_group(specs));

  layer.append(track);
  return layer;
}

export function create_clouds_in_the_sky_enhanced(): Active_thinking_visual {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--clouds-in-the-sky-enhanced";

  const sky_clouds = document.createElement("div");
  sky_clouds.className = "clouds-scene__sky-clouds";
  sky_clouds.append(
    build_cloud_layer("far", far_layer_clouds),
    build_cloud_layer("near", near_layer_clouds),
  );
  element.append(sky_clouds);

  const hills_wrapper = document.createElement("div");
  hills_wrapper.innerHTML = hills_markup;
  const hills = hills_wrapper.firstElementChild;
  if (hills) {
    element.append(hills);
  }

  return {
    element,
    start() {
      element.dataset.phase = "drifting";
    },
    run() {
      element.dataset.phase = "drifting";
    },
    finish() {
      element.dataset.phase = "cleared";
    },
    stop() {
      element.remove();
    },
  };
}
