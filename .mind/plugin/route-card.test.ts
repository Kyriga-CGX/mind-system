import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, utimesSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  STABLE_PREFIX,
  BarraCache,
  buildInjectedContext,
  buildRouteCard,
  distillBarra,
} from "./route-card.js";
import { decideFromText } from "../router/decision-tree.js";

const globalBarra = `# Globale

## Barra

- **Metodo**: ogni giudizio dichiara fonte, test e falsificatore.
- **Rumore**: togli un dettaglio; se la reazione non cambia, era rumore.

## Rifiuti

- 2026-11-07 | assunzione falsificata: "l'icona e' solo vettoriale" | atteso: glifo | osservato: modello generativo.
`;

const projectBarra = `# Progetto auto

## Barra

- **Identificazione a 15 m**: la carrozzeria della GR86 si legge in-game.
- **WASD gioco**: il cubo si muove con WASD e la camera lo segue.

## Rifiuti
`;

describe("distillBarra", () => {
  it("keeps global criteria", () => {
    const distilled = distillBarra(globalBarra, "", "un compito qualunque");
    expect(distilled).toContain("Metodo");
    expect(distilled).toContain("Rumore");
  });

  it("drops project material that does not match the task", () => {
    const distilled = distillBarra(globalBarra, projectBarra, "crea un gioco con WASD");
    expect(distilled).not.toContain("GR86");
    expect(distilled).toContain("WASD gioco");
  });

  it("includes a relevant rifiuto and truncates the whole block", () => {
    const rifiutoBarra = `## Rifiuti\n- 2026-11-07 | assunzione falsificata: "il modello generativo non serve per un'icona" | atteso: vettoriale | osservato: quattro progetti.\n`;
    const distilled = distillBarra(globalBarra, rifiutoBarra, "fammi un'icona generativa", {
      maxChars: 400,
    });
    expect(distilled).toContain("Rifiuti pertinenti");
    expect(distilled.length).toBeLessThanOrEqual(400);
  });
});

describe("buildRouteCard", () => {
  it("renders intent, stage, gate, skills and builder rule for a game route", () => {
    const route = decideFromText(
      "Crea un mini gioco 3D in cui un cubo si muove con WASD e la camera lo segue"
    );
    const card = buildRouteCard(route);
    expect(card).toContain("INTENT: gioco");
    expect(card).toContain("STAGE: game-boot (1/6)");
    expect(card).toContain("GATE: playable");
    expect(card).toContain("SKILLS: game-boot, game-movement");
    expect(card).toContain("BUILDER: uno solo");
    expect(card).toContain("ACCEPT:");
    expect(card).toContain("engine=three");
  });

  it("uses a smaller card in local-model mode", () => {
    const route = decideFromText("Crea un gioco 3D con WASD");
    const normal = buildRouteCard(route, { maxChars: 5000 });
    const local = buildRouteCard(route, { localModel: true, maxChars: 120 });
    expect(local.length).toBeLessThanOrEqual(120);
    expect(local.length).toBeLessThan(normal.length);
  });
});

describe("buildInjectedContext", () => {
  it("puts the stable prefix before the variable card and measures chars", () => {
    const route = decideFromText("Crea un gioco 3D con WASD");
    const built = buildInjectedContext(route, "Barra globale:\n- Metodo", {});
    expect(built.text.startsWith(STABLE_PREFIX)).toBe(true);
    expect(built.variable).toContain("MIND-ROUTE");
    expect(built.chars).toBe(built.text.length);
    expect(built.tokenEstimate).toBe(Math.ceil(built.chars / 4));
  });
});

describe("BarraCache", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "mind-barra-"));
  });

  afterEach(() => {
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
  });

  it("returns empty for a missing file", () => {
    const cache = new BarraCache();
    expect(cache.load(join(dir, "missing.md"))).toBe("");
  });

  it("reloads when mtime changes", () => {
    const file = join(dir, "barra.md");
    const cache = new BarraCache();

    writeFileSync(file, "prima");
    expect(cache.load(file)).toBe("prima");

    writeFileSync(file, "seconda");
    const future = new Date(Date.now() + 5_000);
    utimesSync(file, future, future);

    expect(cache.load(file)).toBe("seconda");
  });

  it("scopes invalidation to one path", () => {
    const a = join(dir, "a.md");
    const b = join(dir, "b.md");
    writeFileSync(a, "A");
    writeFileSync(b, "B");
    const cache = new BarraCache();
    cache.load(a);
    cache.load(b);
    cache.invalidate(a);
    writeFileSync(a, "A2");
    expect(cache.load(a)).toBe("A2");
    expect(cache.load(b)).toBe("B");
  });
});
