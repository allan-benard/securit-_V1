// Linter + static security analysis (SAST): npm run lint
const js = require("@eslint/js");
const globals = require("globals");
const security = require("eslint-plugin-security");

module.exports = [
  js.configs.recommended,
  security.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2024, sourceType: "commonjs", globals: { ...globals.node } },
    rules: {
      "security/detect-object-injection": "off",
    },
  },
  { files: ["scripts/**", "src/utils/logger.js"], rules: { "security/detect-non-literal-fs-filename": "off" } },
  { files: ["src/utils/validation.js"], rules: { "security/detect-possible-timing-attacks": "off" } },
  { files: ["tests/**"], rules: { "security/detect-non-literal-regexp": "off" } },
  { files: ["db/**"], languageOptions: { globals: { db: "readonly", print: "readonly", printjson: "readonly" } } },
];
