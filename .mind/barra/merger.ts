import { BarraGlobal, BarraProject, MergedBarra, Criterion, Rifiuto } from "./schema.js";

export function mergeBarra(global: BarraGlobal, project: BarraProject): MergedBarra {
  // Deep merge criteria: project criteria override global by id
  const globalCriteriaMap = new Map(global.criteria.map(c => [c.id, c]));
  const projectCriteriaMap = new Map(project.criteria.map(c => [c.id, c]));
  
  // Start with global criteria
  const mergedCriteria = [...global.criteria];
  
  // Override with project criteria
  for (const pc of project.criteria) {
    const existingIndex = mergedCriteria.findIndex(c => c.id === pc.id);
    if (existingIndex >= 0) {
      mergedCriteria[existingIndex] = pc;
    } else {
      mergedCriteria.push(pc);
    }
  }

  // Merge antiSlop: project overrides global
  const mergedAntiSlop = project.antiSlop ? { ...global.antiSlop, ...project.antiSlop } : global.antiSlop;

  // Concatenate rifiuti (both global and project)
  const mergedRifiuti = [...(global.rifiuti || []), ...(project.rifiuti || [])];

  return {
    global,
    project,
    merged: {
      criteria: mergedCriteria,
      antiSlop: mergedAntiSlop,
      rifiuti: mergedRifiuti,
    },
  };
}

export function loadBarraFromYaml(content: string): Partial<BarraProject> {
  // Simple YAML parser for barra format
  const lines = content.split("\n");
  const result: Partial<BarraProject> = { criteria: [], antiSlop: {}, rifiuti: [] };
  let currentSection = "";
  let currentCriterion: Partial<Criterion> = {};
  let currentRifiuto: Partial<Rifiuto> = {};
  
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    
    if (trimmed === "## Barra") {
      currentSection = "barra";
    } else if (trimmed === "## Rifiuti") {
      currentSection = "rifiuti";
    } else if (trimmed.startsWith("- **") && currentSection === "barra") {
      // Criteria like "- **Identificazione a 15 m senza etichetta** (pack auto PZ): ..."
      const match = trimmed.match(/-\s*\*\*(.+?)\*\*\s*(.+)/);
      if (match) {
        if (currentCriterion.id) {
          result.criteria!.push(currentCriterion as Criterion);
        }
        currentCriterion = { id: slugify(match[1]), rule: match[2], verify: "manual" };
      }
    } else if (trimmed.startsWith("- ") && currentSection === "rifiuti") {
      // Rifiuto like "- 2026-12-05 | assunzione falsificata: ..."
      const parts = trimmed.slice(2).split(" | ");
      if (parts.length >= 3) {
        if (currentRifiuto.date) {
          result.rifiuti!.push(currentRifiuto as Rifiuto);
        }
        currentRifiuto = { date: parts[0].trim(), assunzioneFalsificata: parts[1].replace("assunzione falsificata: ", "").trim(), atteso: parts[2].replace("atteso: ", "").trim() };
      }
    } else if (trimmed.startsWith("antiSlop:") && currentSection === "barra") {
      currentSection = "antiSlop";
    } else if (trimmed.startsWith("naming:") && currentSection === "antiSlop") {
      result.antiSlop = result.antiSlop || {};
      result.antiSlop!.naming = trimmed.slice(7).trim();
    } else if (trimmed.startsWith("docs:") && currentSection === "antiSlop") {
      result.antiSlop = result.antiSlop || {};
      result.antiSlop!.docs = trimmed.slice(5).trim();
    } else if (trimmed.startsWith("microcopy:") && currentSection === "antiSlop") {
      result.antiSlop = result.antiSlop || {};
      result.antiSlop!.microcopy = trimmed.slice(10).trim();
    }
  }
  
  if (currentCriterion.id) result.criteria!.push(currentCriterion as Criterion);
  if (currentRifiuto.date) result.rifiuti!.push(currentRifiuto as Rifiuto);
  
  return result;
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}