#!/bin/sh
# Packs the game (../web) into ios/webroot so it ships inside the app. Tests, tools and the browser-only
# body tracker are left out: in the app the phone's own camera and tracking do that job.
set -e
cd "$(dirname "$0")"
rm -rf webroot
mkdir webroot
rsync -a ../web/ webroot/ --exclude tests --exclude tools --exclude vendor/mediapipe --exclude vendor/models \
  --exclude sw.js --exclude '*.md' --exclude '.DS_Store'
test -f webroot/index.html
du -sh webroot
