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

    const newParallel = parallel + tasks.length;

    if (newParallel > this.config.maxParallel) {
      if (newParallel > this.config.maxParallel && !preflight) {
        const queued = tasks.slice(this.config.maxParallel - parallel).map(t => t.id);
        return {
          allow: false,
          reason: `maxParallel exceeded (${newParallel}/${this.config.maxParallel}), preflight required for burst`,
          queue: queued,
        };
      }

      if (preflight && !this.validatePreflight(preflight)) {
        const failedChecks = this.getFailedPreflightChecks(preflight);
        return {
          allow: false,
          reason: `preflight validation failed: ${failedChecks.join(', ')}`,
          queue: tasks.map(t => t.id),
        };
      }

      if (preflight && this.validatePreflight(preflight)) {
        return {
          allow: true,
          reason: `burst allowed with valid preflight (${newParallel}/${this.config.maxParallel})`,
        };
      }
    }

    if (iterations >= this.config.maxIterations) {
      return {
        allow: false,
        reason: `maxIterations exceeded (${iterations}/${this.config.maxIterations})`,
        queue: tasks.map(t => t.id),
      };
    }

    if (consecutiveFails >= this.config.maxConsecutiveFails) {
      return {
        allow: false,
        reason: `maxConsecutiveFails exceeded (${consecutiveFails}/${this.config.maxConsecutiveFails})`,
        queue: tasks.map(t => t.id),
      };
    }

    return { allow: true };
  }

  validatePreflight(proof: PreflightProof): boolean {
    return proof.disjointFiles && proof.mechanicalTasks && proof.completeBriefs;
  }

  private getFailedPreflightChecks(proof: PreflightProof): string[] {
    const failed: string[] = [];
    if (!proof.disjointFiles) failed.push('disjointFiles');
    if (!proof.mechanicalTasks) failed.push('mechanicalTasks');
    if (!proof.completeBriefs) failed.push('completeBriefs');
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