"""Pre-render the runner's spoken cues with the same voices as the warm-up clips.

EN: Kokoro-82M voice af_heart, pitched up 3.5 semitones (child-like).
AR: Piper ar_JO-kareem-medium, pitched up 5 semitones.
Output: assets/cues/{en,ar}/<key>.ogg  (LÖVE plays OGG Vorbis everywhere).

Usage (models from the handover's TTS pipeline):
  pip install kokoro-onnx piper-tts soundfile
  python tools/make_cues.py --kokoro kokoro-v1.0.onnx --voices voices-v1.0.bin \
                            --piper ar_JO-kareem-medium.onnx --out assets/cues
"""
import argparse, os, subprocess, tempfile, wave

EN = {
    "JUMP": "Jump!", "DUCK": "Duck!", "LEFT": "Go left!", "RIGHT": "Go right!", "GO": "Go!",
    "great": "Great!", "ready": "Stand in the box!", "still": "Stand still!", "center": "Move to the middle!",
    "feet": "Step back, show your feet!", "hops": "Now do three little jumps!", "hopGo": "I learned your jump!",
    "cant": "I can't see you.", "comeBack": "Come back in the box!", "oops": "Oops! Try again!",
}
AR = {
    "JUMP": "اقفز!", "DUCK": "انزل!", "LEFT": "يسار!", "RIGHT": "يمين!", "GO": "يلّا!",
    "great": "رائع!", "ready": "قف داخل المربع!", "still": "اثبت!", "center": "تحرّك إلى الوسط!",
    "feet": "ارجع للخلف، أرني قدميك!", "hops": "الآن اقفز ثلاث قفزات صغيرة!", "hopGo": "تعلّمت قفزتك!",
    "cant": "لا أراك.", "comeBack": "ارجع إلى المربع!", "oops": "أوبس! حاول مرة ثانية!",
}
# movement modes (sing-along, dance, exercise, family)
EN.update({"faster": "Faster!", "dance": "Dance with me! Copy my moves!", "danceBattle": "Dance battle! Copy my moves!",
    "ex_jacks": "Jumping jacks!", "ex_squats": "Squats! Down and up!", "ex_arms": "Arms up, arms down!",
    "ex_hops": "Bunny hops!", "ex_sides": "Hop to the side!", "highfive": "Give a high five!", "together": "Jump together!",
    "w_eyes": "Eyes!", "w_ears": "Ears!", "w_mouth": "Mouth!", "w_nose": "Nose!",
    "calm": "Let's calm down. Breathe slowly, and stretch with me."})
AR.update({"faster": "أسرع!", "dance": "ارقص معي! اعمل مثل حركاتي!", "danceBattle": "تحدي الرقص! اعملوا مثل حركاتي!",
    "ex_jacks": "نط وافتح!", "ex_squats": "انزل واطلع!", "ex_arms": "إيدين لفوق، إيدين لتحت!",
    "ex_hops": "نطّات الأرنب!", "ex_sides": "نط على الجنب!", "highfive": "اعطوا كفّ!", "together": "نطّوا مع بعض!",
    "w_eyes": "عيون!", "w_ears": "دينين!", "w_mouth": "تمّ!", "w_nose": "منخار!",
    "calm": "يلّا نرتاح. تنفّس بشويش، وتمطّى معي."})
NUM_EN = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"]
NUM_AR = ["واحد", "اتنين", "تلاتة", "أربعة", "خمسة", "ستة", "سبعة", "تمانية", "تسعة", "عشرة"]
for i in range(10):
    EN["n%d" % (i + 1)] = NUM_EN[i] + "!"
    AR["n%d" % (i + 1)] = NUM_AR[i] + "!"
WORDS = ["MINU", "CAT", "SUN", "JUMP", "STAR", "BUNNY", "DOG", "RUN", "HOP", "MOON", "TREE", "FROG"]
# The web game spells with the English voice in both languages ("M, I, N, U. minu!").
for w in WORDS:
    EN["word_" + w] = w.lower() + "!"
for c in sorted(set("".join(WORDS))):
    EN["letter_" + c] = c + "."


def pitch_to_ogg(wav_in, ogg_out, semitones):
    r = 2 ** (semitones / 12.0)
    # raise pitch by r, keep duration: speed up the sample rate, then slow the tempo back down
    flt = f"asetrate=24000*{r:.5f},aresample=44100,atempo={1 / r:.5f},silenceremove=start_periods=1:start_threshold=-50dB"
    with wave.open(wav_in) as w:
        sr = w.getframerate()
    flt = flt.replace("24000", str(sr))
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav_in, "-af", flt, "-c:a", "libvorbis", "-q:a", "5", ogg_out], check=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--kokoro", required=True); ap.add_argument("--voices", required=True)
    ap.add_argument("--piper", required=True); ap.add_argument("--out", default="assets/cues")
    ap.add_argument("--missing", action="store_true", help="only render clips that do not exist yet")
    a = ap.parse_args()
    import soundfile as sf
    from kokoro_onnx import Kokoro
    from piper import PiperVoice
    ko = Kokoro(a.kokoro, a.voices)
    pv = PiperVoice.load(a.piper)
    tmp = tempfile.mkdtemp()
    os.makedirs(os.path.join(a.out, "en"), exist_ok=True); os.makedirs(os.path.join(a.out, "ar"), exist_ok=True)
    for key, text in EN.items():
        if a.missing and os.path.exists(os.path.join(a.out, "en", key + ".ogg")):
            continue
        samples, sr = ko.create(text, voice="af_heart", speed=0.95, lang="en-us")
        p = os.path.join(tmp, key + ".wav"); sf.write(p, samples, sr)
        pitch_to_ogg(p, os.path.join(a.out, "en", key + ".ogg"), 3.5)
    for key, text in AR.items():
        if a.missing and os.path.exists(os.path.join(a.out, "ar", key + ".ogg")):
            continue
        p = os.path.join(tmp, "ar_" + key + ".wav")
        with wave.open(p, "wb") as wf:
            pv.synthesize_wav(text, wf)
        pitch_to_ogg(p, os.path.join(a.out, "ar", key + ".ogg"), 5)
    print("rendered", len(EN), "EN and", len(AR), "AR cues")


if __name__ == "__main__":
    main()
