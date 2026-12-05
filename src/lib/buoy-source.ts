import { checkBuoy, defaultCdipFetcher, fetchBuoy, STALE_SECONDS, type Availability, type BuoySnapshot } from "./cdip";
import { defaultNdbcFetcher, fetchNdbc, fetchNdbcSpectrum } from "./ndbc";
import { UpstreamError, type Fetcher } from "./opendap";
import { stationById } from "./stations";
import { seedFor, synthesizeRecord } from "./synthesize";

/**
 * Where a station's waves come from. CDIP first, always: only it has the buoy's real motion. When
 * CDIP cannot be read, NOAA's NDBC copy of the same buoy's spectrum, with the motion synthesized from
 * it and the snapshot marked so the page can say so. Once CDIP refuses us (an HTTP 403, as its load
 * balancer gives some hosting providers' addresses) or cannot be reached, it is left alone for a few
 * minutes, then tried again, so the site goes back to CDIP by itself when CDIP lets it.
 */

/** How long CDIP is left alone after refusing us or being unreachable. */
export const CDIP_RETRY_MS = 5 * 60_000;

/**
 * A failure that says CDIP as a whole is out of reach (refused or not answering), rather than one
 * station's file or data being bad: only these bench CDIP for every station. A 5xx can be one file.
 */
function unreachable(error: unknown): boolean {
  if (error instanceof UpstreamError) return error.status === 403 || error.status === 429;
  // fetch's network failure is a TypeError; its timeout an AbortError or TimeoutError.
  return error instanceof Error && ["TypeError", "AbortError", "TimeoutError"].includes(error.name);
}

export function createBuoySource({ cdip, ndbc, now }: { cdip: Fetcher; ndbc: Fetcher; now: () => number }) {
  let cdipDownUntil = 0;
  const cdipUp = () => now() >= cdipDownUntil;
  const watched: Fetcher = (url) =>
    cdip(url).catch((error: unknown) => {
      if (unreachable(error)) cdipDownUntil = now() + CDIP_RETRY_MS;
      throw error;
    });

  function twin(station: string) {
    const known = stationById(station);
    if (!known) throw new Error(`unknown station ${station}`);
    return known;
  }

  async function fromNdbc(station: string): Promise<BuoySnapshot> {
    const known = twin(station);
    const { spectrum, sst, latitude, longitude } = await fetchNdbc(known.ndbc, ndbc);
    const record = synthesizeRecord(spectrum, known.ndbc.depth, seedFor(station, spectrum.time));
    return {
      station,
      name: `${known.name}, NDBC ${known.ndbc.id}`,
      latitude,
      longitude,
      depth: known.ndbc.depth,
      record,
      spectrum,
      sst: sst && Math.abs(sst.time - spectrum.time) < STALE_SECONDS ? sst : null,
      source: "ndbc-synthesized",
    };
  }

  return {
    /** The station's snapshot from CDIP, or from NDBC with synthesized motion when CDIP fails. */
    async fetch(station: string): Promise<BuoySnapshot> {
      if (!cdipUp()) return fromNdbc(station);
      let measured: BuoySnapshot;
      try {
        measured = await fetchBuoy(station, watched);
      } catch (error) {
        console.warn("buoy: CDIP failed, trying NDBC", station, error instanceof Error ? error.message : error);
        return fromNdbc(station);
      }
      if (now() / 1000 - measured.spectrum.time < STALE_SECONDS) return measured;
      // CDIP has stopped updating: NOAA's copy may be newer, and the picker (check) counts it as live,
      // so the scene must show it too. The real motion wins whenever NOAA has nothing newer.
      const copy = await fromNdbc(station).catch(() => null);
      return copy && copy.spectrum.time > measured.spectrum.time ? copy : measured;
    },

    /** Live when either source has a recent usable spectrum. */
    async check(station: string): Promise<Availability> {
      if (cdipUp() && (await checkBuoy(station, watched, now() / 1000)) === "live") return "live";
      try {
        const spectrum = await fetchNdbcSpectrum(twin(station).ndbc, ndbc);
        return now() / 1000 - spectrum.time < STALE_SECONDS ? "live" : "offline";
      } catch {
        return "offline";
      }
    },
  };
}

/** The one the routes use: real fetches, shared state per server instance. */
export const buoySource = createBuoySource({ cdip: defaultCdipFetcher, ndbc: defaultNdbcFetcher, now: Date.now });
