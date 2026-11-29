#!/usr/bin/env bash
# Build dist/BunnyDash-Windows.zip: BunnyDash.exe (LÖVE 11.5 fused with the game) + the camera helper.
set -e
cd "$(dirname "$0")/.."
OUT=dist; WORK=$OUT/work; rm -rf $WORK; mkdir -p $WORK
LOVEZIP=$OUT/love-11.5-win64.zip
[ -f $LOVEZIP ] || curl -sL -o $LOVEZIP https://github.com/love2d/love/releases/download/11.5/love-11.5-win64.zip
unzip -q $LOVEZIP -d $WORK
LDIR=$(ls -d $WORK/love-11.5-win64)
zip -q -9 -r $WORK/game.love main.lua conf.lua core systems audio render states lib assets -x "*.DS_Store"
mkdir -p $WORK/BunnyDash
cat $LDIR/love.exe $WORK/game.love > $WORK/BunnyDash/BunnyDash.exe
cp $LDIR/*.dll $LDIR/license.txt $WORK/BunnyDash/
mkdir -p $WORK/BunnyDash/camera-helper
cp companion/pose_server.py companion/start-camera.bat $WORK/BunnyDash/camera-helper/
cp README.md $WORK/BunnyDash/README.md
cp "PLAY Bunny Dash.bat" $WORK/BunnyDash/
(cd $WORK && zip -q -9 -r ../BunnyDash-Windows.zip BunnyDash)
cp $WORK/game.love $OUT/BunnyDash.love
rm -rf $WORK
ls -la $OUT
