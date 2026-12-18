"""Write assets/audio/voice-manifest.json: which spoken lines have a recorded clip, per language."""
import json, os, sys
root = sys.argv[1]
out = {l: sorted(f[:-4] for f in os.listdir(os.path.join(root, 'voice', l)) if f.endswith('.m4a')) for l in ('en', 'ar')}
json.dump(out, open(os.path.join(root, 'voice-manifest.json'), 'w'))
print({k: len(v) for k, v in out.items()})
