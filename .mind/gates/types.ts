export interface GateResult {
  pass: boolean;
  evidence: Evidence[];
  storedAt: string;
  timestamp: string;
}

export interface Evidence {
  gate: string;
  criterion: string;
  expected: unknown;
  actual: unknown;
  pass: boolean;
  details?: string;
}

export interface VisualGateCriteria {
  feature: string;
  expected: ScreenshotSpec[];
  tolerance: {
    pixelDiff: number;
    structuralSimilarity: number;
  };
}

export interface ScreenshotSpec {
  url: string;
  viewport: { width: number; height: number };
  description: string;
  /** Baseline PNG to compare against. Without it the gate stores the actual as a new baseline. */
  baselinePath?: string;
}

export interface ContractGateCriteria {
  specPath: string;
  baseUrl: string;
}

export interface SecurityGateCriteria {
  threatModelPath: string;
  findings: SecurityFinding[];
}

export interface SecurityFinding {
  id: string;
  severity: "critical" | "high" | "medium" | "low";
  component: string;
  description: string;
  reproductionSteps: string[];
  reproduced: boolean;
}

export interface PerformanceGateCriteria {
  baselinePath: string;
  budgets: Record<string, number>; // metric -> max value
}

export interface RegressionGateCriteria {
  testCommand: string;
  baselinePath: string;
}