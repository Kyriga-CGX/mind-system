/**
 * Web/Three.js adapter for the Playable Gate.
 *
 * It drives a real headless Chromium browser (Edge) over the DevTools
 * Protocol: no screenshot placeholders, no byte-for-byte "diff".
 *
 * The page must expose a telemetry contract:
 *
 *   window.__PLAYABLE__ = () => ({
 *     ready: boolean,
 *     errors: string[],
 *     frames: number,
 *     elapsedMs: number,
 *     player: { x, y, z },
 *     camera?: { x, y, z },
 *     objective?: { reached: boolean }
 *   })
 *
 * The adapter simulates a movement key, measures the player displacement and
 * saves before/during/after PNG screenshots.
 */

import { spawn, type ChildProcess } from "node:child_process";
import { createServer, type Server } from "node:http";
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { join, resolve, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer as createNetServer } from "node:net";
import { tmpdir } from "node:os";
import { WebSocket } from "ws";
import { PNG } from "pngjs";
import type {
  PlayableCheck,
  PlayableGateOptions,
  PlayableTelemetry,
  AdapterResult,
  Vec3,
} from "../playable-gate.js";

const REPO_ROOT = resolve(fileURLToPath(new URL("../../..", import.meta.url)));

const EDGE_CANDIDATES = [
  process.env.EDGE_BIN,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/microsoft-edge",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean) as string[];

const KEYMAP: Record<string, { key: string; code: string; vk: number }> = {
  w: { key: "w", code: "KeyW", vk: 87 },
  a: { key: "a", code: "KeyA", vk: 65 },
  s: { key: "s", code: "KeyS", vk: 83 },
  d: { key: "d", code: "KeyD", vk: 68 },
  arrowup: { key: "ArrowUp", code: "ArrowUp", vk: 38 },
  arrowdown: { key: "ArrowDown", code: "ArrowDown", vk: 40 },
  arrowleft: { key: "ArrowLeft", code: "ArrowLeft", vk: 37 },
  arrowright: { key: "ArrowRight", code: "ArrowRight", vk: 39 },
};

/**
 * Visual-change thresholds (documented, measured on real fixtures):
 * - a pixel counts as changed when one RGB channel differs by more than 12
 *   (0-255 scale), ignoring anti-aliasing noise;
 * - at least 0.5% of the screenshot pixels must change between before and
 *   after the movement input.
 * Measured: template three-3d ~1.75%, fixture three-correct ~2.13%,
 * frozen/lying scene 0%. Telemetry alone is not enough.
 */
export const VISUAL_PIXEL_CHANNEL_THRESHOLD = 12;
export const MIN_VISUAL_CHANGE_RATIO = 0.005;

export interface PixelChangeResult {
  changedPixels: number;
  totalPixels: number;
  ratio: number;
  width: number;
  height: number;
}

/** Pixel-by-pixel comparison of two PNG screenshots (RGBA). */
export function pixelChangeRatio(
  beforePng: Buffer,
  afterPng: Buffer,
  channelThreshold: number = VISUAL_PIXEL_CHANNEL_THRESHOLD
): PixelChangeResult {
  const before = PNG.sync.read(beforePng);
  const after = PNG.sync.read(afterPng);
  if (before.width !== after.width || before.height !== after.height) {
    const totalPixels = Math.max(before.width * before.height, after.width * after.height);
    return {
      changedPixels: totalPixels,
      totalPixels,
      ratio: 1,
      width: before.width,
      height: before.height,
    };
  }
  const totalPixels = before.width * before.height;
  let changedPixels = 0;
  for (let i = 0; i < totalPixels; i++) {
    const o = i * 4;
    const dr = Math.abs(before.data[o] - after.data[o]);
    const dg = Math.abs(before.data[o + 1] - after.data[o + 1]);
    const db = Math.abs(before.data[o + 2] - after.data[o + 2]);
    if (Math.max(dr, dg, db) > channelThreshold) changedPixels++;
  }
  return {
    changedPixels,
    totalPixels,
    ratio: totalPixels > 0 ? changedPixels / totalPixels : 0,
    width: before.width,
    height: before.height,
  };
}

function findBrowser(): string | null {
  for (const candidate of EDGE_CANDIDATES) {
    if (candidate && existsSync(candidate)) return candidate;
  }
  return null;
}

export function hasBrowser(): boolean {
  return findBrowser() !== null;
}

function findThreeModule(): string | null {
  const candidates = [
    join(REPO_ROOT, "node_modules", "three", "build", "three.module.js"),
    join(process.cwd(), "node_modules", "three", "build", "three.module.js"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createNetServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => resolvePort(port));
    });
  });
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
};

