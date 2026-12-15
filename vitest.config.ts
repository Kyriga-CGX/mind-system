import { defineConfig } from "vitest/config";

// Only vitest suites. The *.test.mjs files are node:test suites and are run by
// `npm run test:node`; letting vitest collect them produced "No test suite found".
export default defineConfig({
  test: {
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**", "**/node_modules/**", ".mind/reverse/**"],
    // I test del Playable Gate avviano Edge headless (WebGL): in parallelo i
    // worker si contendono il contesto GPU e falliscono a intermittenza.
    fileParallelism: false,
  },
});
