import { describe, it, expect } from "vitest";
import {
  ytIdFromHref, ytIdFromClass, ytHandleFromHref, ytTier, ytInt, ytFmtX, ytShortCount, ytDateTime,
  ytStripModel, ytStripHTML,
} from "./ytFormat.js";

describe("ids", () => {
  it("reads watch, shorts, embed and youtu.be links", () => {
    expect(ytIdFromHref("/watch?v=RBo4v3nDLDI")).toBe("RBo4v3nDLDI");
    expect(ytIdFromHref("/watch?v=RBo4v3nDLDI&t=33s&pp=abc")).toBe("RBo4v3nDLDI");
    expect(ytIdFromHref("https://www.youtube.com/shorts/4CvMO3A_HDg")).toBe("4CvMO3A_HDg");
    expect(ytIdFromHref("/shorts/-afLx7APpt4?feature=share")).toBe("-afLx7APpt4");
    expect(ytIdFromHref("https://youtu.be/RBo4v3nDLDI")).toBe("RBo4v3nDLDI");
    expect(ytIdFromHref("/embed/RBo4v3nDLDI")).toBe("RBo4v3nDLDI");
  });
  it("refuses what is not a video", () => {
    expect(ytIdFromHref("/@CR3ALITY/videos")).toBeNull();
    expect(ytIdFromHref("/watch?v=short")).toBeNull();
    expect(ytIdFromHref("/playlist?list=PL123")).toBeNull();
    expect(ytIdFromHref("")).toBeNull();
  });
  it("reads the id from a lockup's class list", () => {
    expect(ytIdFromClass("ytLockupViewModelHost ytLockupViewModelVertical content-id-RBo4v3nDLDI ytLockupViewModelFlexNone")).toBe("RBo4v3nDLDI");
    expect(ytIdFromClass("ytLockupViewModelHost content-id-AVE2Q-IulqU")).toBe("AVE2Q-IulqU");
    expect(ytIdFromClass("ytLockupViewModelHost")).toBeNull();
  });
  it("reads a handle", () => {
    expect(ytHandleFromHref("/@CR3ALITY/shorts")).toBe("@CR3ALITY");
    expect(ytHandleFromHref("/channel/UC_x")).toBeNull();
  });
});

describe("formatting", () => {
  it("tiers the × like vidIQ, in Nord colours", () => {
    expect(ytTier(null)).toBeNull();
    expect(ytTier(1.99)).toBeNull();
    expect(ytTier(2).key).toBe("blue");
    expect(ytTier(4.8).color).toBe("#81a1c1");
    expect(ytTier(5).key).toBe("purple");
    expect(ytTier(10).key).toBe("red");
    expect(ytTier(21).color).toBe("#bf616a");
  });
  it("prints exact counts, × and short counts in pt-BR", () => {
    expect(ytInt(18822)).toBe("18.822");
    expect(ytInt(2340)).toBe("2.340");
    expect(ytInt(67)).toBe("67");
    expect(ytInt(null)).toBe("—");
    expect(ytFmtX(3.76)).toBe("3,8×");
    expect(ytFmtX(20.9)).toBe("21×");
    expect(ytFmtX(0.5)).toBe("0,5×");
    expect(ytShortCount(5000)).toBe("5 mil");
    expect(ytShortCount(1100)).toBe("1,1 mil");
    expect(ytShortCount(705)).toBe("705");
  });
  it("prints the date in Brasília time", () => {
    expect(ytDateTime("2026-12-05T10:11:00-08:00")).toBe("05/12/2026 15:11");
    expect(ytDateTime("2026-12-01T14:45:00+00:00")).toBe("01/12/2026 11:45");
    expect(ytDateTime("nope")).toBe("");
  });
});

describe("strip", () => {
  const now = Date.parse("2026-12-11T12:00:00Z");
  const stat = { views: 18822, likes: 550, comments: 67, publishedAt: "2026-12-05T15:11:00-03:00", isShort: false, channelId: "UC" };
  const base = { long: { median: 5000, n: 10 }, short: { median: 1100, n: 10 } };

  it("divides views by the same format's median, and by hours for VPH", () => {
    const m = ytStripModel(stat, base, now);
    expect(m.x).toBeCloseTo(3.7644, 3);
    expect(m.tier.key).toBe("blue");
    expect(Math.round(m.vph)).toBe(137); // 18822 / 137.8 h
    const s = ytStripModel({ ...stat, views: 1154, isShort: true }, base, now);
    expect(s.typical).toBe(1100);
    expect(s.tier).toBeNull();
  });
  it("keeps the × pending while the baseline is on its way, and blank when it failed", () => {
    expect(ytStripModel(stat, undefined, now).xPending).toBe(true);
    const failed = ytStripModel(stat, null, now);
    expect(failed.x).toBeNull();
    expect(failed.xPending).toBe(false);
  });
  it("tints the bar only from 2×", () => {
    const hot = ytStripHTML(ytStripModel(stat, base, now));
    expect(hot).toContain('sw-yq-tint" style="--c:#81a1c1"');
    expect(hot).toContain("3,8×");
    expect(hot).toContain("18.822");
    expect(hot).toContain("05/12/2026 15:11");
    const cold = ytStripHTML(ytStripModel({ ...stat, views: 2340 }, base, now));
    expect(cold).not.toContain("sw-yq-tint");
    expect(cold).toContain("0,5×");
  });
  it("lays out the three variants in the mockup's order", () => {
    const m = ytStripModel(stat, base, now);
    const order = (html) => [...html.matchAll(/title="([^"]+)"/g)].map((x) => x[1].split(" ")[0]);
    expect(order(ytStripHTML(m, "wide"))).toEqual(["VPH", "3,8×", "Views", "Curtidas", "Comentários", "Publicado"]);
    expect(ytStripHTML(m, "narrow")).toMatch(/sw-yq-bar[^]*Views[^]*<\/div><div class="sw-yq-date">[^]*Curtidas[^]*Publicado/);
    expect(order(ytStripHTML(m, "side"))).toEqual(["VPH", "3,8×", "Views", "Curtidas", "Comentários", "Publicado"]);
    expect(ytStripHTML(m, "side")).toMatch(/sw-yq-bar[^]*3,8×[^]*<\/div><div class="sw-yq-date">[^]*Views/);
    expect(ytStripHTML(m, "fit")).toContain("sw-yq-fit");
    expect(ytStripHTML(m, "fit")).not.toContain("sw-yq-date");
  });
});
