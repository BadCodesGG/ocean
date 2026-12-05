import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { reconstruct } from "@/engine/waves";
import { RECORD_SECONDS } from "./cdip";
import { parseNdbcSpectrum } from "./ndbc";
import { SYNTH_RATE, seedFor, synthesizeRecord } from "./synthesize";

const spectrum = parseNdbcSpectrum(readFileSync(path.join(import.meta.dirname, "__fixtures__", "51201w_swden.ascii.txt"), "utf8"));
const DEPTH = 200;

const std = (x: number[]) => {
  const mean = x.reduce((s, v) => s + v, 0) / x.length;
  return Math.sqrt(x.reduce((s, v) => s + (v - mean) ** 2, 0) / x.length);
};

describe("synthesizeRecord", () => {
  const record = synthesizeRecord(spectrum, DEPTH, seedFor("106p1", spectrum.time));

  it("is one record long at a fixed rate, starting at the spectrum's time", () => {
    expect(record.rate).toBe(SYNTH_RATE);
    expect(record.z).toHaveLength(RECORD_SECONDS * SYNTH_RATE);
    expect(record.north).toHaveLength(record.z.length);
    expect(record.east).toHaveLength(record.z.length);
    expect(record.start).toBe(spectrum.time);
    expect(record.repaired).toBe(0);
    expect([...record.z, ...record.north, ...record.east].every(Number.isFinite)).toBe(true);
  });

  it("is the same for the same seed and different for another", () => {
    const again = synthesizeRecord(spectrum, DEPTH, seedFor("106p1", spectrum.time));
    expect(again).toEqual(record);
    const other = synthesizeRecord(spectrum, DEPTH, seedFor("106p1", spectrum.time + 3600));
    expect(other.z).not.toEqual(record.z);
  });

  it("carries the spectrum's wave height", () => {
    const hs = 4 * std(record.z);
    expect(hs).toBeGreaterThan(spectrum.hs * 0.97);
    expect(hs).toBeLessThan(spectrum.hs * 1.03);
  });

  it("moves so the engine reads the waves as travelling away from where they come from", () => {
    const { components } = reconstruct(record, DEPTH);
    // Energy-weighted travel direction of what the engine rebuilt, against the spectrum's mean "from" direction.
    let x = 0;
    let y = 0;
    for (const c of components) {
      const power = c.re * c.re + c.im * c.im;
      x += power * c.ux;
      y += power * c.uy;
    }
    const toward = ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
    let a1 = 0;
    let b1 = 0;
    spectrum.energy.forEach((e, i) => {
      a1 += e * spectrum.bandwidth[i] * spectrum.a1[i];
      b1 += e * spectrum.bandwidth[i] * spectrum.b1[i];
    });
    const from = ((Math.atan2(b1, a1) * 180) / Math.PI + 360) % 360;
    const turn = ((toward - (from + 180) + 540) % 360) - 180;
    expect(Math.abs(turn)).toBeLessThan(10);
  });

  it("rides higher sideways than up and down only by the depth's orbit, as a real buoy does", () => {
    // In 200 m of water the swell is deep-water: horizontal and vertical orbits match.
    const horizontal = Math.sqrt(std(record.north) ** 2 + std(record.east) ** 2);
    expect(horizontal / std(record.z)).toBeGreaterThan(0.95);
    expect(horizontal / std(record.z)).toBeLessThan(1.1);
  });

  it("loops without a seam: the sum repeats after the record", () => {
    const { components, period } = reconstruct(record, DEPTH);
    expect(period).toBeCloseTo(RECORD_SECONDS);
    expect(components.length).toBeGreaterThan(50);
  });
});

describe("seedFor", () => {
  it("differs by station and by time, and is a 32-bit integer", () => {
    const a = seedFor("106p1", 1796493600);
    expect(Number.isInteger(a) && a >= 0 && a < 2 ** 32).toBe(true);
    expect(seedFor("106p1", 1796493600)).toBe(a);
    expect(seedFor("098p1", 1796493600)).not.toBe(a);
    expect(seedFor("106p1", 1796490000)).not.toBe(a);
  });
});
