"""Blind-judge every generated SFX take with an audio model acting as a harsh AAA sound designer.
python3 tools/sfx_judge.py [name ...] -> assets_src/sfx/scores.json  (cached per file)"""
import base64, json, os, re, subprocess, sys, tempfile, urllib.request
from concurrent.futures import ThreadPoolExecutor

KEY = next(l.split('=', 1)[1].strip() for l in open(os.path.expanduser('~/seedance-plotbreak/.env.local')) if l.startswith('OPENAI_API_KEY='))
ROOT = os.path.join(os.path.dirname(__file__), '..', 'assets_src', 'sfx')
RAW, OUT = os.path.join(ROOT, 'raw'), os.path.join(ROOT, 'scores.json')
sys.path.insert(0, os.path.dirname(__file__))
from sfx_gen import SFX  # noqa: E402  (prompts describe what each sound must be)

def to_wav(path):
    out = tempfile.mktemp(suffix='.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-af', 'adelay=300,apad=whole_dur=3', '-ac', '1', '-ar', '24000', out, '-y'], check=True)
    return out

def judge(path, name):
    b64 = base64.b64encode(open(to_wav(path), 'rb').read()).decode()
    want = SFX[name][0]
    prompt = ("An audio clip is attached; listen to it carefully. You are a veteran AAA sound designer for a premium anime sword-fighting game, "
              f"auditioning a sound effect. It is meant to be: \"{want}\".\n\nScore 1-10 and be harsh: most generated sound effects deserve 4-6; "
              "only something you would ship in a top-tier action game earns 9+.\n"
              "- fit: is it unmistakably the described sound?\n- punch: crisp transient, weight, impact, satisfaction when it plays on a hit or input\n"
              "- clean: no hiss, mush, music, voices, artifacts, odd tails or dead air\n- premium: would a proud player find it impressive\n"
              'Reply with JSON only: {"fit": n, "punch": n, "clean": n, "premium": n, "issues": ["..."], "verdict": "one line"}')
    body = {'model': 'gpt-audio-1.5', 'modalities': ['text'], 'messages': [{'role': 'user', 'content': [
        {'type': 'text', 'text': prompt}, {'type': 'input_audio', 'input_audio': {'data': b64, 'format': 'wav'}}]}]}
    req = urllib.request.Request('https://api.openai.com/v1/chat/completions', data=json.dumps(body).encode(),
                                 headers={'Authorization': f'Bearer {KEY}', 'Content-Type': 'application/json'})
    for _ in range(4):
        txt = json.loads(urllib.request.urlopen(req, timeout=180).read())['choices'][0]['message']['content'] or ''
        m = re.search(r'\{.*\}', txt, re.S)
        if m:
            try: return json.loads(m.group(0))
            except json.JSONDecodeError: pass
    return None

scores = json.load(open(OUT)) if os.path.exists(OUT) else {}
names = sys.argv[1:] or list(SFX)
todo = [f for f in sorted(os.listdir(RAW)) if f.endswith('.mp3') and f.rsplit('_', 1)[0] in names and f not in scores]
def work(f):
    n = f.rsplit('_', 1)[0]
    rs = [r for r in (judge(os.path.join(RAW, f), n) for _ in range(2)) if r]
    if not rs: return f, None
    avg = {k: sum(r[k] for r in rs) / len(rs) for k in ('fit', 'punch', 'clean', 'premium')}
    avg['total'] = round(sum(avg.values()) / 4, 2); avg['issues'] = sum((r.get('issues', []) for r in rs), [])[:4]; avg['verdict'] = rs[0].get('verdict', '')
    return f, avg
with ThreadPoolExecutor(6) as ex:
    for f, r in ex.map(work, todo):
        if r: scores[f] = r; print(f, r['total'], r['verdict'][:90], flush=True)
        json.dump(scores, open(OUT, 'w'), indent=1)
# summary: best per name
for n in names:
    takes = sorted(((v['total'], k) for k, v in scores.items() if k.rsplit('_', 1)[0] == n), reverse=True)
    if takes: print(f'{n:10s}', ' '.join(f'{k.rsplit("_",1)[1][:-4]}:{t}' for t, k in takes))
