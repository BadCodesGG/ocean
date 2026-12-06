import { describe, expect, it, vi } from "vitest";
// next/font only exists inside the Next build; the layout needs it to load.
vi.mock("next/font/google", () => ({ Geist: () => ({ variable: "" }), Geist_Mono: () => ({ variable: "" }) }));

import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { metadata as homeMetadata } from "@/app/page";
import { generateMetadata as stationMetadata, generateStaticParams } from "@/app/[station]/page";
import { canonicalUrl } from "./site";

const AI_BOTS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended", "CCBot"];

describe("robots.txt", () => {
  it("edge 4: names all 11 AI crawlers only to allow them, and every group closes only the IndexNow folder", () => {
    const rules = [robots().rules].flat();
    expect(rules.map((r) => r.userAgent)).toEqual(["*", ...AI_BOTS]);
    for (const rule of rules) {
      expect(rule.allow).toBe("/");
      // The API routes stay open, so a rendering crawler can fetch what the pages draw from.
      expect([rule.disallow ?? []].flat()).toEqual(["/indexnow/"]);
    }
  });

  it("points at the sitemap on the custom domain", () => {
    expect(robots().sitemap).toBe("https://ocean.badcodes.dev/sitemap.xml");
  });
});

describe("sitemap.xml", () => {
  it("lists exactly the routes the app builds: the home page and each station page", () => {
    const paths = sitemap().map((entry) => new URL(entry.url).pathname);
    const built = ["/", ...generateStaticParams().map((p) => `/${p.station}`)];
    expect([...paths].sort()).toEqual([...built].sort());
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("spells each URL as that page's rendered canonical link", async () => {
    const canonicals = [canonicalUrl(String(homeMetadata.alternates?.canonical))];
    for (const params of generateStaticParams()) {
      const m = await stationMetadata({ params: Promise.resolve(params) } as never);
      canonicals.push(canonicalUrl(String(m.alternates?.canonical)));
    }
    expect(sitemap().map((entry) => entry.url).sort()).toEqual(canonicals.sort());
    expect(canonicalUrl("/")).toBe("https://ocean.badcodes.dev");
    expect(canonicalUrl("/mokapu-point")).toBe("https://ocean.badcodes.dev/mokapu-point");
  });
});

describe("duplicate hosts", () => {
  it("send noindex on every host except the custom domain", async () => {
    const { default: nextConfig } = await import("../../next.config");
    const rules = (await nextConfig.headers?.()) ?? [];
    const noindex = rules.filter((rule) => rule.headers.some((h) => h.key === "X-Robots-Tag" && h.value === "noindex"));
    expect(noindex).toHaveLength(1);
    expect(noindex[0].source).toBe("/:path*");
    expect(noindex[0].has).toBeUndefined();
    expect(noindex[0].missing).toEqual([{ type: "host", value: new URL(canonicalUrl("/")).host }]);
  });
});
