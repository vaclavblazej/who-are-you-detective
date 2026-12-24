import { ATTRIBUTES, SKILLS, type AttributeId } from "./skills.js";
import { bestArchetype, type Archetype } from "./archetypes.js";
import type { Question } from "./questions.js";

export type Answers = Record<string, Record<string, number>>; // question id -> skill id -> rating

export const SCALE = ["Not me", "A little", "Partly", "Mostly", "Very me"];

export interface Result {
  attributes: Record<AttributeId, number>;
  skills: Record<string, number>;
  main: string; // id of the strongest skill
  archetype: Archetype;
  averages: Record<string, number>; // rating per skill, from 0 to 4
  ideal: Record<AttributeId, number>; // attributes before rounding to 12 points
}

// Character-creation rules: each attribute 1..6, 12 points in total.
const ATTR_MIN = 1;
const ATTR_MAX = 6;
const ATTR_TOTAL = 12;
// Attribute points per standard deviation of preference.
const SENSITIVITY = 4;

const average = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

// Average rating of each skill, from 0 to 4.
export function skillAverages(answers: Answers): Record<string, number> {
  return Object.fromEntries(
    SKILLS.map((s) => [s.id, average(Object.values(answers).flatMap((a) => (s.id in a ? [a[s.id]] : [])))]),
  );
}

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

// This person's own mean and spread, so harsh and generous raters are treated alike.
export function baseline(answers: Answers): { mean: number; spread: number } {
  const all = Object.values(answers).flatMap((a) => Object.values(a));
  const mean = average(all);
  return { mean, spread: Math.sqrt(average(all.map((x) => (x - mean) ** 2))) || 1 };
}

// How far one rating moves its attribute, in points before rounding.
export function attributePush(answers: Answers, skill: string, rating: number): number {
  const { mean, spread } = baseline(answers);
  const attribute = SKILLS.find((s) => s.id === skill)!.attribute;
  const rowSize = SKILLS.filter((s) => s.attribute === attribute).length;
  const ratings = Object.values(answers).filter((a) => skill in a).length;
  return (SENSITIVITY * (rating - mean)) / spread / rowSize / ratings;
}

export function computeResult(answers: Answers): Result {
  const avg = skillAverages(answers);
  const rows = ATTRIBUTES.map((a) => SKILLS.filter((s) => s.attribute === a.id).map((s) => s.id));
  const { mean, spread } = baseline(answers);
  const ideals = rows.map(
    (row) => ATTR_TOTAL / rows.length + (SENSITIVITY * (average(row.map((id) => avg[id])) - mean)) / spread,
  );
  const values = closestAllocation(ideals);
  const byAttribute = (xs: number[]) =>
    Object.fromEntries(ATTRIBUTES.map((a, i) => [a.id, xs[i]])) as Record<AttributeId, number>;
  const attributes = byAttribute(values);

  // The weakest skill in a row equals its attribute; the others are up to 4 higher.
  const skills: Record<string, number> = {};
  rows.forEach((row, i) => {
    const lowest = Math.min(...row.map((id) => avg[id]));
    for (const id of row) skills[id] = values[i] + Math.round(avg[id] - lowest);
  });
  // Ties go to the higher-rated skill.
  const main = SKILLS.reduce((a, b) => ((skills[b.id] - skills[a.id] || avg[b.id] - avg[a.id]) > 0 ? b : a)).id;
  return { attributes, skills, main, archetype: bestArchetype(attributes, avg), averages: avg, ideal: byAttribute(ideals) };
}

// Uncertainty about a skill: 1 without ratings, near 0 with many ratings that agree.
// It is the posterior variance of the skill's mean, with prior variance 1 and rating noise that starts at 1.
function uncertainty(answers: Answers, skill: string, extraRatings = 0): number {
  const ratings = Object.values(answers).flatMap((a) => (skill in a ? [a[skill]] : []));
  const mean = average(ratings);
  const squares = ratings.reduce((sum, x) => sum + (x - mean) ** 2, 0);
  const noise = (2 + squares) / (2 + Math.max(0, ratings.length - 1));
  return 1 / (1 + (ratings.length + extraRatings) / noise);
}

export const skillAccuracy = (answers: Answers, skill: string): number => 1 - uncertainty(answers, skill);

export const accuracy = (answers: Answers): number => average(SKILLS.map((s) => skillAccuracy(answers, s.id)));

// A result needs at least one rating of every skill.
export const isReady = (answers: Answers): boolean =>
  SKILLS.every((s) => Object.values(answers).some((a) => s.id in a));

// The question whose missing ratings would improve accuracy the most.
export function mostUseful(questions: Question[], answers: Answers): Question | undefined {
  const gain = (x: Question) =>
    x.options
      .filter((o) => !(o.skill in (answers[x.id] ?? {})))
      .reduce((sum, o) => sum + uncertainty(answers, o.skill) - uncertainty(answers, o.skill, 1), 0);
  let best: Question | undefined;
  let bestGain = 0;
  for (const x of questions) {
    // The margin keeps the listed order on ties.
    if (gain(x) > bestGain + 1e-9) [best, bestGain] = [x, gain(x)];
  }
  return best;
}

export interface Reason {
  question: string;
  statement: string;
  rating: number;
}

// The most telling answers for a skill: the ratings furthest from the middle, highest first.
export function reasons(questions: Question[], answers: Answers, skill: string, count = 4): Reason[] {
  const middle = (SCALE.length - 1) / 2;
  return questions
    .flatMap((x) => x.options.filter((o) => o.skill === skill && skill in (answers[x.id] ?? {})).map((o) => ({
      question: x.title,
      statement: o.text,
      rating: answers[x.id][skill],
    })))
    .sort((a, b) => Math.abs(b.rating - middle) - Math.abs(a.rating - middle))
    .slice(0, count)
    .sort((a, b) => b.rating - a.rating);
}
