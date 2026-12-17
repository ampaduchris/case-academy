// Skill estimates and the skill map (spec 10, REQ-121 to REQ-123). Pure: no document, storage, time or network (REQ-202).
export const SKILLS = ["ask", "build", "drive", "compute", "check", "insight", "conclude", "maths"] as const;
export type Skill = (typeof SKILLS)[number];
export interface SkillState { e: number; measured: boolean }
export type SkillMap = Record<Skill, SkillState>;

export const isSkill = (s: unknown): s is Skill => typeof s === "string" && (SKILLS as readonly string[]).includes(s);

export function freshSkills(): SkillMap {
  return Object.fromEntries(SKILLS.map((s) => [s, { e: 0.5, measured: false }])) as SkillMap;
}

/** REQ-122: the new estimate is half the old one plus half the result. */
export function applyResult(map: SkillMap, skill: Skill, r: number): SkillMap {
  const e = 0.5 * map[skill].e + 0.5 * r;
  return { ...map, [skill]: { e, measured: true } };
}

/** REQ-123: level on a 0 to 5 scale. */
export const level = (e: number): number => Math.round(e * 5);

export interface SkillRow { skill: Skill; level: number; measured: boolean }
export const skillRows = (map: SkillMap): SkillRow[] => SKILLS.map((skill) => ({ skill, level: level(map[skill].e), measured: map[skill].measured }));

/** REQ-123: the two lowest estimates, ties in the order of REQ-121. */
export function weakest(map: SkillMap): [Skill, Skill] {
  const order = SKILLS.map((s, i) => ({ s, i, e: map[s].e })).sort((a, b) => a.e - b.e || a.i - b.i);
  return [order[0]!.s, order[1]!.s];
}
