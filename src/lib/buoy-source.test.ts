import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createBuoySource, CDIP_RETRY_MS } from "./buoy-source";
import { UpstreamError } from "./opendap";

const fixture = (name: string) => readFileSync(path.join(import.meta.dirname, "__fixtures__", name), "utf8");
const SWDEN = fixture("51201w_swden.ascii.txt");
const STDMET = fixture("51201h_stdmet.ascii.txt");
const SWDEN_DDS = "Dataset {\n    Int32 time[time = 109186];\n    Float32 frequency[frequency = 64];\n} x;";
const STDMET_DDS = "Dataset {\n    Int32 time[time = 2900];\n} x;";
// The fixture's newest spectrum, an hour old.
const NOW = 1796493600 + 3600;

function ndbc() {
  const calls: string[] = [];
  const get = async (url: string) => {
    calls.push(url);
    if (url.includes("/swden/")) return url.endsWith(".dds") ? SWDEN_DDS : SWDEN;
    if (url.includes("/stdmet/")) return url.endsWith(".dds") ? STDMET_DDS : STDMET;
    throw new Error(`unexpected ${url}`);
  };
  return { get, calls };
}

function cdip(fail: () => Error) {
  const calls: string[] = [];
  const get = async (url: string): Promise<string> => {
    calls.push(url);
    throw fail();
  };
  return { get, calls };
}

describe("the buoy source", () => {
  it("falls back to NOAA when CDIP answers 403, and says the motion is synthesized", async () => {
    const c = cdip(() => new UpstreamError("CDIP", 403, "https://thredds.cdip.ucsd.edu/x"));
    const n = ndbc();
    const source = createBuoySource({ cdip: c.get, ndbc: n.get, now: () => NOW * 1000 });
    const snap = await source.fetch("106p1");
    expect(snap.source).toBe("ndbc-synthesized");
    expect(snap.station).toBe("106p1");
    expect(snap.spectrum.time).toBe(1796493600);
    expect(snap.record.start).toBe(1796493600);
    expect(snap.record.z.length).toBeGreaterThan(0);
    expect(snap.depth).toBe(200);
    expect(snap.latitude).toBeCloseTo(21.673, 2);
    expect(snap.sst?.celsius).toBeCloseTo(25.2);
    expect(c.calls.length).toBeGreaterThan(0);
    expect(n.calls.length).toBeGreaterThan(0);
  });

  it("falls back on a network error too", async () => {
    const source = createBuoySource({ cdip: cdip(() => new TypeError("fetch failed")).get, ndbc: ndbc().get, now: () => NOW * 1000 });
    expect((await source.fetch("106p1")).source).toBe("ndbc-synthesized");
  });

  it("gives two reads of the same spectrum the same motion", async () => {
    const make = () => createBuoySource({ cdip: cdip(() => new UpstreamError("CDIP", 403, "x")).get, ndbc: ndbc().get, now: () => NOW * 1000 });
    const [a, b] = await Promise.all([make().fetch("106p1"), make().fetch("106p1")]);
    expect(a.record).toEqual(b.record);
  });

  it("leaves CDIP alone for a while once it has refused us, then tries it again", async () => {
    let now = NOW * 1000;
    const c = cdip(() => new UpstreamError("CDIP", 403, "x"));
    const source = createBuoySource({ cdip: c.get, ndbc: ndbc().get, now: () => now });
    await source.fetch("106p1");
    const first = c.calls.length;
    now += CDIP_RETRY_MS - 1000;
    await source.fetch("098p1").catch(() => null);
    expect(c.calls.length).toBe(first);
    now += 2000;
    await source.fetch("106p1");
    expect(c.calls.length).toBeGreaterThan(first);
  });

  it("does not hold an ordinary CDIP data fault against CDIP", async () => {
    let now = NOW * 1000;
    const c = cdip(() => new Error("CDIP: none of the last 4 spectra is usable"));
    const source = createBuoySource({ cdip: c.get, ndbc: ndbc().get, now: () => now });
    await source.fetch("106p1");
    const first = c.calls.length;
    now += 1000;
    await source.fetch("106p1");
    expect(c.calls.length).toBeGreaterThan(first);
  });

  it("does not bench CDIP for every station over one station's server error", async () => {
    let now = NOW * 1000;
    const c = cdip(() => new UpstreamError("CDIP", 500, "x"));
    const source = createBuoySource({ cdip: c.get, ndbc: ndbc().get, now: () => now });
    expect((await source.fetch("106p1")).source).toBe("ndbc-synthesized");
    const first = c.calls.length;
    now += 1000;
    await source.fetch("106p1");
    expect(c.calls.length).toBeGreaterThan(first);
  });

  it("prefers NOAA's newer spectrum over a stale CDIP record, as the picker does", async () => {
    // The CDIP fixtures are from 2026: months older than NOW, so CDIP's record is stale here.
    const xy = fixture("106p1_xy.ascii.txt");
    const get = async (url: string) => {
      if (url.endsWith("_xy.nc.dds")) return fixture("106p1_xy.dds.txt");
      if (url.endsWith("_rt.nc.dds")) return fixture("106p1_rt.dds.txt");
      if (url.includes("_xy.nc.ascii")) return xy;
      if (url.includes("sstTime")) return fixture("106p1_sst.ascii.txt");
      return fixture("106p1_rt.ascii.txt");
    };
    const source = createBuoySource({ cdip: get, ndbc: ndbc().get, now: () => NOW * 1000 });
    expect((await source.fetch("106p1")).source).toBe("ndbc-synthesized");
  });

  it("serves CDIP itself whenever CDIP answers", async () => {
    const xy = fixture("106p1_xy.ascii.txt");
    const rt = fixture("106p1_rt.ascii.txt");
    const get = async (url: string) => {
      if (url.endsWith("_xy.nc.dds")) return fixture("106p1_xy.dds.txt");
      if (url.endsWith("_rt.nc.dds")) return fixture("106p1_rt.dds.txt");
      if (url.endsWith("xyzSampleRate")) return xy;
      if (url.includes("_xy.nc.ascii")) return xy;
      if (url.includes("sstTime")) return fixture("106p1_sst.ascii.txt");
      return rt;
    };
    const n = ndbc();
    // Fresh as far as the clock knows: an hour after the CDIP fixture's spectrum.
    const source = createBuoySource({ cdip: get, ndbc: n.get, now: () => (1790785800 + 3600) * 1000 });
    const snap = await source.fetch("106p1");
    expect(snap.source).toBe("cdip");
    expect(n.calls).toHaveLength(0);
  });

  it("fails when neither source has the station's data", async () => {
    const source = createBuoySource({
      cdip: cdip(() => new UpstreamError("CDIP", 403, "x")).get,
      ndbc: async () => {
        throw new UpstreamError("NDBC", 404, "y");
      },
      now: () => NOW * 1000,
    });
    await expect(source.fetch("106p1")).rejects.toThrow();
  });

  it("reports a station live from NOAA when CDIP is blocked", async () => {
    const source = createBuoySource({ cdip: cdip(() => new UpstreamError("CDIP", 403, "x")).get, ndbc: ndbc().get, now: () => NOW * 1000 });
    expect(await source.check("106p1")).toBe("live");
  });

  it("reports a station offline when NOAA's newest spectrum is stale too", async () => {
    const source = createBuoySource({ cdip: cdip(() => new UpstreamError("CDIP", 403, "x")).get, ndbc: ndbc().get, now: () => (NOW + 24 * 3600) * 1000 });
    expect(await source.check("106p1")).toBe("offline");
  });
});
