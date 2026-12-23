export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-col">
          <h4>Homenavi</h4>
          <p className="footer-tagline">
            Built by people who think a smart home should answer to its owner, not
            to a subscription. Run it on your own box, wire it to whatever you own,
            and keep the data where it belongs.
          </p>
          <p className="footer-tagline">
            Demo screenshots include <a href="https://commons.wikimedia.org/wiki/File:To_Where_You_Are,_album_cover.jpg">cover art</a> by Sain (Recordiau) Cyf.,
            licensed under <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>; its background is blurred and darkened.
          </p>
        </div>
        <div className="footer-col">
          <h4>Product</h4>
          <ul>
            <li><a href="/features">Features</a></li>
            <li><a href="/architecture">Architecture</a></li>
            <li><a href="/demo">Live demo</a></li>
            <li><a href="/marketplace">Marketplace</a></li>
            <li><a href="/integrations">Integrations</a></li>
          </ul>
        </div>
        <div className="footer-col">
          <h4>Docs</h4>
          <ul>
            <li><a href="/guides/quickstart">Quickstart</a></li>
            <li><a href="/deploy">Deployment guide</a></li>
            <li><a href="/guides/self-hosting">Self-hosting</a></li>
            <li><a href="/guides/automations">Automations</a></li>
            <li><a href="/guides/mcp">MCP</a></li>
            <li><a href="/guides/troubleshooting">Troubleshooting</a></li>
          </ul>
        </div>
        <div className="footer-col">
          <h4>Community</h4>
          <ul>
            <li><a href="https://github.com/PetoAdam/homenavi" rel="external">GitHub</a></li>
            <li><a href="https://github.com/PetoAdam/homenavi/issues" rel="external">Issues</a></li>
            <li><a href="https://discord.gg/NhrYCtgNWk" rel="external">Discord</a></li>
            <li><a href="/community">Community page</a></li>
            <li><a href="/privacy">Privacy information (draft)</a></li>
            <li><a href="/terms">Terms information (draft)</a></li>
          </ul>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} Homenavi</span>
        <a href="https://github.com/PetoAdam/homenavi" rel="external">Source on GitHub</a>
      </div>
    </footer>
  );
}
