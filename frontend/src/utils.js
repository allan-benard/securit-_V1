// Constants, form validation, password strength, dates.
import { useEffect } from "react";

export const SITE_NAME = "ISEP CTF Arena";
export const FLAG_FORMAT = "ISEP{...}";
export const FLAG_PATTERN = /^ISEP\{[A-Za-z0-9_\-!?@.]{1,120}\}$/;

export const CATEGORIES = ["web", "crypto", "forensic", "network"];
export const DIFFICULTIES = ["easy", "medium", "hard"];

export const CATEGORY_LABEL = { web: "Web", crypto: "Crypto", forensic: "Forensic", network: "Network" };
export const DIFFICULTY_LABEL = { easy: "Easy", medium: "Medium", hard: "Hard" };

export const POINTS = { easy: 100, medium: 250, hard: 500 };

export const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,30}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const INVITE_REGEX = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/;
export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;

export function validateRegister(v) {
  const errors = {};
  if (!USERNAME_REGEX.test(v.username.trim())) {
    errors.username = "3 to 30 characters: letters, digits, dot, dash or underscore.";
  }
  const email = v.email.trim();
  if (email.length > 254 || !EMAIL_REGEX.test(email)) errors.email = "Enter a valid e-mail address.";
  if (v.password.length < PASSWORD_MIN) errors.password = `Use at least ${PASSWORD_MIN} characters.`;
  else if (v.password.length > PASSWORD_MAX) errors.password = `Use at most ${PASSWORD_MAX} characters.`;
  if (v.password !== v.confirm) errors.confirm = "The passwords don't match.";
  if (v.teamMode === "create" && !/^[\w .-]{3,30}$/.test(v.teamName.trim())) {
    errors.teamName = "3 to 30 characters: letters, digits, spaces, . _ -";
  }
  if (v.teamMode === "join" && !INVITE_REGEX.test(v.inviteCode.trim().toUpperCase())) {
    errors.inviteCode = "Invite codes look like AB12-CD34.";
  }
  return errors;
}

const COMMON = [
  "password", "123456", "qwerty", "azerty", "admin", "welcome", "letmein", "iloveyou",
  "motdepasse", "soleil", "dragon", "football", "monkey", "abc123", "isep",
];

export function passwordStrength(password, username = "") {
  if (!password) return { score: 0, label: "" };
  if (password.length < PASSWORD_MIN) return { score: 1, label: "Too short" };
  const lower = password.toLowerCase();
  const weak =
    (username.length >= 3 && lower.includes(username.toLowerCase())) ||
    COMMON.some((w) => lower.includes(w)) ||
    /^(.)\1+$/.test(password);
  if (weak) return { score: 1, label: "Too easy to guess" };
  if (password.length < 16) return { score: 2, label: "Fair" };
  if (password.length < 20) return { score: 3, label: "Strong" };
  return { score: 4, label: "Excellent" };
}

export function timeAgo(iso) {
  if (!iso) return "—";
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

export function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  });
}

export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE_NAME}` : SITE_NAME;
  }, [title]);
}
