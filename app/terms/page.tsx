import type { Metadata } from "next";
import { GlassCard, PageHeader } from "../components/ui";

export const metadata: Metadata = {
  title: "Terms information",
  description: "Draft terms information for the Homenavi website and apps.",
  robots: { index: false, follow: true },
};

export default function TermsPage() {
  return (
    <section className="section reveal">
      <PageHeader title="Terms of service" subtitle="Information about using HomeNavi and connecting to a home server." />
      <div className="legal-layout">
      <nav className="legal-nav" aria-label="On this page">
        <strong>On this page</strong>
        <a href="#software">Open-source software</a>
        <a href="#servers">Servers and integrations</a>
        <a href="#safety">Use and safety</a>
        <a href="#review">Publication status</a>
      </nav>
      <GlassCard>
        <article className="legal-copy">
        <p className="legal-notice"><strong>These are not finalized terms of service.</strong> The publisher, contact, applicable law and service-specific terms must be confirmed before presenting them as an agreement.</p>
        <h2 id="software">Open-source software</h2>
        <p>The HomeNavi source code is available under its <a href="https://github.com/PetoAdam/homenavi/blob/main/LICENSE">repository license</a>. Other components and integrations may have separate licenses and terms.</p>
        <h2 id="servers">Self-hosted servers and integrations</h2>
        <p>A HomeNavi server can be operated independently of the project website. The server operator and any third-party integration providers may have their own terms and privacy notices. Check those before connecting an account or service.</p>
        <h2 id="safety">Use and safety</h2>
        <p>Access only systems you are authorized to use. Smart-home data and commands can be delayed, unavailable, or incorrect; do not rely on the app as the sole means of handling emergencies or safety-critical equipment.</p>
        <h2 id="review">Publication status</h2>
        <p>Have the final terms reviewed for the intended services, consumers, jurisdictions, distribution platforms, and any applicable mandatory rights. This draft does not replace that review.</p>
        <p>See also the <a href="/privacy">privacy information</a>.</p>
        </article>
      </GlassCard>
      </div>
    </section>
  );
}
