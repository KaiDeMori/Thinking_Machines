import type { Active_thinking_visual } from "../thinking_visual";

interface Puff_spec {
  left_percent: number;
  top_percent: number;
  width_percent: number;
  is_shade?: boolean;
}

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

const base_cloud_width = 210;
const base_cloud_height = 84;
const sky_top_fraction = 0.06;
const sky_bottom_fraction = 0.4;
const fade_in_seconds = 3;
const fade_out_seconds = 6;
const grace_pixels = 280;
const max_frame_seconds = 0.05;

type Spawn_mode = "edge" | "anywhere" | "initial";

interface Cloud {
  element: HTMLDivElement;
  center_x: number;
  base_center_y: number;
  half_width: number;
  half_height: number;
  flip: 1 | -1;
  drift_speed: number;
  base_alpha: number;
  age_seconds: number;
  lifespan_seconds: number;
  bob_amplitude: number;
  bob_angular_speed: number;
  bob_phase: number;
}

function create_rng(seed: number): () => number {
  let state = seed >>> 0;
  return function next(): number {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function random_between(rng: () => number, minimum: number, maximum: number): number {
  return minimum + (maximum - minimum) * rng();
}

function build_cloud_element(scale: number): HTMLDivElement {
  const cloud = document.createElement("div");
  cloud.className = "clouds-scene__cloud";
  cloud.style.setProperty("--cloud-scale", String(scale));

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

function create_cloud(rng: () => number, view_width: number, view_height: number): Cloud {
  const depth = rng();
  const scale = (0.55 + depth * 0.9) * random_between(rng, 0.9, 1.1);
  const drift_speed = (7 + depth * 18) * random_between(rng, 0.85, 1.15);
  const base_alpha = 0.5 + depth * 0.45;
  const vertical_fraction =
    sky_top_fraction + depth * (sky_bottom_fraction - sky_top_fraction) + random_between(rng, -0.03, 0.03);
  const half_width = (base_cloud_width * scale) / 2;
  const half_height = (base_cloud_height * scale) / 2;
  const flip: 1 | -1 = rng() < 0.5 ? -1 : 1;

  return {
    element: build_cloud_element(scale),
    center_x: view_width + half_width + grace_pixels,
    base_center_y: view_height * vertical_fraction,
    half_width,
    half_height,
    flip,
    drift_speed,
    base_alpha,
    age_seconds: 0,
    lifespan_seconds: random_between(rng, 40, 150),
    bob_amplitude: random_between(rng, 4, 14),
    bob_angular_speed: random_between(rng, 0.08, 0.22),
    bob_phase: rng() * Math.PI * 2,
  };
}

function cloud_alpha(cloud: Cloud): number {
  const fade_in = Math.min(cloud.age_seconds / fade_in_seconds, 1);
  const remaining = cloud.lifespan_seconds - cloud.age_seconds;
  const fade_out = Math.min(remaining / fade_out_seconds, 1);
  return cloud.base_alpha * Math.max(0, Math.min(fade_in, fade_out));
}

interface Cloud_simulation {
  start(): void;
  stop(): void;
}

function create_cloud_simulation(container: HTMLElement, seed: number): Cloud_simulation {
  const rng = create_rng(seed);
  let clouds: Cloud[] = [];
  let view_width = 0;
  let view_height = 0;
  let running = false;
  let initialized = false;
  let frame_handle = 0;
  let previous_time = 0;
  let has_previous_time = false;

  function target_count(): number {
    return Math.min(11, Math.max(4, Math.round(view_width / 300)));
  }

  function spawn_cloud(mode: Spawn_mode): Cloud {
    const cloud = create_cloud(rng, view_width, view_height);
    if (mode === "anywhere") {
      cloud.center_x = random_between(rng, cloud.half_width, view_width - cloud.half_width);
    } else if (mode === "initial") {
      cloud.center_x = random_between(rng, -cloud.half_width, view_width + cloud.half_width);
      cloud.age_seconds = random_between(rng, 0, cloud.lifespan_seconds * 0.55);
    }
    container.append(cloud.element);
    return cloud;
  }

  function initialize(): void {
    const count = target_count();
    for (let index = 0; index < count; index += 1) {
      clouds.push(spawn_cloud("initial"));
    }
    initialized = true;
  }

  function update(delta_seconds: number): void {
    const survivors: Cloud[] = [];
    for (const cloud of clouds) {
      cloud.age_seconds += delta_seconds;
      cloud.center_x -= cloud.drift_speed * delta_seconds;

      const bob = cloud.bob_amplitude * Math.sin(cloud.age_seconds * cloud.bob_angular_speed + cloud.bob_phase);
      const left = cloud.center_x - cloud.half_width;
      const top = cloud.base_center_y + bob - cloud.half_height;
      cloud.element.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0) scaleX(${cloud.flip})`;
      cloud.element.style.opacity = cloud_alpha(cloud).toFixed(3);

      const drifted_off = cloud.center_x < -cloud.half_width - grace_pixels;
      const expired = cloud.age_seconds >= cloud.lifespan_seconds;
      if (drifted_off || expired) {
        cloud.element.remove();
      } else {
        survivors.push(cloud);
      }
    }
    clouds = survivors;

    while (clouds.length < target_count()) {
      clouds.push(spawn_cloud(rng() < 0.5 ? "anywhere" : "edge"));
    }
  }

  function render_frame(now: number): void {
    if (!running) {
      return;
    }
    if (view_width > 0 && view_height > 0) {
      if (!initialized) {
        initialize();
      }
      const delta_seconds = has_previous_time ? Math.min((now - previous_time) / 1000, max_frame_seconds) : 0;
      update(delta_seconds);
    }
    previous_time = now;
    has_previous_time = true;
    frame_handle = requestAnimationFrame(render_frame);
  }

  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      view_width = entry.contentRect.width;
      view_height = entry.contentRect.height;
    }
  });
  observer.observe(container);

  return {
    start() {
      if (running) {
        return;
      }
      running = true;
      has_previous_time = false;
      frame_handle = requestAnimationFrame(render_frame);
    },
    stop() {
      running = false;
      if (frame_handle) {
        cancelAnimationFrame(frame_handle);
      }
      observer.disconnect();
      for (const cloud of clouds) {
        cloud.element.remove();
      }
      clouds = [];
    },
  };
}

export function create_clouds_in_the_sky_enhanced(): Active_thinking_visual {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--clouds-in-the-sky-enhanced";

  const seed = Math.floor(Math.random() * 0xffffffff);
  element.dataset.sceneSeed = String(seed);

  const sky_clouds = document.createElement("div");
  sky_clouds.className = "clouds-scene__sky-clouds";
  element.append(sky_clouds);

  const hills_wrapper = document.createElement("div");
  hills_wrapper.innerHTML = hills_markup;
  const hills = hills_wrapper.firstElementChild;
  if (hills) {
    element.append(hills);
  }

  const simulation = create_cloud_simulation(sky_clouds, seed);
  simulation.start();

  return {
    element,
    start() {
      element.dataset.phase = "drifting";
      simulation.start();
    },
    run() {
      element.dataset.phase = "drifting";
      simulation.start();
    },
    finish() {
      element.dataset.phase = "cleared";
    },
    stop() {
      simulation.stop();
      element.remove();
    },
  };
}
