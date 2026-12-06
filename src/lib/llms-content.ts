import { ABOUT, FAQ, HOW_IT_WORKS } from "./home-content";
import { llmsFullTxt, llmsTxt, ROOT_URL } from "./seo-kit";
import { canonicalUrl, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE } from "./site";
import { STATIONS, stationPath } from "./stations";

const details = ABOUT.join("\n\n");

/** /llms.txt: what the site is and where to read more. */
export function llmsIndex(): string {
  return llmsTxt({
    name: SITE_NAME,
    summary: SITE_DESCRIPTION,
    details,
    sections: [
      {
        title: "Pages",
        links: [
          { title: SITE_TITLE, url: canonicalUrl("/"), description: "the live scene, with About, How it works and FAQ" },
          { title: "Full text", url: canonicalUrl("/llms-full.txt"), description: "the home page's copy as plain Markdown" },
        ],
      },
      {
        title: "Buoys",
        links: STATIONS.map((s) => ({ title: s.name, url: canonicalUrl(stationPath(s)), description: `the sea at CDIP buoy ${s.id.slice(0, 3)}, ${s.region}` })),
      },
      {
        title: "About the author",
        links: [{ title: "badcodes.dev", url: ROOT_URL, description: "the other apps by the same author" }],
      },
    ],
  });
}

/** /llms-full.txt: the home page's copy itself. */
export function llmsFull(): string {
  return llmsFullTxt({
    name: SITE_NAME,
    summary: SITE_DESCRIPTION,
    details,
    sections: [
      { title: "How it works", entries: HOW_IT_WORKS.map((step) => ({ title: step.title, body: step.body })) },
      { title: "FAQ", entries: FAQ.map((item) => ({ title: item.question, body: item.answer })) },
    ],
  });
}