function startStaticServer(projectDir: string, threeModule: string): Promise<{ server: Server; url: string }> {
  const root = resolve(projectDir);
  return new Promise((resolveServer, reject) => {
    const server = createServer((req, res) => {
      const requestUrl = new URL(req.url || "/", "http://127.0.0.1");
      let pathname = decodeURIComponent(requestUrl.pathname);

      if (pathname === "/vendor/three.module.js") {
        const body = readFileSync(threeModule);
        res.writeHead(200, { "content-type": MIME[".js"], "cache-control": "no-store" });
        res.end(body);
        return;
      }

      // Browsers request this automatically; a 404 would look like a page error.
      if (pathname === "/favicon.ico" || pathname === "/robots.txt") {
        res.writeHead(204).end();
        return;
      }

      if (pathname === "/" || pathname === "") pathname = "/index.html";
      const filePath = resolve(root, "." + pathname);
      if (!filePath.startsWith(root)) {
        res.writeHead(403).end("forbidden");
        return;
      }
      if (!existsSync(filePath) || !statSync(filePath).isFile()) {
        res.writeHead(404).end("not found");
        return;
      }
      const body = readFileSync(filePath);
      res.writeHead(200, {
        "content-type": MIME[extname(filePath).toLowerCase()] || "application/octet-stream",
        "cache-control": "no-store",
      });
      res.end(body);
    });
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      resolveServer({ server, url: `http://127.0.0.1:${port}` });
    });
  });
}

// ---------------------------------------------------------------------------
// Minimal CDP client
// ---------------------------------------------------------------------------

class CDP {
  private nextId = 0;
  private pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  private listeners = new Map<string, Set<(params: unknown) => void>>();
  private closed = false;

  constructor(private socket: WebSocket) {
    socket.on("message", (data) => {
      let message: any;
      try {
        message = JSON.parse(data.toString());
      } catch {
        return;
      }
      if (typeof message.id === "number") {
        const entry = this.pending.get(message.id);
        if (!entry) return;
        this.pending.delete(message.id);
        if (message.error) entry.reject(new Error(message.error.message || "CDP error"));
        else entry.resolve(message.result);
        return;
      }
      const handlers = this.listeners.get(message.method);
      if (handlers) {
        for (const handler of handlers) handler(message.params);
      }
    });
    socket.on("close", () => {
      this.closed = true;
      for (const entry of this.pending.values()) entry.reject(new Error("CDP socket closed"));
      this.pending.clear();
    });
    socket.on("error", () => {
      this.closed = true;
    });
  }

