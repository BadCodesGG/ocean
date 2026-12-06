import { faqPage, graph, siteNode, webApplication } from "./seo-kit";
import { FAQ } from "./home-content";
import { BUOY_FLEET, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./site";

/**
 * The site as schema.org structured data, written once into the root layout: the ocean.badcodes.dev
 * WebSite (part of badcodes.dev, authored by its Person; both ids are defined on badcodes.dev) and
 * the app in it.
 */
export const SITE_JSON_LD = graph(
  siteNode({ url: SITE_URL, name: SITE_NAME, description: SITE_DESCRIPTION }),
  webApplication({
    url: SITE_URL,
    name: SITE_NAME,
    description: `The sea at a real wave buoy, rebuilt live in 3D in your browser from ${BUOY_FLEET}.`,
    applicationCategory: "EntertainmentApplication",
    operatingSystem: "Any (web browser)",
    image: `${SITE_URL}/og.jpg`,
  }),
);

/** The home page's own addition: the FAQ it shows. */
export const HOME_JSON_LD = graph(faqPage(FAQ));
