# 3D environment standard

Goal: someone in front of a plain wall believes they are looking through it. Every rule below serves that, not the code.

`source/03_environments.js` holds the toolkit (`TOOLKIT_3D`) and the scenes. Each scene is joined to the toolkit into one complete text, so what you see in the Code tab stands alone.

## What makes the wall open
1. **The wall is the window.** z = 0 is the real wall. `eyeRay()` runs from the viewer's eye through the actual point on the wall, so the drawing matches what a real hole would show from there.
   **Scale sets where people stand:** Scale = 1.2 × picture height ÷ viewing distance. A picture 5 ft tall seen from 6 ft is 1.0; from 10 ft it is 0.6. More than that exaggerates the depth, which can look good too.
2. **The opening is smaller than the surface.** The rest is real wall with a little spilled light that fades to pure black, so no projected rectangle gives it away.
3. **Show the thickness.** Plaster edge, then concrete, then steel. Room light from the upper left lands on the lower and right faces and is cut off by the opening itself. This is the strongest cue in the picture.
4. **The eye drifts a little** (0.1 wall heights at most). Near and far slide against each other while the edge stays fixed to the wall.
5. **Give the eye a ruler.** A waist-high rail or a row of small lamps says how big everything else is.
6. **Separate by value:** warm bright front, mid blue middle, dark hazy back, one glowing thing deep inside. Things near the edge should be cut by the opening.
7. **Black is only the wall's own colour.** Under a quarter of the picture below 8/255, under 2% burnt to white at full volume.

## Toolkit
| Need | Use |
|---|---|
| Shapes | `box2` `box3` `cut2` (corners cut off) `rod` `hoop` `gear` |
| Join, repeat | `near` `smin` `every` (line) `spokes` (circle) |
| Gears | `gear()` with the same `2r/n` on both, `mesh()` for the partner's angle |
| Camera | `wallPoint` `wallHalf` `eyeRay` |
| Surface | `march` (64 steps, stops at a fraction of a pixel, gathers glow, notes edges) `normalAt` `occlusion` (3 samples) `shadow` |
| Air and colour | `haze` (no extra steps) `lin` `film` (filmic curve and the one gamma step) |

Your scene supplies `vec2 map(vec3 p)`: distance and material number. It may write `gGlow` with the distance to the nearest lamp.

## Rules that keep it fast
- One march per pixel. The second layer shades only where a ray brushed an edge.
- Give every group a cheap stand-in distance and return early while the ray is far. In the vault this cut a fifth of the cost. The stand-in must never be **longer** than the true distance, also at full bass.
- `noise` and `fbm` belong in shading, never in `map()`.
- Compute sines for moving parts once in `setup()`, not per step.
- Start helper loops at `zero()`, so the compiler does not copy `map()` four times.
- Use symmetry: fold space and evaluate one copy.

## Sound
Bass moves big masses, mid adds turn, high makes sparks and glints, beat is the impact, level lifts the room, the spectrum gets parts of its own. Clamp each to 1.5 first, add bounded offsets, and give every moving part an idle motion for silence.

## Traps already hit
- `exp()` of a large positive number becomes infinite and turns the scene black. Clamp the input.
- A ray that runs out of steps must fade to haze. Shading it draws glassy blobs between gear teeth.
- At a silhouette the normal can face away and flash white. Turn it back towards the eye.
- Texture must be fixed to the moving part (`onPart`), or it swims.
