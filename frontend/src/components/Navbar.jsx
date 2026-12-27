// Top bar, account menu, mobile menu.
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { LayoutDashboard, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "../auth.js";

const LINKS = [
  { to: "/challenges", label: "Challenges" },
  { to: "/scoreboard", label: "Scoreboard" },
];

export function Logo() {
  return (
    <Link to="/" className="logo">
      <span className="logo-mark" aria-hidden="true">
        {">_"}
      </span>
      ISEP CTF Arena
    </Link>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef(null);
  const location = useLocation();

  const [lastPath, setLastPath] = useState(location.pathname);
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname);
    setMenuOpen(false);
    setMobileOpen(false);
  }

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e) => !menuRef.current?.contains(e.target) && setMenuOpen(false);
    const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const mobileLinks = user
    ? [...LINKS, { to: "/dashboard", label: "Dashboard" }]
    : [...LINKS, { to: "/login", label: "Log in" }, { to: "/register", label: "Create account" }];

  return (
    <header className="navbar">
      <nav className="container navbar-inner" aria-label="Main">
        <Logo />
        <div className="nav-links">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to}>
              {l.label}
            </NavLink>
          ))}
        </div>

        <div className="nav-right">
          {user ? (
            <div className="menu" ref={menuRef}>
              <button
                type="button"
                className="avatar"
                aria-label={`Account menu for ${user.username}`}
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(!menuOpen)}
              >
                {user.username.slice(0, 2).toUpperCase()}
              </button>
              {menuOpen && (
                <div className="menu-list">
                  <p className="menu-title">{user.username}</p>
                  <Link to="/dashboard">
                    <LayoutDashboard className="icon" aria-hidden="true" /> Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      navigate("/");
                      logout();
                    }}
                  >
                    <LogOut className="icon" aria-hidden="true" /> Log out
                  </button>
                </div>
              )}
            </div>
          ) : user === null && (
            <div className="nav-auth">
              <Link to="/login" className="btn btn-ghost">
                Log in
              </Link>
              <Link to="/register" className="btn btn-primary">
                Create account
              </Link>
            </div>
          )}
          <button
            type="button"
            className="btn btn-ghost burger"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X className="icon" /> : <Menu className="icon" />}
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div className="mobile-menu">
          {mobileLinks.map((l) => (
            <NavLink key={l.to} to={l.to}>
              {l.label}
            </NavLink>
          ))}
        </div>
      )}
    </header>
  );
}
