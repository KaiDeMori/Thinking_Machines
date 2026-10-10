import "fake-indexeddb/auto";
import { create_clouds_in_the_sky } from "@src/thinking_visuals/visuals/clouds_in_the_sky";
import { create_fractal_clouds } from "@src/thinking_visuals/visuals/fractal_clouds";
import { create_fractal_clouds_WebGL } from "@src/thinking_visuals/visuals/fractal_clouds_WebGL";
import type { Active_thinking_visual } from "@src/thinking_visuals/thinking_visual";

function manual_frames() {
  const pending = new Map<number, FrameRequestCallback>();
  let next_handle = 1;
  let clock = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    const handle = next_handle;
    next_handle += 1;
    pending.set(handle, callback);
    return handle;
  });
  vi.stubGlobal("cancelAnimationFrame", (handle: number) => {
    pending.delete(handle);
  });
  return {
    pending_count: () => pending.size,
    run_frame() {
      clock += 40;
      const callbacks = Array.from(pending.values());
      pending.clear();
      for (const callback of callbacks) callback(clock);
    },
  };
}

function describe_visual(name: string, create: () => Active_thinking_visual): Record<string, unknown> {
  const frames = manual_frames();
  const facts: Record<string, unknown> = { name };
  const visual = create();
  document.body.append(visual.element);
  facts.pending_at_create = frames.pending_count();
  visual.start();
  facts.pending_at_start = frames.pending_count();
  for (let index = 0; index < 5; index += 1) frames.run_frame();
  facts.pending_after_5_frames = frames.pending_count();
  visual.finish();
  for (let index = 0; index < 5; index += 1) frames.run_frame();
  facts.pending_after_finish_and_5_frames = frames.pending_count();
  visual.dispose();
  facts.pending_right_after_dispose = frames.pending_count();
  for (let index = 0; index < 5; index += 1) frames.run_frame();
  facts.pending_after_dispose_and_5_frames = frames.pending_count();
  vi.unstubAllGlobals();
  return facts;
}

test("environment probe", () => {
  const results = [
    describe_visual("clouds", () => create_clouds_in_the_sky()),
    describe_visual("fractal", () => create_fractal_clouds()),
    describe_visual("webgl", () => create_fractal_clouds_WebGL()),
  ];
  expect(JSON.stringify(results)).toBe("print");
});
