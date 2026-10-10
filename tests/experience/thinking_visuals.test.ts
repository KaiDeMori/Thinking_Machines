import world_panels_css_raw from "@src/styles/world_panels.css?raw";
import world_panels_css_inline from "@src/styles/world_panels.css?inline";

describe("experiment", () => {
  test("css raw", async () => {
    const shelf = await import("@src/thinking_visuals/thinking_visual_shelf");
    const buttons = shelf.shipped_buttons_for_world({ world_id: "clouds_in_the_sky", hint_icon: "x", display_name: "y", create: () => { throw new Error("n/a"); } });
    const facts = {
      raw_length: world_panels_css_raw.length,
      raw_head: world_panels_css_raw.slice(0, 40),
      inline_length: world_panels_css_inline.length,
      image_urls: buttons.map((button) => button.image_url),
      typeof_worker: typeof Worker,
      typeof_structured_clone: typeof structuredClone,
      perf: performance.now(),
      raf: typeof requestAnimationFrame,
      mode: import.meta.env.MODE,
    };
    expect(JSON.stringify(facts, null, 1)).toBe("");
  });
});
