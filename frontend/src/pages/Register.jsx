// Registration page.
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Loader2 } from "lucide-react";
import { api } from "../api.js";
import { PASSWORD_MIN, passwordStrength, usePageTitle, validateRegister } from "../utils.js";
import PasswordInput from "../components/PasswordInput.jsx";

const EMPTY = { username: "", email: "", password: "", confirm: "", teamMode: "create", teamName: "", inviteCode: "" };

function Field({ id, label, error, hint, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? <p id={`${id}-error`} className="error">{error}</p> : hint && <p id={`${id}-hint`} className="hint">{hint}</p>}
    </div>
  );
}

export default function Register() {
  usePageTitle("Create account");
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const strength = passwordStrength(form.password, form.username);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const input = (field, hasHint = false) => ({
    id: field,
    value: form[field],
    onChange: set(field),
    "aria-invalid": Boolean(errors[field]),
    "aria-describedby": errors[field] ? `${field}-error` : hasHint ? `${field}-hint` : undefined,
  });

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = validateRegister(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setLoading(true);
    setError("");
    try {
      const { username, email, password, confirm, teamMode, teamName, inviteCode } = form;
      const team = teamMode === "create" ? { teamName: teamName.trim() } : { inviteCode: inviteCode.trim().toUpperCase() };
      await api.register({ username: username.trim(), email: email.trim(), password, confirm, teamMode, ...team });
      navigate("/login?registered=1");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth">
      <div className="auth-card wide">
        <h1>Create your account</h1>
        <p className="small muted">One account per person. Teams have up to 6 members.</p>

        <form className="form" onSubmit={onSubmit} noValidate>
          <Field id="username" label="Username" error={errors.username} hint="Shown on the scoreboard. 3 to 30 characters.">
            <input className="input" autoComplete="username" {...input("username", true)} />
          </Field>

          <Field id="email" label="E-mail" error={errors.email} hint="Never shown publicly.">
            <input className="input" type="email" autoComplete="email" {...input("email", true)} />
          </Field>

          <Field id="password" label="Password" error={errors.password}
            hint={`At least ${PASSWORD_MIN} characters. Passphrases welcome, no special characters required.`}>
            <PasswordInput autoComplete="new-password" {...input("password", true)} />
            <div className="strength">
              <div className="strength-bars" aria-hidden="true">
                {[1, 2, 3, 4].map((n) => <span key={n} className={strength.score >= n ? `s${strength.score}` : ""} />)}
              </div>
              <span className={`strength-label ${["", "text-hard", "text-medium", "", "text-primary"][strength.score]}`}
                style={strength.score === 3 ? { color: "var(--easy)" } : undefined} aria-live="polite">
                {strength.label && `Strength: ${strength.label}`}
              </span>
            </div>
          </Field>

          <Field id="confirm" label="Confirm password" error={errors.confirm}>
            <PasswordInput autoComplete="new-password" {...input("confirm")} />
          </Field>

          <fieldset>
            <legend className="legend-label" style={{ marginBottom: 12 }}>Team</legend>
            <div className="choices">
              {[["create", "Create a team"], ["join", "Join a team"]].map(([value, label]) => (
                <label key={value} className="choice">
                  <input type="radio" name="teamMode" value={value} checked={form.teamMode === value} onChange={set("teamMode")} />
                  {label}
                </label>
              ))}
            </div>
            {form.teamMode === "create" ? (
              <Field id="teamName" label="Team name" error={errors.teamName}>
                <input className="input" {...input("teamName")} />
              </Field>
            ) : (
              <Field id="inviteCode" label="Invite code" error={errors.inviteCode} hint="Ask a teammate: it's on their dashboard.">
                <input className="input mono" placeholder="AB12-CD34" maxLength={9} autoComplete="off"
                  style={{ textTransform: "uppercase" }} {...input("inviteCode", true)} />
              </Field>
            )}
          </fieldset>

          {error && <p className="error" role="alert">{error}</p>}

          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading && <Loader2 className="spinner" aria-hidden="true" />}
            {loading ? "Creating account" : "Create account"}
          </button>
          <p className="small muted center">
            Already registered? <Link to="/login" className="link">Log in</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
