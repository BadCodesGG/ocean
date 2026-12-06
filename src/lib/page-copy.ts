import { BUOY_FLEET, SITE_NAME, SITE_TAGLINE } from "./site";
import { DEFAULT_STATION, type Station } from "./stations";

/** A page's heading and intro: visible above the home page's copy, visually hidden on a station page. */
export interface HeadingCopy {
  /** Rendered as the page's one `<h1>`. */
  title: string;
  /** Rendered as the paragraph under it. */
  intro: string;
}

export const HOME_HEADING: HeadingCopy = {
  title: `${SITE_NAME}: ${SITE_TAGLINE}`,
  intro:
    `Ocean reads the latest motion record from one of ${BUOY_FLEET} and rebuilds that water live in 3D in your browser. ` +
    `This is ${DEFAULT_STATION.name}, with the real sun, moon, weather and coastline at that place.`,
};

export function stationHeading(station: Station): HeadingCopy {
  return {
    title: `${SITE_NAME}: live 3D waves at ${station.name}`,
    intro:
      `The sea at ${station.name}, ${station.region}, rebuilt live in 3D in your browser from what its CDIP wave buoy measured, ` +
      "with the sun and moon of the moment its waves were measured and the weather forecast at the buoy.",
  };
}
