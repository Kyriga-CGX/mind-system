import { describe, it, expect } from "vitest";
import { createServer, type Server } from "node:http";
import { captureScreenshot, hasBrowser } from "./visual-gate.js";
import { PNG } from "pngjs";

function startServer(): Promise<{ server: Server; url: string }> {
  return new Promise((resolveServer, reject) => {
    const server = createServer((_req, res) => {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(
        "<!doctype html><html><body style=\"margin:0;background:#2a6fdb;color:#fff\">visual capture</body></html>"
      );
    });
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      resolveServer({ server, url: `http://127.0.0.1:${port}/` });
    });
  });
}

describe("visual capture with a real browser", () => {
  it.skipIf(!hasBrowser())(
    "writes a decodable PNG of the page",
    { timeout: 60_000, retry: 2 },
    async () => {
      const { server, url } = await startServer();
      try {
        const png = await captureScreenshot(url, { width: 64, height: 64 });
        expect(png.length).toBeGreaterThan(100);
        expect([...png.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);

        const decoded = PNG.sync.read(png);
        expect(decoded.width).toBeGreaterThan(0);
        expect(decoded.height).toBeGreaterThan(0);
        // The page has a blue background; at least one pixel must be painted.
        const painted = decoded.data.some((value, index) => index % 4 === 2 && value > 50);
        expect(painted).toBe(true);
      } finally {
        await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
      }
    }
  );
});
