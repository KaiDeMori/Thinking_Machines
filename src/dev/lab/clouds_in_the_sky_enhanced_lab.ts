import "../../styles/clouds_in_the_sky_enhanced.css";
import { create_clouds_in_the_sky_enhanced } from "../../thinking_visuals/visuals/clouds_in_the_sky_enhanced";
import type { Active_thinking_visual } from "../../thinking_visuals/thinking_visual";
import { create_logger, set_logging_enabled } from "../../diagnostics/otis_log";

set_logging_enabled(true);
const lab_log = create_logger("lab");

const visual_host = document.getElementById("lab_visual_host");
const controls = document.getElementById("lab_controls");

let active_visual: Active_thinking_visual | null = null;

function mount_fresh_visual(): void {
  active_visual?.stop();
  active_visual = create_clouds_in_the_sky_enhanced();
  visual_host?.append(active_visual.element);
}

function add_phase_control(label: string, trigger: () => void): void {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", () => {
    lab_log.log(`${label} clicked`);
    trigger();
  });
  controls?.append(button);
}

add_phase_control("Start", () => active_visual?.start());
add_phase_control("Run", () => active_visual?.run());
add_phase_control("Finish", () => active_visual?.finish());
add_phase_control("Stop", () => active_visual?.stop());
add_phase_control("Reset", () => mount_fresh_visual());

mount_fresh_visual();
