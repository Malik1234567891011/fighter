"""Generate sound effects with ElevenLabs sound-generation. python3 tools/sfx_gen.py [name ...]
Writes assets_src/sfx/raw/<name>_<i>.mp3; skips takes that already exist. Key from ~/seedance-plotbreak/.env.local."""
import json, os, sys, urllib.request, time

KEY = [l.split('=', 1)[1].strip().strip('"\'') for l in open(os.path.expanduser('~/seedance-plotbreak/.env.local')) if l.startswith('ELEVENLABS_API_KEY')][0]
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets_src', 'sfx', 'raw')
os.makedirs(OUT, exist_ok=True)

# name: (prompt, seconds, takes, prompt_influence)
SFX = {
  'swing_l':   ('a single very fast katana sword swing whoosh cutting through air, sharp thin high-pitched swish, close mic, dry, no impact, game sound effect', 0.6, 5, 0.6),
  'swing_h':   ('a single heavy powerful katana slash whoosh, deep fast air cut with a rising edge, close, no impact, anime action game sound effect', 0.8, 4, 0.6),
  'swing_c':   ('a huge spinning sword slash whoosh with a whistling blade and a burst of wind, powerful special attack, anime fighting game sound effect, no impact', 1.2, 3, 0.55),
  'hit_l':     ('a sharp sword slash hitting an armored cloth enemy, crisp cutting slice with a punchy thud, satisfying anime action game hit sound effect, short', 0.6, 5, 0.6),
  'hit_h':     ('a brutal heavy sword strike impact, deep bass punch with a sharp metallic slicing edge, very satisfying, anime action game heavy hit sound effect, short', 0.9, 4, 0.6),
  'deflect':   ('a perfect katana parry, a very bright piercing steel on steel clang that rings out with a shimmering metallic tail, crisp sparks, Sekiro style deflect sound effect', 1.5, 6, 0.65),
  'block':     ('a sword blocking a heavy wooden oar strike, dull wood and steel clash with a heavy thump, short, game sound effect', 0.7, 4, 0.6),
  'dash':      ('a very fast whoosh of a ninja dashing past, short burst of air and cloth flutter, game sound effect', 0.5, 4, 0.6),
  'flash':     ('a slow motion time-slow effect: a bright high crystalline shing followed by a deep reverse whoosh suck, anime perfect dodge sound effect', 1.4, 3, 0.55),
  'oar_swing': ('a giant heavy wooden oar swung very hard, deep slow massive whoosh with low rumble, creaking wood, game sound effect, no impact', 1.1, 4, 0.6),
  'glint_w':   ('a single bright short metallic glint ting, like light flashing on a blade, crisp high sparkle, game warning cue', 0.7, 3, 0.65),
  'glint_r':   ('an ominous danger warning cue: a deep reversed bronze gong swell with a low growl, short and threatening, boss unblockable attack warning', 1.2, 3, 0.6),
  'bell':      ('one strike of an enormous ancient bronze temple bell, deep and long resonant toll, cavernous stone hall reverb', 5.0, 3, 0.6),
  'break':     ('an enemy guard breaking: a loud shattering metallic crack with a deep bass boom and debris, dramatic stagger, anime action game sound effect', 1.5, 3, 0.6),
  'sever':     ('a single devastating finishing sword cut: a sharp blade slice followed by a huge low cinematic boom and a fading shimmering ring, anime execution', 2.5, 3, 0.55),
  'hurt':      ('a hard blunt hit to a human body, heavy punch thud with cloth rustle, no voice, game sound effect', 0.6, 4, 0.6),
  'step':      ('a single footstep on wet stone, soft leather sandal, slight splash, close, very short', 0.5, 6, 0.6),
  'sheathe':   ('a katana sliding back into its wooden scabbard ending with a crisp click', 1.2, 2, 0.6),
  'roar':      ('a ghostly undead boatman releasing a deep hollow rasping howl through a mask, echoing in a flooded stone tower, monster boss phase change', 2.5, 3, 0.5),
  'boss_die':  ('a huge undead creature collapsing: hollow dying exhale, heavy body falling on stone, wooden oar clattering down, chains rattling', 3.0, 2, 0.5),
  'ambience':  ('dark ambience inside a vast flooded stone bell tower: slow water drips echoing, distant low wind, faint creaking chains, very calm, seamless', 22.0, 2, 0.4),
  'death':     ('a slow deep tragic low brass and bell swell as the hero falls, dark and final, short game over sting', 3.5, 2, 0.5),
  'storm':     ('sharp crackling electric lightning burst charged in a hand, high chirping arcs and a snapping discharge, close, no music', 1.4, 4, 0.6),
  'storm_hit': ('violent electric discharge impact, a thunder crack and sizzling arcs on contact, punchy, close, no music', 1.0, 3, 0.6),
  'chirp':     ('a dense swarm of high-pitched electric chirps, like a thousand tiny birds made of electricity, crackling and sizzling continuously over a steadily rising electric whine, building energy charged in a hand, close, no music, no voice', 1.6, 8, 0.7),
  'punch_l':   ('a very fast sharp punch landing on a body, crisp snappy impact with a tight air snap, anime martial arts hit, short and dry', 0.4, 6, 0.8),
  'punch_h':   ('a devastating heavy punch impact on a body, deep thump with a sharp crack and a burst of air pressure, anime fight game heavy hit, short', 0.7, 5, 0.75),
  'kick':      ('a fast powerful martial arts kick whoosh through the air ending in a hard body impact thud, anime fight, short and dry', 0.6, 5, 0.75),
  'bd_blue':   ('a deep sucking implosion: space being pulled inward toward one point, a rising vacuum whoosh with a low warping hum and crackles drawn inward, supernatural energy, no music', 1.2, 5, 0.7),
  'bd_hitblue':('a supernatural punch that collapses a point of energy: a deep imploding thump then a sharp shockwave crack, anime power hit, short', 0.9, 4, 0.7),
  'bd_red':    ('a huge supernatural repulsion blast fired from a fingertip: a sharp electric snap into an explosive outward boom with a tearing wind rush, anime energy blast, no music', 1.4, 5, 0.7),
  'bd_hum':    ('a dense charging energy hum building at a single point, rising pitch with faint crackling, supernatural power gathering, short loopable', 1.2, 4, 0.7),
  'bd_merge':  ('two opposing energies colliding and fusing: a deep resonant shimmer swelling into a pulsing distorted roar, supernatural, anime ultimate technique charging, no music', 1.6, 4, 0.7),
  'bd_purple': ('an overwhelming energy sphere launched forward: an enormous roaring rushing blast that tears through the air and the ground, deep sub bass and crackling distortion, anime ultimate attack, no music', 2.2, 4, 0.65),
  'bd_erase':  ('a massive cinematic impact that erases everything: a blinding white noise blast, a huge deep boom and debris falling away into silence, anime ultimate attack impact', 2.5, 3, 0.6),
  'bd_void':   ('entering an infinite cosmic void: a sudden silence pierced by a vast shimmering high choir-like tone and a deep low drone, otherworldly, short', 1.6, 4, 0.6),
  'bd_still':  ('an attack stopped dead in mid air by an invisible barrier: a soft muffled thump frozen into a clean crystalline ringing hum, supernatural, short', 0.8, 5, 0.75),
  'bd_blink':  ('instant teleport: a sharp displaced-air pop with a short reversed whoosh, crisp and fast, supernatural, short', 0.5, 5, 0.8),
  'swing_l2':  ('one-handed ninjato slash: a single razor-sharp air cut, very fast bright swish with a thin metallic whistle at the end, crisp transient, dry close foley, nothing else', 0.45, 12, 0.8),
  'hit_l2':    ('sword slash connecting with an armored enemy in an action game: instant sharp slice, punchy low thud and a tiny bright steel ring, very short, dry, satisfying, no reverb', 0.45, 12, 0.8),
  'hit_h2':    ('massive sword impact: a heavy cleaving slash with a deep chest-thumping boom, cracking crunch and a sharp steel ring, cinematic fighting game hit, short and dry', 0.8, 6, 0.75),
  'block2':    ('a sword blocking a heavy strike: hard dull steel clash with a deep punchy thump, short gritty scrape, dry studio foley, no ringing tail', 0.6, 6, 0.8),
  'flash2':    ('perfect dodge time-slow cue: a crisp bright crystalline shing with a soft deep whoosh underneath, clean and magical, short, game ui sound', 1.2, 6, 0.75),
  'deflect2':  ('katana parry: one hard bright steel-on-steel clash, an explosive piercing clang with sparks and a clean ringing metallic shimmer that decays quickly, studio foley, no music', 1.2, 6, 0.75),
}

def gen(name, prompt, secs, influence, path):
    body = json.dumps({'text': prompt, 'duration_seconds': secs, 'prompt_influence': influence}).encode()
    req = urllib.request.Request('https://api.elevenlabs.io/v1/sound-generation', data=body, headers={'xi-api-key': KEY, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'})
    with urllib.request.urlopen(req, timeout=120) as r: data = r.read()
    open(path, 'wb').write(data)
    return len(data)

names = sys.argv[1:] or list(SFX)
for n in names:
    prompt, secs, takes, infl = SFX[n]
    for i in range(takes):
        p = os.path.join(OUT, f'{n}_{i}.mp3')
        if os.path.exists(p): continue
        for attempt in range(3):
            try: print(n, i, gen(n, prompt, secs, infl, p), flush=True); break
            except Exception as e: print('ERR', n, i, e, flush=True); time.sleep(3)
