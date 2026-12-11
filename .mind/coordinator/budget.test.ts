import { describe, it, expect, beforeEach } from "vitest";
import { BudgetEnforcer, DispatchDecision, SubagentTask, PreflightProof } from "./budget.js";

describe('BudgetEnforcer', () => {
  let enforcer: BudgetEnforcer;

  beforeEach(() => {
    enforcer = new BudgetEnforcer({
      maxParallel: 3,
      maxIterations: 10,
      maxConsecutiveFails: 3,
    });
  });

  describe('maxParallel enforcement', () => {
    it('allows up to 3 parallel subagents', () => {
      const tasks: SubagentTask[] = [
        { id: '1', files: ['a.ts'], brief: 'task 1' },
        { id: '2', files: ['b.ts'], brief: 'task 2' },
        { id: '3', files: ['c.ts'], brief: 'task 3' },
      ];

      const result = enforcer.checkDispatch(tasks, { parallel: 0 });
      expect(result.allow).toBe(true);
    });

    it('queues 4th parallel subagent without preflight', () => {
      const tasks: SubagentTask[] = [
        { id: '1', files: ['a.ts'], brief: 'task 1' },
        { id: '2', files: ['b.ts'], brief: 'task 2' },
        { id: '3', files: ['c.ts'], brief: 'task 3' },
        { id: '4', files: ['d.ts'], brief: 'task 4' },
      ];

      const result = enforcer.checkDispatch(tasks, { parallel: 3 });
      expect(result.allow).toBe(false);
      expect(result.reason).toContain('maxParallel exceeded');
      expect(result.queue).toContain('4');
    });

    it('allows burst >3 with valid preflight', () => {
      const tasks: SubagentTask[] = [
        { id: '1', files: ['a.ts'], brief: 'Obiettivo: implementare a. Verifica: npm test output verde.' },
        { id: '2', files: ['b.ts'], brief: 'Obiettivo: implementare b. Verifica: npm test output verde.' },
        { id: '3', files: ['c.ts'], brief: 'Obiettivo: implementare c. Verifica: npm test output verde.' },
        { id: '4', files: ['d.ts'], brief: 'Obiettivo: implementare d. Verifica: npm test output verde.' },
      ];

      const preflight: PreflightProof = {
        disjointFiles: true,
        mechanicalTasks: true,
        completeBriefs: true,
        files: ['a.ts', 'b.ts', 'c.ts', 'd.ts'],
      };

      const result = enforcer.checkDispatch(tasks, { parallel: 3 }, preflight);
      expect(result.allow).toBe(true);
      expect(result.reason).toContain('burst allowed');
    });

    it('rejects burst with invalid preflight', () => {
      const tasks: SubagentTask[] = [
        { id: '4', files: ['d.ts'], brief: 'Obiettivo: implementare d. Verifica: npm test output verde.' },
      ];

      const preflight: PreflightProof = {
        disjointFiles: false,
        mechanicalTasks: true,
        completeBriefs: true,
        files: ['d.ts'],
      };

      const result = enforcer.checkDispatch(tasks, { parallel: 3 }, preflight);
      expect(result.allow).toBe(false);
      expect(result.reason).toContain('preflight validation failed');
      expect(result.reason).toContain('disjointFiles');
    });

    it('derives duplicate files instead of trusting the boolean', () => {
      const tasks: SubagentTask[] = [
        { id: '1', files: ['a.ts'], brief: 'Obiettivo: a. Verifica: npm test.' },
        { id: '2', files: ['a.ts'], brief: 'Obiettivo: b. Verifica: npm test.' },
        { id: '3', files: ['c.ts'], brief: 'Obiettivo: c. Verifica: npm test.' },
        { id: '4', files: ['d.ts'], brief: 'Obiettivo: d. Verifica: npm test.' },
      ];
      const preflight: PreflightProof = {
        disjointFiles: true,
        mechanicalTasks: true,
        completeBriefs: true,
        files: ['a.ts', 'a.ts', 'c.ts', 'd.ts'],
      };
      const result = enforcer.checkDispatch(tasks, { parallel: 3 }, preflight);
      expect(result.allow).toBe(false);
      expect(result.reason).toContain('disjointFiles');
    });

    it('rejects a short brief even when the claim says complete', () => {
      const tasks: SubagentTask[] = [
        { id: '1', files: ['a.ts'], brief: 'task' },
        { id: '2', files: ['b.ts'], brief: 'task' },
        { id: '3', files: ['c.ts'], brief: 'task' },
        { id: '4', files: ['d.ts'], brief: 'task' },
      ];
      const preflight: PreflightProof = {
        disjointFiles: true,
        mechanicalTasks: true,
        completeBriefs: true,
        files: ['a.ts', 'b.ts', 'c.ts', 'd.ts'],
      };
      const result = enforcer.checkDispatch(tasks, { parallel: 3 }, preflight);
      expect(result.allow).toBe(false);
      expect(result.reason).toContain('completeBriefs');
    });

    it('rejects a task without files even when the claim says mechanical', () => {
      const tasks: SubagentTask[] = [
        { id: '1', files: [], brief: 'Obiettivo: a. Verifica: npm test.' },
        { id: '2', files: ['b.ts'], brief: 'Obiettivo: b. Verifica: npm test.' },
        { id: '3', files: ['c.ts'], brief: 'Obiettivo: c. Verifica: npm test.' },
        { id: '4', files: ['d.ts'], brief: 'Obiettivo: d. Verifica: npm test.' },
      ];
      const preflight: PreflightProof = {
        disjointFiles: true,
        mechanicalTasks: true,
        completeBriefs: true,
        files: ['b.ts', 'c.ts', 'd.ts'],
      };
      const result = enforcer.checkDispatch(tasks, { parallel: 3 }, preflight);
      expect(result.allow).toBe(false);
      expect(result.reason).toContain('mechanicalTasks');
    });

    it('does not let a valid preflight bypass iteration limits', () => {
      const tasks: SubagentTask[] = [
        { id: '1', files: ['a.ts'], brief: 'Obiettivo: a. Verifica: npm test.' },
        { id: '2', files: ['b.ts'], brief: 'Obiettivo: b. Verifica: npm test.' },
        { id: '3', files: ['c.ts'], brief: 'Obiettivo: c. Verifica: npm test.' },
        { id: '4', files: ['d.ts'], brief: 'Obiettivo: d. Verifica: npm test.' },
      ];
      const preflight: PreflightProof = {
        disjointFiles: true,
        mechanicalTasks: true,
        completeBriefs: true,
        files: ['a.ts', 'b.ts', 'c.ts', 'd.ts'],
      };
      const result = enforcer.checkDispatch(
        tasks,
        { parallel: 3, iterations: 10 },
        preflight
      );
      expect(result.allow).toBe(false);
      expect(result.reason).toContain('maxIterations exceeded');
    });

    it('does not let a valid preflight bypass consecutive failures', () => {
      const tasks: SubagentTask[] = [
        { id: '1', files: ['a.ts'], brief: 'Obiettivo: a. Verifica: npm test.' },
        { id: '2', files: ['b.ts'], brief: 'Obiettivo: b. Verifica: npm test.' },
        { id: '3', files: ['c.ts'], brief: 'Obiettivo: c. Verifica: npm test.' },
        { id: '4', files: ['d.ts'], brief: 'Obiettivo: d. Verifica: npm test.' },
      ];
      const preflight: PreflightProof = {
        disjointFiles: true,
        mechanicalTasks: true,
        completeBriefs: true,
        files: ['a.ts', 'b.ts', 'c.ts', 'd.ts'],
      };
      const result = enforcer.checkDispatch(
        tasks,
        { parallel: 3, consecutiveFails: 3 },
        preflight
      );
      expect(result.allow).toBe(false);
      expect(result.reason).toContain('maxConsecutiveFails exceeded');
    });
  });

  describe('maxIterations enforcement', () => {
    it('allows up to 10 iterations', () => {
      const result = enforcer.checkDispatch([{ id: '1', files: ['a.ts'], brief: 'task' }], { iterations: 9 });
      expect(result.allow).toBe(true);
    });

    it('stops at 11 iterations', () => {
      const result = enforcer.checkDispatch([{ id: '1', files: ['a.ts'], brief: 'task' }], { iterations: 10 });
      expect(result.allow).toBe(false);
      expect(result.reason).toContain('maxIterations exceeded');
    });
  });

  describe('maxConsecutiveFails enforcement', () => {
    it('allows up to 3 consecutive fails', () => {
      const result = enforcer.checkDispatch([{ id: '1', files: ['a.ts'], brief: 'task' }], { consecutiveFails: 2 });
      expect(result.allow).toBe(true);
    });

    it('stops at 4 consecutive fails (exceeds 3)', () => {
      const result = enforcer.checkDispatch([{ id: '1', files: ['a.ts'], brief: 'task' }], { consecutiveFails: 3 });
      expect(result.allow).toBe(false);
      expect(result.reason).toContain('maxConsecutiveFails exceeded');
    });
  });

  describe('state recording', () => {
    it('records start, complete, fail, and iteration', () => {
      enforcer.recordStart('task-1');
      enforcer.recordStart('task-2');
      expect(enforcer.getState().parallel).toBe(2);

      enforcer.recordComplete('task-1');
      expect(enforcer.getState().parallel).toBe(1);
      expect(enforcer.getState().consecutiveFails).toBe(0);

      enforcer.recordFail('task-2');
      expect(enforcer.getState().parallel).toBe(0);
      expect(enforcer.getState().consecutiveFails).toBe(1);

      enforcer.recordIteration();
      expect(enforcer.getState().iterations).toBe(1);
    });

    it('reset clears all state', () => {
      enforcer.recordStart('task-1');
      enforcer.recordIteration();
      enforcer.recordFail('task-1');
      
      enforcer.reset();
      
      const state = enforcer.getState();
      expect(state.parallel).toBe(0);
      expect(state.iterations).toBe(0);
      expect(state.consecutiveFails).toBe(0);
      expect(state.activeTasks.size).toBe(0);
    });
  });
});