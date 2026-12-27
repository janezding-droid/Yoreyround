export class SfxEngine {
  ctx?: AudioContext;
  last = -1;
  enabled = true;
  unlock() {
    this.ctx ??= new AudioContext();
    void this.ctx.resume();
  }
  play(kind: string) {
    const c = this.ctx;
    if (!c || !this.enabled || c.currentTime - this.last < 0.055) return;
    this.last = c.currentTime;
    const [freq, len, count, noise] = (
      {
        金屬: [840, 0.24, 4, 0],
        喪鐘: [81, 1.8, 4, 0],
        箭雨: [2100, 0.26, 7, 1],
        火海: [175, 0.65, 3, 1],
        法陣: [220, 0.95, 4, 0],
      } as Record<string, number[]>
    )[kind];
    for (let i = 0; i < count; i++) {
      const g = c.createGain(),
        start = c.currentTime + i * (kind === "箭雨" ? 0.042 : 0.009);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.065 / (1 + i * 0.4), start + 0.009);
      g.gain.exponentialRampToValueAtTime(0.0001, start + len);
      g.connect(c.destination);
      if (noise) {
        const b = c.createBuffer(
            1,
            Math.ceil(c.sampleRate * len),
            c.sampleRate,
          ),
          d = b.getChannelData(0);
        for (let j = 0; j < d.length; j++) d[j] = Math.sin(j * j * 1.456);
        const o = c.createBufferSource(),
          f = c.createBiquadFilter();
        o.buffer = b;
        f.type = "bandpass";
        f.frequency.setValueAtTime(freq * 3, start);
        f.frequency.exponentialRampToValueAtTime(freq * 0.4, start + len);
        o.connect(f).connect(g);
        o.start(start);
      } else {
        const o = c.createOscillator();
        o.frequency.value = freq * (1 + i * (kind === "金屬" ? 1.37 : 1.01));
        o.connect(g);
        o.start(start);
        o.stop(start + len);
      }
    }
  }
}
