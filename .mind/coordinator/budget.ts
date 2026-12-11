export interface SubagentTask {
  id: string;
  files: string[];
  brief: string;
}

export interface PreflightProof {
  disjointFiles: boolean;
  mechanicalTasks: boolean;
  completeBriefs: boolean;
  files: string[];
}

export interface DispatchDecision {
  allow: boolean;
  reason?: string;
  queue?: string[];
}

export interface BudgetState {
  parallel: number;
  iterations: number;
  consecutiveFails: number;
  activeTasks: Set<string>;
}

export interface BudgetConfig {
  maxParallel: number;
  maxIterations: number;
  maxConsecutiveFails: number;
}

/** A brief shorter than this cannot state objective, files and verification. */
export const MIN_BRIEF_CHARS = 20;

const VERIFICATION_HINTS = [
  /verifica/i,
  /verification/i,
  /test/i,
  /comando/i,
  /output/i,
  /criteri/i,
  /acceptance/i,
  /done when/i,
  /criterio/i,
];

function normalizePath(file: string): string {
  return process.platform === "win32" ? file.trim().toLowerCase() : file.trim();
}

function derivedFiles(tasks: SubagentTask[]): string[] {
  return tasks.flatMap((task) => task.files);
}

function tasksHaveFiles(tasks: SubagentTask[]): boolean {
  return tasks.length > 0 && tasks.every((task) => task.files.length > 0);
}

function filesAreDisjoint(tasks: SubagentTask[], declared: string[]): boolean {
  const seen = new Set<string>();
  for (const file of declared) {
    const key = normalizePath(file);
    if (!key) return false;
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return seen.size > 0;
}

function briefsAreComplete(tasks: SubagentTask[]): boolean {
  if (tasks.length === 0) return false;
  return tasks.every((task) => {
    const brief = (task.brief || "").trim();
    if (brief.length < MIN_BRIEF_CHARS) return false;
    return VERIFICATION_HINTS.some((hint) => hint.test(brief));
  });
}

export class BudgetEnforcer {
  private config: BudgetConfig;
  private state: BudgetState;

  constructor(config: BudgetConfig) {
    this.config = config;
    this.state = {
      parallel: 0,
      iterations: 0,
      consecutiveFails: 0,
      activeTasks: new Set(),
    };
  }

  checkDispatch(
    tasks: SubagentTask[],
    currentCounts: Partial<BudgetState>,
    preflight?: PreflightProof
  ): DispatchDecision {
    const parallel = currentCounts.parallel ?? this.state.parallel;
    const iterations = currentCounts.iterations ?? this.state.iterations;
    const consecutiveFails = currentCounts.consecutiveFails ?? this.state.consecutiveFails;

    // Hard stops come before any burst approval: a parallel burst must not
    // bypass iteration or consecutive-failure limits.
    if (iterations >= this.config.maxIterations) {
      return {
        allow: false,
        reason: `maxIterations exceeded (${iterations}/${this.config.maxIterations})`,
        queue: tasks.map((t) => t.id),
      };
    }

    if (consecutiveFails >= this.config.maxConsecutiveFails) {
      return {
        allow: false,
        reason: `maxConsecutiveFails exceeded (${consecutiveFails}/${this.config.maxConsecutiveFails})`,
        queue: tasks.map((t) => t.id),
      };
    }

    const newParallel = parallel + tasks.length;

    if (newParallel > this.config.maxParallel) {
      if (!preflight) {
        const alreadyAllowed = Math.max(0, this.config.maxParallel - parallel);
        const queued = tasks.slice(alreadyAllowed).map((t) => t.id);
        return {
          allow: false,
          reason: `maxParallel exceeded (${newParallel}/${this.config.maxParallel}), preflight required for burst`,
          queue: queued,
        };
      }

      const failedChecks = this.getFailedPreflightChecks(preflight, tasks);
      if (failedChecks.length > 0) {
        return {
          allow: false,
          reason: `preflight validation failed: ${failedChecks.join(", ")}`,
          queue: tasks.map((t) => t.id),
        };
      }

      return {
        allow: true,
        reason: `burst allowed with valid preflight (${newParallel}/${this.config.maxParallel})`,
      };
    }

    return { allow: true };
  }

  /**
   * Validate a preflight claim against the actual tasks.
   *
   * The booleans are claims, not proof: disjoint files are derived from the
   * task list, files must exist per task, and briefs must contain objective and
   * verification text. An explicit `disjointFiles: false` is honoured as a
   * declared failure.
   */
  validatePreflight(proof: PreflightProof, tasks: SubagentTask[] = []): boolean {
    return this.getFailedPreflightChecks(proof, tasks).length === 0;
  }

  private getFailedPreflightChecks(
    proof: PreflightProof,
    tasks: SubagentTask[]
  ): string[] {
    const failed: string[] = [];

    const files = proof.files && proof.files.length > 0 ? proof.files : derivedFiles(tasks);
    if (proof.disjointFiles === false) {
      failed.push("disjointFiles");
    } else if (!filesAreDisjoint(tasks, files)) {
      failed.push("disjointFiles");
    }

    if (!proof.mechanicalTasks || !tasksHaveFiles(tasks)) {
      failed.push("mechanicalTasks");
    }

    if (!proof.completeBriefs || !briefsAreComplete(tasks)) {
      failed.push("completeBriefs");
    }

    return failed;
  }

  recordStart(taskId: string): void {
    this.state.parallel += 1;
    this.state.activeTasks.add(taskId);
  }

  recordComplete(taskId: string): void {
    this.state.parallel = Math.max(0, this.state.parallel - 1);
    this.state.activeTasks.delete(taskId);
    this.state.consecutiveFails = 0;
  }

  recordFail(taskId: string): void {
    this.state.parallel = Math.max(0, this.state.parallel - 1);
    this.state.activeTasks.delete(taskId);
    this.state.consecutiveFails += 1;
  }

  recordIteration(): void {
    this.state.iterations += 1;
  }

  getState(): BudgetState {
    return {
      parallel: this.state.parallel,
      iterations: this.state.iterations,
      consecutiveFails: this.state.consecutiveFails,
      activeTasks: new Set(this.state.activeTasks),
    };
  }

  reset(): void {
    this.state = {
      parallel: 0,
      iterations: 0,
      consecutiveFails: 0,
      activeTasks: new Set(),
    };
  }
}
