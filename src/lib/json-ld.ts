import { BUOY_FLEET, SITE_NAME, SITE_URL } from "./site";

/** Who made the site, as the README's credit and NOTICE name it: the BadCodes brand. */
const AUTHOR = { "@type": "Organization", name: "BadCodes", url: "https://badcodes.dev" } as const;

/** The site as schema.org structured data, written once into the root layout. */
export const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE_NAME,
  url: SITE_URL,
  description: `The sea at a real wave buoy, rebuilt live in 3D in your browser from ${BUOY_FLEET}.`,
  author: AUTHOR,
  applicationCategory: "EntertainmentApplication",
  operatingSystem: "Any (web browser)",
} as const;

/** JSON for an inline script: `<` is escaped so no value can close the script tag. */
export function jsonLdHtml(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
