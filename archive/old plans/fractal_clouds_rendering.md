# Fractal clouds — distortion rendering

The rendering path for the `fractal_clouds` world's scene-wide fractal distortion. The shipped world (`visuals/fractal_clouds.ts`) drives the distortion with an SVG `feDisplacementMap`; this doc records the move to a WebGL displacement pass and the findings behind it. Ground truth for the approach and values is `src/dev/lab/stutter_trials/webgl_displacement_trial.html`.

## The effect (unchanged)

What the world renders, in its own terms:

- Background: a fixed blue-sky gradient.
- Each cloud: a set of circles.
- churn — the circles displace within a cloud, wall-clock-driven (`churn_pixels`).
- drift — each whole cloud translates right→left at `drift_pixels_per_second × speed_factor`, with a per-cloud `speed_factor` of 0.6–1.4, so clouds separate over time.
- noise drift — one whole-sky fractal field translates left→right at `noise_drift_pixels_per_second`, opposite the clouds.

The distortion field is static: fixed `seed` and `baseFrequency`, high `numOctaves` (9 tuned), and `displacement_scale` sets the spread. It is never regenerated — only translated. Because every cloud spawns and churns differently, one static field never visibly repeats. The move changes only how the distortion is rendered and translated; the effect and its settings stay as they are.

## Why the render path changes

The distortion must translate at calm speed — a few pixels per second — and stay smooth, because calmness is the whole point. An SVG filter cannot do that: `feDisplacementMap` re-rasterises each frame into a backing buffer whose region origin snaps to a whole device pixel, so the noise phase quantises to whole device pixels. At low drift the crossings are seconds apart, so the field freezes and then jumps — the visible stutter. This is structural to SVG filters: the phase can only enter through a device-snapped rasterisation. Both the SVG-filter route and a CPU-JS displacement route were ruled out on that basis in the trials, so the sub-pixel phase has to live somewhere the device grid does not bind it. That place is a shader.

## The approach: WebGL displacement

One full-screen fragment shader over a quad. Per pixel: sample the noise for an offset vector, gather the cloud source at the displaced position, composite over the sky.

- Phase is a `float` uniform; the noise texture is sampled bilinearly (`LINEAR`) and wraps with `REPEAT`. Sub-pixel by construction — smooth at any drift, with no grid to snap to, at full device resolution so the crisp edges are kept. The stutter is gone by construction.
- Baked noise. The exact `feTurbulence` field is rasterised once, through the platform filter, into a power-of-two texture (`REPEAT` + `LINEAR`) and never regenerated. This keeps the tuned look and makes the field free to sample; only its translation animates, through the phase uniform. (`REPEAT` needs a power-of-two texture in WebGL 1.)
- Cloud source. The circles are drawn to a 2D canvas — reusing the world's existing cloud, churn, drift, and spawn code — and uploaded as a texture each frame; the shader samples it at `uv + offset`. The blur is one full-canvas pass per frame (draw the circles sharp, then a single blurred composite), not one pass per circle.
- Sky. Drawn in the shader as the gradient, so the world is a single opaque canvas with no compositing to manage; alternatively a transparent canvas over the CSS sky. Either way it is one self-contained layer.

## Findings

Measured in the trial on Intel UHD integrated graphics.

- Displacement is effectively free. It is a per-pixel, full-screen pass, so its cost is fixed by resolution and independent of cloud count — frame time stays flat as clouds increase.
- The cost was the blur, now solved. With the blur applied per circle fill, frame time scaled with cloud count (about 14 ms per cloud). Blurring once per frame flattens it: 8 clouds hold the display's refresh cap (75 fps).
- Blur radius is free. Frame time is flat across `blur σ` from 0 to 20, so the blur is chosen on looks alone.
- Ample budget. The final effect is subtle and slow, so roughly 15 fps is enough; the measured frame times sit far under that ceiling, leaving large headroom.
- No GPU is not a blocker. Software WebGL (SwiftShader) is SIMD, and this shader does less per pixel than the 9-octave `feTurbulence` the current SVG filter already runs on the CPU, so it should carry the same load. WebGL may be unavailable on the dev machine itself; trials there run on a machine with a GPU.

## Porting notes

- Reuse the world's cloud model, churn, drift, and spawn as the 2D-canvas source; only the distortion and its translation move to the shader.
- Keep the phase a float, keep the noise a baked, wrapping, bilinear texture, and keep the blur one pass per frame — these three are what remove the stutter and keep the cost flat.
- If a full sky of clouds ever makes the 2D-canvas draw or the per-frame upload the bottleneck, the clouds can move onto the GPU too — soft circles rendered to a texture — removing the canvas and the upload. Not needed at current counts.
