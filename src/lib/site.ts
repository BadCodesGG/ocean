import type { Metadata } from "next";
import { DEFAULT_STATION, STATIONS, type Station } from "./stations";

/** The production custom domain, a literal: a relative or deployment URL makes Slack and Facebook drop the image. */
export const SITE_URL = "https://ocean.badcodes.dev";
export const SITE_NAME = "Ocean";
/** The home page's title: the name, then what a search for it would ask for. */
export const SITE_TITLE = `${SITE_NAME} · live 3D waves from real wave buoys`;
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

/** The visually hidden heading and intro a page serves for crawlers and screen readers. */
export interface PageHeading {
  title: string;
  intro: string;
}

export function homeHeading(): PageHeading {
  return {
    title: `${SITE_NAME}: live 3D waves from real wave buoys`,
    intro:
      `Ocean reads the latest motion record from one of ${STATIONS.length} CDIP wave buoys off Hawaiʻi and the US coasts ` +
      `and rebuilds that water live in 3D in your browser. This is ${DEFAULT_STATION.name}, with the real sun, moon, weather and coastline at that place.`,
  };
}

export function stationHeading(station: Station): PageHeading {
  return {
    title: `${SITE_NAME}: live 3D waves at ${station.name}`,
    intro:
      `The sea at ${station.name}, ${station.region}, rebuilt live in 3D in your browser from what its CDIP wave buoy measured, ` +
      "with the sun, moon and weather of the moment its waves were recorded.",
  };
}

/** The site as schema.org structured data, written once into the root layout. */
export const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE_NAME,
  url: SITE_URL,
  description: `The sea at a real wave buoy, rebuilt live in 3D in your browser from ${STATIONS.length} CDIP wave buoys off Hawaiʻi and the US coasts.`,
  author: { "@type": "Organization", name: "BadCodes", url: "https://badcodes.dev" },
  applicationCategory: "EntertainmentApplication",
  operatingSystem: "Any (web browser)",
};

/** JSON for an inline script: `<` is escaped so no value can close the script tag. */
export function jsonLdHtml(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
