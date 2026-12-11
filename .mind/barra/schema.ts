import { z } from "zod";

export const CriterionSchema = z.object({
  id: z.string(),
  rule: z.string(),
  verify: z.string(), // Function reference as string for serialization
});

export const AntiSlopSchema = z.object({
  naming: z.string(),
  docs: z.string(),
  microcopy: z.string(),
});

export const RifiutoSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  assunzioneFalsificata: z.string(),
  atteso: z.string(),
  osservato: z.string(),
});

export const BarraProjectSchema = z.object({
  criteria: z.array(CriterionSchema).default([]),
  antiSlop: AntiSlopSchema.optional(),
  rifiuti: z.array(RifiutoSchema).default([]),
});

export const BarraGlobalSchema = z.object({
  criteria: z.array(CriterionSchema).default([]),
  antiSlop: AntiSlopSchema.optional(),
  rifiuti: z.array(RifiutoSchema).default([]),
});

export const MergedBarraSchema = z.object({
  global: BarraGlobalSchema,
  project: BarraProjectSchema,
  merged: BarraProjectSchema, // Project overrides global
});

export type Criterion = z.infer<typeof CriterionSchema>;
export type AntiSlop = z.infer<typeof AntiSlopSchema>;
export type Rifiuto = z.infer<typeof RifiutoSchema>;
export type BarraProject = z.infer<typeof BarraProjectSchema>;
export type BarraGlobal = z.infer<typeof BarraGlobalSchema>;
export type MergedBarra = z.infer<typeof MergedBarraSchema>;

// Default global barra (from ~/.config/opencode/mind/barra.md)
export const DEFAULT_GLOBAL_BARRA: BarraGlobal = {
  criteria: [
    { id: "unexpected-choice", rule: "output must contain a decision no template would make", verify: "llm-judge" },
    { id: "noise-removal", rule: "remove detail -> if reaction unchanged, was noise", verify: "ablation-test" },
  ],
  antiSlop: {
    naming: "stop-slop/references/naming.md",
    docs: "no 'Comprehensive Guide', no 'In today's digital world'",
    microcopy: "no 'Ops!', no poetic empty states",
  },
  rifiuti: [],
};

export const BarraSchemaValidator = {
  validateGlobal(barra: unknown): BarraGlobal {
    return BarraGlobalSchema.parse(barra);
  },
  
  validateProject(barra: unknown): BarraProject {
    return BarraProjectSchema.parse(barra);
  },
  
  validateMerged(barra: unknown): MergedBarra {
    return MergedBarraSchema.parse(barra);
  },
  
  validateSafeGlobal(barra: unknown): { success: true; data: BarraGlobal } | { success: false; error: z.ZodError } {
    const result = BarraGlobalSchema.safeParse(barra);
    if (result.success) return { success: true, data: result.data };
    return { success: false, error: result.error };
  },
  
  validateSafeProject(barra: unknown): { success: true; data: BarraProject } | { success: false; error: z.ZodError } {
    const result = BarraProjectSchema.safeParse(barra);
    if (result.success) return { success: true, data: result.data };
    return { success: false, error: result.error };
  },
};