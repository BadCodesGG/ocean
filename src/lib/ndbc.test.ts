import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpectrum } from "./cdip";
import { bandwidths, fetchNdbc, moments, ndbcSpectrumQuery, ndbcSstQuery, parseNdbcSpectrum, parseNdbcSst, summarize } from "./ndbc";
import { parseAscii } from "./opendap";

const fixture = (name: string) => readFileSync(path.join(import.meta.dirname, "__fixtures__", name), "utf8");

// Saved on 2026-12-05 from NDBC 51201 (CDIP 106p1, Waimea Bay): the last two hourly spectra, the
// last six sea temperatures, and the CDIP record NDBC republished as its newer hour: CDIP's
// 1796491800 half hour, labelled 1796493600 at NDBC (NDBC labels the hour with the latest record it had).
const SWDEN = fixture("51201w_swden.ascii.txt");
const STDMET = fixture("51201h_stdmet.ascii.txt");
const CDIP_SAME_RECORD = fixture("106p1_rt_1796491800.ascii.txt");

/** The fixture with one value of the newer row's spectral density replaced. */
function withNewerDensity(band: number, value: string): string {
  const at = SWDEN.indexOf("spectral_wave_density.spectral_wave_density[");
  const head = SWDEN.slice(0, at);
  const tail = SWDEN.slice(at).replace(new RegExp(`\\n\\[1\\]\\[${band}\\]\\[0\\], [^\\n]*`), `\n[1][${band}][0], ${value}`);
  return head + tail;
}

describe("parseAscii on NDBC's four-dimensional grids", () => {
  it("strips the [t][f][lat] row prefix and keeps every value", () => {
    const v = parseAscii(SWDEN);
    const density = v.get("spectral_wave_density") as number[];
    expect(density).toHaveLength(128);
    expect(density.every(Number.isFinite)).toBe(true);
    expect(v.get("time")).toEqual([1796490000, 1796493600]);
  });
});

describe("moments", () => {
  it("turns NDBC's polar form into Fourier moments in the same 'from' convention", () => {
    // Waves from the east: mean direction 90 degrees, so a1 = 0 and b1 = r1.
    const m = moments(0.8, 90, 0.6, 90);
    expect(m.a1).toBeCloseTo(0);
    expect(m.b1).toBeCloseTo(0.8);
    // The second moments go round twice: 2 * 90 = 180.
    expect(m.a2).toBeCloseTo(-0.6);
    expect(m.b2).toBeCloseTo(0);
    expect((Math.atan2(m.b1, m.a1) * 180) / Math.PI).toBeCloseTo(90);
  });
});

describe("bandwidths", () => {
  it("splits the gaps between band centres, and the sum spans the bands", () => {
    const f = [0.025, 0.03, 0.035, 0.045];
    expect(bandwidths(f)).toEqual([0.005, 0.005, 0.0075, 0.01].map((x) => expect.closeTo(x, 10)));
  });
});

describe("summarize", () => {
  it("gives Hs from the zeroth moment, Tp at the energy peak and Dp as the peak's mean direction", () => {
    const frequency = [0.05, 0.1, 0.2];
    const bandwidth = [0.05, 0.05, 0.1];
    const energy = [1, 4, 0.5];
    const s = summarize(frequency, bandwidth, energy, [0, 0, 1], [1, -0.5, 0]);
    expect(s.hs).toBeCloseTo(4 * Math.sqrt(0.05 + 0.2 + 0.05));
    expect(s.tp).toBeCloseTo(10);
    // a1 = 0, b1 = -0.5: waves from the west.
    expect(s.dp).toBeCloseTo(270);
  });
});

