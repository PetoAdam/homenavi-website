// Visual/UX QA: verifies design tokens, image integrity, contrast, and detail pages.
// Run with: npm run build && npm run test:qa
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const OUT_DIR = path.join(process.cwd(), "out");
const PORT = 4174;
const BASE = `http://localhost:${PORT}`;

const MIME = {
  ".html": "text/html", ".css": "text/css", ".js": "application/javascript",
  ".png": "image/png", ".jpg": "image/jpeg", ".txt": "text/plain",
  ".svg": "image/svg+xml", ".ico": "image/x-icon",
};

function serveStatic() {
  const server = http.createServer((req, res) => {
    let urlPath = decodeURIComponent(req.url.split("?")[0]);
    if (urlPath.endsWith("/")) urlPath += "index.html";
    const filePath = path.join(OUT_DIR, urlPath);
    const serveFile = (file) => {
      res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
      res.end(fs.readFileSync(file));
    };
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) return serveFile(filePath);
    const withHtml = filePath + ".html";
    if (fs.existsSync(withHtml)) return serveFile(withHtml);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory() && fs.existsSync(path.join(filePath, "index.html"))) {
      return serveFile(path.join(filePath, "index.html"));
    }
    res.writeHead(404, { "Content-Type": "text/html" });
    res.end(fs.readFileSync(path.join(OUT_DIR, "404.html")));
  });
  server.listen(PORT);
  return server;
}

let failures = 0;
const assert = (cond, label) => {
  if (cond) console.log(`  PASS: ${label}`);
  else { failures++; console.error(`  FAIL: ${label}`); }
};

