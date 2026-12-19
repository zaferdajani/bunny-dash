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
# body-tracking models for the phone's own tracker (Google MediaPipe Pose Landmarker, Apache-2.0)
rm -rf models
mkdir models
cp ../web/vendor/models/pose_landmarker_full.task ../web/vendor/models/LICENSE-APACHE-2.0.txt models/
curl -fsSL --retry 3 -o models/pose_landmarker_lite.task \
  https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task \
  || { echo "light model not downloaded: the app will use the full model"; rm -f models/pose_landmarker_lite.task; }
ls -la models
