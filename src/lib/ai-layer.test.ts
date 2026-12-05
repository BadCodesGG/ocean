import { existsSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as indexNowKey } from "@/app/indexnow/[key]/route";
import { GET as llmsFull } from "@/app/llms-full.txt/route";
import { GET as llms } from "@/app/llms.txt/route";
import { ABOUT, FAQ, HOW_IT_WORKS } from "./home-content";
import { canonicalUrl } from "./site";
import { STATIONS, stationPath } from "./stations";

describe("llms.txt", () => {
  it("is plain text that names the site and links every buoy's page and the full text", async () => {
    const res = await llms();
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    const body = await res.text();
    expect(body.startsWith("# Ocean\n")).toBe(true);
    for (const station of STATIONS) expect(body).toContain(`(${canonicalUrl(stationPath(station))})`);
    expect(body).toContain("(https://ocean.badcodes.dev/llms-full.txt)");
    expect(body).toContain("(https://badcodes.dev)");
  });
});

describe("llms-full.txt", () => {
  it("carries the home page's copy itself: About, every step and every FAQ answer", async () => {
    const res = await llmsFull();
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    const body = await res.text();
    expect(body.startsWith("# Ocean\n")).toBe(true);
    for (const p of ABOUT) expect(body).toContain(p);
    for (const step of HOW_IT_WORKS) expect(body).toContain(step.body);
    for (const f of FAQ) {
      expect(body).toContain(`### ${f.question}`);
      expect(body).toContain(f.answer);
    }
  });
});

describe("IndexNow key file", () => {
  const ask = (key: string) => indexNowKey(new Request(`http://localhost/${key}.txt`), { params: Promise.resolve({ key }) });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("edge 6: is a 404 while INDEXNOW_KEY is unset", async () => {
    vi.stubEnv("INDEXNOW_KEY", undefined);
    expect((await ask("abcdef0123456789")).status).toBe(404);
  });

  it("edge 6: is a 404 for any key but the configured one, and the key itself for that one", async () => {
    vi.stubEnv("INDEXNOW_KEY", "abcdef0123456789");
    expect((await ask("0123456789abcdef")).status).toBe(404);
    const right = await ask("abcdef0123456789");
    expect(right.status).toBe(200);
    expect(await right.text()).toBe("abcdef0123456789");
  });

  it("edge 6: is reached by a rewrite that the llms files, being routes of their own, are served before", async () => {
    const { default: nextConfig } = await import("../../next.config");
    const rewrites = await nextConfig.rewrites?.();
    // An array is Next's afterFiles list: checked after the app's own routes, so /llms-full.txt
    // (whose name would fit the key pattern) is still answered by its route.
    expect(Array.isArray(rewrites)).toBe(true);
    expect(rewrites).toEqual([{ source: "/:key([A-Za-z0-9-]{8,128}).txt", destination: "/indexnow/:key" }]);
    expect(existsSync("src/app/llms-full.txt/route.ts")).toBe(true);
    expect(existsSync("src/app/llms.txt/route.ts")).toBe(true);
  });
});
