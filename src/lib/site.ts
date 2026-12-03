import type { Metadata } from "next";
import { STATIONS, type Station } from "./stations";

/** The production custom domain, a literal: a relative or deployment URL makes Slack and Facebook drop the image. */
export const SITE_URL = "https://ocean.badcodes.dev";
export const SITE_NAME = "Ocean";
/** What the site is, in the words a search for it would use. */
export const SITE_TAGLINE = "live 3D waves from real wave buoys";
/** The home page's title: the name, then the tagline. */
export const SITE_TITLE = `${SITE_NAME} · ${SITE_TAGLINE}`;
/** The buoys the scene can be set at, as the copy names them. */
export const BUOY_FLEET = `${STATIONS.length} CDIP wave buoys off Hawaiʻi and the US coasts`;
export const SITE_DESCRIPTION = "The sea off Waimea Bay, rebuilt live from what buoy 106 measured.";

export const OG_IMAGE = {
  url: "/og.jpg",
  width: 1200,
  height: 630,
  alt: "A live 3D ocean at golden hour, rebuilt from real wave-buoy measurements.",
};

/**
 * Metadata for one route. Next replaces a layout's `openGraph` and `twitter` wholesale when a route
 * declares its own, so a route that set only its title would otherwise lose the image or carry the
 * layout's title. `path` is relative to `SITE_URL` (the root layout sets `metadataBase`).
 */
export function pageMetadata({ title, description, path }: { title: string; description: string; path: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: SITE_NAME, title, description, url: path, images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [OG_IMAGE.url] },
  };
}

/**
 * The absolute URL of a route as its rendered canonical link spells it: Next writes the home page as
 * the bare origin, with no trailing slash, and every other route as origin plus path.
 */
export function canonicalUrl(path: string): string {
  return path === "/" ? SITE_URL : new URL(path, SITE_URL).href;
}

/** A station page's title: the home title's pattern, with the station named. */
export function stationTitle(station: Station): string {
  return `${SITE_NAME} · ${station.name} · live 3D waves from its wave buoy`;
}

export function stationDescription(station: Station): string {
  return `The sea at ${station.name}, rebuilt live from what its wave buoy measured.`;
}
