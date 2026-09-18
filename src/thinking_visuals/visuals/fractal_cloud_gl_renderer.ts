import { generate_varied_puffs, type Cloud_core } from "./fractal_cloud_population_engine";
import { random_between, type Rng } from "./seeded_random";

const SVG_NS = "http://www.w3.org/2000/svg";

// Power-of-two so the noise texture can wrap horizontally (`REPEAT` needs POT in WebGL 1); one texel maps to one device pixel, and the baked field repeats every this-many device pixels of phase drift.
export const noise_texture_size = 2048;

const churn_frequency_min = 0.4;
const churn_frequency_max = 1.1;

export interface Gl_circle {
  /** CSS px, centred on the cloud — converted to device px only at draw time. */
  local_x: number;
  local_y: number;
  radius: number;
  shade: boolean;
  churn_frequency_x: number;
  churn_frequency_y: number;
  churn_phase_x: number;
  churn_phase_y: number;
}

export interface Gl_cloud extends Cloud_core {
  circles: Gl_circle[];
  /** The bob-adjusted screen y, refreshed each step by `place_gl_cloud` alongside the shared population engine's own mutation of `center_x` — the renderer's draw reads both directly, mirroring the SVG world's own placement split. */
  screen_y: number;
}

/** Converts the shared percentage-based puff layout into GL circle geometry, centred on the cloud so the renderer can draw at `cloud.center_x/screen_y + local offset` directly — unlike the SVG adapter's top-left-relative circles inside a translated group. Every random draw comes from `shape_rng`, matching the population engine's adapter contract. */
export function build_gl_cloud(core: Cloud_core, shape_rng: Rng): Gl_cloud {
  const width = core.half_width * 2;
  const height = core.half_height * 2;
  const puffs = generate_varied_puffs(shape_rng);
  const circles: Gl_circle[] = puffs.map((puff_spec) => ({
    local_x: (puff_spec.left_percent / 100) * width - width / 2,
    local_y: (puff_spec.top_percent / 100) * height - height / 2,
    radius: (puff_spec.width_percent / 200) * width,
    shade: Boolean(puff_spec.is_shade),
    churn_frequency_x: random_between(shape_rng, churn_frequency_min, churn_frequency_max),
    churn_frequency_y: random_between(shape_rng, churn_frequency_min, churn_frequency_max),
    churn_phase_x: random_between(shape_rng, 0, Math.PI * 2),
    churn_phase_y: random_between(shape_rng, 0, Math.PI * 2),
  }));
  return { ...core, circles, screen_y: core.base_center_y };
}

export function place_gl_cloud(cloud: Gl_cloud): void {
  const bob = cloud.bob_amplitude * Math.sin(cloud.age_seconds * cloud.bob_angular_speed + cloud.bob_phase);
  cloud.screen_y = cloud.base_center_y + bob;
}

export interface Fractal_gl_renderer_settings {
  base_frequency_x: number;
  base_frequency_y: number;
  noise_seed: number;
  noise_octaves: number;
  displacement_scale: number;
  blur_std_deviation: number;
  churn_pixels: number;
}

/** Whether the renderer can draw: `unavailable` when the browser offers no usable WebGL context at creation, `lost` when the browser withdraws the context later. */
export type Gl_context_state = "ready" | "unavailable" | "lost";

export interface Fractal_cloud_gl_renderer {
  resize(view_width: number, view_height: number, device_pixel_ratio: number): void;
  /** Draws one frame: the sharp-circle pass, one blur composite, the cloud-texture upload, and the full-screen displacement quad. A no-op whenever WebGL is unavailable (no context, or a bake still in flight) so the caller never needs to check readiness itself. `phase_pixels` is the wind's screen phase in device px — the caller owns its advance and wrap, mirroring the SVG world's own `noise_screen_x`. */
  draw(clouds: readonly Gl_cloud[], phase_pixels: number, settings: Fractal_gl_renderer_settings): void;
  dispose(): void;
}

const vertex_source = "attribute vec2 a_position;" + "void main(){ gl_Position = vec4(a_position, 0.0, 1.0); }";

// Straight-alpha cloud output only — no baked sky, unlike the proving trial. The shipped world keeps the sky as the existing CSS gradient and the canvas transparent, so the CSS shows through the gaps; `premultipliedAlpha: false` on the context keeps that composite correct.
const fragment_source =
  "precision highp float;" +
  "uniform sampler2D u_clouds;" +
  "uniform sampler2D u_noise;" +
  "uniform vec2 u_resolution;" +
  "uniform float u_noise_tile;" +
  "uniform float u_phase;" +
  "uniform float u_scale;" +
  "void main(){" +
  "  vec2 px = vec2(gl_FragCoord.x, u_resolution.y - gl_FragCoord.y);" +
  "  vec2 n = texture2D(u_noise, vec2((px.x - u_phase) / u_noise_tile, px.y / u_noise_tile)).rg;" +
  "  vec2 offset = (n - 0.5) * u_scale;" +
  "  gl_FragColor = texture2D(u_clouds, (px + offset) / u_resolution);" +
  "}";

