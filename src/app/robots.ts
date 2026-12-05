import type { MetadataRoute } from "next";
import { robotsWithAiCrawlers } from "@/lib/seo-kit";
import { SITE_URL } from "@/lib/site";

/**
 * Crawlers may read everything, and every AI crawler is named only to allow it (owner decision,
 * 2026-12-05). The API routes stay open on purpose: the station pages draw from /api/buoy and
 * /api/stations in the browser, so a crawler that renders a page needs them too. /indexnow/ is the
 * rewrite target behind /<key>.txt, so it stays closed to all.
 */
export default function robots(): MetadataRoute.Robots {
  return robotsWithAiCrawlers({ siteUrl: SITE_URL, disallow: ["/indexnow/"] });
}
