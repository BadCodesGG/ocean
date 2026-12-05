/**
 * The CDIP buoys the scene can be set at: live stations with a directional Waverider and a clean
 * displacement feed. The route answers only these, so a request can never reach CDIP for anything else.
 */

export interface Station {
  id: string;
  /** Short name for the picker; CDIP's own long name comes with the data. */
  name: string;
  region: string;
  /** IANA zone the local times are shown in. */
  timeZone: string;
  /**
   * Compass bearing the resting camera faces; by default the peak direction of the waves. Set only
   * where land stands clear of the horizon from the buoy, so the coast is in frame: chosen by eye
   * from the elevation tiles' land profile and a screenshot, keeping the highest land in the frame
   * with open sea beside it.
   */
  facing?: number;
  /** What is in the water, which sets its colour: see SEA in the water shader. */
  sea: Sea;
  /** The same buoy as NOAA's NDBC carries it: the fallback when CDIP cannot be read. */
  ndbc: NdbcStation;
}

/**
 * A CDIP buoy's NDBC twin. Each id is the one whose THREDDS files name the CDIP station in their
 * `comment` attribute, e.g. "Waimea Bay, HI (106)". NDBC's files carry no water depth, so it is
 * kept here, from NDBC's station page.
 */
export interface NdbcStation {
  id: string;
  /** Metres. */
  depth: number;
  /** The spectra file's suffix when it is not `w`: Barbers Point's DWR4 is published as `51212wb9999.nc`. */
  spectra?: "wb";
  /** False where NDBC publishes no standard meteorological file, so no sea temperature. */
  sst?: false;
}

/**
 * clear: the blue of open, nutrient-poor ocean (Hawaiʻi).
 * coastal: shelf water with more plankton, blue-green (southern California, the Atlantic coast).
 * green: cold upwelling rich in plankton, grey-green (northern California to Washington).
 */
export type Sea = "clear" | "coastal" | "green";

export const STATIONS: readonly Station[] = [
  // Faces SW along the North Shore to the Waiʻanae range; the evening sun comes in from the right.
  { id: "106p1", name: "Waimea Bay", region: "Oʻahu", timeZone: "Pacific/Honolulu", facing: 225, sea: "clear", ndbc: { id: "51201", depth: 200 } },
  { id: "238p1", name: "Barbers Point", region: "Oʻahu", timeZone: "Pacific/Honolulu", facing: 355, sea: "clear", ndbc: { id: "51212", depth: 280, spectra: "wb" } },
  { id: "098p1", name: "Mokapu Point", region: "Oʻahu", timeZone: "Pacific/Honolulu", facing: 270, sea: "clear", ndbc: { id: "51202", depth: 81 } },
  { id: "202p1", name: "Hanalei", region: "Kauaʻi", timeZone: "Pacific/Honolulu", facing: 225, sea: "clear", ndbc: { id: "51208", depth: 200, sst: false } },
  { id: "187p1", name: "Pauwela", region: "Maui", timeZone: "Pacific/Honolulu", facing: 192, sea: "clear", ndbc: { id: "51205", depth: 200 } },
  { id: "188p1", name: "Hilo", region: "Hawaiʻi Island", timeZone: "Pacific/Honolulu", facing: 296, sea: "clear", ndbc: { id: "51206", depth: 345 } },
  // No facing where no land shows from the water (the coast too far, too low, or a sliver lost in
  // the haze): Point Reyes, San Nicolas Island, Torrey Pines, Umpqua, Grays Harbor, Oregon Inlet
  // and Fernandina Beach face the swell.
  { id: "029p1", name: "Point Reyes", region: "California", timeZone: "America/Los_Angeles", sea: "green", ndbc: { id: "46214", depth: 600 } },
  { id: "071p1", name: "Harvest", region: "California", timeZone: "America/Los_Angeles", facing: 40, sea: "green", ndbc: { id: "46218", depth: 550 } },
  { id: "067p1", name: "San Nicolas Island", region: "California", timeZone: "America/Los_Angeles", sea: "coastal", ndbc: { id: "46219", depth: 315 } },
  { id: "028p1", name: "Santa Monica Bay", region: "California", timeZone: "America/Los_Angeles", facing: 335, sea: "coastal", ndbc: { id: "46221", depth: 387 } },
  { id: "100p1", name: "Torrey Pines Outer", region: "California", timeZone: "America/Los_Angeles", sea: "coastal", ndbc: { id: "46225", depth: 572 } },
  { id: "139p1", name: "Umpqua Offshore", region: "Oregon", timeZone: "America/Los_Angeles", sea: "green", ndbc: { id: "46229", depth: 180 } },
  { id: "036p1", name: "Grays Harbor", region: "Washington", timeZone: "America/Los_Angeles", sea: "green", ndbc: { id: "46211", depth: 39 } },
  { id: "192p1", name: "Oregon Inlet", region: "North Carolina", timeZone: "America/New_York", sea: "coastal", ndbc: { id: "44095", depth: 18.3 } },
  { id: "132p1", name: "Fernandina Beach", region: "Florida", timeZone: "America/New_York", sea: "coastal", ndbc: { id: "41112", depth: 15.2 } },
];

export const DEFAULT_STATION = STATIONS[0];

export function stationById(id: string): Station | undefined {
  return STATIONS.find((s) => s.id === id);
}

/** A station's name as a URL segment: "Torrey Pines Outer" is `torrey-pines-outer`. */
export function slug(station: Station): string {
  return station.name
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u02bb\u02bc']/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function stationBySlug(segment: string): Station | undefined {
  return STATIONS.find((s) => slug(s) === segment);
}

/** Where a station's page is: the default station is the home page, every other one is its name. */
export function stationPath(station: Station): string {
  return station.id === DEFAULT_STATION.id ? "/" : `/${slug(station)}`;
}

/**
 * Old and alternative addresses, sent on for good: each station's CDIP id (the pages were once
 * addressed by it), and the default station's own name, which is the home page.
 */
export function stationRedirects(): { source: string; destination: string; permanent: true }[] {
  return [
    ...STATIONS.map((s) => ({ source: `/${s.id}`, destination: stationPath(s), permanent: true as const })),
    { source: `/${slug(DEFAULT_STATION)}`, destination: "/", permanent: true as const },
  ];
}