  send(method: string, params: Record<string, unknown> = {}, timeoutMs = 15000): Promise<any> {
    if (this.closed) return Promise.reject(new Error("CDP socket closed"));
    const id = ++this.nextId;
    return new Promise((resolveSend, rejectSend) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        rejectSend(new Error(`CDP timeout: ${method}`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolveSend(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          rejectSend(error);
        },
      });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  on(event: string, handler: (params: any) => void): () => void {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(handler);
    return () => this.listeners.get(event)?.delete(handler);
  }

  waitFor(event: string, timeoutMs: number): Promise<unknown> {
    return new Promise((resolveWait, rejectWait) => {
      const timer = setTimeout(() => {
        off();
        rejectWait(new Error(`Timed out waiting for ${event}`));
      }, timeoutMs);
      const off = this.on(event, (params) => {
        clearTimeout(timer);
        off();
        resolveWait(params);
      });
    });
  }

  close(): void {
    try {
      this.socket.close();
    } catch {
      // already closed
    }
  }
}

async function connect(webSocketDebuggerUrl: string): Promise<CDP> {
  const socket = new WebSocket(webSocketDebuggerUrl, { perMessageDeflate: false });
  await new Promise<void>((resolveOpen, rejectOpen) => {
    socket.once("open", () => resolveOpen());
    socket.once("error", (error) => rejectOpen(error as Error));
  });
  return new CDP(socket);
}

async function waitForDevTools(port: number, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) return;
    } catch {
      // not up yet
    }
    await delay(150);
  }
  throw new Error(`DevTools did not start on port ${port}`);
}

async function pageWebSocketUrl(port: number): Promise<string> {
  const response = await fetch(`http://127.0.0.1:${port}/json/list`);
  const targets = (await response.json()) as Array<{ type: string; webSocketDebuggerUrl?: string }>;
  const page = targets.find((target) => target.type === "page" && target.webSocketDebuggerUrl);
  if (!page?.webSocketDebuggerUrl) throw new Error("No page target in headless browser");
  return page.webSocketDebuggerUrl;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
}

function isPng(buffer: Buffer): boolean {
  return buffer.length > 100 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
}

function vec(value: unknown): Vec3 | undefined {
  if (!value || typeof value !== "object") return undefined;
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.x !== "number" || typeof candidate.z !== "number") return undefined;
  return {
    x: candidate.x,
    y: typeof candidate.y === "number" ? candidate.y : 0,
    z: candidate.z,
  };
}

function distance(a: Vec3 | undefined, b: Vec3 | undefined): number {
  if (!a || !b) return 0;
  return Math.hypot(b.x - a.x, b.z - a.z);
}

async function readTelemetry(cdp: CDP): Promise<PlayableTelemetry> {
  const expression = `(() => {
    try {
      if (typeof window.__PLAYABLE__ !== "function") {
        return JSON.stringify({ ready: false, errors: ["__PLAYABLE__ missing"], frames: 0, elapsedMs: 0, player: { x: 0, y: 0, z: 0 } });
      }
      return JSON.stringify(window.__PLAYABLE__());
    } catch (error) {
      return JSON.stringify({ ready: false, errors: [String(error && error.message || error)], frames: 0, elapsedMs: 0, player: { x: 0, y: 0, z: 0 } });
    }
  })()`;
  const result = await cdp.send("Runtime.evaluate", { expression, returnByValue: true });
  const raw = result?.result?.value;
  if (typeof raw !== "string") {
    return { ready: false, errors: ["telemetry returned no value"], frames: 0, elapsedMs: 0, player: { x: 0, y: 0, z: 0 } };
  }
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      ready: parsed.ready === true,
      errors: Array.isArray(parsed.errors) ? parsed.errors.map(String) : [],
      frames: typeof parsed.frames === "number" ? parsed.frames : 0,
      elapsedMs: typeof parsed.elapsedMs === "number" ? parsed.elapsedMs : 0,
      player: vec(parsed.player) ?? { x: 0, y: 0, z: 0 },
      camera: vec(parsed.camera),
      objective: parsed.objective as { reached: boolean } | undefined,
    };
  } catch (error) {
    return {
      ready: false,
      errors: [`invalid telemetry JSON: ${error instanceof Error ? error.message : String(error)}`],
      frames: 0,
      elapsedMs: 0,
      player: { x: 0, y: 0, z: 0 },
    };
  }
}

async function screenshot(cdp: CDP, filePath: string): Promise<{ path: string; valid: boolean; bytes: number }> {
  const result = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true });
  const base64 = result?.data;
  if (typeof base64 !== "string" || base64.length === 0) {
    return { path: filePath, valid: false, bytes: 0 };
  }
  const buffer = Buffer.from(base64, "base64");
  writeFileSync(filePath, buffer);
  return { path: filePath, valid: isPng(buffer), bytes: buffer.length };
}

