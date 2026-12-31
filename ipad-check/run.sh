#!/bin/bash
# run.sh tour   newest iPad Pro on this Mac: the self-check, then a short look at four games and shows
# run.sh phone  an iPhone that opens the phone page by the network address, while the Mac's own Safari stands in for the iPad with CLAWGames open
cd "$(dirname "$0")" && mkdir -p out && export OUT=out PYTHONUNBUFFERED=1; MODE=${1:-tour}
newest() { xcrun simctl list devices available -j | python3 -c "
import json, re, sys
d = json.load(sys.stdin)['devices']; v = lambda r: [int(x) for x in re.findall(r'\d+', r.split('iOS')[-1])]
print([x['udid'] for r in sorted((r for r in d if 'iOS' in r), key=v) for x in d[r] if sys.argv[1] in x['name']][-1])" "$1"; }
start() { xcrun simctl boot "$1"; xcrun simctl bootstatus "$1" | tail -1; xcrun simctl list devices | grep -e '--' -e "$1" | grep -B1 "$1" | tee -a out/device.txt; }
open() { local n=0; until xcrun simctl openurl "$1" "$2" || [ $((++n)) -gt 5 ]; do sleep 5; done; }
shot() { xcrun simctl io "$1" screenshot "out/$2.png" >/dev/null 2>&1; }
if [ $MODE = phone ]; then PHONE=$(newest 'iPhone'); start "$PHONE"; else PAD=$(newest 'iPad Pro'); start "$PAD"; fi
python3 record.py --rehearse --no-open > out/log.txt 2>&1 & PY=$!
sleep 3
if [ $MODE = phone ]; then
  safaridriver -p 4444 & sleep 2      # the Mac's Safari, told which page to open
  SID=$(curl -s -H 'Content-Type: application/json' -d '{"capabilities":{"alwaysMatch":{"browserName":"safari"}}}' http://127.0.0.1:4444/session | tee out/driver.txt | python3 -c "import json,sys; print(json.load(sys.stdin)['value']['sessionId'])")
  curl -s -H 'Content-Type: application/json' -d '{"url":"http://127.0.0.1:8080/Console/?tour=clawgames&hold=110"}' "http://127.0.0.1:4444/session/$SID/url" >> out/driver.txt
  for i in $(seq 60); do grep -q 'phone page: ' out/log.txt && break; sleep 2; done
  open "$PHONE" "$(grep -o 'phone page: .*' out/log.txt | head -1 | cut -c13-)"
  [ -s out/log.txt ] && grep -q 'phone page: ' out/log.txt || { echo 'the page never opened'; cat out/driver.txt; }
  for i in 1 2 3 4 5; do sleep 18; shot "$PHONE" phone-$i; done
else
  open "$PAD" "http://127.0.0.1:8080/Console/?check&tour=clawgames,inthewall,elemental,alive"
fi
for i in $(seq 90); do
  sleep 2; [ $MODE = tour ] && grep -q "Picture reaching" out/log.txt && [ ! -f out/check.png ] && shot "$PAD" check
  grep -q 'tour done' out/log.txt && break; [ $MODE = phone ] && [ $i -gt 15 ] && break
done
[ $MODE = tour ] && shot "$PAD" end; kill $PY; sleep 1; python3 sheet.py 2>&1 | tee -a out/log.txt
sed -i '' 's/phone.html#.*/phone.html/' out/log.txt; cat out/log.txt
R="results/$2-$MODE"; rm -rf "$R"; mkdir -p "$R"; cp out/log.txt out/device.txt out/driver.txt out/*.jpg "$R/" 2>/dev/null; for f in out/*.png; do sips -s format jpeg -s formatOptions 60 -Z 1100 "$f" --out "$R/$(basename "${f%.png}").jpg" >/dev/null; done; ls -la "$R"