describe("parseNdbcSpectrum", () => {
  const s = parseNdbcSpectrum(SWDEN);

  it("takes the newest row, with its position and all 64 bands", () => {
    expect(s.time).toBe(1796493600);
    expect(s.latitude).toBeCloseTo(21.673, 2);
    expect(s.longitude).toBeCloseTo(-158.116, 2);
    for (const band of [s.frequency, s.bandwidth, s.energy, s.a1, s.b1, s.a2, s.b2]) expect(band).toHaveLength(64);
  });

  it("agrees with CDIP's own moments for the record NDBC republished", () => {
    const cdip = parseSpectrum(CDIP_SAME_RECORD);
    expect(Math.abs(cdip.time - s.time)).toBeLessThanOrEqual(1800);
    expect(s.hs).toBeGreaterThan(cdip.hs * 0.95);
    expect(s.hs).toBeLessThan(cdip.hs * 1.05);
    // Directions are rounded to whole degrees and r1, r2 to hundredths, so compare loosely, on the
    // bands that carry the sea.
    const peak = Math.max(...cdip.energy);
    let compared = 0;
    for (let i = 0; i < 64; i++) {
      if (cdip.energy[i] < peak / 10) continue;
      compared++;
      expect(Math.abs(s.a1[i] - cdip.a1[i]), `a1 band ${i}`).toBeLessThan(0.08);
      expect(Math.abs(s.b1[i] - cdip.b1[i]), `b1 band ${i}`).toBeLessThan(0.08);
      expect(Math.abs(s.a2[i] - cdip.a2[i]), `a2 band ${i}`).toBeLessThan(0.12);
      expect(Math.abs(s.b2[i] - cdip.b2[i]), `b2 band ${i}`).toBeLessThan(0.12);
    }
    expect(compared).toBeGreaterThan(3);
    const turn = ((s.dp - cdip.dp + 540) % 360) - 180;
    expect(Math.abs(turn)).toBeLessThan(15);
  });

  it("falls back to the older row when the newest carries NDBC's 999 fill", () => {
    const older = parseNdbcSpectrum(withNewerDensity(8, "999.0"));
    expect(older.time).toBe(1796490000);
  });

  it("refuses when no row is usable", () => {
    const bad = withNewerDensity(8, "999.0").replace(/\n\[0\]\[8\]\[0\], [^\n]*/, "\n[0][8][0], 999.0");
    expect(() => parseNdbcSpectrum(bad)).toThrow(/usable/);
  });
});

describe("parseNdbcSst", () => {
  it("reads the latest sea temperature", () => {
    expect(parseNdbcSst(STDMET)).toEqual({ time: 1796493360, celsius: expect.closeTo(25.2, 3) });
  });

  it("skips a fill value for the one before it", () => {
    const src = STDMET.replace("[5][0], 25.2", "[5][0], 999.0");
    expect(parseNdbcSst(src)?.time).toBe(1796491560);
  });
});

describe("queries", () => {
  it("asks for the last rows of each grid, all bands", () => {
    const q = ndbcSpectrumQuery(109186, 64);
    expect(q).toContain("time[109182:1:109185]");
    expect(q).toContain("wave_spectrum_r2[109182:1:109185][0:1:63][0:1:0][0:1:0]");
    expect(ndbcSstQuery(2900)).toContain("sea_surface_temperature[2894:1:2899][0:1:0][0:1:0]");
  });
});

describe("fetchNdbc", () => {
  const SWDEN_DDS = "Dataset {\n    Int32 time[time = 109186];\n    Float32 frequency[frequency = 64];\n} x;";
  const STDMET_DDS = "Dataset {\n    Int32 time[time = 2900];\n} x;";

  it("reads the spectrum and the sea temperature through THREDDS only", async () => {
    const urls: string[] = [];
    const get = async (url: string) => {
      urls.push(url);
      if (url.endsWith("51201w9999.nc.dds")) return SWDEN_DDS;
      if (url.endsWith("51201h9999.nc.dds")) return STDMET_DDS;
      if (url.includes("51201w9999.nc.ascii?")) return SWDEN;
      if (url.includes("51201h9999.nc.ascii?")) return STDMET;
      throw new Error(`unexpected ${url}`);
    };
    const r = await fetchNdbc({ id: "51201", depth: 200 }, get);
    expect(r.spectrum.time).toBe(1796493600);
    expect(r.sst?.celsius).toBeCloseTo(25.2);
    expect(urls.every((u) => u.startsWith("https://dods.ndbc.noaa.gov/thredds/dodsC/data/"))).toBe(true);
  });

  it("uses the station's own spectra file, and skips the temperature where there is none", async () => {
    const urls: string[] = [];
    const get = async (url: string) => {
      urls.push(url);
      if (url.endsWith(".dds")) return SWDEN_DDS;
      return SWDEN;
    };
    const r = await fetchNdbc({ id: "51212", depth: 280, spectra: "wb", sst: false }, get);
    expect(r.sst).toBeNull();
    expect(urls.some((u) => u.includes("/swden/51212/51212wb9999.nc"))).toBe(true);
    expect(urls.some((u) => u.includes("stdmet"))).toBe(false);
  });

  it("still shows the waves when the temperature read fails", async () => {
    const get = async (url: string) => {
      if (url.includes("stdmet")) throw new Error("NDBC: 403");
      return url.endsWith(".dds") ? SWDEN_DDS : SWDEN;
    };
    expect((await fetchNdbc({ id: "51201", depth: 200 }, get)).sst).toBeNull();
  });
});
