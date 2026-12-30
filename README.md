# UM361X Projection Studio

Last worked on: December 29, 2026

## Run it
1. Open `um361x-studio.html` in Chrome or Edge on the computer wired to the projector. Nothing to install.
2. Set the projector as an extended display, not a mirror.
3. Press **Projector Output**, drag that window onto the projector, double-click it for full screen.
4. Press **System check** with that window open. It measures frame rate in both windows, sync delay, designs and capture.

The published page is a preview. It cannot open the second window or capture the screen. Its Help button downloads this same file.

## Projector control (optional)
`python um361x_bridge.py --projector <projector address>`, then press **NEC control** and type the pairing code it prints.
Try it first with `--simulate`. Powering on over the network needs the projector's Standby Mode set to Network Standby.
The browser may ask to let the page reach this computer or your local network. Allow it.

## What was done
- Rebuilt on WebGL2 on top of the first studio (`current-studio.html`, untouched). Old projects open, edited shaders kept.
- 27 designs, exact 4-corner warp, curved mesh 3x3 to 6x6, feathered masks, snapping, magnifier, undo, camera trace.
- Video with trim, rate and colour key, screen capture with crop, audio reaction, shader editor, cue deck, JSON save.
- Python bridge for power, HDMI 1/2, AV mute, eco mode and lamp hours. Bytes checked against NEC's UM361X tables.
- Fixed from the first studio: pictures and video never reached the projector window, a hint label showed on it, arrow nudges could not be undone, and the two windows ran on separate clocks.
- Fixed during testing: one black frame on the projector when the frame-rate guard lowered detail.

## Checked, and not checked
Checked by script in a simulated page with a real WebGL2 driver and no browser: both windows end to end, media, capture hand-off, save and load, every button, and the bridge with a practice projector.

Not checked, needs the real setup:
- 60 FPS on your graphics card (tests used software drawing, so they say nothing about speed)
- page layout, pop-up and full screen in a real browser
- real video files, screen capture, microphone and camera
- the bridge with the real projector

## Next
1. Run System check with the projector window open and note anything not green.
2. Set brightness, gamma and black level on the wall with the calibration card.
3. Try the bridge with the real projector.
4. Possible: edge blending across two projectors, MIDI cues, a phone remote for the cue deck.

## Files
`source/` holds the parts, `source/make.sh` joins them. `tests/` needs Node with jsdom, gl and @napi-rs/canvas.
