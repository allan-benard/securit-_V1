// Login page (+ MFA code for the admin).
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Loader2 } from "lucide-react";
import { api } from "../api.js";
import { useAuth } from "../auth.js";
import { PASSWORD_MAX, usePageTitle } from "../utils.js";
import PasswordInput from "../components/PasswordInput.jsx";

export default function Login() {
  usePageTitle("Log in");
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ username: "", password: "", remember: false });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [mfa, setMfa] = useState(false);
  const [code, setCode] = useState("");

  const set = (field) => (e) =>
    setForm({ ...form, [field]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!form.username.trim()) found.username = "Enter your username.";
    if (!form.password) found.password = "Enter your password.";
    setErrors(found);
    setError("");
    if (Object.keys(found).length) return;
    if (form.username.length > 30 || form.password.length > PASSWORD_MAX) {
      return setError("Invalid username or password.");
    }
    setLoading(true);
    try {
      const res = await api.login(form.username.trim(), form.password, form.remember);
      if (res.mfaRequired) {
        setMfa(true);
        return;
      }
      await refresh();
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
      setForm((f) => ({ ...f, password: "" }));
    } finally {
      setLoading(false);
    }
  };

  const onCode = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api.verifyMfa(code.trim());
      await refresh();
      navigate("/dashboard");
    } catch (err) {
      setError(err.message);
      setCode("");
      if (err.message.startsWith("Session expired")) setMfa(false);
    } finally {
      setLoading(false);
    }
  };

  if (mfa) {
    return (
      <div className="auth">
        <div className="auth-card">
          <h1>Two-factor authentication</h1>
          <p className="small muted">Enter the 6-digit code shown by your authenticator app.</p>
          <form className="form" onSubmit={onCode} noValidate>
            <div className="field">
              <label htmlFor="code">Authentication code</label>
              <input id="code" className="input mono" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus />
            </div>
            <p className="error" aria-live="assertive" style={{ margin: "-8px 0", minHeight: 22 }}>{error}</p>
            <button type="submit" className="btn btn-primary btn-block" disabled={loading || code.length !== 6}>
              {loading && <Loader2 className="spinner" aria-hidden="true" />}
              {loading ? "Checking" : "Verify"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="auth">
      <div className="auth-card">
        <h1>Log in</h1>
        <p className="small muted">Welcome back. Your team is waiting.</p>

        <form className="form" onSubmit={onSubmit} noValidate>
          {params.get("registered") === "1" && (
            <p className="notice" role="status">Account created. Log in to start.</p>
          )}

          <div className="field">
            <label htmlFor="username">Username</label>
            <input id="username" className="input" autoComplete="username" value={form.username} onChange={set("username")}
              aria-invalid={Boolean(errors.username)} aria-describedby={errors.username ? "username-error" : undefined} />
            {errors.username && <p id="username-error" className="error">{errors.username}</p>}
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <PasswordInput id="password" autoComplete="current-password" value={form.password} onChange={set("password")}
              aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? "password-error" : undefined} />
            {errors.password && <p id="password-error" className="error">{errors.password}</p>}
          </div>

          <label className="check">
            <input type="checkbox" checked={form.remember} onChange={set("remember")} /> Remember me
          </label>

          <p className="error" aria-live="assertive" style={{ margin: "-8px 0", minHeight: 22 }}>{error}</p>

          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading && <Loader2 className="spinner" aria-hidden="true" />}
            {loading ? "Logging in" : "Log in"}
          </button>
          <p className="small muted center">
            No account? <Link to="/register" className="link">Create one</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
