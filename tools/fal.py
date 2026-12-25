# generic fal queue call: python3 tools/fal.py <endpoint> '<json body>' <out_prefix>   -> saves <out>.json and any file urls
import json, sys, time, os, urllib.request
KEY = open(os.path.expanduser("~/privgen/.falkey")).read().strip()
H = {"Authorization": f"Key {KEY}", "Content-Type": "application/json"}
def call(url, body=None):
    r = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, headers=H, method="POST" if body is not None else "GET")
    return json.loads(urllib.request.urlopen(r, timeout=180).read())
ep, body, out = sys.argv[1], json.loads(sys.argv[2]), sys.argv[3]
r = call(f"https://queue.fal.run/{ep}", body); print("submitted", r.get("request_id"), flush=True)
while True:
    s = call(r["status_url"])
    if s.get("status") == "COMPLETED": break
    if s.get("status") not in ("IN_QUEUE", "IN_PROGRESS"): print(s); sys.exit(1)
    time.sleep(4)
res = call(r["response_url"]); json.dump(res, open(out + ".json", "w"))
def walk(x, k=''):
    if isinstance(x, dict):
        if 'url' in x and isinstance(x['url'], str) and x['url'].startswith('http'):
            fn = x.get('file_name') or x['url'].rsplit('/', 1)[-1]; p = f"{out}_{k}_{fn}"; urllib.request.urlretrieve(x['url'], p); print('saved', p)
        for kk, v in x.items(): walk(v, kk)
    elif isinstance(x, list):
        for i, v in enumerate(x): walk(v, f'{k}{i}')
walk(res); print('keys', list(res.keys()))
