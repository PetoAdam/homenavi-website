import { describe, it, expect } from "vitest";
import { normalize, capabilities, Integration } from "../lib/marketplace";
import { integrationDetailHref, isMarketplacePayload } from "../lib/integrations";
import IntegrationDetail from "../app/marketplace/IntegrationDetail";
import { loadGuide, listGuides, GUIDE_SLUGS, renderGuideMarkdown } from "../lib/guides";
import { DEMO_URL } from "../lib/demo";
import { DEFAULT_ANSWERS, getRecommendation, chooseProfile, renderSetupPlanMarkdown } from "../lib/deployment";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PrivacyPage from "../app/privacy/page";
import TermsPage from "../app/terms/page";
import Footer from "../app/components/Footer";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import FeaturesPage from "../app/features/page";
import { screenshots } from "../lib/screenshots";

describe("product screenshots", () => {
  it("uses high-resolution demo captures with a taller dashboard", () => {
    for (const name of ["dashboard", "dashboard-wide", "dashboard-add-widget", "devices", "groups", "map", "automation", "automation-edit", "integrations-installed", "integrations-marketplace"]) {
      const png = readFileSync(join(process.cwd(), "public", "screenshots", `${name}.png`));
      expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([2880, name === "dashboard" ? 1800 : 1440]);
    }
  });

  it("uses the wide dashboard on features and corrects the automation filename", () => {
    const features = renderToStaticMarkup(createElement(FeaturesPage));
    expect(features).toContain(`src="${screenshots.dashboardWide}"`);
    expect(existsSync(join(process.cwd(), "public", "screenshots", "auotmation.png"))).toBe(false);
  });
});

describe("legal information", () => {
  it("links to both drafts, exposes navigation targets and identifies them as unfinished", () => {
    const footer = renderToStaticMarkup(createElement(Footer));
    const privacy = renderToStaticMarkup(createElement(PrivacyPage));
    const terms = renderToStaticMarkup(createElement(TermsPage));
    expect(footer).toContain('href="/privacy"');
    expect(footer).toContain('href="/terms"');
    expect(privacy).toContain("not a final privacy policy");
    expect(terms).toContain("not finalized terms of service");
    expect(privacy).toContain('href="#device-storage"');
    expect(privacy).toContain('id="device-storage"');
    expect(privacy).toContain("marketplace feed in your browser");
    expect(terms).toContain('href="#safety"');
    expect(terms).toContain('id="safety"');
    expect(privacy).toContain('href="/terms"');
    expect(terms).toContain('href="/privacy"');
  });
});

describe("marketplace normalize", () => {
  it("distinguishes an empty marketplace from an invalid response", () => {
    expect(isMarketplacePayload({ integrations: [] })).toBe(true);
    expect(isMarketplacePayload({ integrations: "not-an-array" })).toBe(false);
    expect(isMarketplacePayload({ integrations: [{ id: "x" }, { id: "x" }] })).toBe(false);
    expect(isMarketplacePayload({ integrations: [{}] })).toBe(false);
  });

  it("encodes newly published IDs in a static-export-compatible detail URL", () => {
    expect(integrationDetailHref("new item&x=1")).toBe("/marketplace/detail?id=new%20item%26x%3D1");
  });

  it("does not render unsafe links or executable install arguments from a feed", () => {
    const [item] = normalize([{ id: "--bad", homepage: "javascript:alert(1)", assets: { icon: "data:text/html,bad" }, images: ["javascript:alert(1)"], deployment_artifacts: { compose: { file: "javascript:alert(1)" }, helm: { chart_ref: "--help" } } }]);
    const html = renderToStaticMarkup(createElement(IntegrationDetail, { integration: item }));
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("helm upgrade");
    expect(html).not.toContain("docker compose -f");
  });

  it("returns an empty array for null/undefined input", () => {
    expect(normalize(null)).toEqual([]);
    expect(normalize(undefined)).toEqual([]);
  });

  it("accepts a bare array payload", () => {
    const raw = [
      { id: "spotify", name: "Spotify", version: "1.0.9", verified: true },
    ];
    const out = normalize(raw);
    expect(out).toHaveLength(1);
    expect(out[0].id).toBe("spotify");
    expect(out[0].name).toBe("Spotify");
    expect(out[0].publisher).toBe("Homenavi Community");
    expect(out[0].images).toEqual([]);
  });

  it("accepts an object with an integrations key", () => {
    const raw = { integrations: [{ id: "connector" }] };
    const out = normalize(raw);
    expect(out).toHaveLength(1);
    expect(out[0].id).toBe("connector");
  });

  it("drops entries without a string id", () => {
    const raw = [{ id: 123 }, { name: "no id" }, { id: "ok" }];
    const out = normalize(raw);
    expect(out).toHaveLength(1);
    expect(out[0].id).toBe("ok");
  });

  it("coerces missing numeric fields to 0 and booleans to false", () => {
    const out = normalize([{ id: "x" }]);
    expect(out[0].verified).toBe(false);
    expect(out[0].trending_score).toBe(0);
    expect(out[0].downloads).toBe(0);
    expect(out[0].version).toBe("");
  });

  it("keeps malformed numeric and date values from breaking live lists", () => {
    const [item] = normalize([{ id: "x", downloads: "not-a-number", trending_score: "Infinity", updated_at: { unexpected: true } }]);
    expect(item.downloads).toBe(0);
    expect(item.trending_score).toBe(0);
    expect(item.updated_at).toBeUndefined();
  });
});

