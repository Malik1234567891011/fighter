"""Blind-judge music candidates with gpt-audio as a harsh game-audio director. python3 tools/music_judge.py name1 name2 ..."""
import base64, json, os, re, subprocess, sys, tempfile, urllib.request
from concurrent.futures import ThreadPoolExecutor
KEY = next(l.split('=', 1)[1].strip() for l in open(os.path.expanduser('~/seedance-plotbreak/.env.local')) if l.startswith('OPENAI_API_KEY='))
D = os.path.join(os.path.dirname(__file__), '..', 'assets_src', 'music')
ROLE = {'warden': 'a first, easy tutorial boss duel (training master): focused, dignified, steady, should not be tiring to hear on loop',
        'ferryman': 'the second boss, an undead ferryman in a flooded tower at night: eerie, dark, dangerous, driving',
        'warlord': 'the final boss, a massive warlord: maximum intensity, epic, brutal, relentless',
        'boss': 'a generic boss fight: intense and dangerous'}
def wav(p, start):
    o = tempfile.mktemp(suffix='.wav'); subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-t', '40', '-i', p, '-ac', '1', '-ar', '24000', o, '-y'], check=True); return o
def judge(job):
    name, st = job
    p = os.path.join(D, name + '.mp3'); role = ROLE[name.split('_')[0]]
    b64 = base64.b64encode(open(wav(p, st), 'rb').read()).decode()
    q = ("A 40 second music excerpt is attached; listen carefully. You are a harsh AAA game audio director for a premium ninja sword-fighting action game "
         f"(think Sekiro, Ghost of Tsushima). This track is for {role}. Score 1-10, harsh: most generated music deserves 4-6.\n"
         "- fit: right mood and energy for that fight\n- drive: rhythmic momentum that makes fighting feel exciting\n- production: mix clarity, no mud, no artifacts, sounds expensive\n"
         "- identity: memorable theme, not generic stock\n- loop: would it stay good on repeat for 3 minutes\n"
         'Reply with JSON only: {"fit": n, "drive": n, "production": n, "identity": n, "loop": n, "issues": ["..."], "verdict": "one line"}')
    body = {'model': 'gpt-audio-1.5', 'modalities': ['text'], 'messages': [{'role': 'user', 'content': [{'type': 'text', 'text': q}, {'type': 'input_audio', 'input_audio': {'data': b64, 'format': 'wav'}}]}]}
    req = urllib.request.Request('https://api.openai.com/v1/chat/completions', data=json.dumps(body).encode(), headers={'Authorization': f'Bearer {KEY}', 'Content-Type': 'application/json'})
    for _ in range(3):
        t = json.loads(urllib.request.urlopen(req, timeout=180).read())['choices'][0]['message']['content'] or ''
        m = re.search(r'\{.*\}', t, re.S)
        if m:
            try: return name, json.loads(m.group(0))
            except json.JSONDecodeError: pass
    return name, None
from collections import defaultdict
agg = defaultdict(list)
jobs = [(n, st) for n in sys.argv[1:] for st in (8, 30, 50)]
with ThreadPoolExecutor(6) as ex:
    for name, r in ex.map(judge, jobs):
        if r: agg[name].append(sum(r[k] for k in ['fit', 'drive', 'production', 'identity', 'loop']) / 5)
for n in sorted(agg, key=lambda n: -sum(agg[n]) / len(agg[n])): print(f"{n:12s} {sum(agg[n]) / len(agg[n]):.2f}  {[round(x, 1) for x in agg[n]]}")
