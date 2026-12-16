import type { Metadata } from "next";
import { loadMarketplace } from "@/lib/marketplace";
import { MarketplaceProvider } from "../components/MarketplaceProvider";
import LiveChangelog from "./LiveChangelog";

export const metadata: Metadata = {
  title: "Changelog",
  description: "Recent releases across Homenavi and its integrations.",
};

export default async function ChangelogPage() {
  const { integrations } = await loadMarketplace();
  return <MarketplaceProvider initial={integrations}><LiveChangelog /></MarketplaceProvider>;
}
