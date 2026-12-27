"""Reads clips as JSON lines on stdin, writes <id>.mp3 to the output folder, reports each as a JSON line."""
import json, os, subprocess, sys, warnings
warnings.filterwarnings("ignore")
try:
    from piper_tts import PiperVoice, SynthesisConfig
except ImportError:
    from piper import PiperVoice, SynthesisConfig

voices_dir, out = sys.argv[1:3]
loaded = {}
for line in sys.stdin:
    c = json.loads(line)
    try:
        voice = loaded.get(c["voice"]) or loaded.setdefault(c["voice"], PiperVoice.load(os.path.join(voices_dir, c["voice"] + ".onnx")))
        # Very short words sound clipped at full speed, so single words get a little more time.
        base = 1.15 if len(c["text"]) < 9 else 1.05
        scale = base / (1 + float(c["rate"].rstrip("%")) / 100)
        pcm = b"".join(x.audio_int16_bytes for x in voice.synthesize(c["text"], syn_config=SynthesisConfig(length_scale=scale)))
        # Constant bit rate and no headers, so that clips can be joined for hands-free practice.
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(voice.config.sample_rate), "-ac", "1", "-i", "-",
                        "-af", "adelay=60,apad=pad_dur=0.12,volume=1.0", "-ar", "24000", "-b:a", "48k", "-write_xing", "0", "-id3v2_version", "0",
                        os.path.join(out, c["id"] + ".mp3")], input=pcm, check=True)
        print(json.dumps({"id": c["id"]}), flush=True)
    except Exception as e:
        print(json.dumps({"id": c["id"], "error": str(e)}), flush=True)
