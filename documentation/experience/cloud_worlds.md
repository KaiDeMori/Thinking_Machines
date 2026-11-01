# Cloud worlds

The decisions the cloud worlds share.
What the person meets is in `documentation/experience/thinking_visuals.md`.

## Settings and pace

A world's settings are one flat object, its sky half plus the meadow half: look and motion only, no identity and no pace.
A custom style stores that object as it is, so adding or removing a field is a single change.

Pace, the ramp-up, ramp-down and growth timing, is module constants.
So no custom style can change how a world breathes.

## Tuning

While a settings panel is open, the world holds, and every control applies live to the held scene.

## Emblems

A custom style's emblem is painted from its settings and a seed, not taken from the live scene: recognition over fidelity.

## The shadow boundary

Each cloud world renders inside its own shadow root, and its stylesheets reference no theme tokens.
Themes are app-only and reach no world.

## Without WebGL

The WebGL world keeps its shelf button on a machine without WebGL.
There it shows the sky and the meadow, with a notice saying why the clouds are missing.
