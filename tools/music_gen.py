"""ElevenLabs music. python3 tools/music_gen.py <name> <seconds> "<prompt>"  -> assets_src/music/<name>.mp3"""
import json, os, sys, urllib.request
KEY = [l.split('=', 1)[1].strip().strip('"\'') for l in open(os.path.expanduser('~/seedance-plotbreak/.env.local')) if l.startswith('ELEVENLABS_API_KEY')][0]
name, secs, prompt = sys.argv[1], float(sys.argv[2]), sys.argv[3]
out = os.path.join(os.path.dirname(__file__), '..', 'assets_src', 'music', name + '.mp3')
body = json.dumps({'prompt': prompt, 'music_length_ms': int(secs * 1000), 'model_id': 'music_v1', 'force_instrumental': True}).encode()
req = urllib.request.Request('https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128', data=body, headers={'xi-api-key': KEY, 'Content-Type': 'application/json'})
try:
    data = urllib.request.urlopen(req, timeout=300).read()
except urllib.error.HTTPError as e:
    print('ERR', e.code, e.read()[:400]); sys.exit(1)
open(out, 'wb').write(data); print('ok', out, len(data))
