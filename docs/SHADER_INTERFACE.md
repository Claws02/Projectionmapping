# Shader interface, as the code really works

Read from the source on December 30, 2026, and checked by `tests/t8.js`. If this page and the code disagree, the code wins.

## What you write
```glsl
vec3 design(vec2 uv) { ... return color; }
```
- `uv` runs from **0,0 at the top left** to 1,1 at the bottom right of the surface. For a scene with up and down, flip it: `y = 0.5 - uv.y`.
- Return a **display colour** from 0 to 1. The host adds no gamma of its own, so a lit scene must convert from linear light once, at the end.
- Your own functions go above `design()`. GLSL has no functions inside functions.

## What the host adds (`source/03_designs.js`, `PRELUDE` and `DESIGN_MAIN`)
`#version 300 es`, high precision, the inputs and output, every uniform, the helpers, then `main()`. Do not declare any of them again.

| Uniform | Meaning | Range |
|---|---|---|
| `u_time` | seconds, already multiplied by the Speed slider | grows; a reload folds it back under 1000 |
| `u_scale` | Scale slider | 0.2 to 4 |
| `u_aspect` | width ÷ height of the surface as it lands on the wall | 0.05 to 20 |
| `u_color` `u_color2` `u_color3` | the three colour pickers, gamma-encoded | 0 to 1 |
| `u_bass` `u_mid` `u_high` `u_beat` | sound now × Audio reactivity | 0 to 1.5, up to 4.5 with the slider at 300% |
| `u_level` | mean of bass, mid and high | same |
| `u_spectrum[32]` | 32 bands from 40 Hz to 10 kHz | 0 to 1.2 |

Also declared, but the host's own business: `u_speed` (always 1), `u_opacity`, `u_cal`, `u_invH`, `u_isMesh`. There are no textures in a design.

Helpers: `sq` `hash` `hash2` `noise` `fbm` (4 octaves) `rot` `centered` (already multiplied by `u_aspect`) `pal` `band`.
`v * rot(a)` turns a point one way and `rot(a) * v` the other.

## How it gets to the wall
1. `Renderer.program()` joins PRELUDE + your code + DESIGN_MAIN, compiles it and caches it by its text. Line numbers in errors are your own lines.
2. `drawQuad()` sets the uniforms and draws the surface once. The corner warp (`u_invH`) or the curved mesh (`v_uv`) turns the pixel into `uv` before `design()` runs, so **never warp, mask or calibrate inside a design**.
3. The projector window compiles one design a frame at start, so scene changes do not stall. The gallery now waits for a design that is still compiling instead of freezing.
4. The Code tab compiles 0.3 s after you stop typing. If it fails, the last working version stays on the wall.
5. A saved project keeps at most 60,000 characters of a custom shader.

## Limits that shape a design
- **No memory.** A shader sees this instant's sound only. It cannot add sound up, so sound may push a gear by a bounded angle but must not multiply its speed: `u_time * (1.0 + u_bass)` would jump by minutes.
- **Two windows.** The studio and the projector both draw everything, and a scene fade draws both scenes. Budget for it.
- **No edge smoothing inside a design.** The browser smooths the outline of the surface only.
- **The frame-rate guard** drops the picture to 75%, then 50% detail after three slow seconds (under 54 FPS), each window by itself.
- **No derivative or texture call inside a loop that can stop early.** Take `fwidth` once, at the top of `design()`.
