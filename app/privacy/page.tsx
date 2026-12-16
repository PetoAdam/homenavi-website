import type { Metadata } from "next";
import { GlassCard, PageHeader } from "../components/ui";

export const metadata: Metadata = {
  title: "Privacy information",
  description: "Draft privacy information for the Homenavi website and apps.",
  robots: { index: false, follow: true },
};

export default function PrivacyPage() {
  return (
    <section className="section reveal">
      <PageHeader title="Privacy policy" subtitle="How HomeNavi handles data across the app, website and your home server." />
      <div className="legal-layout">
      <nav className="legal-nav" aria-label="On this page">
        <strong>On this page</strong>
        <a href="#home-data">Home data and accounts</a>
        <a href="#device-storage">Data on your device</a>
        <a href="#external-services">External services</a>
        <a href="#website">Website and contact</a>
        <a href="#review">Publication status</a>
      </nav>
      <GlassCard>
        <article className="legal-copy">
        <p className="legal-notice"><strong>This is not a final privacy policy.</strong> Publisher details, actual practices and applicable disclosures still need confirmation. Your server operator may provide a separate notice.</p>
        <h2 id="home-data">Home data and accounts</h2>
        <p>The mobile and web apps connect to the HomeNavi server you select. Depending on features used, that server may process account details, authentication information, rooms, devices, device state, dashboards, automation data, and history. Its operator controls the server, its logs, retention, backups, and access. Ask that operator about your information and any deletion or access request.</p>
        <h2 id="device-storage">Data on your device</h2>
        <p>The mobile app saves a server profile and uses the platform cookie store for sessions. For real homes on native devices, it can also save a read-only copy of selected home data in SQLite. This cache is enabled by default, is not separately encrypted by the app, and can be disabled or cleared under More → Settings → Offline storage. Sign-out attempts to clear the local cache and reports cleanup failures. Cached data older than 30 days is hidden and pruned after reconnection.</p>
        <p>The web app uses session cookies and browser storage. A server operator may enable browser telemetry and other logging. Exact settings depend on the deployment.</p>
        <h2 id="external-services">External services</h2>
        <p>If configured, Google sign-in uses Google&apos;s authentication service. Integrations, weather, remote access, and other features may send data to services chosen by the server operator or user. Those services have their own practices. The project website links to external services and may retrieve marketplace and demo information during its build.</p>
        <p>The website also requests the public marketplace feed in your browser when you open marketplace-related pages. The request omits credentials and the referrer, but the marketplace and its infrastructure receive the network information needed to serve the request, such as your IP address.</p>
        <h2 id="website">Website and contact</h2>
        <p>Website requests reach the site&apos;s hosting infrastructure, which may process network and request information. The actual hosting provider, logs, retention, and any analytics must be confirmed by the operator. Do not post passwords or private home data in public issue trackers.</p>
        <h2 id="review">Publication status</h2>
        <p>The responsible operator must complete the controller and contact details, purposes and legal bases, recipients, international transfers, retention, individual rights and complaint information as applicable; verify account deletion and third-party disclosures; and have the notice reviewed for the jurisdictions and app stores involved.</p>
        <p>See also the <a href="/terms">terms of service information</a>.</p>
        </article>
      </GlassCard>
      </div>
    </section>
  );
}
