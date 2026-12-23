import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadMarketplace } from "@/lib/marketplace";
import LiveIntegrationDetail from "../LiveIntegrationDetail";

export async function generateStaticParams() {
  const { integrations } = await loadMarketplace();
  return integrations.filter((item) => item.id !== "detail" && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(item.id)).map((item) => ({ id: item.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { integrations } = await loadMarketplace();
  const item = integrations.find((integration) => integration.id === id);
  return item ? { title: `${item.name} integration`, description: item.description, alternates: { canonical: `/marketplace/${encodeURIComponent(item.id)}` } } : { title: "Integration not found" };
}

export default async function MarketplaceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { integrations } = await loadMarketplace();
  if (!integrations.some((item) => item.id === id)) notFound();
  return <LiveIntegrationDetail initial={integrations} id={id} />;
}
