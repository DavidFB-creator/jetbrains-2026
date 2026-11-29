import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      // Tests run on the server side: use the no-op entry that Next uses for server code.
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // Tests never touch data/app.db: each test file gets its own in-memory SQLite.
    // MODO_DEMO=0: tests start in real-class mode; demo-mode tests turn it on themselves.
    env: { DATABASE_URL: ":memory:", MODO_DEMO: "0" },
    include: ["**/*.test.ts", "**/*.test.tsx"],
    exclude: ["node_modules/**", ".next/**"],
  },
});
