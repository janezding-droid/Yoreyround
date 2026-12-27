export class SeededRNG {
  constructor(private state: number) {}
  next() {
    let t = (this.state = (this.state + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  pick<T>(a: T[]) {
    if (!a.length) throw Error("空目標");
    return a[Math.floor(this.next() * a.length)];
  }
}
