import NavClient from "./NavClient";

const links = [
  { href: "/features", label: "Features" },
  { href: "/integrations", label: "Integrations" },
  { href: "/architecture", label: "Architecture" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/guides", label: "Guides" },
  { href: "/community", label: "Community" },
  { href: "/changelog", label: "Changelog" },
];

export default function Nav() {
  return (
    <header className="site-nav">
      <div className="container nav-inner">
        <a className="brand" href="/">
          <span className="brand-name">homenavi<span className="brand-dot" aria-hidden="true">.</span></span>
        </a>
        <NavClient links={links} />
      </div>
    </header>
  );
}
