/**
 * Skill filter helpers for the opt-in registry probe.
 *
 * The filter is destructive (it removes skills from the session registry), so
 * the plugin keeps it disabled by default. These helpers are pure and testable.
 */

export interface SkillLike {
  id: string;
  name: string;
}

export const CORE_SKILLS = ["using-mind"] as const;

export function normalizeAllowlist(allow: Iterable<string>): Set<string> {
  const set = new Set(allow);
  for (const core of CORE_SKILLS) set.add(core);
  return set;
}

export function keepSkills<T extends SkillLike>(entries: T[], allow: Iterable<string>): T[] {
  const set = normalizeAllowlist(allow);
  return entries.filter((entry) => set.has(entry.name));
}

export function removeSkills<T extends SkillLike>(
  entries: T[],
  allow: Iterable<string>
): T[] {
  const keep = new Set(keepSkills(entries, allow).map((entry) => entry.id));
  return entries.filter((entry) => !keep.has(entry.id));
}

export function hasSkill(entries: SkillLike[], name: string): boolean {
  return entries.some((entry) => entry.name === name);
}
