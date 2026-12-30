# UM361X Projection Studio

Last worked on: December 30, 2026 (added the white wall show and the 3D vault)

## Run it
1. Open `um361x-studio.html` in Chrome or Edge on the computer wired to the projector. Nothing to install.
2. Set the projector as an extended display, not a mirror.
3. Press **Projector Output**, drag that window onto the projector, double-click it for full screen.
4. Press **System check** with that window open. It measures frame rate in both windows, sync delay, designs and capture.

The published page is a preview. It cannot open the second window or capture the screen. Its Help button downloads this same file.

## The white wall show
A three minute showcase for one bare white wall, with its own music. Dim the room, let the picture fill the wall, open the projector window, press **White wall show**, then **Play the show** (or press W).

| Time | Act | What the wall does |
|---|---|---|
| 0:00 | First light | A spark wakes and lights the plaster, then draws a grid |
| 0:19 | The wall moves | Blocks push in and out with real shadows; something presses from behind |
| 0:48 | The wall breaks | Glowing cracks, then the wall falls inward |
| 1:07 | The room behind | A lamp-lit hall runs far past the wall, then rolls right over |
| 1:31 | The flood | Water fills the hall, and jellyfish rise |
| 1:55 | The galaxy | Stars gather into a spiral, then a black hole takes it |
| 2:19 | Full power | Six looks cut to the beat, ending in fireworks |
| 2:48 | Only a wall | Every piece flies home and the light goes out |

- Pause (Space), jump to any act, loop, or play it on one surface instead of the whole picture. Masks still stay dark.
- Each act is also a design, under **Wall show** in the gallery.
- Your own project is never changed by the show. Stop brings it back.
- Sound comes from the studio computer. Set its output to the projector or your speakers.
- It has bright changes on the beat, three a second at most. Warn anyone sensitive to flashing light.

## Any screen
The studio fits the window it is in. Large windows show three columns. Tablets, phones and small windows get the picture, one panel and a tab bar, side by side when turned sideways.
- **Watch on a phone:** press **Play the show**, or open **Edit** and press **See this design full screen**. Sideways is biggest. Tap the picture for Pause and Exit.
- **iPhone:** Safari there can't hide its address bar for a page. In Safari press Share, **Add to Home Screen**, and open the studio from that icon.
- **Phone to projector:** a phone can't open the separate projector window. Connect it with an HDMI adapter, which copies its screen, and use **Full view**. For lining up a wall, use a computer.
- On touch screens, **Shape & light** has arrow buttons for one-pixel moves, and **Pick several** in Layers selects more than one.

## Projector control (optional)
`python um361x_bridge.py --projector <projector address>`, then press **NEC control** and type the pairing code it prints.
Try it first with `--simulate`. Powering on over the network needs the projector's Standby Mode set to Network Standby.
It answers the studio opened as a file, and the live page at `https://claws02.github.io`. Every other website is refused. A browser names only the site, so this covers any page hosted there. The pairing code is always needed.
It has to run on the computer showing the studio, so it can't be used from a phone. If a browser won't connect from the live page, use the studio as a file.

The browser may ask to let the page reach this computer or your local network. Allow it.

## What was done
- Rebuilt on WebGL2 on top of the first studio (`first-version.html`, untouched). Old projects open, edited shaders kept.
- 28 designs, exact 4-corner warp, curved mesh 3x3 to 6x6, feathered masks, snapping, magnifier, undo, camera trace.
- Video with trim, rate and colour key, screen capture with crop, audio reaction, shader editor, cue deck, JSON save.
- Python bridge for power, HDMI 1/2, AV mute, eco mode and lamp hours. Bytes checked against NEC's UM361X tables.
- Fixed from the first studio: pictures and video never reached the projector window, a hint label showed on it, arrow nudges could not be undone, and the two windows ran on separate clocks.
- Fits phones, tablets and any window size. This also fixed the scene bar being cut off below the edge on computers.
- Projector control allowed from the live page.
- Fixed during testing: one black frame on the projector when the frame-rate guard lowered detail.

## 3D environments
Rooms that seem to sit behind the wall, first the **Cybernetic Clockwork Vault** (Design tab, **3D**). Give it one flat surface and set **Scale** for where people stand: 1.2 × picture height ÷ viewing distance.

![The vault with music playing](docs/img/vault-music.jpg)

[Checklist and measurements](docs/3D_CHECKLIST.md) · [Shader interface](docs/SHADER_INTERFACE.md) · [3D standard](docs/3D_STANDARD.md) · [Add another](docs/NEW_ENVIRONMENT.md)

## Checked, and not checked
The show: 34 scripted checks cover both windows, act timing, pause, jumps, surfaces, masks, the ending and the music. Nobody has listened to the music or seen it on a wall yet, and its speed on a real graphics card is unknown. Its busiest moments cost about three times the heaviest older design. If frames drop, the projector window lowers its detail by itself.

The studio: checked by script in a simulated page with a real WebGL2 driver and no browser: both windows end to end, media, capture hand-off, save and load, every button, and the bridge with a practice projector.

Not checked, needs the real setup:
- 60 FPS on your graphics card (tests used software drawing, so they say nothing about speed)
- the phone layout on a real phone: it was checked as rendered pictures from 320 to 2560 pixels wide, not in Safari
- how smoothly a phone plays the show and the vault, and how warm it gets
- projector control from the live page in a real browser
- pop-up and full screen in a real browser
- real video files, screen capture, microphone and camera
- the bridge with the real projector

## Next
1. Open the studio on the phone, both ways up, and play the show and the vault. Note anything cut off or slow.
1. Play the show on the wall, and note any act that stutters or looks weak.
2. Run System check with the projector window open, once as usual and once with the vault on the wall, and note anything not green.
3. Set brightness, gamma and black level on the wall with the calibration card.
4. Try the bridge with the real projector.
5. Possible: an act of your own (your logo built from the blocks), the vault as an act in the show, edge blending across two projectors, MIDI cues, a phone remote for the cue deck.

## Files
- `um361x-studio.html`: the studio, one file. `index.html` is the same file, so GitHub Pages can show it.
- `um361x_bridge.py`: optional projector control.
- `docs/`: how shaders plug in, the 3D standard, and its checklist.
- `source/`: the parts. `03_environments.js` holds the 3D toolkit and scenes. The show is `03b_show_acts.js` (picture), `07b_score.js` (music) and `11b_show.js` (player). Edit these, then run `sh source/make.sh` to rebuild both HTML files. A new part must be named in `make.sh`.
- `tests/`: needs Node and Python. Run `npm install` in that folder, then `xvfb-run -a npm test` on Linux. `t8.js` checks the 3D environments, `t9.js` the show, `t10.js` every screen size and touch, `bench.js` compares how heavy designs are.
  `t6.js` tests the control panel and needs `python um361x_bridge.py --simulate` running and `SITE=http://localhost`.
- `first-version.html`: the original studio, unchanged.
