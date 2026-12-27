// Site footer.
import { Link } from "react-router";
import { Logo } from "./Navbar.jsx";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div>
          <Logo />
          <p className="small muted">
            A capture the flag platform built for the II.3524 Software Security module at ISEP, 2026–2027.
          </p>
        </div>
        <nav aria-label="Footer">
          <ul>
            <li><Link to="/challenges">Challenges</Link></li>
            <li><Link to="/scoreboard">Scoreboard</Link></li>
            <li><Link to="/register">Create account</Link></li>
          </ul>
        </nav>
      </div>
      <p className="container footer-note tiny muted">
        Only attack the targets provided by the platform. Challenge files must run offline, on your own machine.
      </p>
    </footer>
  );
}
