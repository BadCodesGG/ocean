import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HomeView } from "@/components/home-view";
import { QUALITIES } from "@/engine/quality";
import { CDIP_BASE } from "./cdip";
import { WEATHER_PRESETS } from "./conditions";
import { ABOUT, FAQ, HOW_IT_WORKS } from "./home-content";
import { NDBC_BASE } from "./ndbc";
import { HOME_HEADING } from "./page-copy";
import { SETTING_KEYS } from "./storage";
import { STATIONS } from "./stations";
import { TERRAIN_TILES } from "./terrain";

// The home page as the server renders it: what a crawler, or a reader without JavaScript, gets.
const html = renderToStaticMarkup(createElement(HomeView));

/** Markup to plain text: tags dropped, the entities React writes decoded, whitespace collapsed. */
function text(markup: string): string {
  return markup
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

type Node = Record<string, unknown>;

function jsonLdNodes(markup: string): Node[] {
  const nodes: Node[] = [];
  for (const [, body] of markup.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    const data = JSON.parse(body) as Node & { "@graph"?: Node[] };
    nodes.push(...(data["@graph"] ?? [data]));
  }
  return nodes;
}

const visible = text(html);
const copy = [...ABOUT, ...HOW_IT_WORKS.flatMap((s) => [s.title, s.body]), ...FAQ.flatMap((f) => [f.question, f.answer])].join(" ");
const source = (path: string) => readFileSync(path, "utf8");

describe("home page copy", () => {
  it("edge 1: the server HTML has exactly one <h1>, the visible page title", () => {
    expect(html.match(/<h1[\s>]/g) ?? []).toHaveLength(1);
    expect(html).toMatch(new RegExp(`<h1[^>]*>${HOME_HEADING.title}</h1>`));
    // Not the visually hidden heading the station pages keep.
    expect(html).not.toContain("sr-only");
  });

  it("edge 2: the FAQPage entries equal the visible FAQ, question for question", () => {
    const faq = jsonLdNodes(html).find((n) => n["@type"] === "FAQPage") as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] } | undefined;
    expect(faq, "no FAQPage node").toBeDefined();
    expect(FAQ.length).toBeGreaterThanOrEqual(4);
    expect(FAQ.length).toBeLessThanOrEqual(6);
    expect(faq!.mainEntity.map((q) => [q.name, q.acceptedAnswer.text])).toEqual(FAQ.map((f) => [f.question, f.answer]));
    for (const f of FAQ) {
      expect(visible).toContain(f.question);
      expect(visible).toContain(f.answer);
    }
  });

  it("shows the About and How it works copy, at least 300 words of it, with no em dash", () => {
    for (const p of ABOUT) expect(visible).toContain(p);
    for (const step of HOW_IT_WORKS) {
      expect(visible).toContain(step.title);
      expect(visible).toContain(step.body);
    }
    expect(visible).toContain(HOME_HEADING.intro);
    expect(visible.split(" ").filter((w) => /[A-Za-z0-9]/.test(w)).length).toBeGreaterThanOrEqual(300);
    expect(copy).not.toMatch(/—/);
  });

  it("links back to badcodes.dev", () => {
    expect(html).toMatch(/<a [^>]*href="https:\/\/badcodes\.dev"[^>]*>Part of badcodes\.dev<\/a>/);
  });

  it("edge 5: the scene comes first in the one <main>, and the copy sits below it with a link down to it", () => {
    expect(html.match(/<main[\s>]/g) ?? []).toHaveLength(1);
    const main = html.indexOf("<main");
    const mainEnd = html.indexOf("</main>");
    const link = html.indexOf('href="#about"');
    const h1 = html.indexOf("<h1");
    expect(main).toBeGreaterThanOrEqual(0);
    expect(html.indexOf("<canvas")).toBeGreaterThan(main);
    // Outside the scene's <main>, so the smoke test's reads of the on-screen label never see it.
    expect(mainEnd).toBeLessThan(link);
    expect(link).toBeLessThan(h1);
    expect(html).toContain('id="about"');
  });
});

// Edge 3: each claim the copy makes, held to the code that makes it true.
describe("every claim in the copy is backed by the code", () => {
  it("names every buoy the app can show, and counts them right", () => {
    expect(copy).toContain(`${STATIONS.length} CDIP wave buoys`);
    for (const station of STATIONS) expect(copy).toContain(station.name);
  });

  it("names the data sources the server and browser really read", () => {
    expect(CDIP_BASE).toContain("cdip.ucsd.edu");
    expect(NDBC_BASE).toContain("ndbc.noaa.gov");
    expect(source("src/lib/weather.ts")).toContain("https://api.open-meteo.com/");
    expect(TERRAIN_TILES).toMatch(/^https:\/\/elevation-tiles/);
    for (const name of ["CDIP", "Scripps Institution of Oceanography", "National Data Buoy Center", "Open-Meteo", "elevation tiles"]) expect(copy).toContain(name);
    // The fallback is disclosed on screen whenever it is in use.
    expect(source("src/components/ocean-view.tsx")).toContain("Simulated motion");
  });

  it("names only the cameras, boats, weather and quality settings the controls offer", () => {
    const view = source("src/components/ocean-view.tsx");
    for (const camera of ["Float", "Orbit", "Fly", "Helm", "Chase", "Tour"]) {
      expect(view).toContain(`name: "${camera}"`);
      expect(copy).toContain(camera);
    }
    for (const boat of ["Centre console", "Skiff"]) {
      expect(view).toContain(`name: "${boat}"`);
      expect(copy.toLowerCase()).toContain(boat.toLowerCase());
    }
    expect(view).toContain('aria-label="Helm controls"');
    for (const w of WEATHER_PRESETS) expect(copy.toLowerCase()).toContain(w);
    for (const q of QUALITIES) expect(copy).toContain(q[0].toUpperCase() + q.slice(1));
    for (const control of ["Light & sky", "Reset to live", "Dawn", "Noon", "Dusk", "Night"]) expect(view).toContain(control.replace("&", "&amp;"));
    // The picker asks for a newer record every five minutes.
    expect(view).toContain("POLL_MS = 5 * 60_000");
    expect(copy).toContain("every five minutes");
  });

  it("says what is stored, and nothing else is: settings in localStorage under the listed keys", () => {
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return files(path);
        return /\.tsx?$/.test(name) && !name.includes(".test.") ? [path] : [];
      });
    const all = files("src").map((f) => source(f));
    for (const s of all) expect(s).not.toMatch(/sessionStorage|indexedDB|document\.cookie|serviceWorker/);
    expect(Object.keys(SETTING_KEYS).sort()).toEqual(["boat", "camera", "look", "quality", "volume"]);
    expect(copy).toContain("local storage");
    // No account: nothing to sign in with, and no route that takes a request body.
    expect(Object.keys(JSON.parse(source("package.json")).dependencies).sort()).toEqual(["next", "react", "react-dom", "three"]);
    for (const s of files("src/app").map((f) => source(f))) expect(s).not.toMatch(/export (async )?(function|const) (POST|PUT|PATCH|DELETE)\b/);
    // No offline claim: there is no service worker to back one.
    expect(copy.toLowerCase()).not.toContain("offline");
  });

  it("states the needs the engine enforces: WebGL 2, and sound that starts off", () => {
    expect(source("src/engine/app.ts")).toContain("it needs WebGL 2");
    expect(copy).toContain("WebGL 2");
    expect(source("src/engine/app.ts")).toContain("cannot render to float textures");
    expect(copy).toContain("render to floating-point textures");
    expect(source("src/components/ocean-view.tsx")).toContain("setSound(false)");
  });
});
