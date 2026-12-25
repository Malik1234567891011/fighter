# ElevenLabs v3 narration takes for the launch trailer. Key read from the local env file at runtime, never stored here.
import json, os, sys, urllib.request
ENV = os.path.expanduser("~/seedance-plotbreak/.env.local")
XI = next(l.split("=", 1)[1].strip() for l in open(ENV) if l.startswith("ELEVENLABS_API_KEY="))
OUT = os.path.dirname(os.path.abspath(__file__))
LINES = {
  "l1": "[low, ominous] Nine bells hang over a dead world.",
  "l2": "[grave] Each one kept by something that will not die.",
  "l3": "[rising] Ten fighters answer the toll.",
  "l4": "[intense, measured] Read every strike. [pause] Break their guard.",
  "l5": "[quiet, then forceful] And when the bell cracks... sever it.",
  "l6": "[confident] Ninth Bell. [pause] Free, in your browser.",
}
VOICES = {"blackwood": "agL69Vji082CshT65Tcy", "arthur": "XALcFq0WF65uNKzmpcZW", "valerius": "Vpystn6DH6JceRJWbGhF"}
def tts(vid, text, out, stab=0.5):
    body = {"text": text, "model_id": "eleven_v3", "voice_settings": {"stability": stab}, "seed": 7}
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{vid}?output_format=mp3_44100_128", data=json.dumps(body).encode(),
                                 headers={"xi-api-key": XI, "Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=180) as r: open(out, "wb").write(r.read())
# usage: vo.py [voice[:stability] ...]
for arg in sys.argv[1:] or list(VOICES):
    v, _, st = arg.partition(":"); st = float(st) if st else 0.5; d = f"{OUT}/vo_{v}" + (f"_s{st}" if st != 0.5 else "")
    os.makedirs(d, exist_ok=True)
    for k, t in LINES.items():
        p = f"{d}/{k}.mp3"
        if not os.path.exists(p): tts(VOICES[v], t, p, st); print("ok", d, k)
