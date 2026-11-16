import { describe, it, expect } from "vitest";
import { matchesRegionPref, parsePref, isBroaderThan } from "./geo-regions";

describe("matchesRegionPref", () => {
  const bzh = { region: "Bretagne", country: "France" };
  it("matches a whole country, continent and region", () => {
    expect(matchesRegionPref("France", bzh)).toBe(true);
    expect(matchesRegionPref("Europe", bzh)).toBe(true);
    expect(matchesRegionPref("France > Bretagne", bzh)).toBe(true);
    expect(matchesRegionPref("France > Normandie", bzh)).toBe(false);
    expect(matchesRegionPref("Afrique", bzh)).toBe(false);
  });
  it("keeps legacy bare region names working, accents and case ignored", () => {
    expect(matchesRegionPref("Bretagne", bzh)).toBe(true);
    expect(matchesRegionPref("ile-de-france", { region: "Île-de-France", country: null })).toBe(true);
  });
  it("treats a place without country but with a French region as French", () => {
    expect(matchesRegionPref("France", { region: "Occitanie", country: null })).toBe(true);
  });
  it("accepts ISO codes and does not mix countries", () => {
    expect(matchesRegionPref("France", { region: "X", country: "FR" })).toBe(true);
    expect(matchesRegionPref("Espagne > Catalogne", { region: "Catalogne", country: "France" })).toBe(false);
  });
  it("orders broader and narrower prefs", () => {
    expect(isBroaderThan("Europe", "France > Bretagne")).toBe(true);
    expect(isBroaderThan("France", "France > Bretagne")).toBe(true);
    expect(isBroaderThan("France > Bretagne", "France")).toBe(false);
    expect(parsePref("Bretagne")).toEqual({ kind: "region", country: "France", region: "Bretagne" });
  });
});