// WCAG relative luminance + contrast ratio
function luminance([r, g, b]) {
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrast(rgb1, rgb2) {
  const l1 = luminance(rgb1), l2 = luminance(rgb2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
function parseRgb(s) {
  const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

async function main() {
  if (!fs.existsSync(OUT_DIR)) { console.error("Run npm run build first."); process.exit(1); }
  const server = serveStatic();
  const browser = await chromium.launch();
  const page = await browser.newPage();

  try {
    // Design tokens on home
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    const tokens = await page.evaluate(() => {
      const cs = getComputedStyle(document.documentElement);
      return {
        bg: cs.getPropertyValue("--color-bg").trim(),
        primary: cs.getPropertyValue("--color-primary").trim(),
        container: cs.getPropertyValue("--container-width").trim(),
      };
    });
    assert(tokens.bg === "#242e3a", `design token --color-bg is #242e3a (got ${tokens.bg})`);
    assert(tokens.primary === "#39aa79", `design token --color-primary is #39aa79 (got ${tokens.primary})`);
    assert(tokens.container === "1280px", `container width token present (${tokens.container})`);

    const iconLinks = await page.$$eval("link[rel]", (links) =>
      links.map((link) => ({ rel: link.getAttribute("rel"), href: link.getAttribute("href") }))
    );
    assert(iconLinks.some((link) => link.rel === "manifest" && link.href?.endsWith("/manifest.webmanifest")), "home declares an install manifest");
    assert(iconLinks.some((link) => link.rel === "apple-touch-icon" && link.href?.endsWith("/icons/apple-touch-icon.png")), "home declares an iOS touch icon");
    assert(iconLinks.some((link) => link.rel?.includes("icon") && link.href?.endsWith("/favicon.ico")), "home declares a desktop favicon");

    const manifest = await page.evaluate(async () => {
      const response = await fetch("/manifest.webmanifest");
      return response.ok ? response.json() : null;
    });
    assert(manifest?.name === "Homenavi" && manifest?.display === "standalone", "install manifest uses the Homenavi app identity");
    assert(
      manifest?.icons?.some((icon) => icon.sizes === "192x192") && manifest?.icons?.some((icon) => icon.sizes === "512x512"),
      "install manifest includes Android 192px and 512px icons"
    );

    for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
      await page.setViewportSize(viewport);
      for (const [url, title, other] of [["/privacy", "Privacy policy", "/terms"], ["/terms", "Terms of service", "/privacy"]]) {
        await page.goto(BASE + url, { waitUntil: "networkidle" });
        const heading = await page.getByRole("heading", { name: title, exact: true }).count();
        const links = await page.locator('nav[aria-label="On this page"] a').evaluateAll((nodes) =>
          nodes.every((node) => Boolean(document.querySelector(node.getAttribute("href"))))
        );
        const layout = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
        assert(heading === 1 && links && layout, `${url} at ${viewport.width}px: heading, anchors and layout`);
        assert(await page.locator(`article a[href="${other}"]`).count() === 1, `${url}: cross-links the other notice`);
      }
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });

    // The exported site must refresh after deployment, including newly published IDs.
    const marketplaceApi = (url) => url.origin === "https://marketplace.homenavi.org" && url.pathname === "/api/integrations";
    let marketplaceMode = "live";
    const requests = [];
    const fixture = [
      { id: "new-integration", name: "New integration", version: "2.3.4", description: "Published after this site was built.", publisher: "Example", updated_at: "2030-01-01T00:00:00Z" },
      { id: "spotify", name: "Spotify", version: "9.8.7", description: "Updated example release.", publisher: "Example", updated_at: "2029-01-01T00:00:00Z" },
    ];
    await page.route(marketplaceApi, async (route) => {
      requests.push(new URL(route.request().url()).searchParams.get("latest"));
      if (marketplaceMode === "failure") return route.fulfill({ status: 503, headers: { "access-control-allow-origin": "*" }, body: "unavailable" });
      const body = marketplaceMode === "empty" ? { integrations: [] } : marketplaceMode === "invalid" ? { integrations: "invalid" } : { integrations: fixture };
      return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify(body) });
    });
    await page.goto(BASE + "/marketplace", { waitUntil: "networkidle" });
    await page.getByText(/Showing live marketplace data/).waitFor();
    assert((await page.locator("a.integration-card").count()) === 2 && requests.every((value) => value === "true"), "marketplace loads the latest public feed");
    const freshHref = await page.locator("a.integration-card").filter({ hasText: "New integration" }).getAttribute("href");
    assert(freshHref === "/marketplace/detail?id=new-integration", "new integration uses a deploy-independent detail URL");
    await page.goto(BASE + freshHref, { waitUntil: "networkidle" });
    assert((await page.getByRole("heading", { name: "New integration", exact: true }).count()) === 1, "new integration detail loads after site export");
    await page.goto(BASE + "/marketplace/spotify", { waitUntil: "networkidle" });
    await page.getByText("v9.8.7", { exact: true }).first().waitFor();
    assert(true, "existing detail URLs refresh to the latest version");
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    assert((await page.locator(".roster-row").filter({ hasText: "New integration" }).count()) === 1, "homepage roster refreshes");
    await page.goto(BASE + "/integrations", { waitUntil: "networkidle" });
    assert((await page.locator(".integration-card").filter({ hasText: "New integration" }).count()) === 1, "integration directory refreshes");
    await page.goto(BASE + "/changelog", { waitUntil: "networkidle" });
    assert((await page.locator(".changelog-entry").filter({ hasText: "New integration" }).count()) === 1, "changelog refreshes");
    marketplaceMode = "failure";
    await page.goto(BASE + "/marketplace", { waitUntil: "networkidle" });
    await page.getByText(/Marketplace unavailable; showing a snapshot/).waitFor();
    assert((await page.getByRole("button", { name: "Try again" }).count()) === 1, "unavailable API is labelled and can be retried");
    marketplaceMode = "live";
    await page.getByRole("button", { name: "Try again" }).click();
    await page.getByText(/Showing live marketplace data/).waitFor();
    assert((await page.locator("a.integration-card").filter({ hasText: "New integration" }).count()) === 1, "retry restores live data");
    marketplaceMode = "empty";
    await page.goto(BASE + "/marketplace", { waitUntil: "networkidle" });
    await page.getByText(/Showing live marketplace data/).waitFor();
    assert((await page.locator("a.integration-card").count()) === 0, "an empty live marketplace is not replaced by stale data");
    marketplaceMode = "invalid";
    await page.goto(BASE + "/marketplace", { waitUntil: "networkidle" });
    await page.getByText(/Marketplace unavailable; showing a snapshot/).waitFor();
    assert(true, "malformed responses are reported rather than shown as live");
    marketplaceMode = "failure";
    await page.goto(BASE + "/marketplace/detail?id=new-integration", { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Integration unavailable", exact: true }).waitFor();
    marketplaceMode = "live";
    await page.getByRole("button", { name: "Try again" }).click();
    await page.getByRole("heading", { name: "New integration", exact: true }).waitFor();
    assert(true, "new detail reports unavailable and recovers when the API returns");
    await page.unroute(marketplaceApi);
    await page.goto(BASE + "/", { waitUntil: "networkidle" });

    // Hero heading hierarchy
    const h1 = await page.$("main h1");
    assert(h1, "home has an h1 heading");
    if (h1) {
      const h1Style = await h1.evaluate((el) => getComputedStyle(el));
      const bodyBg = parseRgb(await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
      const h1Color = parseRgb(h1Style.color);
      assert(contrast(h1Color, bodyBg) >= 4.5, `hero h1 contrast ratio vs page bg >= 4.5 (${contrast(h1Color, bodyBg).toFixed(2)})`);
    }

    // No broken images anywhere on key pages
    const keyPages = ["/", "/features", "/marketplace", "/demo", "/deploy", "/guides", "/integrations", "/about", "/community", "/changelog"];
    for (const p of keyPages) {
      await page.goto(BASE + p, { waitUntil: "networkidle" });
      const broken = await page.evaluate(() =>
        Array.from(document.images).filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.src)
      );
      assert(broken.length === 0, `${p}: all images load (${broken.join(", ")})`);
    }

    // Guide detail pages render markdown
    for (const slug of ["quickstart", "self-hosting", "integration-setup", "automations", "troubleshooting"]) {
      await page.goto(BASE + `/guides/${slug}`, { waitUntil: "networkidle" });
      const hasH1 = await page.$(".guide-content h1");
      const hasCode = await page.$(".guide-content pre, .guide-content code");
      assert(hasH1, `guide ${slug}: renders an h1 heading`);
      assert(hasCode, `guide ${slug}: renders code blocks/inline code`);
    }
    await page.goto(BASE + "/guides/deployment", { waitUntil: "networkidle" });
    const deploymentGuideHeading = await page.$(".guide-content h1");
    const deploymentPlannerLink = await page.$('.guide-content a[href="/deploy"]');
    assert(deploymentGuideHeading, "deployment guide renders an h1 heading");
    assert(deploymentPlannerLink, "deployment guide links to the interactive planner");

    // Marketplace detail pages render
    await page.goto(BASE + "/marketplace", { waitUntil: "networkidle" });
    const detailLinks = await page.$$eval("a.integration-card[href^='/marketplace/']", (els) => els.map((a) => a.getAttribute("href")));
    assert(detailLinks.length > 0, "marketplace cards link to detail pages");
    for (const href of detailLinks.slice(0, 3)) {
      await page.goto(BASE + href, { waitUntil: "networkidle" });
      const header = await page.$(".page-header h1");
      const badges = await page.$(".integration-badges");
      assert(header, `detail ${href}: renders integration name`);
      assert(badges, `detail ${href}: renders badges`);
    }

    // 404 page
    const res = await page.goto(BASE + "/definitely-missing");
    assert(res.status() === 404, "unknown URL returns 404 page");
    const notFoundTitle = await page.$(".page-title");
    assert(notFoundTitle, "404 page renders a title card");

    // Footer present on all pages
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    const footer = await page.$(".site-footer");
    assert(footer, "footer renders");
    const footerCols = await page.$$eval(".footer-col", (els) => els.length);
    assert(footerCols === 4, `footer has 4 columns (${footerCols})`);

    // Nav brand and demo CTA
    const brand = await page.$(".brand");
    assert(brand, "nav brand renders");
    const demoCta = await page.$(".nav-links a.btn");
    assert(demoCta, "nav has a demo CTA button");

    // Screenshot frames look styled
    const frame = await page.$(".screenshot-frame");
    if (frame) {
      const style = await frame.evaluate((el) => getComputedStyle(el));
      assert(style.borderRadius !== "0px", "screenshot frames have rounded corners");
      assert(style.shadow !== undefined || style.boxShadow !== "none", "screenshot frames have shadows");
    }
  } finally {
    await browser.close();
    server.close();
  }

  if (failures > 0) { console.error(`\nVisual QA: ${failures} failure(s).`); process.exit(1); }
  console.log("\nVisual QA: all checks passed.");
}

main();
