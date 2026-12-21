# Bunny Dash (web build): where every picture, sound and font comes from

Checked 18 Dec 2026. Nothing in `web/` is taken from a film, a TV show, a commercial game or a commercial song.

| What | Files | Made by | Licence |
|---|---|---|---|
| All 22 characters, backgrounds, props and icons | `assets/characters/*`, `assets/bg/*`, `assets/props/*`, `assets/icons/*` | Made for this game with Higgsfield (the family's own account); cut into parts with `tools/cut_sheets.py` | The family's own original artwork. No existing character is copied |
| Menu music | `music/menu.m4a` | "Children's Game Music 1 - Picnic", heartade (OpenGameArt) | CC0 |
| Running music | `music/run.m4a` | "Happy Adventure (Loop)", TinyWorlds (OpenGameArt) | CC0 |
| Dance music | `music/dance.m4a` | "Bouncy Hamster Dancing", cynicmusic (OpenGameArt) | CC0 |
| Exercise and number music | `music/exercise.m4a` | "Children's Game Music 4 - Activity", heartade (OpenGameArt) | CC0 |
| Family music | `music/family.m4a` | "Happy Clappy Loop", owlishmedia (OpenGameArt) | CC0 |
| Lullaby | `music/lullaby.m4a` | "4 Music Box Tracks", aureolusomicron (OpenGameArt) | CC0 |
| Warm-up march | `music/music-march.m4a` | "Children's March Theme", Cleyton Kauffman (OpenGameArt) | CC0 |
| Clapping | `music/clap.m4a` | "Well Done", qubodup (OpenGameArt) | CC0 |
| Sound effects | `sfx/*` | aeva, farfadet46, wubitog, artisticdude, almitory (OpenGameArt) and Kenney sound packs | CC0 |
| English voice | `voice/en/*` | Recorded for this game with Kokoro-82M, voice `af_heart` | Apache-2.0 model; the recordings are ours |
| Arabic voice | none bundled | The device's own Arabic voice reads the lines | Nothing shipped |
| "Head, Shoulders, Knees and Toes" | played by the game's own synthesiser | Traditional children's song; the tune is "There Is a Tavern in the Town" (1883) | Public domain |
| "My Feelings Song", all spoken lines | `js/core/i18n.js` | Written for this game | Ours |
| Fonts | `assets/fonts/*` | Fredoka, Baloo 2, Noto Naskh Arabic | SIL Open Font Licence 1.1 (texts included) |
| Body tracking | `vendor/mediapipe/*` | Google MediaPipe Tasks Vision | Apache-2.0 |
| Pose model, inside the app | `vendor/models/pose_landmarker_full.task` | Google MediaPipe Pose Landmarker (full, float16), unmodified | Apache-2.0 (licence text beside it) |
| Form-measuring method | `js/core/form.js` | Our own code; the method (joint signal, turning points, range and evenness per rep) follows the Gym Form Coach skill the family supplied | Ours; no code or assets copied except the model above |
| Phone-to-TV link | `vendor/peerjs.min.js` | PeerJS | MIT |

CC0 means public domain: free for any use, also commercial, with no credit required.

**Deliberately left out**

- The Arabic clips made with Piper `ar_JO-kareem` (its training recordings have no licence). They were in this
  folder until 18 Dec 2026 and were removed. The older reference game in `../love/` still contains them: keep that
  game for family use only, or delete `love/assets/voice/ar` and `love/assets/cues/ar` before sharing it.
- "If You're Happy and You Know It": its ownership history is unclear, so the game has its own feelings song.
- Any recording of a nursery rhyme by a commercial artist. Tunes are played by the game itself.

Four of the music entries (exercise by heartade, running by TinyWorlds, dance by cynicmusic, family by
owlishmedia) were re-checked on opengameart.org on 18 Dec 2026 and show CC0. The rest are as recorded when the
files were first imported (`../love/assets/art/CREDITS.md`); re-check each page before a store release.

- `assets/audio/music/hskt_en.m4a`: "Head, Shoulders, Knees and Toes" (traditional, public-domain words and tune), an original recording made for this game with ElevenLabs Music via Higgsfield (Dec 2026).
- `assets/audio/voice/en`, `assets/audio/voice/ar`: spoken lines recorded for this game with ElevenLabs (voice "Pixie") via Higgsfield (Dec 2026).

## Arabic songs
Ten original Arabic children's songs (لمّا تِفرَح، إصبعك الزغير، يلا نمشي، راسي، يَم يَم، وجهي، نعِدّ، يلا زقّف، بطني جوعان، يلا نرسم),
studio-recorded in Jordan and owned by Dr. Zafer Dajani, used in this game with his permission. Each in three versions:
with music, duf only, and voice only. Not licensed for reuse outside Bunny Dash.
