# UM361X Projection Studio

Last worked on: December 30, 2026 (added the white wall show)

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

## Projector control (optional)
`python um361x_bridge.py --projector <projector address>`, then press **NEC control** and type the pairing code it prints.
Try it first with `--simulate`. Powering on over the network needs the projector's Standby Mode set to Network Standby.
NEC control works when the studio is opened as a file. The bridge refuses pages served from a website, GitHub Pages included.
The browser may ask to let the page reach this computer or your local network. Allow it.

## What was done
- Rebuilt on WebGL2 on top of the first studio (`first-version.html`, untouched). Old projects open, edited shaders kept.
- 27 designs, exact 4-corner warp, curved mesh 3x3 to 6x6, feathered masks, snapping, magnifier, undo, camera trace.
- Video with trim, rate and colour key, screen capture with crop, audio reaction, shader editor, cue deck, JSON save.
- Python bridge for power, HDMI 1/2, AV mute, eco mode and lamp hours. Bytes checked against NEC's UM361X tables.
- Fixed from the first studio: pictures and video never reached the projector window, a hint label showed on it, arrow nudges could not be undone, and the two windows ran on separate clocks.
- Fixed during testing: one black frame on the projector when the frame-rate guard lowered detail.

## Checked, and not checked
The show: 34 scripted checks cover both windows, act timing, pause, jumps, surfaces, masks, the ending and the music. Nobody has listened to the music or seen it on a wall yet, and its speed on a real graphics card is unknown. Its busiest moments cost about three times the heaviest older design. If frames drop, the projector window lowers its detail by itself.

The studio: checked by script in a simulated page with a real WebGL2 driver and no browser: both windows end to end, media, capture hand-off, save and load, every button, and the bridge with a practice projector.

Not checked, needs the real setup:
- 60 FPS on your graphics card (tests used software drawing, so they say nothing about speed)
- page layout, pop-up and full screen in a real browser
- real video files, screen capture, microphone and camera
- the bridge with the real projector

## Next
1. Play the show on the wall, and note any act that stutters or looks weak.
2. Run System check with the projector window open and note anything not green.
3. Set brightness, gamma and black level on the wall with the calibration card.
4. Try the bridge with the real projector.
5. Possible: an act of your own (your logo built from the blocks), edge blending across two projectors, MIDI cues, a phone remote for the cue deck.

## Files
- `um361x-studio.html`: the studio, one file. `index.html` is the same file, so GitHub Pages can show it.
- `um361x_bridge.py`: optional projector control.
- `source/`: the parts. The show is `03b_show_acts.js` (picture), `07b_score.js` (music) and `11b_show.js` (player). Edit these, then run `sh source/make.sh` to rebuild both HTML files.
- `tests/`: needs Node and Python. Run `npm install` in that folder, then `xvfb-run -a npm test` on Linux.
  `t6.js` tests the control panel and needs `python um361x_bridge.py --simulate` running and `SITE=http://localhost`.
- `first-version.html`: the original studio, unchanged.
