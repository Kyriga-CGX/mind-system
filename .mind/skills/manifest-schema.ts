import { z } from "zod";

export const HealthCheckSchema = z.object({
  check: z.string(),
  timeoutMs: z.number().positive().default(5000),
});

export const ModelFitSchema = z.object({
  local: z.boolean().default(true),
  enumLoader: z.string(),
  costs: z.object({
    diskGB: z.number().nonnegative(),
    vramMB: z.number().nonnegative(),
    secPerCall: z.number().positive(),
    dir: z.string(),
  }).optional(),
});

export const BarraSchema = z.object({
  requires: z.array(z.string()).default([]),
  forbids: z.array(z.string()).default([]),
});

export const SkillManifestSchema = z.object({
  name: z.string().min(1),
  version: z.string().regex(/^\d+\.\d+\.\d+(-[a-z0-9-]+)?$/),
  description: z.string().min(1),
  provides: z.array(z.string()).min(1),
  requires: z.array(z.string()).default([]),
  deps: z.array(z.string()).default([]),
  health: HealthCheckSchema,
  modelFit: ModelFitSchema.optional(),
  barra: BarraSchema.default({ requires: [], forbids: [] }),
});

export type SkillManifest = z.infer<typeof SkillManifestSchema>;
export type HealthCheck = z.infer<typeof HealthCheckSchema>;
export type ModelFit = z.infer<typeof ModelFitSchema>;
export type Barra = z.infer<typeof BarraSchema>;

export const SkillManifestValidator = {
  validate(manifest: unknown): SkillManifest {
    return SkillManifestSchema.parse(manifest);
  },
  
  validateSafe(manifest: unknown): { success: true; data: SkillManifest } | { success: false; error: z.ZodError } {
    const result = SkillManifestSchema.safeParse(manifest);
    if (result.success) {
      return { success: true, data: result.data };
    }
    return { success: false, error: result.error };
  },
};