export async function runThreeAdapter(options: PlayableGateOptions): Promise<AdapterResult> {
  const browser = findBrowser();
  if (!browser) {
    return {
      status: "BLOCKED",
      blockedReason:
        "Nessun browser Chromium/Edge trovato. Imposta EDGE_BIN o installa Edge/Chrome per il Playable Gate web.",
      checks: [],
      consoleErrors: [],
      screenshots: { before: "", during: "", after: "" },
      telemetry: { start: zeroTelemetry(), during: zeroTelemetry(), end: zeroTelemetry(), displacement: 0, fps: 0 },
    };
  }

  const threeModule = findThreeModule();
  if (!threeModule) {
    return {
      status: "BLOCKED",
      blockedReason:
        "node_modules/three/build/three.module.js assente: installa three (devDependency) per il gate Three.js.",
      checks: [],
      consoleErrors: [],
      screenshots: { before: "", during: "", after: "" },
      telemetry: { start: zeroTelemetry(), during: zeroTelemetry(), end: zeroTelemetry(), displacement: 0, fps: 0 },
    };
  }

  const entry = options.entry || "index.html";
  const projectDir = options.projectDir;
  if (!existsSync(join(projectDir, entry))) {
    return {
      status: "BLOCKED",
      blockedReason: `Entry point non trovato: ${join(projectDir, entry)}`,
      checks: [],
      consoleErrors: [],
      screenshots: { before: "", during: "", after: "" },
      telemetry: { start: zeroTelemetry(), during: zeroTelemetry(), end: zeroTelemetry(), displacement: 0, fps: 0 },
    };
  }

  const moveKey = KEYMAP[(options.moveKey || "w").toLowerCase()] || KEYMAP.w;
  const moveDurationMs = options.moveDurationMs ?? 1200;
  const minDisplacement = options.minDisplacement ?? 0.25;
  const minFps = options.minFps ?? 15;
  const viewport = options.viewport ?? { width: 960, height: 600 };
  const requireCamera = options.requireCamera !== false;
  const settleMs = options.settleMs ?? 400;

  const { server, url } = await startStaticServer(projectDir, threeModule);
  const port = await freePort();
  const profileDir = join(
    process.env.TEMP || process.env.TMP || process.cwd(),
    `mind-playable-${process.pid}-${Date.now()}`
  );
  mkdirSync(profileDir, { recursive: true });

  const args = [
    "--headless=new",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-background-networking",
    "--mute-audio",
    "--hide-scrollbars",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    `--window-size=${viewport.width},${viewport.height}`,
    "about:blank",
  ];

  let browserProcess: ChildProcess | null = null;
  let cdp: CDP | null = null;
  const consoleErrors: string[] = [];
  const checks: PlayableCheck[] = [];
  let screenshots = { before: "", during: "", after: "" };
  let telemetry = {
    start: zeroTelemetry(),
    during: zeroTelemetry(),
    end: zeroTelemetry(),
    displacement: 0,
    fps: 0,
  };

  const evidenceDir = options.evidenceDir;
  if (!existsSync(evidenceDir)) mkdirSync(evidenceDir, { recursive: true });

  try {
    browserProcess = spawn(browser, args, { stdio: "ignore", windowsHide: true });
    await waitForDevTools(port, 20000);
    cdp = await connect(await pageWebSocketUrl(port));

    await cdp.send("Runtime.enable");
    await cdp.send("Page.enable");
    await cdp.send("Log.enable");

    cdp.on("Runtime.exceptionThrown", (params: any) => {
      const message =
        params?.exceptionDetails?.exception?.description ||
        params?.exceptionDetails?.text ||
        "uncaught exception";
      consoleErrors.push(String(message));
    });
    cdp.on("Runtime.consoleAPICalled", (params: any) => {
      if (params?.type === "error" || params?.type === "assert") {
        const text = (params.args || [])
          .map((arg: any) => arg?.value ?? arg?.description ?? "")
          .join(" ");
        consoleErrors.push(text || `console.${params.type}`);
      }
    });
    cdp.on("Log.entryAdded", (params: any) => {
      if (params?.entry?.level === "error") {
        consoleErrors.push(params.entry.text || "log error");
      }
    });

    const loaded = cdp.waitFor("Page.loadEventFired", 20000).catch(() => undefined);
    await cdp.send("Page.navigate", { url: `${url}/${entry}` });
    await loaded;

    // Wait for the page telemetry contract to become ready.
    const readyDeadline = Date.now() + 15000;
    let start = await readTelemetry(cdp);
    while (!start.ready && Date.now() < readyDeadline) {
      await delay(100);
      start = await readTelemetry(cdp);
    }

    checks.push({
      name: "scene-boot",
      status: start.ready ? "PASS" : "FAIL",
      expected: "__PLAYABLE__().ready === true",
      actual: start.ready,
      details: start.errors.join("; ") || undefined,
    });

    const before = await screenshot(cdp, join(evidenceDir, "before.png"));
    screenshots.before = before.path;

    // Simulate holding the movement key.
    await cdp.send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: moveKey.key,
      code: moveKey.code,
      windowsVirtualKeyCode: moveKey.vk,
      nativeVirtualKeyCode: moveKey.vk,
      text: moveKey.key,
      unmodifiedText: moveKey.key,
    });

    await delay(Math.max(200, Math.floor(moveDurationMs / 2)));
    const during = await readTelemetry(cdp);
    const midShot = await screenshot(cdp, join(evidenceDir, "during.png"));
    screenshots.during = midShot.path;

    await delay(Math.max(200, moveDurationMs - Math.floor(moveDurationMs / 2)));
    await cdp.send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: moveKey.key,
      code: moveKey.code,
      windowsVirtualKeyCode: moveKey.vk,
      nativeVirtualKeyCode: moveKey.vk,
    });

    await delay(settleMs);
    const end = await readTelemetry(cdp);
    const after = await screenshot(cdp, join(evidenceDir, "after.png"));
    screenshots.after = after.path;

    const displacement = distance(start.player, end.player);
    const elapsedSeconds = Math.max(end.elapsedMs / 1000, 0.001);
    const fps = end.frames > 0 ? end.frames / elapsedSeconds : 0;

    telemetry = { start, during, end, displacement, fps };

    const allErrors = [...consoleErrors, ...start.errors, ...end.errors];
    checks.push({
      name: "runtime-no-errors",
      status: allErrors.length === 0 ? "PASS" : "FAIL",
      expected: "no console or page errors",
      actual: allErrors,
    });

    checks.push({
      name: "render-frames",
      status: end.frames > 0 && fps >= minFps ? "PASS" : "FAIL",
      expected: `frames > 0 and fps >= ${minFps}`,
      actual: { frames: end.frames, fps: Number(fps.toFixed(1)) },
    });

    checks.push({
      name: "player-movement",
      status: displacement >= minDisplacement ? "PASS" : "FAIL",
      expected: `displacement >= ${minDisplacement}`,
      actual: Number(displacement.toFixed(3)),
      details: `start=(${start.player.x},${start.player.z}) end=(${end.player.x},${end.player.z})`,
    });

    if (requireCamera) {
      const cameraDelta = distance(start.camera, end.camera);
      checks.push({
        name: "camera-update",
        status: cameraDelta > 0.01 ? "PASS" : "FAIL",
        expected: "camera moves with the player",
        actual: Number(cameraDelta.toFixed(3)),
      });
    }

    const screenshotsValid =
      isPng(readFileSync(screenshots.before)) &&
      isPng(readFileSync(screenshots.during)) &&
      isPng(readFileSync(screenshots.after));
    checks.push({
      name: "screenshots",
      status: screenshotsValid ? "PASS" : "FAIL",
      expected: "three valid PNG files",
      actual: { before: before.bytes, during: midShot.bytes, after: after.bytes },
    });

    // Telemetry alone can lie: the picture must visibly change too.
    let pixelChange: PixelChangeResult | null = null;
    let visualError: string | undefined;
    try {
      if (screenshotsValid) {
        pixelChange = pixelChangeRatio(readFileSync(screenshots.before), readFileSync(screenshots.after));
      } else {
        visualError = "screenshot non validi";
      }
    } catch (error) {
      visualError = error instanceof Error ? error.message : String(error);
    }
    checks.push({
      name: "visual-change",
      status: pixelChange !== null && pixelChange.ratio >= MIN_VISUAL_CHANGE_RATIO ? "PASS" : "FAIL",
      expected: `changed pixels (channel delta > ${VISUAL_PIXEL_CHANNEL_THRESHOLD}) >= ${(MIN_VISUAL_CHANGE_RATIO * 100).toFixed(1)}%`,
      actual: pixelChange
        ? {
            ratio: Number(pixelChange.ratio.toFixed(4)),
            changedPixels: pixelChange.changedPixels,
            totalPixels: pixelChange.totalPixels,
          }
        : { error: visualError ?? "screenshot non leggibili" },
      details: "confronto pixel per pixel before/after: la telemetria da sola non basta",
    });

    const status = checks.every((check) => check.status === "PASS") ? "PASS" : "FAIL";
    return { status, checks, consoleErrors, screenshots, telemetry };
  } finally {
    cdp?.close();
    if (browserProcess && !browserProcess.killed) {
      try { browserProcess.kill(); } catch { /* already gone */ }
    }
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    try { rmSync(profileDir, { recursive: true, force: true }); } catch { /* locked profile */ }
  }
}

