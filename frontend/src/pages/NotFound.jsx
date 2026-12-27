// 404 page.
import { Link } from "react-router";
import { usePageTitle } from "../utils.js";

export default function NotFound() {
  usePageTitle("Page not found");
  return (
    <div className="container page center" style={{ paddingTop: 96, maxWidth: 560 }}>
      <p className="mono text-primary">404</p>
      <h1 style={{ marginTop: 12, fontSize: 30 }}>This page doesn&apos;t exist</h1>
      <p className="muted" style={{ marginTop: 12 }}>The link may be wrong, or the challenge was removed.</p>
      <Link to="/challenges" className="btn btn-primary" style={{ marginTop: 32 }}>Back to challenges</Link>
    </div>
  );
}
