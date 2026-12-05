import { SPECTRA_BACK, type BuoySpectrum, type SeaTemperature } from "./cdip";
import { numbers, parseAscii, parseDdsShapes, UpstreamError } from "./opendap";
import type { NdbcStation } from "./stations";

/**
 * NOAA's National Data Buoy Center republishes every CDIP buoy's hourly directional spectrum and its
 * sea temperature. It has no raw displacement, so it is the fallback for when CDIP cannot be read,
 * not a replacement. Only the THREDDS OPeNDAP files are read: the plain-text realtime2 feed answered
 * our server with intermittent 403s.
 *
 * Spectra (`swden`): energy density per band plus the directional parameters in NDBC's polar form,
 * r1, r2 and alpha1 (mean), alpha2 (principal), both in degrees true, the direction waves come FROM
 * (NDBC's "Measurement Descriptions": "the direction from which the waves ... are coming"). That is
 * the same nautical "from" convention as CDIP's a1..b2, so the conversion is a plain polar-to-
 * Cartesian one with no flip.
 */

export const NDBC_BASE = "https://dods.ndbc.noaa.gov/thredds/dodsC/data";

/** NDBC's fill value for every variable read here. */
const FILL = 999;

type Fetcher = (url: string) => Promise<string>;

export const defaultNdbcFetcher: Fetcher = async (url) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
  if (!res.ok) throw new UpstreamError("NDBC", res.status, url);
  return res.text();
};

/** One band's Fourier moments from NDBC's r1, alpha1, r2, alpha2 (degrees, "from"). */
export function moments(r1: number, alpha1: number, r2: number, alpha2: number): { a1: number; b1: number; a2: number; b2: number } {
  const t1 = (alpha1 * Math.PI) / 180;
  const t2 = (2 * alpha2 * Math.PI) / 180;
  return { a1: r1 * Math.cos(t1), b1: r1 * Math.sin(t1), a2: r2 * Math.cos(t2), b2: r2 * Math.sin(t2) };
}

/**
 * Band widths from the band centres, which is all NDBC gives: each band runs halfway to its
 * neighbours, and the end bands as far out as in. On CDIP's 64-band layout this matches CDIP's own
 * widths except either side of the 0.005 to 0.01 Hz step, by under a thousandth of a hertz.
 */
export function bandwidths(frequency: number[]): number[] {
  const n = frequency.length;
  if (n < 2) return frequency.map(() => 0.01);
  return frequency.map((_, i) => {
    const below = i > 0 ? frequency[i] - frequency[i - 1] : frequency[1] - frequency[0];
    const above = i < n - 1 ? frequency[i + 1] - frequency[i] : frequency[n - 1] - frequency[n - 2];
    return (below + above) / 2;
  });
}

/** Hs = 4 sqrt(m0), Tp at the band of most energy, Dp the mean "from" direction of that band. */
export function summarize(frequency: number[], bandwidth: number[], energy: number[], a1: number[], b1: number[]): { hs: number; tp: number; dp: number } {
  let m0 = 0;
  let peak = 0;
  energy.forEach((e, i) => {
    m0 += e * bandwidth[i];
    if (e > energy[peak]) peak = i;
  });
  const dp = (((Math.atan2(b1[peak], a1[peak]) * 180) / Math.PI) % 360 + 360) % 360;
  return { hs: 4 * Math.sqrt(m0), tp: 1 / frequency[peak], dp };
}

const GRIDS = ["spectral_wave_density", "mean_wave_dir", "principal_wave_dir", "wave_spectrum_r1", "wave_spectrum_r2"] as const;

export function ndbcSpectrumQuery(count: number, bands: number): string {
  const t = `[${Math.max(0, count - SPECTRA_BACK)}:1:${count - 1}]`;
  return [`time${t}`, "frequency", "latitude", "longitude", ...GRIDS.map((g) => `${g}${t}[0:1:${bands - 1}][0:1:0][0:1:0]`)].join(",");
}

/**
 * One row converted, or null when it carries a fill or an out-of-range value. A band with no energy
 * may have no direction (NDBC fills it); it gets zero moments, since nothing travels in it.
 */
