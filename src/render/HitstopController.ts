export class HitstopController {
  until = 0;
  hit(ult: boolean) {
    this.until = performance.now() + (ult ? 78 : 52);
  }
  get frozen() {
    return performance.now() < this.until;
  }
}
