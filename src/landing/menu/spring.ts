// Springs that settle and then rest, so the menu only runs while it moves.

/** Settled: closer than this, and slower. */
const REST = { distance: 0.002, speed: 0.02 };
/** Seconds. Stiff springs need short steps. */
const STEP = 0.004;

/** Less damping overshoots more. */
export function createSpring(value: number, stiffness: number, damping: number) {
  return {
    value,
    target: value,
    speed: 0,
    step(seconds: number) {
      const count = Math.ceil(seconds / STEP);
      for (let i = 0; i < count; i++) {
        const dt = seconds / count;
        this.speed += ((this.target - this.value) * stiffness - this.speed * damping) * dt;
        this.value += this.speed * dt;
      }
    },
    get still() {
      return (
        Math.abs(this.target - this.value) < REST.distance && Math.abs(this.speed) < REST.speed
      );
    },
    settle() {
      this.value = this.target;
      this.speed = 0;
    }
  };
}
