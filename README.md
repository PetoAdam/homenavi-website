# Homenavi Website

The official marketing/product website for [Homenavi](https://github.com/PetoAdam/homenavi), built from the spec in [`website-product-plan.md`](./website-product-plan.md).

It is a fully static Next.js site (App Router, `output: "export"`) that reuses Homenavi's frontend visual language: the glassmorphism surfaces, the exact design tokens from the app's `colors.css`, pill badges, and screenshot frames.

## Quick start

### Option 1 — Docker (recommended)

Requires Docker 27+ and Docker Compose v2+.

```bash
git clone https://github.com/PetoAdam/homenavi-website
cd homenavi-website
docker compose up -d --build
```

The site is then served by nginx at **http://localhost:4000**.

```bash
docker compose logs -f      # watch the server logs
docker compose down         # stop the site
```

### Option 2 — Node locally

Requires Node.js 20+.

```bash
git clone https://github.com/PetoAdam/homenavi-website
cd homenavi-website
npm install
npm run dev          # http://localhost:3000
```

To produce the static export and serve it like the container does:

```bash
npm run build        # writes the static site to out/
npm run start        # Next.js static server
```

## Pages

| Route | Purpose |
| --- | --- |
| `/` | Hero, value props, proof sections, demo status, self-hosting snippets, marketplace spotlight |
| `/features` | Feature walkthrough with real product screenshots |
| `/integrations` | Integration runtime overview + build-your-own CTA |
| `/demo` | Live demo entry point with graceful fallback when the demo is unreachable |
| `/marketplace` | Latest marketplace listing with search and filters; falls back to a clearly labelled build snapshot |
| `/marketplace/detail?id=…` | Live integration details, including entries published after the website was built |
| `/marketplace/[id]` | Previously generated detail URLs remain available and refresh their content when opened |
| `/guides` + `/guides/[slug]` | Quickstart, self-hosting, integration setup, automations, MCP, and troubleshooting (markdown in `content/guides/`) |
| `/architecture` | Advanced view of the platform planes, scoped MCP connection, and deployment options |
| `/community` | Discord, GitHub, contribution paths |
| `/changelog` | Release feed derived from marketplace data |
| `/about` | Platform architecture summary |
| `/privacy` + `/terms` | Privacy and terms information; both remain drafts pending publisher and legal review |

## Design system

`app/globals.css` is built on the Homenavi brand palette (`frontend/src/colors.css`), refined for an enterprise editorial layout:

- `--color-bg: #242e3a`, `--color-bg-deep: #1b232d`, `--color-bg-panel: #202832`
- `--color-primary: #39aa79`, `--color-primary-soft: #57c394`, `--color-primary-deep: #1d5f43`, `--color-warm: #f2d89e`
- ink layer: `--color-ink: #e9eef4`, `--color-ink-muted: #9fb0c0`, `--color-ink-soft: #7d8c99`
- hairlines and glass surfaces (`--hairline`, `--glass`) instead of heavy card borders
- shared dark glass surfaces, warm accents, and rounded frames for product walkthroughs and feature panels
- layout vars: `--container-width: 1280px`, `--radius-card: 1rem`, `--section-gap: 4rem`
- background: layered radial glows, a masked 64px engineering grid, and a fine SVG noise texture
- scroll rail: a fixed track in the left gutter at ≥1400px viewport width showing scroll progress, section ticks, an animated dot, and a compact scroll-percentage readout
- the lowercase system-font wordmark and warm dot match the app; generated icon assets are used for browser and install icons
- home hero uses the product dashboard as an animated control workspace; subpages use a one-line `.hero-meta` strip
- integration versions are normalised through `formatVersion` in `lib/integrations.ts` so `vv1.0.0` never renders

Responsive breakpoints at 960px, 760px, 640px and 480px collapse grids and switch the nav to a hamburger menu.

## Scripts

```bash
npm run dev        # local dev server
npm run build      # static export into out/
npm test           # vitest unit tests (marketplace normalization, guides, demo)
npm run test:e2e   # Playwright responsive checks (1280x800 + 390x844), screenshots in qa-screenshots/
npm run test:qa    # Playwright visual/UX QA (tokens, contrast, broken images, detail pages)
npm run test:ci    # typecheck, unit, build, responsive E2E, and visual QA
node scripts/hero-shots.js     # 2K and mobile screenshots for design review (requires `npm run build` first)
```

## Delivery

The privacy and terms pages are not final policies. Before publishing them as
binding notices, the responsible publisher must supply and verify the missing
identity, contact, data-handling and jurisdiction-specific details and arrange
appropriate legal review. Deploying the website is required for the app's
public links to work.

Every pull request and push to `main` runs type checking, unit tests, Playwright responsive and visual QA, the production build, and a Docker image build. Pushing a semantic version tag such as `v1.0.0` publishes the image to `ghcr.io/petoadam/homenavi-website` with immutable version tags and `latest`, ready for the same unauthenticated K3s pull flow used by Homenavi services.

The Argo CD deployment consumes the immutable full version tag from the
`homelab-gitops` repository. Release a new deployment by updating that image tag in
the GitOps manifest after the GitHub Actions publication has completed.

## Data

- `data/marketplace-cache.json` — fallback snapshot of the marketplace API.
- `public/screenshots/` — browser-demo product screenshots, so the site never depends on GitHub raw at runtime. The album cover shown in dashboard screenshots is credited to [Sain (Recordiau) Cyf.](https://commons.wikimedia.org/wiki/File:To_Where_You_Are,_album_cover.jpg) under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/); the player also shows a blurred and darkened background derived from it.
- Pages use content-hashed screenshot URLs from `lib/screenshots.ts` so CDN and browser caches cannot retain older images after a screenshot changes. Add new page screenshots there instead of hard-coding unversioned paths. HTML and unversioned `/screenshots/` URLs revalidate; fingerprinted Next.js assets can be cached.

The static export fetches `https://marketplace.homenavi.org/api/integrations?latest=true`
in the browser when the homepage, integrations, marketplace, detail or changelog
page opens. Requests omit credentials and referrers. The public API must permit
the website's origin via CORS. A build-time snapshot appears while loading and
if the API is unavailable; the page identifies its state and offers a retry.
A valid empty feed is shown as empty rather than replaced with old data. The
query-based detail route is needed because static exports cannot generate paths
for integration IDs published after deployment; existing generated paths remain
for old links. Browser JavaScript and network access are required for live data.

## Testing

- Product screenshots in `public/screenshots/` are high-resolution browser-demo captures. The main dashboard image is 2880×1800; `dashboard-wide.png` and the other captures are 2880×1440. Spotify playback and marketplace content shown there are simulated; the separately hosted demo can differ.
- **Unit:** `tests/unit.test.ts` — 14 tests for marketplace payload normalization, capability derivation, safe guide rendering, and demo URL.
- **Responsive E2E:** `tests/e2e-responsive.js` — responsive navigation, homepage discovery, integration roster, marketplace search/filter, and no-overflow checks at desktop and mobile viewports.
- **Visual QA:** `tests/qa-visual.js` — design-token, contrast, image, metadata, browser favicon, iOS touch icon, Android manifest, guide, marketplace, footer, and navigation checks.
