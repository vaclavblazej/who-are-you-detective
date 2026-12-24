import { SKILLS } from "./skills.js";
import { QUESTIONS } from "./questions.js";
import type { Answers } from "./scoring.js";

export const VERSION = 2; // raise when statements change meaning

const BASE = 6; // no rating, or 1 to 5
const PREFIX = `#take=${VERSION}.`;

const SLOTS = QUESTIONS.flatMap((q) =>
  SKILLS.filter((s) => q.options.some((o) => o.skill === s.id)).map((s) => [q.id, s.id] as const),
);

// One base-36 character holds two ratings.
export function encode(answers: Answers): string {
  const digits = SLOTS.map(([q, s]) => (answers[q]?.[s] ?? -1) + 1);
  let code = "";
  for (let i = 0; i < digits.length; i += 2) code += (digits[i] * BASE + (digits[i + 1] ?? 0)).toString(36);
  return code;
}

export function decode(code: string): Answers | undefined {
  if (code.length !== Math.ceil(SLOTS.length / 2) || !/^[0-9a-z]+$/.test(code)) return undefined;
  const answers: Answers = {};
  SLOTS.forEach(([q, s], i) => {
    const pair = parseInt(code[i >> 1], 36);
    const digit = i % 2 ? pair % BASE : Math.floor(pair / BASE);
    if (digit) (answers[q] ??= {})[s] = digit - 1;
  });
  return Object.keys(answers).length ? answers : undefined;
}

export const isTakeLink = (hash: string): boolean => hash.startsWith("#take=");

export const decodeLink = (hash: string): Answers | undefined =>
  hash.startsWith(PREFIX) ? decode(hash.slice(PREFIX.length)) : undefined;

export const takeLink = (code: string): string => location.origin + location.pathname + PREFIX + code;
