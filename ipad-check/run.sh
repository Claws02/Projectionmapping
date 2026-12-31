#!/bin/bash
# run.sh tour   newest iPad Pro on this Mac: the self-check, then a short look at four games and shows
# run.sh phone  an iPhone that opens the phone page by the network address; the console runs in Node, not in a second simulator, which is too much for one of these Macs
cd "$(dirname "$0")" && mkdir -p out && export OUT=out PYTHONUNBUFFERED=1; MODE=${1:-tour}
newest() { xcrun simctl list devices available -j | python3 -c "
import json, re, sys
d = json.load(sys.stdin)['devices']; v = lambda r: [int(x) for x in re.findall(r'\d+', r.split('iOS')[-1])]
print([x['udid'] for r in sorted((r for r in d if 'iOS' in r), key=v) for x in d[r] if sys.argv[1] in x['name']][-1])" "$1"; }
start() { xcrun simctl boot "$1"; xcrun simctl bootstatus "$1" | tail -1; xcrun simctl list devices | grep -e '--' -e "$1" | grep -B1 "$1" | tee -a out/device.txt; }
open() { local n=0; until xcrun simctl openurl "$1" "$2" || [ $((++n)) -gt 5 ]; do sleep 5; done; }
shot() { xcrun simctl io "$1" screenshot "out/$2.png" >/dev/null 2>&1; }
if [ $MODE = phone ]; then PHONE=$(newest 'iPhone 1'); start "$PHONE"; else PAD=$(newest 'iPad Pro'); start "$PAD"; fi
python3 record.py --rehearse --no-open > out/log.txt 2>&1 & PY=$!
sleep 3
if [ $MODE = phone ]; then
  mkdir -p /tmp/js && (cd /tmp/js && npm i jsdom --silent >/dev/null 2>&1); node console.mjs 8080 /tmp/js out/url.txt > out/console.txt 2>&1 &
  for i in $(seq 40); do [ -s out/url.txt ] && break; sleep 2; done; URL=$(cat out/url.txt)
  open "$PHONE" "$URL"; for i in 1 2 3; do sleep 14; shot "$PHONE" phone-$i; done
  open "$PHONE" "${URL%/Console/*}/CLAWGames/"; for i in 4 5; do sleep 20; shot "$PHONE" phone-$i; done; cat out/console.txt >> out/log.txt; rm out/url.txt
else
  open "$PAD" "http://127.0.0.1:8080/Console/?check&tour=clawgames,elemental,alive,clawgames&hold=26"
fi
for i in $(seq 130); do
  sleep 2; [ $MODE = tour ] && grep -q "Picture reaching" out/log.txt && [ ! -f out/check.png ] && shot "$PAD" check
  grep -q 'tour done' out/log.txt && break; [ $MODE = phone ] && break
done
[ $MODE = tour ] && shot "$PAD" end; kill $PY; sleep 1; python3 sheet.py 2>&1 | tee -a out/log.txt
sed -i '' 's/phone.html#.*/phone.html/' out/log.txt; cat out/log.txt
R="results/$2-$MODE"; rm -rf "$R"; mkdir -p "$R"; cp out/log.txt out/device.txt out/*.jpg "$R/" 2>/dev/null; for f in out/*.png; do sips -s format jpeg -s formatOptions 60 -Z 1100 "$f" --out "$R/$(basename "${f%.png}").jpg" >/dev/null; done; ls -la "$R"
