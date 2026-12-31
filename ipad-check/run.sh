#!/bin/bash
# Newest iPad Pro on this Mac, then the self-check and a short tour of the games.
cd "$(dirname "$0")" && mkdir -p out && export OUT=out PYTHONUNBUFFERED=1
xcodebuild -version; sw_vers
ID=$(xcrun simctl list devices available -j | python3 -c "
import json, re, sys
d = json.load(sys.stdin)['devices']; v = lambda r: [int(x) for x in re.findall(r'\d+', r.split('iOS')[-1])]
print([x['udid'] for r in sorted((r for r in d if 'iOS' in r), key=v) for x in d[r] if 'iPad Pro' in x['name']][-1])")
xcrun simctl list devices | grep -B99 "$ID" | grep -e '--' -e "$ID" | tail -2 | tee out/device.txt
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" | tail -1
python3 record.py --rehearse --no-open > out/log.txt 2>&1 & PY=$!
sleep 3; tries=0
until xcrun simctl openurl "$ID" "http://127.0.0.1:8080/Console/?check&tour=clawgames,inthewall,elemental,alive" || [ $((++tries)) -gt 5 ]; do sleep 5; done
shot() { xcrun simctl io "$ID" screenshot "out/$1.png" >/dev/null 2>&1; }
for i in $(seq 75); do
  sleep 2; grep -q "The script's half\|Picture reaching" out/log.txt && [ ! -f out/1-check.png ] && shot 1-check
  case $i in 8) shot 0-start;; 30) shot 2-a;; 41) shot 2-b;; 52) shot 2-c;; 63) shot 2-d;; esac
  grep -q 'tour done' out/log.txt && break
done
shot 3-end; kill $PY; sleep 1; ls -la out; cat out/log.txt
say() { python3 -c "import sys; t=open(sys.argv[2]).read()[-3800:]; print('::notice title=%s::%s' % (sys.argv[1], t.replace('%','%25').replace('\r','').replace('\n','%0A')))" "$1" "$2"; }
say Device out/device.txt; say Log out/log.txt
grep -q 'OK  Picture reaching' out/log.txt
