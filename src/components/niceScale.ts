/** Round axis values that cover [min, max] in about three steps. Never divides by zero on a flat line. */
export function niceScale(min: number, max: number, intervals = 3): { min: number; max: number; ticks: number[] } {
  let lo = min;
  let hi = max;
  if (hi - lo < 1e-9) {
    const pad = Math.max(1, Math.abs(hi) * 0.1);
    lo -= pad;
    hi += pad;
  }
  const raw = (hi - lo) / intervals;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
  const tmin = Math.floor(lo / step) * step;
  const tmax = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let t = tmin; t <= tmax + step / 2; t += step) ticks.push(Number(t.toFixed(6)));
  return { min: Number(tmin.toFixed(6)), max: Number(tmax.toFixed(6)), ticks };
}
