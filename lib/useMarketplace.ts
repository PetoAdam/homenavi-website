"use client";

import { useEffect, useState } from "react";
import { Integration, MARKETPLACE_URL, isMarketplacePayload, normalize } from "./integrations";

export function useMarketplace(initial: Integration[]) {
  const [integrations, setIntegrations] = useState(initial);
  const [status, setStatus] = useState<"loading" | "live" | "unavailable">("loading");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    let active = true;
    void fetch(MARKETPLACE_URL, { signal: controller.signal, credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Marketplace returned ${response.status}`);
        const data: unknown = await response.json();
        if (!isMarketplacePayload(data)) {
          throw new Error("Marketplace returned an invalid response");
        }
        if (active) { setIntegrations(normalize(data)); setStatus("live"); }
      })
      .catch(() => { if (active) setStatus("unavailable"); })
      .finally(() => clearTimeout(timeout));
    return () => { active = false; controller.abort(); clearTimeout(timeout); };
  }, [revision]);

  return { integrations, status, retry: () => { setStatus("loading"); setRevision((value) => value + 1); } };
}
