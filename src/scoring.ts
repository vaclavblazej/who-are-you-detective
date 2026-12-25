import { ATTRIBUTES, SKILLS, type AttributeId } from "./skills.js";
import { findArchetype, type Archetype } from "./archetypes.js";
import { FOLLOW_UPS, QUESTIONS, STATEMENTS, type Links, type Statement } from "./questions.js";

export type Answers = Record<string, number>; // statement id -> rating, from 0

export const SCALE = ["Not me", "A little", "Partly", "Mostly", "Very me"];

export interface Result {
  attributes: Record<AttributeId, number>;
  skills: Record<string, number>;
  main?: string; // id of the strongest skill; missing when no skill stands out
  archetype: Archetype;
  levels: Record<string, number>; // estimate per skill: 0 is typical, 1 is clearly high
  ranges: Record<string, [number, number]>; // likely lowest and highest points per skill
  rivals: string[]; // skills so close to the main skill that either could be the strongest
}

// Character-creation rules: each attribute 1..6, 12 points in total.
const ATTR_MIN = 1;
const ATTR_MAX = 6;
const ATTR_TOTAL = 12;
// Points on top of the attributes, shared by all skills: 2 per skill on average.
const BONUS_TOTAL = 48;
// Most points per level, so that nearly equal answers are not blown up to fill the budget.
const MAX_SCALE = 8;
// Row averages differ less than single skills, so attributes are spread out more.
const ATTR_SPREAD = 2;
// The main skill must be this many points above the average skill.
const STANDS_OUT = 2;

const average = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/*
 * The model. Each skill has a hidden level with a normal prior (mean 0, variance 1). A rating is
 *   personal baseline + sum of link * level + noise
 * so every answer is only a hint: it shifts all its linked skills a little, up or down.
 * Answers that disagree about a skill make that skill less certain.
 */
const NOISE = 0.5;
// Rounds of solving when some statements need all their skills.
const ROUNDS = 6;
// Smaller shares of a rating are not worth mentioning.
const MIN_SHARE = 0.1;
// Prior for the spread of one person's ratings, worth this many ratings.
const SPREAD = 1.2;
const SPREAD_WEIGHT = 6;

const SIZE = SKILLS.length + 1; // the last entry is the personal baseline
const indexOf = new Map(SKILLS.map((s, i) => [s.id, i]));

function toVector(links: Links): number[] {
  const v = new Array<number>(SIZE).fill(0);
  for (const [skill, link] of Object.entries(links)) v[indexOf.get(skill)!] = link;
  v[SIZE - 1] = 1;
  return v;
}

const VECTORS = new Map(STATEMENTS.map((s) => [s.id, toVector(s.links)]));

const dot = (a: number[], b: number[]): number => a.reduce((sum, x, i) => sum + x * b[i], 0);
const times = (m: number[][], v: number[]): number[] => m.map((row) => dot(row, v));

// When a statement needs all its skills, the weakest one counts most. How strongly depends on the size of the gap.
const LIMIT = 2;
function vectorOf(s: Statement, mean: number[]): number[] {
  const v = VECTORS.get(s.id)!;
  if (!s.needsAll) return v;
  const skills = Object.keys(s.links).map((id) => indexOf.get(id)!);
  const weights = skills.map((i) => Math.exp(-LIMIT * mean[i]));
  const share = skills.length / weights.reduce((a, b) => a + b, 0);
  const out = [...v];
  skills.forEach((i, k) => (out[i] = v[i] * weights[k] * share));
  return out;
}

interface Belief {
  mean: number[];
  cov: number[][];
}

interface Estimate extends Belief {
  conflict: number[]; // per skill: about 1 when answers agree as well as expected, more when they clash
}

// Learns from one rating (a Kalman update). Without a value only the certainty changes.
function observe({ mean, cov }: Belief, v: number[], value?: number): Belief {
  const g = times(cov, v);
  const total = dot(g, v) + NOISE;
  const error = value === undefined ? 0 : value - dot(mean, v);
  return {
    mean: mean.map((m, i) => m + (g[i] * error) / total),
    cov: cov.map((row, i) => row.map((c, j) => c - (g[i] * g[j]) / total)),
  };
}

let cached: { key: string; result: Estimate } | undefined;

function estimate(answers: Answers): Estimate {
  const key = JSON.stringify(answers);
  if (cached?.key !== key) cached = { key, result: solve(answers) };
  return cached.result;
}

