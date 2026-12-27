// Server-side validation of the forms.
const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,30}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PASSWORD_MIN = 12;
const PASSWORD_MAX = 128;

function asString(value) {
  return typeof value === "string" ? value : null;
}

function validateRegistration(body) {
  const errors = [];
  const username = asString(body?.username);
  const email = asString(body?.email);
  const password = asString(body?.password);
  const confirm = asString(body?.confirm);

  if (!username || !email || !password || !confirm) {
    return { errors: ["All fields are required."], data: null };
  }
  const cleanUsername = username.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (!USERNAME_REGEX.test(cleanUsername)) {
    errors.push("Username: 3 to 30 characters (letters, digits, . _ -).");
  }
  if (cleanEmail.length > 254 || !EMAIL_REGEX.test(cleanEmail)) {
    errors.push("Invalid e-mail address.");
  }
  if (password.length < PASSWORD_MIN) errors.push(`Password: at least ${PASSWORD_MIN} characters.`);
  else if (password.length > PASSWORD_MAX) errors.push(`Password: at most ${PASSWORD_MAX} characters.`);
  if (password !== confirm) errors.push("The passwords don't match.");

  return { errors, data: { username: cleanUsername, email: cleanEmail, password } };
}

function validateLogin(body) {
  const username = asString(body?.username)?.trim();
  const password = asString(body?.password);
  if (!username || !password || username.length > 30 || password.length > PASSWORD_MAX) return null;
  return { username, password, remember: body?.remember === true };
}

module.exports = { validateRegistration, validateLogin, PASSWORD_MIN, PASSWORD_MAX };
