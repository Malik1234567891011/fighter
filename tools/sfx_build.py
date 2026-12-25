"""Process the best-judged SFX takes into game assets.
- trims leading silence (sounds must land on the frame), fades the tail, normalizes loudness per category
- keeps the top K takes per sound for variation
python3 tools/sfx_build.py -> public/assets/sfx/<name>_<k>.mp3 + manifest.json"""
import json, os, subprocess

ROOT = os.path.join(os.path.dirname(__file__), '..')
RAW = os.path.join(ROOT, 'assets_src', 'sfx', 'raw'); OUT = os.path.join(ROOT, 'public', 'assets', 'sfx')
scores = json.load(open(os.path.join(ROOT, 'assets_src', 'sfx', 'scores.json')))
os.makedirs(OUT, exist_ok=True)
# name: (keep, loudness LUFS target, max length s, trim start?)
CFG = {
  'swing_l': (4, -16, 0.5, True), 'swing_h': (3, -15, 0.7, True), 'swing_c': (2, -14, 1.1, True),
  'hit_l': (4, -13, 0.55, True), 'hit_h': (3, -12, 0.9, True), 'deflect': (3, -12, 1.5, True), 'block': (3, -14, 0.7, True),
  'dash': (3, -17, 0.45, True), 'flash': (2, -15, 1.4, True), 'oar_swing': (3, -14, 1.1, True),
  'glint_w': (2, -16, 0.7, True), 'glint_r': (2, -14, 1.2, True), 'bell': (2, -14, 5.0, True), 'break': (2, -12, 1.5, True),
  'sever': (2, -11, 2.5, True), 'hurt': (3, -15, 0.6, True), 'step': (4, -26, 0.4, True), 'sheathe': (1, -18, 1.2, True),
  'storm': (2, -13, 1.2, True), 'chirp': (2, -14, 1.5, True), 'punch_l': (4, -13, 0.4, True), 'punch_h': (3, -12, 0.7, True), 'kick': (3, -13, 0.6, True), 'bd_blue': (2, -13, 1.2, True), 'bd_hitblue': (2, -12, 0.9, True), 'bd_red': (2, -11, 1.4, True), 'bd_hum': (2, -16, 1.2, True), 'bd_merge': (2, -13, 1.6, True), 'bd_purple': (2, -11, 2.2, True), 'bd_erase': (2, -10, 2.5, True), 'bd_void': (2, -14, 1.6, True), 'bd_still': (2, -14, 0.8, True), 'bd_blink': (3, -14, 0.45, True), 'storm_hit': (2, -11, 0.9, True),
  'roar': (1, -14, 2.5, True), 'boss_die': (1, -14, 3.0, True), 'ambience': (1, -30, 22.0, False), 'death': (1, -16, 3.5, True),
}
manifest = {}
for name, (keep, lufs, maxlen, trim) in CFG.items():
    takes = sorted(((v['total'], k) for k, v in scores.items() if k.rsplit('_', 1)[0] in (name, name + '2')), reverse=True)[:keep]
    files = []
    for i, (_, f) in enumerate(takes):
        out = os.path.join(OUT, f'{name}_{i}.mp3')
        af = []
        if trim: af.append('silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.004')
        fade = min(0.25, maxlen * 0.35)
        af += [f'atrim=0:{maxlen}', 'afade=t=in:d=0.002', f'afade=t=out:st={maxlen - fade}:d={fade}', f'loudnorm=I={lufs}:TP=-1.0:LRA=11']
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(RAW, f), '-af', ','.join(af), '-ar', '44100', '-ac', '2', '-b:a', '160k', out], check=True)
        files.append(f'{name}_{i}.mp3')
    manifest[name] = files
json.dump(manifest, open(os.path.join(OUT, 'manifest.json'), 'w'), indent=1)
print(sum(len(v) for v in manifest.values()), 'files;', round(sum(os.path.getsize(os.path.join(OUT, f)) for v in manifest.values() for f in v) / 1e6, 2), 'MB')
