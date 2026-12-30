// Sound, off until asked for: the city outside (muffled indoors), rain, steps on wood, the front door.
export class Sound {
  constructor(state) { this.state = state; this.on = false; this.buf = new Map(); this.bed = {}; this.walked = 0; }
  async #get(n) { if (!this.buf.has(n)) this.buf.set(n, fetch(`assets/sound/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => this.ctx.decodeAudioData(b)).catch(() => null)); return this.buf.get(n); }
  async toggle(on = !this.on) {
    this.on = on; if (on && !this.ctx) { const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(c.destination); this.wall = c.createBiquadFilter(); this.wall.type = 'lowpass'; this.wall.frequency.value = 18000; this.wall.connect(this.out);
      for (const n of ['day', 'night', 'rain']) { const g = c.createGain(); g.gain.value = 0; g.connect(this.wall); this.bed[n] = g; this.#get(n).then((b) => { if (!b) return; const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(g); s.start(); }); } for (let i = 1; i < 7; i++) this.#get('step' + i); this.#get('door'); }
    if (!this.ctx) return; if (on) this.ctx.resume(); this.out.gain.setTargetAtTime(on ? .9 : 0, this.ctx.currentTime, .25); this.update();
  }
  // called when the place, hour or weather changes
  update() { if (!this.ctx || !this.on) return; const { inside, balcony, night, rain, snow } = this.state(), t = this.ctx.currentTime, set = (n, v) => this.bed[n].gain.setTargetAtTime(v, t, .7), hush = snow ? .35 : 1; set('day', (1 - night) * (rain ? .35 : 1) * hush); set('night', night * hush); set('rain', rain ? 1 : 0); this.wall.frequency.setTargetAtTime(inside && !balcony ? 720 : 18000, t, .35); this.wall.Q.value = .4; this.out.gain.setTargetAtTime(inside && !balcony ? .62 : .9, t, .4); }
  async play(n, v = 1, rate = 1) { if (!this.on || !this.ctx) return; const b = await this.#get(n); if (!b) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g).connect(this.out); s.start(); }
  step(x, y) { if (!this.on) return; if (this.p) { const d = Math.hypot(x - this.p[0], y - this.p[1]); if (d < 900) this.walked += d; } this.p = [x, y]; if (this.walked > 690) { this.walked = 0; let k; do k = 1 + Math.floor(Math.random() * 6); while (k === this.k); this.k = k; this.play('step' + k, .5 + Math.random() * .2, .94 + Math.random() * .12); } }
}
