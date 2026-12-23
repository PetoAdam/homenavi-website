// Pure marketplace data helpers — no Node APIs, safe for client components.

export const MARKETPLACE_URL = "https://marketplace.homenavi.org/api/integrations?latest=true";

export interface Integration {
  id: string;
  name: string;
  version: string;
  description: string;
  publisher: string;
  verified: boolean;
  featured: boolean;
  trending_score: number;
  downloads: number;
  repo_url?: string;
  homepage?: string;
  listen_path?: string;
  release_tag?: string;
  created_at?: string;
  updated_at?: string;
  assets?: { icon?: string };
  images?: string[];
  manifest?: {
    homepage?: string;
    widgets?: { type: string; name?: string }[];
    device_extension?: boolean;
    automation_extension?: boolean;
    auth?: boolean;
    ui?: boolean;
  };
  deployment_artifacts?: {
    compose?: { file?: string };
    helm?: { chart_ref?: string; version?: string };
  };
}

export function integrationDetailHref(id: string): string {
  return `/marketplace/detail?id=${encodeURIComponent(id)}`;
}

function webUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function finiteNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function isMarketplacePayload(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const list = Array.isArray(raw) ? raw : (raw as { integrations?: unknown }).integrations;
  if (!Array.isArray(list)) return false;
  const ids = new Set<string>();
  return list.every((item) => {
    if (!item || typeof item !== "object" || typeof item.id !== "string" || !item.id.trim() || ids.has(item.id)) return false;
    ids.add(item.id);
    return true;
  });
}

export function normalize(raw: unknown): Integration[] {
  if (!raw || typeof raw !== "object") return [];
  const source = Array.isArray(raw) ? raw : (raw as { integrations?: unknown }).integrations;
  const list: unknown[] = Array.isArray(source) ? source : [];
  return list
    .filter((i): i is Integration => !!i && typeof i === "object" && typeof (i as Integration).id === "string" && Boolean((i as Integration).id.trim()))
    .map((i) => ({
      id: String(i.id),
      name: String(i.name ?? i.id),
      version: String(i.version ?? ""),
      description: String(i.description ?? ""),
      publisher: String(i.publisher ?? "Homenavi Community"),
      verified: Boolean(i.verified),
      featured: Boolean(i.featured),
      trending_score: finiteNumber(i.trending_score),
      downloads: finiteNumber(i.downloads),
      repo_url: webUrl(i.repo_url),
      homepage: webUrl(i.manifest?.homepage ?? i.homepage),
      listen_path: optionalString(i.listen_path),
      release_tag: optionalString(i.release_tag),
      created_at: optionalString(i.created_at),
      updated_at: optionalString(i.updated_at),
      assets: { icon: webUrl(i.assets?.icon) },
      images: Array.isArray(i.images) ? i.images.map(webUrl).filter((value): value is string => Boolean(value)) : [],
      manifest: i.manifest && typeof i.manifest === "object" && !Array.isArray(i.manifest) ? {
        ...i.manifest,
        widgets: Array.isArray(i.manifest.widgets) ? i.manifest.widgets.filter((widget) => widget && typeof widget === "object" && typeof widget.type === "string") : [],
      } : undefined,
      deployment_artifacts: {
        compose: { file: webUrl(i.deployment_artifacts?.compose?.file) },
        helm: {
          chart_ref: typeof i.deployment_artifacts?.helm?.chart_ref === "string" && /^[A-Za-z0-9][A-Za-z0-9._:/@+-]*$/.test(i.deployment_artifacts.helm.chart_ref) ? i.deployment_artifacts.helm.chart_ref : undefined,
          version: typeof i.deployment_artifacts?.helm?.version === "string" && /^[A-Za-z0-9][A-Za-z0-9.+_-]*$/.test(i.deployment_artifacts.helm.version) ? i.deployment_artifacts.helm.version : undefined,
        },
      },
    }));
}

// Some marketplace feeds return versions already prefixed with "v" (e.g. "v0.1.5"),
// others return bare semver ("1.4.2"). Normalize so renderers never emit "vv1.0.0".
export function formatVersion(version: string): string {
  const v = String(version ?? "").trim();
  if (!v) return "";
  return v.startsWith("v") || v.startsWith("V") ? v : `v${v}`;
}

export function capabilities(i: Integration): string[] {
  const caps: string[] = [];
  if (i.manifest?.device_extension) caps.push("Device support");
  if (i.manifest?.automation_extension) caps.push("Automations");
  if (i.manifest?.widgets?.length) caps.push("Dashboard widgets");
  if (i.manifest?.auth) caps.push("Account auth");
  if (i.manifest?.ui) caps.push("Setup UI");
  return caps;
}
