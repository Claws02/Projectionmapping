# 3D environments: checklist

Started December 30, 2026.

## Done
- [x] 1. Read the repository and report how shaders are loaded, compiled and drawn: [SHADER_INTERFACE.md](SHADER_INTERFACE.md)
- [x] 2. Verify the shader contract: all 12 uniforms and 9 helpers exist; `uv` starts at the top left
- [x] 3. Reusable 3D toolkit and standard: [3D_STANDARD.md](3D_STANDARD.md)
- [x] 4. Projection rules: opening smaller than the surface, viewer-correct camera, no warp inside the shader
- [x] 5. Sound moves geometry: bolts, core and cage (bass, beat, spectrum), gear push (mid), sparks and glints (high)
- [x] 6. Cybernetic Clockwork Vault
- [x] 7. Validation: 33 checks in `tests/t8.js`, on a real WebGL2 driver without a browser
- [x] 8. Relative cost measured, then cut by a fifth
- [x] 9. Process for more environments: [NEW_ENVIRONMENT.md](NEW_ENVIRONMENT.md)

## Needs the real computer, projector and wall
- [ ] It compiles and runs in Chrome or Edge on the projector's computer
- [ ] 60 FPS in both windows (**System check**, projector window open, vault on the wall)
- [ ] Scale set for where people stand, and Brightness, Gamma and Black set on the wall
- [ ] It fools someone who has not seen it before

## Measured
1024x768, one full surface, drawn by a 4-core processor and no graphics card. Read the ratios, not the times: **this says nothing about FPS on your graphics card.**

| | Time per frame | Against the middle design |
|---|---|---|
| Middle design (Breathing Rings) | 8 ms | 1 |
| Heaviest earlier design (Deep-Sea Aquarium) | 20 ms | 2.5 |
| Vault, first version | 132 ms | about 13 on its own run |
| **Vault, now** | **105 ms** (104 to 127) | **13** |

Old and new drawn in turn on the same machine: 124 ms and 99 ms, a fifth less, with under 2% of pixels visibly different.
A ray takes 16 steps on average. 1.6% of pixels reach the 64-step limit.

**If it runs under 60 FPS:** in the Code tab, change `const bool LIGHT = false;` to `true`. That drops cast shadows and soft edges and takes about 30% off. Closing other surfaces helps, and the studio lowers its own detail by itself.
