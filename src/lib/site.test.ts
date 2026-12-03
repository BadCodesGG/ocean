import { describe, expect, it, vi } from "vitest";
// next/font only exists inside the Next build; the layout needs it to load.
vi.mock("next/font/google", () => ({ Geist: () => ({ variable: "" }), Geist_Mono: () => ({ variable: "" }) }));

import { metadata as layoutMetadata } from "@/app/layout";
import { metadata as homeMetadata } from "@/app/page";
import { generateMetadata as stationMetadata } from "@/app/[station]/page";
import { homeHeading, jsonLdHtml, OG_IMAGE, pageMetadata, SITE_DESCRIPTION, SITE_JSON_LD, SITE_TITLE, SITE_URL, stationHeading, stationTitle } from "./site";
import { DEFAULT_STATION, slug, STATIONS, stationPath } from "./stations";

function expectShareImage(m: Awaited<ReturnType<typeof stationMetadata>>) {
  expect(m.openGraph?.images).toEqual([OG_IMAGE]);
  expect(m.twitter?.images).toEqual([OG_IMAGE.url]);
  expect(OG_IMAGE.url).toBe("/og.jpg");
}

describe("share metadata", () => {
  it("is anchored to the https custom domain", () => {
    expect(SITE_URL).toBe("https://ocean.badcodes.dev");
    expect(String(layoutMetadata.metadataBase)).toBe("https://ocean.badcodes.dev/");
  });

  it("gives the root layout and the home route the share image", () => {
    expectShareImage(layoutMetadata);
    expectShareImage(homeMetadata);
    expect(homeMetadata.openGraph).toMatchObject({ url: "/" });
  });

  it("titles the home page for search, the same on the page, its card and its tweet", () => {
    expect(SITE_TITLE).toBe("Ocean · live 3D waves from real wave buoys");
    for (const m of [layoutMetadata, homeMetadata]) {
      expect(m.title).toBe(SITE_TITLE);
      expect(m.description).toBe(SITE_DESCRIPTION);
      expect(m.openGraph).toMatchObject({ siteName: "Ocean", title: SITE_TITLE, description: SITE_DESCRIPTION });
      expect(m.twitter).toMatchObject({ title: SITE_TITLE, description: SITE_DESCRIPTION });
    }
  });

  it("gives every station route the share image, its own title, description and address", async () => {
    for (const station of STATIONS.filter((s) => s !== DEFAULT_STATION)) {
      const m = await stationMetadata({ params: Promise.resolve({ station: slug(station) }) } as never);
      expectShareImage(m);
      const title = `Ocean · ${station.name} · live 3D waves from its wave buoy`;
      const description = `The sea at ${station.name}, rebuilt live from what its wave buoy measured.`;
      expect(stationTitle(station)).toBe(title);
      expect(m).toMatchObject({ title, description });
      expect(m.openGraph).toMatchObject({ title, url: stationPath(station), description });
      expect(m.twitter).toMatchObject({ card: "summary_large_image", title, description });
      expect(m.alternates?.canonical).toBe(stationPath(station));
    }
  });

  it("pageMetadata carries the image and its own title, never the layout's", () => {
    const m = pageMetadata({ title: "T", description: "D", path: "/p" });
    expect(m.openGraph).toMatchObject({ type: "website", siteName: "Ocean", title: "T", description: "D", url: "/p" });
    expectShareImage(m);
  });
});

describe("station titles", () => {
  it("keep to a length a results page shows whole", () => {
    const longest = Math.max(...STATIONS.map((s) => stationTitle(s).length));
    expect(longest).toBeLessThanOrEqual(62);
  });
});

describe("page headings", () => {
  it("name the app on the home page, with an intro true to what it does", () => {
    const { title, intro } = homeHeading();
    expect(title).toBe("Ocean: live 3D waves from real wave buoys");
    expect(intro).toContain(`${STATIONS.length} CDIP wave buoys`);
    expect(intro).toContain(DEFAULT_STATION.name);
    expect(intro).not.toMatch(/\u2014/);
  });

  it("name the station on its own page", () => {
    for (const station of STATIONS) {
      const { title, intro } = stationHeading(station);
      expect(title).toBe(`Ocean: live 3D waves at ${station.name}`);
      expect(intro).toContain(station.name);
      expect(intro).toContain(station.region);
    }
  });
});

describe("structured data", () => {
  it("describes the site as a web application by BadCodes", () => {
    expect(SITE_JSON_LD).toMatchObject({
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "Ocean",
      url: SITE_URL,
      author: { "@type": "Organization", name: "BadCodes", url: "https://badcodes.dev" },
      operatingSystem: "Any (web browser)",
    });
    expect(SITE_JSON_LD.description.length).toBeGreaterThan(20);
    expect(SITE_JSON_LD.applicationCategory).toMatch(/Application$/);
  });

  it("serialises to JSON that cannot close its script tag", () => {
    const html = jsonLdHtml({ a: "</script><script>alert(1)</script>" });
    expect(html).not.toContain("<");
    expect(JSON.parse(html)).toEqual({ a: "</script><script>alert(1)</script>" });
    expect(JSON.parse(jsonLdHtml(SITE_JSON_LD))).toEqual(SITE_JSON_LD);
  });
});