/** `on_context_state_change` reports the one fact the caller cannot see from outside: whether the context request succeeded, and later whether the browser withdrew it. The context request itself is the test — no separate probe exists. */
export function create_fractal_cloud_gl_renderer(
  canvas: HTMLCanvasElement,
  on_context_state_change: (state: Gl_context_state) => void = () => {},
): Fractal_cloud_gl_renderer {
  let gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false }) as WebGLRenderingContext | null;

  const source_canvas = document.createElement("canvas");
  const source_context = source_canvas.getContext("2d");
  const sharp_canvas = document.createElement("canvas");
  const sharp_context = sharp_canvas.getContext("2d");

  let device_pixel_ratio = 1;
  let device_width = 0;
  let device_height = 0;

  let program: WebGLProgram | null = null;
  let quad_buffer: WebGLBuffer | null = null;
  let cloud_texture: WebGLTexture | null = null;
  let noise_texture: WebGLTexture | null = null;
  let baked_key = "";
  let bake_generation = 0;

  let uniform_resolution: WebGLUniformLocation | null = null;
  let uniform_noise_tile: WebGLUniformLocation | null = null;
  let uniform_phase: WebGLUniformLocation | null = null;
  let uniform_scale: WebGLUniformLocation | null = null;
  let uniform_clouds: WebGLUniformLocation | null = null;
  let uniform_noise: WebGLUniformLocation | null = null;

  function compile_shader(context: WebGLRenderingContext, type: number, source: string): WebGLShader {
    const shader = context.createShader(type)!;
    context.shaderSource(shader, source);
    context.compileShader(shader);
    if (!context.getShaderParameter(shader, context.COMPILE_STATUS)) {
      const log = context.getShaderInfoLog(shader) ?? "shader compile failed";
      context.deleteShader(shader);
      throw new Error(log);
    }
    return shader;
  }

  function build_program(context: WebGLRenderingContext): void {
    const built = context.createProgram()!;
    context.attachShader(built, compile_shader(context, context.VERTEX_SHADER, vertex_source));
    context.attachShader(built, compile_shader(context, context.FRAGMENT_SHADER, fragment_source));
    context.linkProgram(built);
    if (!context.getProgramParameter(built, context.LINK_STATUS)) {
      throw new Error(context.getProgramInfoLog(built) ?? "program link failed");
    }
    context.useProgram(built);

    quad_buffer = context.createBuffer();
    context.bindBuffer(context.ARRAY_BUFFER, quad_buffer);
    context.bufferData(context.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), context.STATIC_DRAW);
    const position_location = context.getAttribLocation(built, "a_position");
    context.enableVertexAttribArray(position_location);
    context.vertexAttribPointer(position_location, 2, context.FLOAT, false, 0, 0);

    uniform_resolution = context.getUniformLocation(built, "u_resolution");
    uniform_noise_tile = context.getUniformLocation(built, "u_noise_tile");
    uniform_phase = context.getUniformLocation(built, "u_phase");
    uniform_scale = context.getUniformLocation(built, "u_scale");
    uniform_clouds = context.getUniformLocation(built, "u_clouds");
    uniform_noise = context.getUniformLocation(built, "u_noise");
    program = built;
  }

  function create_wrapped_texture(context: WebGLRenderingContext, wrap_s: number, wrap_t: number): WebGLTexture {
    const texture = context.createTexture()!;
    context.bindTexture(context.TEXTURE_2D, texture);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, wrap_s);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, wrap_t);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MAG_FILTER, context.LINEAR);
    return texture;
  }

  /** Rasterises the exact shipped `feTurbulence` field, once, through the platform filter, into a power-of-two texture — never regenerated except when a bake knob changes; only its translation animates, through the phase uniform. */
  function bake_noise(settings: Fractal_gl_renderer_settings, dpr: number): Promise<WebGLTexture> {
    const base_frequency_x = settings.base_frequency_x / dpr;
    const base_frequency_y = settings.base_frequency_y / dpr;
    const svg_markup =
      `<svg xmlns="${SVG_NS}" width="${noise_texture_size}" height="${noise_texture_size}">` +
      `<filter id="n" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
      `<feTurbulence type="fractalNoise" baseFrequency="${base_frequency_x} ${base_frequency_y}" numOctaves="${settings.noise_octaves}" seed="${settings.noise_seed}" stitchTiles="stitch"/>` +
      `</filter>` +
      `<rect width="100%" height="100%" filter="url(#n)"/>` +
      `</svg>`;
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        const bake_canvas = document.createElement("canvas");
        bake_canvas.width = noise_texture_size;
        bake_canvas.height = noise_texture_size;
        const bake_context = bake_canvas.getContext("2d");
        if (!gl || !bake_context) {
          reject(new Error("noise bake context unavailable"));
          return;
        }
        bake_context.drawImage(image, 0, 0);
        const texture = create_wrapped_texture(gl, gl.REPEAT, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bake_canvas);
        resolve(texture);
      };
      image.onerror = () => reject(new Error("noise bake image load failed"));
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg_markup)}`;
    });
  }

  function bake_key_for(settings: Fractal_gl_renderer_settings, dpr: number): string {
    return `${settings.base_frequency_x}|${settings.base_frequency_y}|${settings.noise_seed}|${settings.noise_octaves}|${dpr}`;
  }

  /** Kicks off a re-bake exactly when a bake knob (or the device pixel ratio) actually changed, guarded against a settings change landing mid-bake: a stale resolution (superseded by a newer request before it lands) is discarded instead of overwriting a newer bake. */
  function ensure_baked(settings: Fractal_gl_renderer_settings): void {
    const key = bake_key_for(settings, device_pixel_ratio);
    if (key === baked_key) return;
    baked_key = key;
    const generation = ++bake_generation;
    void bake_noise(settings, device_pixel_ratio).then(
      (texture) => {
        if (generation !== bake_generation || !gl) {
          gl?.deleteTexture(texture);
          return;
        }
        if (noise_texture) gl.deleteTexture(noise_texture);
        noise_texture = texture;
      },
      () => {
        // A failed bake leaves the previous texture (or none) in place; the next settings change or resize tries again.
      },
    );
  }

  function render_source(clouds: readonly Gl_cloud[], settings: Fractal_gl_renderer_settings): void {
    if (!source_context || !sharp_context) return;
    sharp_context.setTransform(1, 0, 0, 1, 0, 0);
    sharp_context.clearRect(0, 0, device_width, device_height);
    // Churn runs on real wall-clock time, not the simulation's own delta, so it keeps shimmering through an author-mode hold — matching the SVG world's CSS-driven churn, which is likewise independent of the JS simulation clock.
    const now_seconds = performance.now() / 1000;
    const churn_amplitude_device = settings.churn_pixels * device_pixel_ratio;
    for (const cloud of clouds) {
      for (const circle of cloud.circles) {
        let x = (cloud.center_x + circle.local_x) * device_pixel_ratio;
        let y = (cloud.screen_y + circle.local_y) * device_pixel_ratio;
        if (settings.churn_pixels > 0) {
          x += churn_amplitude_device * Math.sin(circle.churn_frequency_x * now_seconds + circle.churn_phase_x);
          y += churn_amplitude_device * Math.sin(circle.churn_frequency_y * now_seconds + circle.churn_phase_y);
        }
        sharp_context.fillStyle = circle.shade ? "rgba(190, 208, 226, 0.5)" : "#ffffff";
        sharp_context.beginPath();
        sharp_context.arc(x, y, circle.radius * device_pixel_ratio, 0, Math.PI * 2);
        sharp_context.fill();
      }
    }
    source_context.setTransform(1, 0, 0, 1, 0, 0);
    source_context.clearRect(0, 0, device_width, device_height);
    source_context.filter = settings.blur_std_deviation > 0 ? `blur(${(settings.blur_std_deviation * device_pixel_ratio).toFixed(2)}px)` : "none";
    source_context.drawImage(sharp_canvas, 0, 0);
    source_context.filter = "none";
  }

  if (gl) {
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      gl = null;
      on_context_state_change("lost");
    });
    // A context that cannot compile the shaders is as unusable as no context at all.
    try {
      build_program(gl);
    } catch {
      gl = null;
    }
  }
  on_context_state_change(gl ? "ready" : "unavailable");

  return {
    resize(view_width, view_height, next_device_pixel_ratio) {
      device_pixel_ratio = next_device_pixel_ratio;
      device_width = Math.round(view_width * device_pixel_ratio);
      device_height = Math.round(view_height * device_pixel_ratio);
      canvas.style.width = `${view_width}px`;
      canvas.style.height = `${view_height}px`;
      if (canvas.width !== device_width) canvas.width = device_width;
      if (canvas.height !== device_height) canvas.height = device_height;
      if (source_canvas.width !== device_width) source_canvas.width = device_width;
      if (source_canvas.height !== device_height) source_canvas.height = device_height;
      if (sharp_canvas.width !== device_width) sharp_canvas.width = device_width;
      if (sharp_canvas.height !== device_height) sharp_canvas.height = device_height;
      gl?.viewport(0, 0, device_width, device_height);
    },
    draw(clouds, phase_pixels, settings) {
      if (!gl || !program || device_width <= 0 || device_height <= 0) return;
      ensure_baked(settings);
      if (!noise_texture) return;

      render_source(clouds, settings);

      gl.activeTexture(gl.TEXTURE0);
      cloud_texture ??= create_wrapped_texture(gl, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D, cloud_texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source_canvas);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, noise_texture);

      gl.useProgram(program);
      gl.uniform2f(uniform_resolution, device_width, device_height);
      gl.uniform1f(uniform_noise_tile, noise_texture_size);
      gl.uniform1f(uniform_phase, phase_pixels);
      gl.uniform1f(uniform_scale, settings.displacement_scale * device_pixel_ratio);
      gl.uniform1i(uniform_clouds, 0);
      gl.uniform1i(uniform_noise, 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      if (!gl) return;
      if (program) gl.deleteProgram(program);
      if (quad_buffer) gl.deleteBuffer(quad_buffer);
      if (cloud_texture) gl.deleteTexture(cloud_texture);
      if (noise_texture) gl.deleteTexture(noise_texture);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