/**
 * Capture a PNG of an arbitrary URL with the same headless Chromium setup the
 * Playable Gate uses. This replaces the old `--screenshot` CLI invocation,
 * which hung on this Edge version.
 */
export async function captureUrlPng(
  url: string,
  viewport: { width: number; height: number }
): Promise<Buffer> {
  const browser = findBrowser();
  if (!browser) throw new Error("No Chromium/Edge browser found for screenshot capture");

  const port = await freePort();
  const profileDir = join(tmpdir(), `mind-capture-${process.pid}-${Date.now()}`);
  mkdirSync(profileDir, { recursive: true });

  let browserProcess: ChildProcess | null = null;
  let cdp: CDP | null = null;

  try {
    browserProcess = spawn(
      browser,
      [
        "--headless=new",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-extensions",
        "--disable-background-networking",
        "--hide-scrollbars",
        "--enable-unsafe-swiftshader",
        "--use-angle=swiftshader",
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${profileDir}`,
        `--window-size=${viewport.width},${viewport.height}`,
        "about:blank",
      ],
      { stdio: "ignore", windowsHide: true }
    );

    await waitForDevTools(port, 20000);
    cdp = await connect(await pageWebSocketUrl(port));
    await cdp.send("Page.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: viewport.width,
      height: viewport.height,
      deviceScaleFactor: 1,
      mobile: false,
    });

    const loaded = cdp.waitFor("Page.loadEventFired", 20000).catch(() => undefined);
    await cdp.send("Page.navigate", { url });
    await loaded;
    await delay(350);

    const result = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true });
    if (typeof result?.data !== "string" || result.data.length === 0) {
      throw new Error("screenshot capture returned no data");
    }
    return Buffer.from(result.data, "base64");
  } finally {
    cdp?.close();
    if (browserProcess && !browserProcess.killed) {
      try { browserProcess.kill(); } catch { /* already gone */ }
    }
    try { rmSync(profileDir, { recursive: true, force: true }); } catch { /* locked profile */ }
  }
}

export function zeroTelemetry(): PlayableTelemetry {
  return {
    ready: false,
    errors: [],
    frames: 0,
    elapsedMs: 0,
    player: { x: 0, y: 0, z: 0 },
  };
}
