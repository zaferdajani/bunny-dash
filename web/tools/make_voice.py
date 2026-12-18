"""Pre-render Bunny's spoken lines that have no clip yet, in the SAME voice as the existing clips:
EN: Kokoro-82M voice af_heart (Apache-2.0), speed 0.95, pitched up 3.5 semitones.
usage: python3 make_voice.py <lines.json> <kokoro.onnx> <voices.bin> <out_dir/en>
lines.json = {"key": "text", ...}   (make it with: node tools/dump_lines.mjs en > lines.json)
"""
import json, os, subprocess, sys, tempfile
import soundfile as sf
from kokoro_onnx import Kokoro

lines = json.load(open(sys.argv[1])); k = Kokoro(sys.argv[2], sys.argv[3]); out = sys.argv[4]; os.makedirs(out, exist_ok=True)
r = 2 ** (3.5 / 12.0)
for key, text in lines.items():
    dst = os.path.join(out, key + '.m4a')
    if os.path.exists(dst) and '--force' not in sys.argv: continue
    samples, sr = k.create(text, voice='af_heart', speed=0.95, lang='en-us')
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f: tmp = f.name
    sf.write(tmp, samples, sr)
    flt = f"asetrate={sr}*{r:.5f},aresample=44100,atempo={1 / r:.5f},silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-18:TP=-2"
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp, '-af', flt, '-c:a', 'aac', '-b:a', '64k', '-ac', '1', dst], check=True)
    os.unlink(tmp); print(key, '<-', text)
