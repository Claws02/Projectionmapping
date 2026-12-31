# iPad check

Runs the wall console's casting script against Safari on Apple's iPad simulator, with a pretend Chromecast, on GitHub's own Macs. It lives on this branch only; the live page is on `main`.

`clawcast.py` is built in the console's project folder, so change it there, not here. `record.py` keeps the picture the pretend Chromecast received. `run.sh` starts both and opens the page.

Done, Dec 31: on iPadOS 27.2 and 26.5 the home screen, CLAWGames, ELEMENTAL and a wall show arrive as clean pictures, and iPhones on iOS 27.2 and 26.5 open the phone page and join (`console.mjs` holds the console open in Node for that). Each run's files are in `results/`.

Next: a real iPad and Chromecast. A simulator can't show speed, sound or a-Shell itself.
