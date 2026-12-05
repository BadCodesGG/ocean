import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HomeView } from "@/components/home-view";
import { SITE_JSON_LD } from "./json-ld";

type Node = Record<string, unknown>;
const nodes = (SITE_JSON_LD["@graph"] as Node[]) ?? [];
const byType = (type: string) => nodes.filter((n) => n["@type"] === type);

describe("structured data", () => {
  it("is one graph: the ocean.badcodes.dev WebSite, part of badcodes.dev and authored by its Person", () => {
    expect(SITE_JSON_LD["@context"]).toBe("https://schema.org");
    const [site] = byType("WebSite");
    expect(site).toMatchObject({
      "@id": "https://ocean.badcodes.dev/#website",
      name: "Ocean",
      url: "https://ocean.badcodes.dev",
      isPartOf: { "@id": "https://badcodes.dev/#website" },
      author: { "@id": "https://badcodes.dev/#person" },
      publisher: { "@id": "https://badcodes.dev/#organization" },
    });
  });

  it("keeps the WebApplication, now inside that site", () => {
    const apps = byType("WebApplication");
    expect(apps).toHaveLength(1);
    expect(apps[0]).toMatchObject({
      name: "Ocean",
      url: "https://ocean.badcodes.dev",
      applicationCategory: "EntertainmentApplication",
      operatingSystem: "Any (web browser)",
      isPartOf: { "@id": "https://ocean.badcodes.dev/#website" },
      author: { "@id": "https://badcodes.dev/#person" },
    });
    expect(apps[0].description).toContain("CDIP wave buoys");
  });

  it("is not repeated by the home page, which adds only its FAQ", () => {
    const html = renderToStaticMarkup(createElement(HomeView));
    const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]) as Node);
    const types = scripts.flatMap((s) => ((s["@graph"] as Node[]) ?? [s]).map((n) => n["@type"]));
    expect(types).toEqual(["FAQPage"]);
  });
});
