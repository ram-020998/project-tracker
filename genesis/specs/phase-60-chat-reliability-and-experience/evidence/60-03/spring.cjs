// Sample a damped spring (mass 1) into CSS linear() stops. usage: node spring.cjs <stiffness> <damping> <n>
const [k, c, n] = process.argv.slice(2).map(Number);
const w0 = Math.sqrt(k), zeta = c / (2 * Math.sqrt(k));
const x = (t) => {
  if (zeta < 1) { const wd = w0 * Math.sqrt(1 - zeta * zeta); return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t)); }
  return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
};
// settle time: |x-1| < 0.001 from then on
let T = 0; for (let t = 0; t < 10; t += 0.001) if (Math.abs(x(t) - 1) > 0.001) T = t;
const stops = Array.from({ length: n + 1 }, (_, i) => +x((i / n) * T).toFixed(3));
stops[n] = 1;
console.log(`settle ${Math.round(T * 1000)} ms, overshoot ${(Math.max(...stops) - 1).toFixed(3)}`);
console.log(`linear(${stops.join(", ")})`);
