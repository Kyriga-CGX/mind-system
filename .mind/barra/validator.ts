import { MergedBarra, Criterion } from "./schema.js";

export interface ValidationResult {
  pass: boolean;
  violations: ValidationViolation[];
}

export interface ValidationViolation {
  criterionId: string;
  rule: string;
  message: string;
  severity: "error" | "warning";
}

export function validateOutput(output: string | object, barra: MergedBarra): ValidationResult {
  const text = typeof output === "string" ? output : JSON.stringify(output);
  const violations: ValidationViolation[] = [];

  // Check each criterion
  for (const criterion of barra.merged.criteria) {
    const violation = checkCriterion(text, criterion);
    if (violation) violations.push(violation);
  }

  // Check anti-slop rules
  if (barra.merged.antiSlop) {
    const antiSlopViolations = checkAntiSlop(text, barra.merged.antiSlop);
    violations.push(...antiSlopViolations);
  }

  return {
    pass: violations.length === 0,
    violations,
  };
}

function checkCriterion(text: string, criterion: Criterion): ValidationViolation | null {
  // Simple keyword-based checks for common criteria
  switch (criterion.id) {
    case "unexpected-choice":
      // Check if output contains something non-template-like
      if (!hasUniqueDecision(text)) {
        return {
          criterionId: criterion.id,
          rule: criterion.rule,
          message: "Output appears to be a template/default response",
          severity: "error",
        };
      }
      break;
    case "noise-removal":
      // Hard to check automatically - skip
      break;
    case "method-declaration":
      if (!hasMethodDeclaration(text)) {
        return {
          criterionId: criterion.id,
          rule: criterion.rule,
          message: "Output missing method declaration (source + test + falsifier)",
          severity: "error",
        };
      }
      break;
    case "show-dont-tell":
      if (!hasArtifacts(text)) {
        return {
          criterionId: criterion.id,
          rule: criterion.rule,
          message: "Output references files but doesn't show evidence",
          severity: "error",
        };
      }
      break;
    case "15m-identification":
      // Project-specific - skip for general validation
      break;
    default:
      // Unknown criterion - skip
      break;
  }
  return null;
}

function checkAntiSlop(text: string, antiSlop: { naming?: string; docs?: string; microcopy?: string }): ValidationViolation[] {
  const violations: ValidationViolation[] = [];
  
  // Check for AI-slop naming patterns
  const slopPatterns = [
    /\b(Kairos|Nova|Nexus|Aria|Luna|Apex|Zenith|Ethereal|Quantum|Synergy|Paradigm|Holistic)\b/gi,
    /\b(Comprehensive Guide|In today's digital world|In the modern era|Revolutionary|Game-changing)\b/gi,
    /\b(Ops!|Sorry!|Apologies|Our bad|Something went wrong)\b/gi,
  ];
  
  for (const pattern of slopPatterns) {
    if (pattern.test(text)) {
      violations.push({
        criterionId: "anti-slop",
        rule: "No AI-slop naming or phrases",
        message: `Detected AI-slop pattern: ${pattern.source}`,
        severity: "error",
      });
    }
  }
  
  return violations;
}

function hasUniqueDecision(text: string): boolean {
  // Check for indicators of a real decision vs template
  const indicators = [
    /recommend/i,
    /choose/i,
    /decide/i,
    /trade.?off/i,
    /pro|con/i,
    /because/i,
    /therefore/i,
  ];
  return indicators.some(r => r.test(text));
}

function hasMethodDeclaration(text: string): boolean {
  const indicators = [
    /source:/i,
    /test:/i,
    /falsif/i,
    /method:/i,
    /approach:/i,
    /verified by/i,
    /confirmed by/i,
  ];
  return indicators.some(r => r.test(text));
}

function hasArtifacts(text: string): boolean {
  const indicators = [
    /file:\/\//i,
    /screenshot/i,
    /evidence/i,
    /artifact/i,
    /comparison/i,
    /side.?by.?side/i,
  ];
  return indicators.some(r => r.test(text));
}