# Bunny's voice clips (warm-up)

Made on the build computer ahead of time. The phone only plays these files. Nothing is sent anywhere.

- English: Kokoro-82M (voice `af_heart`), raised 3.5 semitones so it sounds like a child. Model license: Apache-2.0 (https://huggingface.co/hexgrad/Kokoro-82M).
- Arabic: Piper voice `ar_JO-kareem-medium`, raised 5 semitones. Piper is open source (MIT). The voice's training data (https://github.com/AliMokhammad/arabicttstrain) gives no license, so check it before any commercial use.
- Same engines and settings as Talking Me. To remake: `/workspace/tts/synth_warmup.py` (lines in `/workspace/tts/warmup_lines.py`, keep them the same as LINES in src/warmup/3-warmup.js).
- If a clip is missing, the page uses the phone's own voice for that line.
