# Add another 3D environment

- [ ] **Say it in one line.** What is behind this wall, how far back does it go, and what is the one glowing thing?
- [ ] **Three depths on paper:** what the opening cuts off, what fills the middle, what you can barely see. Pick the ruler (rail, lamps, a door).
- [ ] In `source/03_environments.js`, add `design('key', 'env', 'Name', ['#…', '#…', '#…'], TOOLKIT_3D + '…');` with `setup()`, `map()`, `surface()` and `design()`. Copy the vault's `design()` first; most of it stays the same.
- [ ] **Grey shapes first.** Get the opening and the layout right before any material.
- [ ] Light it, then materials, then sound.
- [ ] `sh source/make.sh`
- [ ] `cd tests && xvfb-run -a node t8.js key` (contract, compile, no bad pixels, every control works, both windows)
- [ ] `xvfb-run -a node bench.js vault key`. Stay at or under the vault.
- [ ] Look at frames in silence, at a beat and at full volume, and be hard on it: does it read as a hole, or as a picture of one?
- [ ] On the real computer: **System check** with the projector window open. On the wall: stand where people stand and set Scale.
- [ ] Update `README.md` and `3D_CHECKLIST.md`.

## Ideas waiting, none started
Bioluminescent cavern with jellyfish · Brutalist megastructure · Egyptian mechanical tomb · Reactor chamber · Cybernetic laboratory · Volcanic cavern · Clockwork factory · Deep-space portal · Stone tunnel · Living architecture

The stone tunnel is the cheapest next one. The reactor chamber and the clockwork factory can reuse most of the vault.
