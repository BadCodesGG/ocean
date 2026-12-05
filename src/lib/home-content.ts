// The home page's crawlable copy: the visible About, How it works and FAQ sections, the FAQPage
// JSON-LD and llms-full.txt all read from here, so the three can never say different things.
// Every claim is backed by the code; the comment on each names where, and home-seo.test.ts holds
// the names, counts and sources to it.

import { BUOY_FLEET, SITE_NAME } from "./site";
import { DEFAULT_STATION, STATIONS, type Station } from "./stations";

export type FaqItem = { question: string; answer: string };

/** "a, b and c". */
function list(names: string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

const names = (keep: (s: Station) => boolean) => list(STATIONS.filter(keep).map((s) => s.name));
const hawaii = (s: Station) => s.timeZone === "Pacific/Honolulu";

export const ABOUT: string[] = [
  // stations.ts STATIONS and DEFAULT_STATION; cdip.ts reads the 30-minute displacement record;
  // stationPath gives every other buoy its own page.
  `${SITE_NAME} rebuilds the sea at a real wave buoy as a live 3D scene in your browser. It reads the newest ` +
    `30-minute motion record from one of ${BUOY_FLEET} and plays those waves back as the buoy measured them. ` +
    `It opens at ${DEFAULT_STATION.name} on ${DEFAULT_STATION.region}, and every other buoy has a page of its own.`,
  // waves.ts reconstruct (swell band up to 0.28 Hz from the buoy's displacement); spectrum.ts and
  // ocean.ts (random-phase FFT cascades); ephemeris.ts; weather.ts (Open-Meteo); coast.ts and
  // terrain.ts (Terrain Tiles, fetched by the browser).
  "The long swell is summed from the buoy's own measured motion, so at the buoy the water rises and falls as it " +
    "really did. Shorter waves are filled in from the buoy's directional wave spectrum with random phases. The sun " +
    "and moon are placed for the moment the waves were measured, the clouds, rain, visibility and wind come from " +
    "the Open-Meteo weather model at the buoy, and the coast and sea floor are built from public elevation tiles.",
  // package.json has no auth library and src/app no route that takes a request body; storage.ts
  // SETTING_KEYS are the only things kept.
  "There is no account and nothing to sign in to. The only things kept are your own choices of camera, boat, " +
    "picture quality, volume, light and weather, in this browser's local storage, so they are there on your next visit.",
];

export const HOW_IT_WORKS: { title: string; body: string }[] = [
  {
    title: "Pick a buoy",
    // ocean-view.tsx: the station button and list, greyed "Not reporting" from /api/stations,
    // POLL_MS = 5 minutes.
    body:
      `Open the buoy list at the top left and choose one of the ${STATIONS.length} stations; one that is not ` +
      "reporting right now is greyed out. The waves load from that buoy's latest record, and the page asks for a newer one every five minutes.",
  },
  {
    title: "Watch the sea, a little behind live",
    // timeline.ts: the clock starts at the newest record's first sample and loops a late record;
    // the label in ocean-view.tsx shows height, period, direction and the lag.
    body:
      "The scene starts at the beginning of the newest complete record, so it runs behind real time. The label at " +
      "the bottom shows the wave height, period and direction, the sea temperature where the buoy reports one, and how far behind live it is. If the next record is late, the last half hour replays.",
  },
  {
    title: "Choose a view",
    // ocean-view.tsx CAMERAS and BOATS; the Helm controls show on touch screens.
    body:
      "Float, Orbit, Fly and Tour look at the water from the buoy, around it, freely or on a slow tour. Launch a " +
      "centre console or a skiff and the Helm and Chase views let you drive it with W, A, S and D, or with the on-screen buttons on a touch screen.",
  },
  {
    title: "Set the light and sky",
    // ocean-view.tsx look panel: Live, Dawn, Noon, Dusk, Night, the time slider, WEATHER_PRESETS,
    // the cloud slider, Reset to live, and the sound button (audio.ts makes the sound from noise).
    body:
      "The Light & sky panel sets the time of light (dawn, noon, dusk, night or any minute of the day), the weather " +
      "(clear, showers, squall or storm) and the cloud cover, while the waves stay the buoy's own. Reset to live " +
      "returns to the real conditions. The speaker button turns on a soundscape made in the browser from what the scene shows.",
  },
];

export const FAQ: FaqItem[] = [
  {
    question: "Where does the wave data come from?",
    // cdip.ts CDIP_BASE (CDIP's THREDDS server); buoy-source.ts falls back to ndbc.ts NDBC_BASE;
    // ocean-view.tsx shows "Simulated motion" whenever the source is ndbc-synthesized.
    answer:
      "From CDIP, the Coastal Data Information Program at Scripps Institution of Oceanography, read from its public " +
      "data server. When CDIP cannot be reached, Ocean falls back to the National Data Buoy Center's copy of the same " +
      "buoy's spectrum and simulates the motion from it, and the label says so whenever that happens.",
  },
  {
    question: "Is it really live?",
    // timeline.ts: lag = now minus the newest record's start; the label shows formatLag(status.lag).
    answer:
      "It is delayed live. A buoy publishes each 30-minute motion record only after it ends, so the scene plays the " +
      "newest complete record and runs behind real time by that record's age. The label shows exactly how far behind live it is.",
  },
  {
    question: "Which buoys can I watch?",
    // stations.ts STATIONS, Hawaiʻi by its time zone.
    answer: `${BUOY_FLEET[0].toUpperCase()}${BUOY_FLEET.slice(1)}: ${names(hawaii)} in Hawaiʻi, and ${names((s) => !hawaii(s))} on the US mainland.`,
  },
  {
    question: "Are the light and weather real?",
    // ephemeris.ts and look.ts LIVE_LOOK; weather.ts; ocean-view.tsx "(your setting)" label lines.
    answer:
      "By default, yes. The sun and moon are computed for the moment the waves were measured, and the clouds, rain, " +
      "visibility and wind come from the Open-Meteo forecast model at the buoy. You can change the light and weather " +
      "in the Light & sky panel; the label then says it is your setting, and the waves stay the buoy's own.",
  },
  {
    question: "What do I need to run it?",
    // app.ts UnsupportedError ("it needs WebGL 2", and float textures); quality.ts QUALITIES and auto; ocean-view.tsx
    // starts sound off (setSound(false)).
    answer:
      "A browser with WebGL 2, on a graphics chip that can render to floating-point textures. Picture quality starts on Auto, which picks a preset for your device and draws fewer " +
      "pixels when frames run slow; Low, Medium, High and Max are there to choose yourself. Sound stays off until " +
      "you turn it on, because browsers only play audio after a tap or a click.",
  },
];