function solve(answers: Answers): Estimate {
  const rated = STATEMENTS.filter((s) => s.id in answers).map((s) => ({ s, v: VECTORS.get(s.id)!, rating: answers[s.id] }));
  const middle = (SCALE.length - 1) / 2;
  const mean = average(rated.map((r) => r.rating));
  const squares = rated.reduce((sum, r) => sum + (r.rating - mean) ** 2, 0);
  const spread = Math.sqrt((SPREAD_WEIGHT * SPREAD ** 2 + squares) / (SPREAD_WEIGHT + rated.length));

  const learn = (): Belief => rated.reduce((b, { v, rating }) => observe(b, v, (rating - middle) / spread), {
    mean: new Array<number>(SIZE).fill(0),
    cov: Array.from({ length: SIZE }, (_, i) => Array.from({ length: SIZE }, (_, j) => (i === j ? 1 : 0))),
  } as Belief);
  let belief = learn();
  // Which skill is the weakest depends on the solution, so solve again with the levels found so far.
  if (rated.some(({ s }) => s.needsAll)) {
    let guess = belief.mean;
    for (let i = 0; i < ROUNDS; i++) {
      for (const r of rated) r.v = vectorOf(r.s, guess);
      belief = learn();
      guess = guess.map((x, k) => (x + belief.mean[k]) / 2);
    }
  }

  // How badly each rating fits the final picture; about 1 is normal.
  const misfits = rated.map(({ v, rating }) => {
    const error = (rating - middle) / spread - dot(belief.mean, v);
    return (error ** 2 + dot(times(belief.cov, v), v)) / NOISE;
  });
  const conflict = SKILLS.map((_, k) => {
    const weights = rated.map(({ v }) => Math.abs(v[k]));
    return (1 + dot(weights, misfits)) / (1 + weights.reduce((a, b) => a + b, 0));
  });
  return { ...belief, conflict };
}

const certainty = (cov: number[][], conflict: number[], skill: number): number =>
  Math.max(0, 1 - cov[skill][skill] * conflict[skill]);

export function skillLevels(answers: Answers): Record<string, number> {
  const { mean } = estimate(answers);
  return Object.fromEntries(SKILLS.map((s, i) => [s.id, mean[i]]));
}

// From 0, nothing known, to 1, no doubt left.
export function certainties(answers: Answers): Record<string, number> {
  const { cov, conflict } = estimate(answers);
  return Object.fromEntries(SKILLS.map((s, i) => [s.id, certainty(cov, conflict, i)]));
}

export const overallCertainty = (answers: Answers): number => average(Object.values(certainties(answers)));

// Below this certainty a skill gets follow-up questions.
export const SURE = 0.58;

// The unanswered follow-ups that clear up the most about the skills still in doubt.
export function followUps(answers: Answers, count = 8): Statement[] {
  const { conflict, ...start } = estimate(answers);
  let state: Belief = start;
  const chosen: Statement[] = [];
  while (chosen.length < count) {
    const unsure = (i: number) => i < SKILLS.length && certainty(state.cov, conflict, i) < SURE;
    let best: Statement | undefined;
    let bestGain = 0;
    for (const s of FOLLOW_UPS) {
      if (s.id in answers || chosen.includes(s) || !unsure(indexOf.get(mainSkill(s))!)) continue;
      const v = VECTORS.get(s.id)!;
      const g = times(state.cov, v);
      const gain = g.reduce((sum, x, i) => sum + (unsure(i) ? x * x * conflict[i] : 0), 0) / (dot(g, v) + NOISE);
      if (gain > bestGain) [best, bestGain] = [s, gain];
    }
    if (!best) break;
    chosen.push(best);
    state = observe(state, VECTORS.get(best.id)!);
  }
  return chosen;
}

export const mainSkill = (s: Statement): string => Object.keys(s.links)[0];

// Every way to spend the points.
function allocations(count: number, total: number): number[][] {
  if (count === 0) return total === 0 ? [[]] : [];
  const out: number[][] = [];
  for (let v = ATTR_MIN; v <= Math.min(ATTR_MAX, total); v++) {
    for (const rest of allocations(count - 1, total - v)) out.push([v, ...rest]);
  }
  return out;
}

// The allocation closest to the ideal, unrounded values.
function closestAllocation(ideal: number[]): number[] {
  const error = (xs: number[]) => xs.reduce((sum, x, i) => sum + (x - ideal[i]) ** 2, 0);
  return allocations(ideal.length, ATTR_TOTAL).reduce((a, b) => (error(b) < error(a) ? b : a));
}

export const averageRating = (answers: Answers): number => average(Object.values(answers));

// Rounds to whole numbers but keeps the total.
function roundKeepingTotal(xs: number[]): number[] {
  const out = xs.map(Math.floor);
  const missing = Math.round(xs.reduce((a, b) => a + b, 0)) - out.reduce((a, b) => a + b, 0);
  const byRemainder = xs.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of byRemainder.slice(0, missing)) out[i]++;
  return out;
}