describe("capabilities", () => {
  const make = (manifest: Integration["manifest"]): Integration => ({
    id: "test",
    name: "Test",
    version: "1.0.0",
    description: "",
    publisher: "Homenavi Community",
    verified: false,
    featured: false,
    trending_score: 0,
    downloads: 0,
    manifest,
  });

  it("derives capability labels from manifest flags", () => {
    const caps = capabilities(
      make({
        device_extension: true,
        automation_extension: true,
        widgets: [{ type: "integration.test.overview" }],
        auth: true,
        ui: true,
      })
    );
    expect(caps).toEqual([
      "Device support",
      "Automations",
      "Dashboard widgets",
      "Account auth",
      "Setup UI",
    ]);
  });

  it("returns an empty list when the manifest is missing", () => {
    expect(capabilities(make(undefined))).toEqual([]);
  });

  it("does not report widgets for an empty widget array", () => {
    expect(capabilities(make({ widgets: [] }))).toEqual([]);
  });
});

describe("guides", () => {
  it("exposes the planned guide slugs", () => {
    expect([...GUIDE_SLUGS]).toEqual([
      "quickstart",
      "deployment",
      "self-hosting",
      "integration-setup",
      "automations",
      "mcp",
      "troubleshooting",
    ]);
  });

  it("loads every guide with a title and html body", () => {
    for (const slug of GUIDE_SLUGS) {
      const guide = loadGuide(slug);
      expect(guide, `guide ${slug} should exist`).not.toBeNull();
      expect(guide!.title.length).toBeGreaterThan(0);
      expect(guide!.html).toContain("<h1");
    }
  });

  it("returns null for an unknown slug", () => {
    expect(loadGuide("does-not-exist")).toBeNull();
  });

  it("lists guides with resolved titles", () => {
    const list = listGuides();
    expect(list).toHaveLength(GUIDE_SLUGS.length);
    expect(list.every((g) => g.title.length > 0)).toBe(true);
  });

  it("strips raw HTML before guide content reaches the page", () => {
    const rendered = renderGuideMarkdown("# Safe guide\n\n<script>alert('xss')</script>\n\n## Overview");
    expect(rendered.html).not.toContain("<script");
    expect(rendered.sections).toEqual([{ text: "Overview", id: "overview" }]);
  });
});

describe("deployment recommendations", () => {
  it("reuses an existing local server for the self-hosted path", () => {
    const recommendation = getRecommendation(DEFAULT_ANSWERS);
    expect(recommendation.profile.id).toBe("compose");
    expect(recommendation.requiredHardware.join(" ")).toContain("selected existing host");
    expect(recommendation.requiredHardware.join(" ")).not.toContain("buy");
  });

  it("does not require a separate gateway for hybrid hosting", () => {
    const recommendation = getRecommendation({ ...DEFAULT_ANSWERS, hosting: "hybrid" });
    expect(recommendation.profile.id).toBe("hybrid");
    expect(recommendation.requiredHardware.join(" ")).toContain("optional");
  });

  it("includes the coordinator and supported integration path for Zigbee", () => {
    const recommendation = getRecommendation({ ...DEFAULT_ANSWERS, connectivity: ["zigbee"] });
    expect(recommendation.requiredHardware.join(" ")).toContain("Zigbee coordinator");
    expect(recommendation.services.join(" ")).toContain("Zigbee2MQTT");
    expect(recommendation.hardwareRecommendations.find((item) => item.name === "Compatible Zigbee coordinator")?.reason).toContain("Prefer Ethernet or Wi-Fi coordinators over USB");
    expect(recommendation.hardwareRecommendations.find((item) => item.name === "Compatible Zigbee coordinator")?.reason).toContain("SLZB-MR3U");
    expect(recommendation.hardwareRecommendations.find((item) => item.role === "Topology")?.name).toBe("No separate edge node for a local deployment");
  });

  it("does not present Thread as a complete Matter installation", () => {
    const recommendation = getRecommendation({ ...DEFAULT_ANSWERS, connectivity: ["matter-thread"] });
    expect(recommendation.limitations.join(" ")).toContain("not a complete Matter controller");
    expect(recommendation.limitations.join(" ")).toContain("no validated Thread Border Router");
  });

  it("explains additional local compute for offline voice", () => {
    const recommendation = getRecommendation({ ...DEFAULT_ANSWERS, voice: "offline" });
    expect(recommendation.optionalHardware.join(" ")).toContain("CPU, memory, storage");
  });

  it("offers advanced homelab as a standard hosting option", () => {
    expect(chooseProfile({ ...DEFAULT_ANSWERS, hosting: "homelab" }).id).toBe("kubernetes");
  });

  it("uses the mock-adapter profile for a local tryout", () => {
    const recommendation = getRecommendation({ ...DEFAULT_ANSWERS, hosting: "tryout", hardware: "none", connectivity: ["unsure"] });
    expect(recommendation.profile.id).toBe("tryout");
    expect(recommendation.services.join(" ")).toContain("Mock adapter");
    expect(recommendation.walkthrough.map((item) => item.command).join(" ")).toContain("--profile mock-adapter up -d");
  });

  it("renders the selected plan as reusable Markdown", () => {
    const markdown = renderSetupPlanMarkdown({ ...DEFAULT_ANSWERS, connectivity: ["zigbee"] });
    expect(markdown).toContain("# Homenavi setup plan");
    expect(markdown).toContain("Compatible Zigbee coordinator");
    expect(markdown).toContain("Optional remote access");
    expect(markdown).toContain("Cloudflare Tunnel");
    expect(markdown).toContain("Core compute");
    expect(markdown).toContain("docker compose up -d");
  });
});

describe("demo", () => {
  it("uses the documented demo URL", () => {
    expect(DEMO_URL).toBe("https://demo.homenavi.org");
  });
});
