#!/usr/bin/env bash
# Copy the chosen open-licence assets into the game (CC0 unless noted; see assets/art/CREDITS.md).
# usage: tools/import_assets.sh <assets-research folder with kenney/, music/, sfx/, fonts/>
set -e
R="$1"; K="$R/kenney"; cd "$(dirname "$0")/.."
A=assets/art; mkdir -p $A/heads $A/scene $A/items $A/icons $A/fx assets/music assets/sfx
for n in rabbit bear panda monkey dog pig frog penguin elephant chick; do cp "$K/animal-pack-remastered/PNG/Round (outline)/$n.png" $A/heads/; done
BG=$(find "$K/background-elements-remastered" -path "*Retina*" -name sun.png -printf '%h\n' | head -1)
for n in sun cloud1 cloud2 cloud3 cloud5 cloud6 tree treeSmall_green1 treeSmall_green2 treePine bush1 bush2 bush3 fence moon; do cp "$BG/$n.png" $A/scene/; done
NB=$(find "$K/new-platformer-pack" -path "*Backgrounds/Double*" -name background_color_trees.png -printf '%h\n' | head -1)
[ -n "$NB" ] || NB=$(find "$K/new-platformer-pack" -path "*Backgrounds/Default*" -name background_color_trees.png -printf '%h\n' | head -1)
for n in background_color_trees background_color_hills background_color_mushrooms background_color_desert; do cp "$NB/$n.png" $A/scene/; done
J="$K/jumper-pack/PNG"
cp $J/Items/carrot.png $J/Items/carrot_gold.png $J/Items/gold_1.png $J/Environment/mushroom_red.png $J/Environment/mushroom_brown.png $A/items/
NP=$(find "$K/new-platformer-pack" -path "*Tiles/Double*" -name star.png -printf '%h\n' | head -1)
[ -n "$NP" ] || NP=$(find "$K/new-platformer-pack" -name star.png -printf '%h\n' | head -1)
cp "$NP/star.png" $A/items/star.png; cp "$NP/heart.png" $A/items/heart.png 2>/dev/null || true
GI=$(find "$K/game-icons" -path "*White/2x*" -name gear.png -printf '%h\n' | head -1)
for n in gear audioOn audioOff home checkmark star trophy medal1 musicOn musicOff right left up down; do cp "$GI/$n.png" $A/icons/; done
PP=$(find "$K/particle-pack" -name "star_0*.png" -printf '%h\n' | head -1)
for f in $(ls "$PP" | grep -E "^(star_0[1-6]|circle_0[1-3]|spark_0[1-3])" ); do cp "$PP/$f" $A/fx/; done
# music (OGG Vorbis, the format LÖVE plays everywhere)
M="$R/music/oga"; MB=$(find "$M/4_music_box_tracks_ogg" -name "*cute*" | head -1)
ff() { ffmpeg -loglevel error -y -i "$1" -c:a libvorbis -q:a 4 -ar 44100 "$2"; }
ff "$M/children_soundtrack_1.wav" assets/music/menu.ogg
ff "$M/happy_adveture.mp3" assets/music/run.ogg
ff "$M/AlexBouncyMaster.wav" assets/music/dance.ogg
ff "$M/children_soundtrack_4.wav" assets/music/exercise.ogg
ff "$M/HappyClappyLoop.wav" assets/music/family.ogg
ff "$MB" assets/music/lullaby.ogg
# sound effects
S="$R/sfx/oga"; DA="$K/digital-audio"; IS="$K/interface-sounds"; IM="$K/impact-sounds"; P3=$(find "$S/3pops" -type f -not -path "*MACOSX*" \( -name "*.wav" -o -name "*.ogg" -o -name "*.mp3" -o -name "*.flac" \) | sort | head -1)
f1() { find "$1" -name "$2" | head -1; }
ff "$S/boing.flac" assets/sfx/jump.ogg
ff "$(f1 "$K/new-platformer-pack" sfx_coin.ogg)" assets/sfx/star.ogg
ff "$S/pop.ogg" assets/sfx/pop.ogg
ff "$P3" assets/sfx/fruit.ogg
ff "$(f1 "$DA" powerUp3.ogg)" assets/sfx/letter.ogg
ff "$(f1 "$IS" confirmation_002.ogg)" assets/sfx/great.ogg
ff "$(f1 "$IM" impactSoft_medium_001.ogg)" assets/sfx/bump.ogg
ff "$(f1 "$IS" tick_002.ogg)" assets/sfx/tick.ogg
ff "$(f1 "$DA" threeTone1.ogg)" assets/sfx/chime.ogg
ff "$(find "$S/swishes" -name "*.wav" -not -path "*MACOSX*" | sort | head -1)" assets/sfx/dash.ogg
ff "$(f1 "$IS" drop_002.ogg)" assets/sfx/duck.ogg
ff "$(f1 "$IS" glass_002.ogg)" assets/sfx/boop.ogg
ff "$S/applause_fireworks.mp3" assets/sfx/party.ogg
# kids' font: Fredoka, a static semi-bold instance (LÖVE uses only the default instance of a variable font)
python3 -m fontTools.varLib.instancer "$R/fonts/Fredoka[wdth,wght].ttf" wght=600 wdth=100 -o assets/fonts/Fredoka-SemiBold.ttf -q
curl -sL -o assets/fonts/OFL-Fredoka.txt https://raw.githubusercontent.com/google/fonts/main/ofl/fredoka/OFL.txt
echo imported
# the landscape strips have an opaque white sky: make it transparent so the game's own sky shows through
python3 - <<'PY'
from PIL import Image
import glob
for f in glob.glob("assets/art/scene/background_color_*.png"):
    im = Image.open(f).convert("RGBA"); px = im.load(); w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if r > 250 and g > 250 and b > 250: px[x, y] = (255, 255, 255, 0)
    im.save(f)
PY
