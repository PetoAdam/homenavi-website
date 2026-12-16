"use client";

import { useEffect, useState } from "react";
import type { Integration } from "@/lib/integrations";
import { useMarketplace } from "@/lib/useMarketplace";
import IntegrationDetail from "./IntegrationDetail";

export default function LiveIntegrationDetail({ initial, id }: { initial: Integration[]; id?: string }) {
  const [queryId, setQueryId] = useState<string | null>(null);
  const { integrations, status, retry } = useMarketplace(initial);
  useEffect(() => {
    if (!id) setQueryId(new URLSearchParams(window.location.search).get("id") || "");
  }, [id]);
  const selectedId = id || queryId;
  const item = integrations.find((integration) => integration.id === selectedId);
  if (selectedId === null || (!item && status === "loading")) return <section className="section"><h1 className="page-title">Loading integration…</h1></section>;
  if (!item) return <section className="section">
    <h1 className="page-title">{status === "unavailable" ? "Integration unavailable" : "Integration not found"}</h1>
    <p className="page-subtitle">{status === "unavailable" ? "The marketplace could not be reached and this integration is not in the snapshot." : "This integration is not in the current marketplace."}</p>
    {status === "unavailable" ? <button className="btn secondary" type="button" onClick={retry}>Try again</button> : null}
    {" "}<a href="/marketplace">Back to marketplace</a>
  </section>;
  return <>
    <p className="marketplace-source" aria-live="polite">
      {status === "live" ? "Showing live marketplace data." : status === "loading" ? "Checking for the latest marketplace data; showing a snapshot." : "Marketplace unavailable; showing a snapshot."}
      {status === "unavailable" ? <> <button type="button" className="marketplace-retry" onClick={retry}>Try again</button></> : null}
    </p>
    <IntegrationDetail integration={item} />
  </>;
}