function convert(time: number, frequency: number[], bandwidth: number[], energy: number[], alpha1: number[], alpha2: number[], r1: number[], r2: number[]): BuoySpectrum | null {
  const bands = frequency.length;
  if (bands === 0 || ![energy, alpha1, alpha2, r1, r2].every((row) => row.length === bands)) return null;
  if (!Number.isFinite(time) || !energy.every((e) => Number.isFinite(e) && e >= 0 && e < FILL)) return null;
  const a1: number[] = [];
  const b1: number[] = [];
  const a2: number[] = [];
  const b2: number[] = [];
  for (let i = 0; i < bands; i++) {
    const valid = [r1[i], r2[i]].every((r) => r >= 0 && r <= 1) && [alpha1[i], alpha2[i]].every((a) => a >= 0 && a <= 360);
    if (!valid && energy[i] > 0) return null;
    const m = valid ? moments(r1[i], alpha1[i], r2[i], alpha2[i]) : { a1: 0, b1: 0, a2: 0, b2: 0 };
    a1.push(m.a1);
    b1.push(m.b1);
    a2.push(m.a2);
    b2.push(m.b2);
  }
  return { time, ...summarize(frequency, bandwidth, energy, a1, b1), frequency, bandwidth, energy, a1, b1, a2, b2 };
}

/** The newest usable spectrum among the rows of a spectra response (oldest first), with the buoy's position. */
export function parseNdbcSpectrum(ascii: string): BuoySpectrum & { latitude: number; longitude: number } {
  const v = parseAscii(ascii);
  const frequency = numbers(v, "frequency");
  const bands = frequency.length;
  const bandwidth = bandwidths(frequency);
  const times = numbers(v, "time");
  const row = (name: string, i: number) => numbers(v, name).slice(i * bands, (i + 1) * bands);
  for (let i = times.length - 1; i >= 0; i--) {
    const [energy, alpha1, alpha2, r1, r2] = GRIDS.map((g) => row(g, i));
    const spectrum = convert(times[i], frequency, bandwidth, energy, alpha1, alpha2, r1, r2);
    if (spectrum) return { ...spectrum, latitude: numbers(v, "latitude")[0], longitude: numbers(v, "longitude")[0] };
  }
  throw new Error(`NDBC: none of the last ${times.length} spectra is usable`);
}

/** Sea temperature readings read back from the end, so a missing latest one falls back to the one before. */
const SST_BACK = 6;

export function ndbcSstQuery(count: number): string {
  const t = `[${Math.max(0, count - SST_BACK)}:1:${count - 1}]`;
  return `time${t},sea_surface_temperature${t}[0:1:0][0:1:0]`;
}

/** The latest plausible sea temperature, or null. */
export function parseNdbcSst(ascii: string): SeaTemperature | null {
  const v = parseAscii(ascii);
  const times = numbers(v, "time");
  const temps = numbers(v, "sea_surface_temperature");
  for (let i = times.length - 1; i >= 0; i--) {
    const celsius = temps[i];
    // -5 to 40 °C, as for CDIP: outside that it is a fill or a sensor fault.
    if (Number.isFinite(celsius) && celsius > -5 && celsius < 40) return { time: times[i], celsius };
  }
  return null;
}

function urls(ndbc: NdbcStation) {
  return {
    swden: `${NDBC_BASE}/swden/${ndbc.id}/${ndbc.id}${ndbc.spectra ?? "w"}9999.nc`,
    stdmet: ndbc.sst === false ? null : `${NDBC_BASE}/stdmet/${ndbc.id}/${ndbc.id}h9999.nc`,
  };
}

async function readSpectrum(swden: string, get: Fetcher) {
  const shapes = parseDdsShapes(await get(`${swden}.dds`));
  const count = shapes.get("time")?.[0];
  const bands = shapes.get("frequency")?.[0];
  if (!count || !bands) throw new Error("NDBC: dataset has no spectra");
  return parseNdbcSpectrum(await get(`${swden}.ascii?${ndbcSpectrumQuery(count, bands)}`));
}

async function readSst(stdmet: string, get: Fetcher): Promise<SeaTemperature | null> {
  const count = parseDdsShapes(await get(`${stdmet}.dds`)).get("time")?.[0];
  return count ? parseNdbcSst(await get(`${stdmet}.ascii?${ndbcSstQuery(count)}`)) : null;
}

/** The newest usable spectrum and the latest sea temperature for one NDBC buoy. */
export async function fetchNdbc(ndbc: NdbcStation, get: Fetcher = defaultNdbcFetcher) {
  const { swden, stdmet } = urls(ndbc);
  // The temperature is a nicety, as it is for CDIP: a failed read still shows the waves.
  const sstRead = stdmet ? readSst(stdmet, get).catch(() => null) : Promise.resolve(null);
  const [{ latitude, longitude, ...spectrum }, sst] = await Promise.all([readSpectrum(swden, get), sstRead]);
  return { spectrum: spectrum as BuoySpectrum, sst, latitude, longitude };
}

/** Only the spectrum: enough to say whether the buoy is reporting. */
export function fetchNdbcSpectrum(ndbc: NdbcStation, get: Fetcher = defaultNdbcFetcher): Promise<BuoySpectrum> {
  return readSpectrum(urls(ndbc).swden, get);
}
