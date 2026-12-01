import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      // Server-only markers and Next's request-scoped modules have no meaning outside a Next server.
      { find: /^server-only$/, replacement: at("./tests/stubs/server-only.ts") },
      { find: /^next\/cache$/, replacement: at("./tests/stubs/next-cache.ts") },
      { find: /^next\/headers$/, replacement: at("./tests/stubs/next-headers.ts") },
      { find: /^next\/navigation$/, replacement: at("./tests/stubs/next-navigation.ts") },
      { find: /^@\//, replacement: at("./") },
    ],
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    exclude: ["tests/e2e/**", "docs/**", "node_modules/**", ".next/**"],
    setupFiles: ["tests/helpers/setup.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
