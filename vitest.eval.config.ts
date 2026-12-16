import { defineConfig } from "vitest/config";

// Evals call the live classify API and cost a little money, so they never run with `npm test`.
export default defineConfig({
  test: { include: ["evals/**/*.eval.ts"], testTimeout: 600_000 },
});
