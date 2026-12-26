/** Sound: recorded/generated samples layered at runtime (random take, pitch/level variation) with a stone-hall reverb send,
 *  plus a few synthesized sub layers for weight. Recipes map game events to layers. */
type Layer = { s?: string; synth?: (t: number, k: number) => void; gain?: number; pitch?: [number, number]; delay?: number; wet?: number };

export class Sfx {
  ctx: AudioContext; master: GainNode; private verbIn: GainNode; private noiseBuf: AudioBuffer;
  private bufs = new Map<string, AudioBuffer[]>(); private last = new Map<string, number>();
  muted = false; ready = false; private amb: AudioBufferSourceNode | null = null; private ambGain!: GainNode;
  constructor() {
    const c = this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.master = c.createGain(); this.master.gain.value = 0.85;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 3; comp.attack.value = 0.003; comp.release.value = 0.15; comp.knee.value = 6;
    this.master.connect(comp).connect(c.destination);
    const n = c.sampleRate; this.noiseBuf = c.createBuffer(1, n, c.sampleRate); const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 3.4, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3.6) * (i < 300 ? i / 300 : 1); }
    const verb = c.createConvolver(); verb.buffer = ir; this.verbIn = c.createGain(); this.verbIn.gain.value = 0.22;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
    this.verbIn.connect(lp).connect(verb).connect(this.master);
    this.load();
  }
  private async load() {
    try {
      const man: Record<string, string[]> = await fetch('assets/sfx/manifest.json').then(r => r.json());
      await Promise.all(Object.entries(man).map(async ([name, files]) => {
        const list = await Promise.all(files.map(f => fetch('assets/sfx/' + f).then(r => r.arrayBuffer()).then(b => this.ctx.decodeAudioData(b))));
        this.bufs.set(name, list);
      }));
      this.ready = true;
    } catch (e) { console.warn('sfx load failed', e); }
  }
  ensure() { if (this.ctx.state === 'suspended') this.ctx.resume(); this.startAmbience(); }
  startAmbience() {
    if (this.amb || !this.ready || !this.bufs.get('ambience')) return;
    const s = this.ctx.createBufferSource(); s.buffer = this.bufs.get('ambience')![0]; s.loop = true;
    this.ambGain = this.ctx.createGain(); this.ambGain.gain.value = 0.55; s.connect(this.ambGain).connect(this.master); s.start(); this.amb = s;
  }
  // music: decoded loops per boss (gapless), crossfaded; level and a low-pass shape menus vs. fights
  private mus = new Map<string, { buf?: AudioBuffer; src?: AudioBufferSourceNode; g: GainNode; f: BiquadFilterNode }>(); private musCur = ''; private musKey = '';
  musicVol = 0.5;
  setMusic(track: string | null, level = 1, cutoff = 20000) {
    if (this.ctx.state !== 'running') return;
    const key = `${track}|${level.toFixed(2)}|${Math.round(cutoff)}`; if (key === this.musKey) return; this.musKey = key;
    const t = this.ctx.currentTime;
    if (track && !this.mus.has(track)) {
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 0.5;
      const g = this.ctx.createGain(); g.gain.value = 0.0001; f.connect(g).connect(this.master);
      const m: { buf?: AudioBuffer; src?: AudioBufferSourceNode; g: GainNode; f: BiquadFilterNode } = { g, f }; this.mus.set(track, m);
      fetch(`assets/music/${track}.mp3`).then(r => r.arrayBuffer()).then(b => this.ctx.decodeAudioData(b)).then(buf => { m.buf = buf; this.musKey = ''; }).catch(() => {});
    }
    for (const [name, m] of this.mus) {
      const on = name === track && !this.muted;
      m.g.gain.cancelScheduledValues(t); m.g.gain.setTargetAtTime(on ? level * this.musicVol : 0.0001, t, on && name === this.musCur ? 0.5 : 0.9);
      if (on) {
        m.f.frequency.setTargetAtTime(cutoff, t, 0.6);
        if (!m.src && m.buf) { const s = this.ctx.createBufferSource(); s.buffer = m.buf; s.loop = true; s.connect(m.f); s.start(); m.src = s; }
      } else if (m.src) { const s = m.src; m.src = undefined; s.stop(t + 4); }
    }
    this.musCur = track ?? '';
  }
  /** brief dip under big moments so they punch through */
  duck(amount = 0.5, dur = 0.5) {
    const m = this.mus.get(this.musCur); if (!m) return; const t = this.ctx.currentTime, v = m.g.gain.value;
    m.g.gain.cancelScheduledValues(t); m.g.gain.setValueAtTime(v, t); m.g.gain.linearRampToValueAtTime(v * amount, t + 0.03); m.g.gain.setTargetAtTime(v, t + 0.06, dur / 3);
  }
  private sample(t: number, name: string, gain = 1, pitch: [number, number] = [0.96, 1.05], wet = 0.25) {
    const list = this.bufs.get(name); if (!list?.length) return;
    // avoid repeating the same take twice in a row
    let i = Math.floor(Math.random() * list.length); if (list.length > 1 && i === this.last.get(name)) i = (i + 1) % list.length; this.last.set(name, i);
    const s = this.ctx.createBufferSource(); s.buffer = list[i]; s.playbackRate.value = pitch[0] + Math.random() * (pitch[1] - pitch[0]);
    const g = this.ctx.createGain(); g.gain.value = gain; s.connect(g); g.connect(this.master);
    if (wet > 0) { const w = this.ctx.createGain(); w.gain.value = wet; g.connect(w).connect(this.verbIn); }
    s.start(t);
  }
  private sub(t: number, f0: number, f1: number, dur: number, vol: number) {
    const o = this.ctx.createOscillator(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  /** a gust of flame: band-limited noise that swells and roars off (no samples) */
  private flame(t: number, vol: number, f = 900, dur = 0.5, rise = 0.04) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.setValueAtTime(f * 0.5, t); bp.frequency.exponentialRampToValueAtTime(f * 2.2, t + rise + 0.05); bp.frequency.exponentialRampToValueAtTime(f * 0.4, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bp).connect(g).connect(this.master); g.connect(this.verbIn); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  private tick(t: number, vol: number, f = 6000) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = f;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    s.connect(hp).connect(g).connect(this.master); s.start(t, Math.random() * 0.5); s.stop(t + 0.04);
  }
  /** distant thunder: a crack, then a rolling low rumble that swells and dies (filtered noise, nothing sampled) */
  private thunder(t: number, vol: number) {
    const c = this.ctx, mk = (f: number, type: BiquadFilterType, q = 0.7) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const lp = mk(160, 'lowpass'), lp2 = mk(300, 'lowpass');
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.25); g.gain.linearRampToValueAtTime(vol * 0.55, t + 0.9); g.gain.linearRampToValueAtTime(vol * 0.8, t + 1.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.2);
    lp.frequency.setValueAtTime(320, t); lp.frequency.exponentialRampToValueAtTime(90, t + 4);
    s.connect(lp).connect(lp2).connect(g).connect(this.master); g.connect(this.verbIn); s.start(t, Math.random() * 0.5); s.stop(t + 4.3);
    const k = c.createBufferSource(); k.buffer = this.noiseBuf; const bp = mk(1400, 'bandpass', 0.6); const kg = c.createGain(); kg.gain.setValueAtTime(vol * 0.35, t); kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    k.connect(bp).connect(kg).connect(this.master); kg.connect(this.verbIn); k.start(t, Math.random() * 0.5); k.stop(t + 0.4);
  }
  private riser(t: number, vol: number) {
    const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.5);
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 4;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    o.connect(f).connect(g).connect(this.master); o.start(t); o.stop(t + 0.65);
  }
  play(name: string, k = 1) {
    if (this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.002;
    switch (name) {
      case 'swing1': case 'swing2': case 'swing3': this.sample(t, 'swing_l', 0.8 * k, [0.98, 1.12], 0.12); break;
      case 'swingH': this.sample(t, 'swing_h', 0.9 * k, [0.94, 1.04], 0.15); break;
      case 'swingC': this.sample(t, 'swing_c', 1.0 * k, [0.95, 1.03], 0.25); break;
      case 'oar': this.sample(t, 'oar_swing', 0.95 * k, [0.9, 1.0], 0.3); break;
      case 'hit': this.sample(t, 'hit_l', 0.95 * k, [0.96, 1.08], 0.18); this.sub(t, 140, 60, 0.12, 0.5 * k); this.tick(t, 0.25 * k); break;
      case 'hitH': this.sample(t, 'hit_h', 1.0 * k, [0.94, 1.03], 0.25); this.sub(t, 110, 42, 0.22, 0.8 * k); this.tick(t, 0.3 * k, 4500); break;
      case 'clang': this.sample(t, 'deflect', 1.0 * k, [0.97, 1.06], 0.45); this.sample(t, 'glint_w', 0.35 * k, [1.25, 1.4], 0.5); this.sub(t, 160, 70, 0.1, 0.55 * k); this.tick(t, 0.4 * k, 7000); break;
      case 'block': this.sample(t, 'block', 0.95 * k, [0.95, 1.05], 0.25); this.sub(t, 120, 55, 0.14, 0.5 * k); break;
      case 'bell': this.sample(t, 'bell', 0.8 * k, [0.99, 1.01], 0.35); break;
      case 'glintW': this.sample(t, 'glint_w', 0.75 * k, [1.0, 1.06], 0.4); break;
      case 'glintR': this.sample(t, 'glint_r', 0.95 * k, [0.97, 1.02], 0.4); break;
      case 'punch': this.sample(t, 'punch_l', 1.0 * k, [0.94, 1.1], 0.14); this.sub(t, 120, 55, 0.1, 0.45 * k); break;
      case 'punchH': this.sample(t, 'punch_h', 1.0 * k, [0.95, 1.05], 0.2); this.sub(t, 90, 38, 0.22, 0.8 * k); break;
      case 'kickHit': this.sample(t, 'kick', 1.0 * k, [0.95, 1.06], 0.18); this.sub(t, 100, 42, 0.16, 0.6 * k); break;
      case 'bdSwing': this.sample(t, 'dash', 0.45 * k, [1.25, 1.45], 0.05); break;
      case 'bdHum': this.sample(t, 'bd_hum', 0.8 * k, [0.98, 1.04], 0.2); break;
      case 'bdBlue': this.sample(t, 'bd_blue', 1.0 * k, [0.98, 1.03], 0.35); break;
      case 'bdHitBlue': this.sample(t, 'bd_hitblue', 1.0 * k, [0.97, 1.03], 0.3); this.sub(t, 80, 30, 0.35, 0.9 * k); break;
      case 'bdRed': this.sample(t, 'bd_red', 1.0 * k, [0.98, 1.02], 0.4); this.sub(t, 70, 28, 0.5, 1.0 * k); break;
      case 'bdHitRed': this.sample(t, 'storm_hit', 0.7 * k, [0.7, 0.75], 0.3); this.sub(t, 60, 25, 0.45, 0.9 * k); break;
      case 'bdMerge': this.sample(t, 'bd_merge', 1.0 * k, [1, 1], 0.5); break;
      case 'bdPurple': this.sample(t, 'bd_purple', 1.0 * k, [1, 1], 0.5); this.sub(t, 55, 22, 1.0, 1.1 * k); break;
      case 'bdErase': this.sample(t, 'bd_erase', 1.0 * k, [1, 1], 0.6); this.sub(t, 50, 20, 1.4, 1.2 * k); break;
      case 'bdVoid': this.sample(t, 'bd_void', 0.9 * k, [1, 1], 0.7); break;
      case 'bdStill': this.sample(t, 'bd_still', 0.9 * k, [0.97, 1.05], 0.4); break;
      case 'bdBlink': this.sample(t, 'bd_blink', 0.9 * k, [0.95, 1.08], 0.2); break;
      // the Bright Admiral: light is a high clean ping, a zip, a shimmer
      case 'adBeam': this.sample(t, 'glint_w', 0.8 * k, [1.5, 1.6], 0.3); this.sample(t, 'bd_blue', 0.55 * k, [1.6, 1.75], 0.25); this.tick(t, 0.25 * k); break;
      case 'adBlink': this.sample(t, 'bd_blink', 0.9 * k, [1.3, 1.4], 0.2); this.sample(t, 'glint_w', 0.5 * k, [1.7, 1.8], 0.3); break;
      case 'adRain': this.sample(t, 'storm_hit', 0.35 * k, [1.35, 1.6], 0.2); this.sample(t, 'glint_w', 0.25 * k, [1.4, 1.9], 0.2); break;
      case 'adKick': this.sample(t, 'kick', 0.9 * k, [1.0, 1.1], 0.15); this.sample(t, 'glint_w', 0.3 * k, [1.6, 1.7], 0.2); this.sub(t, 110, 45, 0.12, 0.5 * k); break;
      // the Unblessed: anti-magic is a dry, swallowing whoosh; the slab lands like a door slammed on the world
      case 'flBlast': this.flame(t, 0.9 * k, 1100, 0.6, 0.03); this.sample(t, 'dash', 0.6 * k, [0.7, 0.8], 0.2); this.sub(t, 90, 40, 0.25, 0.6 * k); break;
      case 'flJet': this.flame(t, 0.8 * k, 1400, 0.4, 0.02); this.sample(t, 'dash', 0.8 * k, [0.9, 1.0], 0.2); break;
      case 'flRain': this.flame(t, 0.45 * k, 800, 0.45, 0.02); this.sub(t, 80, 35, 0.2, 0.4 * k); break;
      case 'flHit': this.sample(t, 'punch_h', 0.8 * k, [0.95, 1.05], 0.15); this.flame(t, 0.4 * k, 1500, 0.25, 0.01); break;
      case 'giSlam': this.sample(t, 'hit_h', 0.9 * k, [0.6, 0.66], 0.3); this.sample(t, 'break', 0.6 * k, [0.7, 0.8], 0.3); this.sub(t, 55, 22, 0.6, 1.2 * k); break;
      case 'giRock': this.sample(t, 'break', 0.5 * k, [0.8, 1.0], 0.2); this.sub(t, 70, 30, 0.3, 0.6 * k); break;
      case 'shWater': this.flame(t, 0.7 * k, 600, 0.7, 0.05); this.sample(t, 'dash', 0.5 * k, [0.6, 0.7], 0.3); this.sub(t, 75, 35, 0.4, 0.6 * k); break;
      case 'shSplash': this.flame(t, 0.5 * k, 2200, 0.3, 0.01); this.sample(t, 'hit_l', 0.5 * k, [0.7, 0.8], 0.2); break;
      case 'ubDark': this.sample(t, 'bd_void', 0.7 * k, [1.25, 1.35], 0.3); this.sub(t, 70, 30, 0.3, 0.7 * k); break;
      case 'ubSlam': this.sample(t, 'hit_h', 1.0 * k, [0.78, 0.84], 0.3); this.sub(t, 60, 24, 0.5, 1.1 * k); break;
      case 'thunder': this.thunder(t + 0.25 + Math.random() * 0.8, 0.5 * k); break;
      case 'dodge': this.sample(t, 'dash', 0.7 * k, [0.95, 1.1], 0.1); break;
      case 'perfect': this.sample(t, 'flash', 0.9 * k, [1, 1], 0.5); break;
      case 'hurt': this.sample(t, 'hurt', 0.9 * k, [0.94, 1.04], 0.15); this.sub(t, 100, 45, 0.18, 0.6 * k); break;
      case 'break': this.sample(t, 'break', 1.0 * k, [0.98, 1.02], 0.4); this.sample(t, 'deflect', 0.6 * k, [0.8, 0.85], 0.5); this.sub(t, 80, 30, 0.6, 0.9 * k); break;
      case 'bmSever': this.sample(t, 'bmSever', 1.0 * k, [1, 1], 0.12); break;
      case 'sever': this.sample(t, 'sever', 1.0 * k, [0.98, 1.02], 0.45); this.sub(t, 70, 28, 0.9, 1.0 * k); break;
      case 'step': this.sample(t, 'step', 0.35 * k, [0.9, 1.1], 0.08); break;
      case 'charge': this.riser(t, 0.12 * k); break;
      case 'zap': {  // electric crackle: a few sharp noise pops + a short buzz
        const n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) this.tick(t + Math.random() * 0.05, (0.08 + Math.random() * 0.14) * k, 2500 + Math.random() * 5000);
        const o = this.ctx.createOscillator(); o.type = 'square'; o.frequency.value = 90 + Math.random() * 60; const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 1.5;
        const g = this.ctx.createGain(); g.gain.setValueAtTime(0.05 * k, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05 + Math.random() * 0.04); o.connect(f).connect(g).connect(this.master); o.start(t); o.stop(t + 0.1); break; }
      case 'sheathe': this.sample(t, 'sheathe', 0.8 * k, [1, 1], 0.3); break;
      case 'roar': this.sample(t, 'roar', 1.0 * k, [0.95, 1], 0.5); break;
      case 'bossDie': this.sample(t, 'boss_die', 1.0 * k, [1, 1], 0.5); break;
      case 'death': this.sample(t, 'death', 0.9 * k, [1, 1], 0.4); this.sample(t + 0.4, 'bell', 0.6 * k, [0.9, 0.9], 0.6); break;
      case 'storm': this.sample(t, 'storm', 0.95 * k, [0.97, 1.05], 0.3); break;
      case 'chirp': {  // Stormpalm gather: a swarm of electric chirps over a rising whine (original synth + generated layer)
        const c = this.ctx, d = 0.42;
        if (this.bufs.get('chirp')) this.sample(t, 'chirp', 0.7 * k, [1.0, 1.08], 0.2);
        const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1400; const bus = c.createGain(); bus.gain.value = 0.9 * k; hp.connect(bus).connect(this.master);
        for (let i = 0; i < 26; i++) {  // chirps get denser and higher as it charges
          const u = Math.sqrt(Math.random()), tt = t + u * d, o = c.createOscillator(), g = c.createGain(), f0 = 4200 + u * 2600 + Math.random() * 900, len = 0.018 + Math.random() * 0.025;
          o.type = 'sine'; o.frequency.setValueAtTime(f0, tt); o.frequency.exponentialRampToValueAtTime(f0 * (0.45 + Math.random() * 0.2), tt + len);
          g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime((0.025 + 0.05 * u) * (0.6 + Math.random() * 0.4), tt + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, tt + len);
          o.connect(g).connect(hp); o.start(tt); o.stop(tt + len + 0.01);
          if (Math.random() < 0.5) this.tick(tt, 0.05 + 0.08 * u, 3000 + Math.random() * 4000);
        }
        const w = c.createOscillator(), wf = c.createBiquadFilter(), wg = c.createGain(); w.type = 'sawtooth';  // rising electric whine
        w.frequency.setValueAtTime(220, t); w.frequency.exponentialRampToValueAtTime(1300, t + d); wf.type = 'bandpass'; wf.Q.value = 6; wf.frequency.setValueAtTime(900, t); wf.frequency.exponentialRampToValueAtTime(3600, t + d);
        wg.gain.setValueAtTime(0.0001, t); wg.gain.exponentialRampToValueAtTime(0.06 * k, t + d * 0.9); wg.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.08);
        w.connect(wf).connect(wg).connect(this.master); w.start(t); w.stop(t + d + 0.1); break; }
      case 'stormHit': this.sample(t, 'storm_hit', 1.0 * k, [0.96, 1.04], 0.35); this.sub(t, 90, 36, 0.3, 0.8 * k); break;
      case 'ui': this.sample(t, 'glint_w', 0.4 * k, [1.4, 1.4], 0.3); break;
    }
  }
  /** layered sound (generic) */
  layer(ls: Layer[]) { const t = this.ctx.currentTime + 0.002; for (const l of ls) { if (l.s) this.sample(t + (l.delay ?? 0), l.s, l.gain ?? 1, l.pitch, l.wet); l.synth?.(t, l.gain ?? 1); } }
}
