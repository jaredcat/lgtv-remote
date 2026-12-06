import { defineConfig } from "eslint/config";
import narwhal from "eslint-config-narwhal";
import globals from "globals";

export default defineConfig(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.venv/**",
      "src-tauri/**",
      "decky/py_modules/**",
      "decky/lgtv/**",
      "plasmoid/**",
      "**/*.d.ts",
    ],
  },
  ...narwhal({
    eslint: true,
    typescript: true,
    typechecked: true,
    strict: true,
    stylistic: true,
    prettier: true,
  }),
  {
    files: ["src/**/*.js", "decky/**/*.{js,ts,tsx}"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ["src/**/*.js", "decky/src/**/*.{ts,tsx}"],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: ["decky/rollup.config.js", "eslint.config.mjs"],
    languageOptions: {
      globals: globals.node,
    },
  },
);
