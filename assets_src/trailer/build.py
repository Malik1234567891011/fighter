"""NINTH BELL launch trailer: segments -> concat, VO + music (ducked) + sfx. Run: python3 build.py <capdir> <out.mp4>"""
import subprocess, sys, os, json
C = sys.argv[1]; OUT = sys.argv[2]
T = os.path.join(C, 'seg'); os.makedirs(T, exist_ok=True)
HERE = os.path.dirname(os.path.abspath(__file__)); SFX = os.path.join(HERE, '../../public/assets/sfx')
VO = os.path.join(HERE, 'vo_arthur'); MUS = os.path.join(HERE, '../../public/assets/music/m_warlord.mp3')
FPS = 60; V = f'scale=1280:720,setsar=1,fps={FPS},format=yuv420p'

def run(a): subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)
segs = []
def clip(src, ss, dur, speed=1.0, vf=''):
    """src seconds [ss, ss+dur) played at speed -> timeline length dur/speed"""
    o = f'{T}/s{len(segs):02d}.mp4'; f = f'setpts=(PTS-STARTPTS)/{speed},' if speed != 1 else 'setpts=PTS-STARTPTS,'
    run(['-ss', str(ss), '-t', str(dur), '-i', f'{C}/{src}.mp4', '-vf', f + V + (',' + vf if vf else ''), '-an', '-c:v', 'libx264', '-crf', '15', o])
    segs.append((o, dur / speed))
def still(img, dur, z0=1.0, z1=1.05, vf=''):
    o = f'{T}/s{len(segs):02d}.mp4'; n = int(dur * FPS)
    run(['-framerate', str(FPS), '-loop', '1', '-t', str(dur), '-i', img, '-vf', f"scale=2560:1440,zoompan=z='{z0}+({z1}-{z0})*on/{n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=1280x720:fps={FPS},format=yuv420p" + (',' + vf if vf else ''), '-c:v', 'libx264', '-crf', '15', o])
    segs.append((o, dur))
def black(dur):
    o = f'{T}/s{len(segs):02d}.mp4'
    run(['-f', 'lavfi', '-i', f'color=c=black:s=1280x720:r={FPS}:d={dur}', '-vf', 'format=yuv420p', '-c:v', 'libx264', o]); segs.append((o, dur))
def now(): return sum(d for _, d in segs)

cues = []  # (time, file, gain_db)
def vo(t, name, a=0, b=None, g=0): cues.append((t, f'{VO}/{name}.mp3', g, a, b))
def fx(t, name, g=-6): cues.append((t, f'{SFX}/{name}.mp3', g, 0, None))

Z = 'crop=914:514:183:110,scale=1280:720,setsar=1'  # 1.4x punch-in (wide footage)
K = 'crop=920:518:180:112,scale=1280:720,setsar=1,eq=gamma=1.28:saturation=1.12:contrast=1.04'  # close fight: lift the dim arena, crop the HUD bars
FL = lambda *ts: ','.join(f"eq=brightness=0.32:enable='between(t,{x:.2f},{x+0.05:.2f})'" for x in ts)  # white flash frame on each parry
# ---- 0. cold open: a fire burst under a bell strike
t = now(); clip('kill', 24.1, 0.65, vf=K + ',fade=out:st=0.5:d=0.15'); fx(t, 'bell_0', -4); fx(t + 0.05, 'sever_1', -8)
black(0.15)
# ---- 1. "Nine bells hang over a dead world." the bell
t = now(); clip('bell', 0.2, 1.8, vf='fade=in:st=0:d=0.3'); vo(t + 0.2, 'l1'); fx(t + 0.1, 'bell_1', -12)
# ---- 2. "Each one kept by something that will not die." three keepers, three arenas
t = now(); vo(t + 1.7, 'l2')
clip('wkeep', 0.3, 1.8, vf='eq=saturation=1.08'); clip('kill', 14.9, 1.5, vf=K); clip('bf_warlord', 0.0, 1.7, vf=FL(0.05, 0.87))
fx(t + 2.3, 'roar_0', -12)
# ---- 3. "Ten fighters answer the toll." select flash-montage
t = now(); vo(t + 0.4, 'l3')
for c in 'abcdefghij': still(f'{C}/../trsel/{c}.jpg', 0.22, 1.0, 1.05)
fx(t, 'flash_0', -10)
# ---- 4. one landed hit per hero, alternating arenas
win = [('ashe_warden', 3.85), ('unblessed', 3.75), ('boundless_warden', 4.32), ('captain', 3.75), ('admiral_warden', 3.75),
       ('hound_warden', 4.0), ('shadow_warden', 3.95), ('shark', 3.8), ('giant_warden', 4.3), ('flame', 2.45)]
