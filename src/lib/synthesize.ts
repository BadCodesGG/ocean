import { wavenumber } from "@/engine/waves";
import { RECORD_SECONDS, type BuoyRecord, type BuoySpectrum } from "./cdip";

/**
 * Buoy motion made up from a directional spectrum, for when the buoy's own displacement cannot be
 * read (NOAA publishes the spectrum, not the motion). It is honest only statistically: the heights,
 * periods and directions are the buoy's, the phases are random.
 *
 * One linear wave per DFT bin of the record (frequency j / RECORD_SECONDS), so the record loops
 * without a seam and the engine's reconstruction reads each bin back as exactly one plane wave. Each
 * band's measured variance is shared evenly between the bins inside it. Each bin travels in one
 * direction drawn from its band's directional distribution, the truncated Fourier series
 * D(θ) = (1 + 2(a1 cos θ + b1 sin θ + a2 cos 2θ + b2 sin 2θ)) / 2π, clipped at zero, so neighbouring
 * bins spread the way the moments say. θ is where the wave comes from; it travels toward θ + 180°.
 */

/** Samples per second, a DWR-G4 Waverider's own rate. */
export const SYNTH_RATE = 1.28;

/** FNV-1a over the station and the spectrum's time: the same spectrum always makes the same sea. */
export function seedFor(station: string, time: number): number {
  let h = 0x811c9dc5;
  for (const ch of `${station}@${time}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** mulberry32: small, fast and deterministic, which is all this needs. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRECTIONS = 360;

/** A "from" direction in radians, drawn from the band's directional distribution. */
function drawDirection(a1: number, b1: number, a2: number, b2: number, u: number): number {
  const cdf: number[] = [];
  let total = 0;
  for (let d = 0; d < DIRECTIONS; d++) {
    const t = ((d + 0.5) * 2 * Math.PI) / DIRECTIONS;
    total += Math.max(0, 1 + 2 * (a1 * Math.cos(t) + b1 * Math.sin(t) + a2 * Math.cos(2 * t) + b2 * Math.sin(2 * t)));
    cdf.push(total);
  }
  if (!(total > 0)) return Math.atan2(b1, a1);
  const target = u * total;
  let lo = 0;
  let hi = DIRECTIONS - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cdf[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return ((lo + 0.5) * 2 * Math.PI) / DIRECTIONS;
}

/** A RECORD_SECONDS record at SYNTH_RATE, starting at the spectrum's time. */
export function synthesizeRecord(spectrum: BuoySpectrum, depth: number, seed: number): BuoyRecord {
  const n = Math.round(RECORD_SECONDS * SYNTH_RATE);
  const z = new Array<number>(n).fill(0);
  const north = new Array<number>(n).fill(0);
  const east = new Array<number>(n).fill(0);
  const next = random(seed);
  const nyquist = Math.floor(n / 2) - 1;
  spectrum.frequency.forEach((f, band) => {
    const variance = spectrum.energy[band] * spectrum.bandwidth[band];
    if (!(variance > 0)) return;
    const half = spectrum.bandwidth[band] / 2;
    const first = Math.max(1, Math.ceil((f - half) * RECORD_SECONDS));
    // The upper edge belongs to the next band.
    const last = Math.min(nyquist, Math.ceil((f + half) * RECORD_SECONDS) - 1);
    if (last < first) return;
    const amplitude = Math.sqrt((2 * variance) / (last - first + 1));
    for (let j = first; j <= last; j++) {
      const omega = (2 * Math.PI * j) / RECORD_SECONDS;
      const phase = 2 * Math.PI * next();
      const from = drawDirection(spectrum.a1[band], spectrum.b1[band], spectrum.a2[band], spectrum.b2[band], next());
      // Travel toward from + 180°: east = -sin(from), north = -cos(from).
      const ux = -Math.sin(from);
      const uy = -Math.cos(from);
      const k = wavenumber(omega, depth);
      const orbit = amplitude / Math.tanh(Math.min(k * depth, 350));
      for (let i = 0; i < n; i++) {
        const arg = (omega * i) / SYNTH_RATE + phase;
        // Heave a cos; the surface particle's horizontal motion leads it by a quarter cycle, along the travel.
        z[i] += amplitude * Math.cos(arg);
        const h = orbit * Math.sin(arg);
        east[i] += h * ux;
        north[i] += h * uy;
      }
    }
  });
  return { start: spectrum.time, rate: SYNTH_RATE, z, north, east, repaired: 0 };
}
