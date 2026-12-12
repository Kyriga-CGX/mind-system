import { describe, it, expect } from "vitest";
import { resolveSystem, detectSecurityMode, isReverseRequest, isMigrationOrDataRequest } from "./systems.js";

describe("system routing", () => {
  it("maps build, design, fix and release to their system", () => {
    expect(resolveSystem("costruire", "aggiungi login", {})?.id).toBe("implementazione");
    expect(resolveSystem("design-ui", "ridisegna la dashboard", {})?.id).toBe("design");
    expect(resolveSystem("fixare", "il login non funziona", {})?.id).toBe("debug");
    expect(resolveSystem("rilasciare", "fai una release 1.2.0", {})?.id).toBe("release");
  });

  it("maps manutenere with migration keywords to migration-data", () => {
    const system = resolveSystem("manutenere", "migra il database a Postgres", {});
    expect(system?.id).toBe("migration-data");
    expect(system?.gate).toBe("mind-verification");
  });

  it("maps decidere to research", () => {
    expect(resolveSystem("decidere", "quale database scegliere?", {})?.id).toBe("research");
  });

  it("maps reverse requests on the explore intent", () => {
    const system = resolveSystem("esplorare", "analizza questo APK senza sorgente", {});
    expect(system?.id).toBe("reverse");
    expect(system?.gate).toBe("auth");
    expect(system?.skills).toContain("mind-reverse-pipeline");
  });

  it("maps game and picks the engine skill", () => {
    const three = resolveSystem("gioco", "un cubo con WASD", {}, {
      engine: "three",
      dimension: "3d",
      genre: "movement-sandbox",
      declared: true,
    });
    expect(three?.id).toBe("game");
    expect(three?.gate).toBe("playable");
    expect(three?.skills).toContain("three-3d");

    const godot = resolveSystem("gioco", "platformer 2d", {}, {
      engine: "godot",
      dimension: "2d",
      genre: "platformer",
      declared: false,
    });
    expect(godot?.skills).toContain("godot-3d");
    expect(godot?.skills).toContain("genre-platformer");
  });

  it("does not invent a system for light routes", () => {
    expect(resolveSystem("onboarding", "nuovo progetto", {})).toBeNull();
    expect(resolveSystem("scrivere", "scrivi il README", {})).toBeNull();
    expect(resolveSystem("manutenere", "sincronizza le skill", {})).toBeNull();
    expect(resolveSystem("esplorare", "come funziona il modulo auth", {})).toBeNull();
  });

  it("always includes using-mind", () => {
    for (const intent of ["costruire", "design-ui", "fixare", "rilasciare", "decidere"] as const) {
      expect(resolveSystem(intent, "task", {})?.skills).toContain("using-mind");
    }
  });
});

describe("security modes", () => {
  it("detects audit, bug hunting and red team", () => {
    expect(detectSecurityMode("fai un threat model e hardening")).toBe("audit");
    expect(detectSecurityMode("bug bounty: cerca vulnerabilità xss")).toBe("bug-hunting");
    expect(detectSecurityMode("red team su questo servizio")).toBe("red-team");
  });

  it("gives offensive modes the auth gate and audit the verification gate", () => {
    const audit = resolveSystem("security", "fai un audit di sicurezza", {});
    expect(audit?.mode).toBe("audit");
    expect(audit?.gate).toBe("verification");

    const breach = resolveSystem("security", "cerca vulnerabilità con pentest", {});
    expect(breach?.mode).toBe("bug-hunting");
    expect(breach?.gate).toBe("auth");
    expect(breach?.skills).toContain("mind-auth-gate");

    const red = resolveSystem("security", "red team sul servizio", {});
    expect(red?.mode).toBe("red-team");
    expect(red?.gate).toBe("auth");
  });
});

describe("keyword helpers", () => {
  it("recognises reverse requests", () => {
    expect(isReverseRequest("decompila l'APK")).toBe(true);
    expect(isReverseRequest("reverse engineering di un firmware")).toBe(true);
    expect(isReverseRequest("come funziona il login")).toBe(false);
  });

  it("recognises migration and data requests", () => {
    expect(isMigrationOrDataRequest("migra il database")).toBe(true);
    expect(isMigrationOrDataRequest("upgrade stack a React 19")).toBe(true);
    expect(isMigrationOrDataRequest("aggiungi un bottone")).toBe(false);
  });
});
