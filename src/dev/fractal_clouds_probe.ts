// Mounts the fractal clouds world alone — no overlay, no gallery, no controls strip — so its
// frame rate can be compared 1:1 against the counter-drift lab page and against the gallery.
// The cloud count comes from the query string: fractal_clouds_probe.html?count=4
import "../styles/theme_tokens.css";
import "../styles/thinking_visuals.css";
import { create_fractal_clouds, default_fractal_clouds_settings } from "../thinking_visuals/visuals/fractal_clouds";

const requested_count = Number(new URLSearchParams(window.location.search).get("count") ?? "4");
const settings = { ...default_fractal_clouds_settings(), target_cloud_count: requested_count };

const host = document.getElementById("probe_host")!;
const readout = document.getElementById("probe_readout")!;

const visual = create_fractal_clouds(settings);
host.append(visual.element);
visual.start();

const sample_frame_count = 10;
let frames_since_sample = 0;
let sample_start_time = performance.now();

function sample(now: number): void {
  frames_since_sample += 1;
  if (frames_since_sample >= sample_frame_count) {
    const elapsed_seconds = (now - sample_start_time) / 1000;
    const fps = (frames_since_sample / elapsed_seconds).toFixed(1);
    const step_milliseconds = visual.read_step_milliseconds().toFixed(1);
    readout.textContent = `count ${requested_count} · FPS ${fps} · step ${step_milliseconds} ms`;
    frames_since_sample = 0;
    sample_start_time = now;
  }
  requestAnimationFrame(sample);
}
requestAnimationFrame(sample);
