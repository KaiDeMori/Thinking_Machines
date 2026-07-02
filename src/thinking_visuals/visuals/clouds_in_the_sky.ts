import type { Active_thinking_visual } from "../thinking_visual";

const cloud_count = 5;

export function create_clouds_in_the_sky(): Active_thinking_visual {
  const element = document.createElement("div");
  element.className = "thinking-visual thinking-visual--clouds-in-the-sky";

  for (let cloud_index = 0; cloud_index < cloud_count; cloud_index += 1) {
    const cloud = document.createElement("div");
    cloud.className = "thinking-visual-cloud";
    element.append(cloud);
  }

  return {
    element,
    start() {
      element.dataset.phase = "drifting";
    },
    run() {
    },
    finish() {
      element.dataset.phase = "cleared";
    },
    stop() {
      element.remove();
    },
  };
}
