"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Integration } from "@/lib/integrations";
import { useMarketplace } from "@/lib/useMarketplace";

type MarketplaceState = ReturnType<typeof useMarketplace>;
const MarketplaceContext = createContext<MarketplaceState | null>(null);

export function MarketplaceProvider({ initial, children }: { initial: Integration[]; children: ReactNode }) {
  const state = useMarketplace(initial);
  return <MarketplaceContext.Provider value={state}>{children}</MarketplaceContext.Provider>;
}

export function useMarketplaceData() {
  const state = useContext(MarketplaceContext);
  if (!state) throw new Error("MarketplaceProvider is required.");
  return state;
}

export function MarketplaceStatus() {
  const { integrations, status, retry } = useMarketplaceData();
  return <span aria-live="polite">
    {status === "live" ? "Live marketplace data" : status === "loading" ? integrations.length ? "Checking marketplace; showing a snapshot" : "Checking marketplace" : integrations.length ? "Marketplace unavailable; showing a snapshot" : "Marketplace unavailable; no saved data is available"}
    {status === "unavailable" ? <> · <button type="button" className="marketplace-retry" onClick={retry}>Try again</button></> : null}
  </span>;
}
