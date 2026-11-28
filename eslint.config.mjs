import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Test-only helpers: they pull drizzle-kit (a dev dependency) into the production build.
  {
    files: ["**/*.ts", "**/*.tsx"],
    ignores: ["**/*.test.ts", "**/*.test.tsx", "lib/db/testing.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [{ name: "drizzle-kit/api", message: "Solo para tests: usa lib/db/testing.ts desde un *.test.ts." }],
          patterns: [{ group: ["**/db/testing"], message: "lib/db/testing.ts es solo para tests (*.test.ts)." }],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Pyodide copied from node_modules by `npm run pyodide:local` (#165): generated, not ours.
    "public/pyodide/**",
  ]),
]);

export default eslintConfig;
