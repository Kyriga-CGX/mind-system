import { defineConfig } from "vitest/config";

// Only vitest suites. The *.test.mjs files are node:test suites and are run by
// `npm run test:node`; letting vitest collect them produced "No test suite found".
export default defineConfig({
  test: {
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**", "**/node_modules/**", ".mind/reverse/**"],
  },
});
