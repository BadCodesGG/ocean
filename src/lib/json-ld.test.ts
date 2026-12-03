import { describe, expect, it } from "vitest";
import { jsonLdHtml, SITE_JSON_LD } from "./json-ld";
import { SITE_URL } from "./site";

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
    expect(SITE_JSON_LD.description).toContain("CDIP wave buoys");
    expect(SITE_JSON_LD.applicationCategory).toMatch(/Application$/);
  });

  it("serialises to JSON that cannot close its script tag", () => {
    const html = jsonLdHtml({ a: "</script><script>alert(1)</script>" });
    expect(html).not.toContain("<");
    expect(JSON.parse(html)).toEqual({ a: "</script><script>alert(1)</script>" });
    expect(JSON.parse(jsonLdHtml(SITE_JSON_LD))).toEqual(SITE_JSON_LD);
  });
});
