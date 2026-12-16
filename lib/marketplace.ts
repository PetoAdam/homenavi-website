import fs from "node:fs";
import path from "node:path";
import { Integration, MARKETPLACE_URL, isMarketplacePayload, normalize } from "./integrations";

export type { Integration } from "./integrations";
export { normalize, capabilities, formatVersion } from "./integrations";

export interface MarketplaceResult {
  integrations: Integration[];
  source: "snapshot";
}

export async function loadMarketplace(): Promise<MarketplaceResult> {
  try {
    const res = await fetch(MARKETPLACE_URL, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`marketplace responded ${res.status}`);
    const json = await res.json();
    if (!isMarketplacePayload(json)) throw new Error("invalid marketplace payload");
    const integrations = normalize(json);
    return { integrations, source: "snapshot" };
  } catch (err) {
    // Graceful fallback: build-time cached snapshot so the site never depends
    // on the marketplace API being online.
    console.warn("Marketplace build fetch failed; using bundled snapshot:", err instanceof Error ? err.message : "unknown error");
    try {
      const cachePath = path.join(process.cwd(), "data", "marketplace-cache.json");
      const cache = JSON.parse(fs.readFileSync(cachePath, "utf8"));
      if (!isMarketplacePayload(cache)) throw new Error("invalid marketplace snapshot");
      return {
        integrations: normalize(cache),
        source: "snapshot",
      };
    } catch (cacheError) {
      console.error("Marketplace snapshot could not be loaded:", cacheError);
      return { integrations: [], source: "snapshot" };
    }
  }
}
