# Something in the Wall: how it is built

Started December 31, 2026. Two people, two phones, one wall. One hides inside the wall and steals what hangs on it. The other hunts it with a hammer.

## Where it lives
| Address | What opens |
|---|---|
| `wall/` | The big screen: opens a room and shows a square to scan. On a phone, a box for the code |
| `wall/?wall` | The big screen, even on a phone |
| `wall/?join=CODE` | A phone joining a room. This is what the square holds |
| `wall/?net=local` | No network: tabs of one browser, for trying it and for tests |
| `wall/?computer=0.8` | How good the computer player is, 0 to 1. Normally 0.45 |

A console's home screen only has to open `wall/?wall`. **Back to the start** returns to the scan screen, so the home screen should keep its own way back.

## Parts
`sh wall/source/make.sh` joins these into `wall/index.html`, one page for the big screen and the phones.

| File | Holds |
|---|---|
| `02_rooms.js` | The plaster wall that breaks and heals, and the six rooms behind it |
| `03_sounds.js` | The tools that make sounds and music from numbers |
| `10_rules.js` | The rules (`WallGame`), the six rooms and their twists, and both computer players |
| `20_picture.js` | The shader, `wallPack()`, the scratched letters and the lettering |
| `30_sound.js` | Its sounds, and the heartbeat |
| `40_link.js` | Joining phones to the screen |
| `50_room.js` | Seats, Ready, dropped phones, and what each phone may know (`WallRoom`) |
| `60_phone.js` | The phone's screens and touches |
| `70_wall.js` | The big screen: drawing, sound, opening the room |

Shared with the studio: the noise and light helpers in `source/03_designs.js` and `source/03b_show_acts.js`. After changing those, rebuild this page too and run `t13.js`.

## Ideas to keep
1. **Every tool costs something.** A missed swing sticks the hammer and leaves a hole, and holes let the Thing reach out faster. Hurrying is quick but bulges the plaster.
2. **Bluffing is free, winning is not.** Letting go of Grab early is only a scare. False knocks look exactly like the real thing until the arm comes out.
3. **The wall never tells.** `bumps()` lists what shows and never which one is real. The hunter's phone is not sent where the Thing is, so looking inside the page gives nothing away.
4. **Tapping fast loses.** Tested: a hammer swung wildly loses by about seven points a round.

## The numbers
All in `WG` at the top of `10_rules.js`. A match is four rounds of up to 75 seconds, swapping sides. One point a treasure, one a hit, one more for catching it (four hits) or for stripping the wall.

Computer players, 150 rounds each:

| Hunter against Thing | Stolen | Hits | Thing's lead |
|---|---|---|---|
| Even | 3.4 | 4.0 | -1.5 |
| Middling hunter, good Thing | 4.5 | 3.7 | 0.1 |
| Weak against weak | 4.0 | 3.8 | -0.5 |
| Hammer swung wildly | 6.9 | 0.9 | 7.0 |

The hunter has a small edge between computers. Both people play both sides, so a match stays even. If people find it lopsided, change `strain` first: shorter helps the Thing.

## Phones
- The two meet through public matchmaking relays, then talk straight to each other. Phones that can't connect directly use CLAW's Cloudflare relay, the one CLAWGames uses, within its monthly cap.
- Phones have to open the page from an https address, so they need the published page. The big screen can run from the same address or from the file.
- A dropped phone pauses the round, and gets its seat back when it opens the page again.
- **Hunt from this screen:** the plugged-in device has the hammer and the one phone hides. Trade places between rounds.

## Measured
1024x768 on a 4-core processor with no graphics card. **This says nothing about FPS on a real graphics card.** The vault takes 127 ms here.

| | Time per frame |
|---|---|
| Wall shut | 36 to 38 ms |
| Four holes and the arm out | 81 to 89 ms in the first three rooms. More in Nothing But Sky and The Crystal Deep |

Flashing, measured on a filmed game: at the worst moment 5% of the picture changed brightness three times in a second, while plaster was falling.

If frames run late the big screen lowers its own detail, down to 45%.

## Credits
Phone links: Trystero (MIT, `wall/vendor/TRYSTERO-LICENSE`, with CLAW's small fix described in `wall/vendor/README-trystero.md`). Square codes: QR Code Generator by Kazuhiko Arase (MIT, in the file). Everything else is drawn and played by code here.

## Not checked
Real phones, a real network between them, the real wall, a real graphics card, the sound by ear, and two real people. Phone layouts were checked as still pictures only.

## Next
- [ ] Play it with two people, then tune `WG`
- [ ] Swing the phone to swing the hammer
- [ ] More than two players
- [ ] Open it from the console's home screen
