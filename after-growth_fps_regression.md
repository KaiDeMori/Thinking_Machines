# After-growth fps regression

On the test laptop, a small frame-rate impact remains after meadow growth has fully completed, versus the stable 60 fps of the pre-worker state — i.e. before meadow painting moved into a Web Worker (`visuals/meadow_paint_worker.ts`, `visuals/meadow_paint_protocol.ts`) owning the flora canvas via `transferControlToOffscreen`. The dip is not during growth; it persists once the meadow has reached its Completed Scene and nothing is changing anymore.

By construction this can only affect the three cloud worlds (`clouds_in_the_sky`, `fractal_clouds`, `fractal_clouds_WebGL`), since they are the only worlds grounded by the shared meadow — `animated_typography` and `away` carry no meadow at all. Not separately verified per world.

The 🥵 performance-hint sampler (`performance_hint.ts`) is ruled out as the cause — it is constant-time and allocation-free. Next diagnostic step: an A/B with the hint gated off entirely. If the impact persists past that, the remaining suspect is the OffscreenCanvas compositing path itself.

Related components: `visuals/meadow_paint_worker.ts`, `visuals/meadow_paint_protocol.ts`, `visuals/capped_frame_loop.ts`, `performance_hint.ts`, `fps_counter.ts`.
