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
    const slowPage = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "no-preference" });
    const hydrationErrors = [];
    let releaseScripts;
    let delayedScripts = 0;
    const gate = new Promise((resolve) => { releaseScripts = resolve; });
    slowPage.on("console", (message) => {
      if (message.type() === "error" && /hydrat|server rendered HTML|react error #4(18|23|25)/i.test(message.text())) hydrationErrors.push(message.text());
    });
    slowPage.on("pageerror", (error) => hydrationErrors.push(error.message));
    await slowPage.route("**/_next/static/**/*.js*", async (route) => {
      delayedScripts++;
      await gate;
      await route.continue();
    });
    try {
      await slowPage.goto(BASE + "/", { waitUntil: "commit" });
      await slowPage.locator("[data-reveal]").first().waitFor({ state: "attached" });
      await slowPage.waitForTimeout(300);
      assert(delayedScripts > 0 && await slowPage.locator("[data-reveal].is-reveal-ready").count() === 0, "walkthrough rows remain unchanged before hydration");
      releaseScripts();
      await slowPage.waitForLoadState("networkidle");
      await slowPage.waitForFunction(() => document.querySelectorAll("[data-reveal].is-reveal-ready").length === 9);
      await slowPage.locator("#walk-9").scrollIntoViewIfNeeded();
      await slowPage.waitForFunction(() => document.querySelector("#walk-9")?.classList.contains("is-revealed"));
      assert(hydrationErrors.length === 0, `delayed hydration reports no errors (${hydrationErrors.join("; ")})`);
      assert(await slowPage.locator("#walk-9.is-revealed").count() === 1, "walkthrough reveal still runs on scroll");
    } finally {
      releaseScripts();
      await slowPage.close();
    }

    const reducedPage = await browser.newPage({ reducedMotion: "reduce" });
    try {
      await reducedPage.goto(BASE + "/", { waitUntil: "networkidle" });
      const reducedOpacity = await reducedPage.locator("#walk-1 .walk-text").evaluate((element) => getComputedStyle(element).opacity);
      assert(await reducedPage.locator("[data-reveal].is-reveal-ready").count() === 0 && reducedOpacity === "1", "reduced motion leaves walkthrough content visible");
      const reducedTransitions = await reducedPage.locator("#walk-1 .walk-text, .explore-feature").evaluateAll((elements) => elements.every((element) => getComputedStyle(element).transitionDuration === "0s"));
      assert(reducedTransitions, "reduced motion disables walkthrough and discovery transitions");
    } finally {
      await reducedPage.close();
    }

    const fallbackPage = await browser.newPage();
    try {
      await fallbackPage.addInitScript(() => { delete window.IntersectionObserver; });
      await fallbackPage.goto(BASE + "/", { waitUntil: "networkidle" });
      const fallbackOpacity = await fallbackPage.locator("#walk-1 .walk-text").evaluate((element) => getComputedStyle(element).opacity);
      assert(await fallbackPage.locator("[data-reveal].is-reveal-ready").count() === 0 && fallbackOpacity === "1", "walkthrough remains visible without IntersectionObserver");
    } finally {
      await fallbackPage.close();
    }

    const framePage = await browser.newPage({ reducedMotion: "reduce" });
    try {
      for (const width of [320, 390, 640, 641, 768, 1024, 1280, 1440, 1920]) {
        await framePage.setViewportSize({ width, height: 900 });
        await framePage.goto(BASE + "/", { waitUntil: "networkidle" });
        const frames = await framePage.locator(".walkthrough .walk-media").evaluateAll((elements) => elements.map((element) => {
          const rect = element.getBoundingClientRect();
          const content = element.firstElementChild;
          const contentRect = content.getBoundingClientRect();
          const textFits = Array.from(content.querySelectorAll("strong")).every((text) => {
            const textRect = text.getBoundingClientRect();
            return textRect.top >= contentRect.top && textRect.bottom <= contentRect.bottom && textRect.left >= contentRect.left && textRect.right <= contentRect.right;
          });
          return { width: rect.width, height: rect.height, contentHeight: contentRect.height, clipped: content.scrollHeight > content.clientHeight + 1, textFits };
        }));
        const consistent = frames.length === 9 && frames.every((frame) =>
          Math.abs(frame.width - frames[0].width) < 1 && Math.abs(frame.height - frames[0].height) < 1
          && Math.abs(frame.width / frame.height - 2) < 0.02 && Math.abs(frame.height - frame.contentHeight) < 1 && !frame.clipped && frame.textFits
        );
        assert(consistent, `all nine walkthrough frames match and fit at ${width}px`);
        if (width === 320) {
          const heroImage = await framePage.locator(".hero-product img").getAttribute("src");
          const imageSize = await framePage.locator(".hero-product img").evaluate((image) => [image.naturalWidth, image.naturalHeight]);
          assert(/^\/_next\/static\/media\/dashboard\.[\w-]+\.png$/.test(heroImage) && heroImage === await framePage.locator("#walk-1 img").getAttribute("src") && imageSize[0] === 2880 && imageSize[1] === 1800, "homepage keeps the original dashboard image at a hashed URL");
        }

        await framePage.goto(BASE + "/features", { waitUntil: "networkidle" });
        await framePage.locator(".feature-band .screenshot-frame img").evaluateAll(async (images) => {
          await Promise.all(images.map((image) => { image.loading = "eager"; return image.decode(); }));
        });
        const featureFrames = await framePage.locator(".feature-band .screenshot-frame").evaluateAll((elements) => elements.map((element) => {
          const rect = element.getBoundingClientRect();
          return { width: rect.width, height: rect.height };
        }));
        const featureConsistent = featureFrames.length === 5 && featureFrames.every((frame) =>
          Math.abs(frame.width - featureFrames[0].width) < 1 && Math.abs(frame.height - featureFrames[0].height) < 1 && Math.abs(frame.width / frame.height - 2) < 0.02
        );
        assert(featureConsistent, `all five feature screenshots match at ${width}px`);
      }
    } finally {
      await framePage.close();
    }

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

    const dashboardUrl = await page.locator(".hero-product img").getAttribute("src");
    const bundledDashboard = fs.readFileSync(path.join(OUT_DIR, dashboardUrl.slice(1)));
    const sourceDashboard = fs.readFileSync(path.join(process.cwd(), "public", "screenshots", "dashboard.png"));
    assert(bundledDashboard.equals(sourceDashboard), "hashed dashboard URL serves the current screenshot bytes");
    const ogImage = await page.locator('meta[property="og:image"]').getAttribute("content");
    assert(new URL(ogImage).pathname === dashboardUrl, "social preview uses the same hashed dashboard image");
    const screenshotUrls = new Set();
    for (const url of ["/", "/features", "/about", "/integrations", "/demo"]) {
      await page.goto(BASE + url, { waitUntil: "networkidle" });
      const imageUrls = await page.locator(".screenshot-frame img, .hero-product img").evaluateAll((images) => images.map((image) => image.getAttribute("src")));
      assert(imageUrls.length > 0 && imageUrls.every((src) => /^\/_next\/static\/media\/[\w-]+\.[\w-]+\.png$/.test(src)), `${url}: screenshot images use content-hashed URLs`);
      imageUrls.forEach((src) => screenshotUrls.add(src));
    }
    const screenshotLinks = await page.locator('a[href*="/_next/static/media/"]').evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    assert(screenshotLinks.length === 4, "demo screenshot links use content-hashed URLs");
    screenshotLinks.forEach((href) => screenshotUrls.add(href));
    const matchingAssets = [...screenshotUrls].every((src) => {
      const match = /^\/_next\/static\/media\/([\w-]+)\.[\w-]+\.png$/.exec(src);
      if (!match) return false;
      const source = path.join(process.cwd(), "public", "screenshots", `${match[1]}.png`);
      const bundled = path.join(OUT_DIR, src.slice(1));
      return fs.existsSync(source) && fs.existsSync(bundled) && fs.readFileSync(source).equals(fs.readFileSync(bundled));
    });
    assert(screenshotUrls.size === 9 && matchingAssets, "all nine hashed screenshot assets match their source bytes");

    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    const systemSurface = await page.locator(".walk-system-frame").first().evaluate((element) => {
      const style = getComputedStyle(element);
      return { background: style.backgroundColor, border: style.borderTopColor, radius: style.borderTopLeftRadius };
    });
    await page.goto(BASE + "/features", { waitUntil: "networkidle" });
    const featureSurface = await page.locator(".feature-reveal-panel").first().evaluate((element) => {
      const style = getComputedStyle(element);
      return { background: style.backgroundColor, border: style.borderTopColor, radius: style.borderTopLeftRadius, color: getComputedStyle(element.querySelector("strong")).color };
    });
    assert(
      featureSurface.background === systemSurface.background && featureSurface.border === systemSurface.border && featureSurface.radius === systemSurface.radius,
      "feature and system panels share the same glass surface, border and radius"
    );
    const panelContrast = contrast(parseRgb(featureSurface.color), parseRgb(featureSurface.background));
    assert(panelContrast >= 4.5, `feature panel text contrast >= 4.5 (${panelContrast.toFixed(2)})`);
    assert(await page.locator(".feature-reveal-panel[aria-hidden='true']").count() === 8, "decorative feature panels do not repeat screen-reader content");

    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(BASE + "/", { waitUntil: "networkidle" });
      await page.locator("#walk-6").scrollIntoViewIfNeeded();
      await page.waitForTimeout(750);
      const homeFit = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      const systemFit = await page.locator("#walk-6 .walk-system-frame").evaluate((element) => element.scrollWidth <= element.clientWidth);
      await page.goto(BASE + "/features", { waitUntil: "networkidle" });
      await page.locator(".feature-reveal-panel").first().scrollIntoViewIfNeeded();
      const featureFit = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      assert(homeFit && systemFit && featureFit, `walkthrough panels fit at ${width}px while scrolling`);
    }

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.keyboard.press("Tab");
    const focus = await page.evaluate(() => {
      const element = document.activeElement;
      const style = getComputedStyle(element);
      return { interactive: element.matches("a, button"), outline: style.outlineStyle, width: parseFloat(style.outlineWidth) };
    });
    assert(focus.interactive && focus.outline !== "none" && focus.width >= 2, "keyboard navigation has a visible focus indicator");
    const attributionLinkDisplay = await page.locator(".footer-tagline a").first().evaluate((element) => getComputedStyle(element).display);
    assert(attributionLinkDisplay === "inline", "footer attribution links remain inline and readable");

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
