import { describe, expect, it } from "vitest";
import { HOME_HEADING, stationHeading } from "./page-copy";
import { DEFAULT_STATION, STATIONS } from "./stations";

const EM_DASH = /\u2014/;

describe("page headings", () => {
  it("name the app on the home page, with an intro true to what it does", () => {
    expect(HOME_HEADING.title).toBe("Ocean: live 3D waves from real wave buoys");
    expect(HOME_HEADING.intro).toContain(`${STATIONS.length} CDIP wave buoys`);
    expect(HOME_HEADING.intro).toContain(DEFAULT_STATION.name);
    expect(HOME_HEADING.intro).not.toMatch(EM_DASH);
  });

  it("name the station on its own page", () => {
    for (const station of STATIONS) {
      const { title, intro } = stationHeading(station);
      expect(title).toBe(`Ocean: live 3D waves at ${station.name}`);
      expect(intro).toContain(`${station.name}, ${station.region}`);
      expect(intro).not.toMatch(EM_DASH);
    }
  });
});