for i, (h, s0) in enumerate(win):
    t = now(); clip(h, s0, 0.62); fx(t + 0.0, 'swing_h_0' if i % 2 else 'swing_c_0', -13); fx(t + 0.2, 'hit_h_0' if i % 2 else 'hit_h_1', -9)
# ---- 5. "Read every strike." lit deflects -> "Break their guard." BROKEN
t = now(); vo(t + 0.1, 'l4', 0, 2.0)
clip('kill', 18.3, 0.8, vf=K + ',' + FL(0.42)); clip('kill', 22.7, 0.7, vf=K + ',' + FL(0.28)); clip('kill', 24.75, 1.0, vf=K + ',' + FL(0.24, 0.74))
for d in (0.45, 1.1, 2.05, 2.3): fx(t + d, 'deflect_0', -8)
vo(t + 2.25, 'l4', 3.5, 5.25)
t = now(); clip('kill', 25.75, 0.35, 0.25, vf=K); fx(t, 'break_0', -7)
# ---- 6. "And when the bell cracks..." slow leap  /  "...sever it." the killing blow, STILLED
t = now(); vo(t - 0.1, 'l5', 0, 1.9, 1.5); clip('kill2', 4.2, 0.7, 0.35, vf=K)
t = now(); vo(t - 0.35, 'l5', 2.9, 3.8, 2.5); clip('kill2', 4.9, 0.7, vf=K + ',' + FL(0.17)); fx(t + 0.18, 'sever_0', -10); fx(t + 0.45, 'boss_die_0', -10)
# ---- 7. the bell rings out
t = now(); clip('bell2', 0.1, 1.8, vf='fade=out:st=1.4:d=0.4'); fx(t, 'bell_0', -2)
black(0.15)
# ---- 8. end card
t = now(); still(f'{C}/endcard.png', 3.1, 1.0, 1.02, vf='fade=in:st=0:d=0.35,fade=out:st=2.75:d=0.35')
vo(t + 0.3, 'l6', 0, 0.9); vo(t + 1.3, 'l6', 2.25, 3.8)
END = now()

# ---- video concat
with open(f'{T}/list.txt', 'w') as f: f.writelines(f"file '{o}'\n" for o, _ in segs)
vin = sum((['-i', o] for o, _ in segs), [])
run([*vin, '-filter_complex', ''.join(f'[{i}:v]settb=1/{FPS},setpts=PTS-STARTPTS[v{i}];' for i in range(len(segs))) + ''.join(f'[v{i}]' for i in range(len(segs))) + f'concat=n={len(segs)}:v=1:a=0[v]', '-map', '[v]', '-r', str(FPS), '-c:v', 'libx264', '-crf', '15', f'{T}/video.mp4'])

# ---- audio: music (ducked under VO) + VO + sfx
ins, flt, vlab, slab = ['-i', MUS], [], [], []
for i, (t, fn, g, a, b) in enumerate(cues):
    ins += ['-i', fn]; trim = f'atrim={a}' + (f':{b}' if b else '') + ',asetpts=PTS-STARTPTS,'
    lab = f'c{i}'; flt.append(f'[{i+1}:a]{trim}volume={g}dB,adelay={int(t*1000)}|{int(t*1000)},aformat=channel_layouts=stereo[{lab}]')
    (vlab if '/vo_' in fn else slab).append(f'[{lab}]')
flt.append(f"{''.join(vlab)}amix=inputs={len(vlab)}:normalize=0,volume=2.2dB,apad=whole_dur={END},asplit=3[vo][vokey][vokey2]")
flt.append(f"{''.join(slab)}amix=inputs={len(slab)}:normalize=0,apad=whole_dur={END}[sfx0]")
flt.append("[sfx0][vokey2]sidechaincompress=threshold=0.03:ratio=4:attack=10:release=300[sfx]")
flt.append(f"[0:a]atrim=0:{END},volume=-7dB,afade=in:st=0:d=1.5,afade=out:st={END-3.4}:d=3.2,aformat=channel_layouts=stereo[m0]")
flt.append("[m0][vokey]sidechaincompress=threshold=0.03:ratio=6:attack=40:release=450[mus]")
flt.append(f"[mus][vo][sfx]amix=inputs=3:normalize=0,alimiter=limit=0.89,atrim=0:{END}[aout]")
run([*ins, '-filter_complex', ';'.join(flt), '-map', '[aout]', '-ar', '48000', f'{T}/audio.wav'])
run(['-i', f'{T}/video.mp4', '-i', f'{T}/audio.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-crf', '18', '-preset', 'slow', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', OUT])
print(json.dumps({'dur': round(END, 2), 'segs': len(segs)}))
