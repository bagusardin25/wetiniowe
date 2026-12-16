import { describe, expect, it } from "vitest";
import { stateInfo, STATES } from "./states";

describe("STATES", () => {
  it("lists all 36 states plus FCT Abuja", () => {
    expect(STATES).toHaveLength(37);
  });

  it("includes verified official HTTPS portals for major Nigerian states", () => {
    expect(stateInfo("LA")).toMatchObject({ portalName: "LIRS eTax", portalUrl: "https://etax.lirs.net" });
    expect(stateInfo("FC")).toMatchObject({ portalName: "FCT-IRS Portal", portalUrl: "https://fctirs.gov.ng" });
    expect(stateInfo("KW")).toMatchObject({ portalName: "KW-IRS Self-Service Portal", portalUrl: "https://kwirs.com/services/self-service-portal" });
    const withPortals = STATES.filter((s) => s.portalUrl);
    expect(withPortals.length).toBeGreaterThanOrEqual(12);
    for (const s of withPortals) {
      expect(s.portalUrl).toMatch(/^https:\/\//);
      expect(s.portalName).toBeTruthy();
    }
  });

  it("names the revenue service but links nothing where the portal could not be opened", () => {
    expect(stateInfo("KN")).toMatchObject({ irs: "Kano State Internal Revenue Service (KIRS)" });
    expect(stateInfo("KN").portalUrl).toBeUndefined();
    expect(stateInfo("ON").portalUrl).toBeUndefined();
    expect(stateInfo("AB").irs).toBe("the Abia State revenue service");
  });
});