export function computeResult(answers: Answers): Result {
  const levels = skillLevels(answers);
  const { scale, ...points } = distribute(levels);
  const { skills, main } = points;
  const { cov, conflict } = estimate(answers);
  // The uncertainty of a level, or of the distance between two levels, in points.
  const error = (i: number, j?: number) => {
    const own = cov[i][i] * conflict[i];
    return scale * Math.sqrt(j === undefined ? own : Math.max(0, own + cov[j][j] * conflict[j] - 2 * cov[i][j]));
  };
  const ranges = Object.fromEntries(SKILLS.map(({ id }, i): [string, [number, number]] =>
    [id, [Math.max(ATTR_MIN, Math.round(skills[id] - error(i))), Math.round(skills[id] + error(i))]]));
  const rivals = !main ? [] : SKILLS.map((s) => s.id)
    .filter((id) => id !== main && skills[main] - skills[id] < error(indexOf.get(main)!, indexOf.get(id)!))
    .sort((a, b) => skills[b] - skills[a] || levels[b] - levels[a]);
  return { ...points, levels, ranges, rivals };
}

// The answers give each skill a level. The average of a row sets its attribute. The bonus is how far a
// skill lies above the lowest one in its row, so the lowest skill equals the attribute.
// One scale for all skills makes the bonuses use up their budget, and one shift makes the attributes add up to 12.
export function distribute(levels: Record<string, number>): Omit<Result, "levels" | "ranges" | "rivals"> & { scale: number } {
  const rows = ATTRIBUTES.map((a) => SKILLS.filter((s) => s.attribute === a.id).map((s) => s.id));
  const lowest = rows.map((row) => Math.min(...row.map((id) => levels[id])));
  const above = rows.flatMap((row, i) => row.map((id) => levels[id] - lowest[i]));
  const scale = Math.min(MAX_SCALE, BONUS_TOTAL / above.reduce((a, b) => a + b, 0));
  const strengths = rows.map((row) => average(row.map((id) => levels[id])));
  const ideals = strengths.map((x) => ATTR_TOTAL / rows.length + ATTR_SPREAD * scale * (x - average(strengths)));
  const values = closestAllocation(ideals);
  const bonuses = roundKeepingTotal(above.map((x) => scale * x));
  const byAttribute = (xs: number[]) =>
    Object.fromEntries(ATTRIBUTES.map((a, i) => [a.id, xs[i]])) as Record<AttributeId, number>;
  const attributes = byAttribute(values);

  const skills: Record<string, number> = {};
  rows.flat().forEach((id, i) => (skills[id] = attributes[SKILLS.find((s) => s.id === id)!.attribute] + bonuses[i]));
  // Ties go to the skill with the higher level.
  const top = SKILLS.reduce((a, b) => ((skills[b.id] - skills[a.id] || levels[b.id] - levels[a.id]) > 0 ? b : a)).id;
  const main = skills[top] - average(Object.values(skills)) >= STANDS_OUT ? top : undefined;
  return { attributes, skills, main, archetype: findArchetype(attributes, SKILLS.find((s) => s.id === main)?.attribute), scale };
}

// A result needs all situations. Follow-ups are optional.
export const isReady = (answers: Answers): boolean => QUESTIONS.every((x) => x.options.every((o) => o.id in answers));

export interface Reason {
  statement: Statement;
  rating: number;
  effect: number; // positive when the rating speaks for the skill
}

export interface Credit {
  because: string[]; // skills whose level explains the rating
  despite: string[]; // skills whose level points the other way
}

// Which skills explain that a rating is above or below the person's usual one. Undefined when it is about usual.
export function credit(answers: Answers, statement: Statement): Credit | undefined {
  const { mean } = estimate(answers);
  const side = Math.sign(answers[statement.id] - averageRating(answers));
  if (Math.abs(answers[statement.id] - averageRating(answers)) < 0.5) return undefined;
  const v = vectorOf(statement, mean);
  const shares = Object.keys(statement.links).map((id) => ({ id, share: side * v[indexOf.get(id)!] * mean[indexOf.get(id)!] }));
  const most = Math.max(...shares.map((x) => x.share));
  return {
    because: shares.filter((x) => x.share > MIN_SHARE && x.share >= most / 2).map((x) => x.id),
    despite: shares.filter((x) => x.share < -MIN_SHARE).map((x) => x.id),
  };
}

// The most telling answers for a skill, those that speak for it first.
export function reasons(answers: Answers, skill: string, count = 4): Reason[] {
  const usual = averageRating(answers);
  const { mean } = estimate(answers);
  return STATEMENTS.filter((s) => s.id in answers && skill in s.links)
    .map((s) => ({ statement: s, rating: answers[s.id], effect: vectorOf(s, mean)[indexOf.get(skill)!] * (answers[s.id] - usual) }))
    .sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect))
    .slice(0, count)
    .sort((a, b) => b.effect - a.effect);
}
