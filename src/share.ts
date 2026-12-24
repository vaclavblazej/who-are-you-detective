import { STATEMENTS } from "./questions.js";
import type { Answers } from "./scoring.js";

export const VERSION = 4; // raise when statements change meaning or order

const BASE = 6; // no rating, or 1 to 5
const PREFIX = `#take=${VERSION}.`;

// One base-36 character holds two ratings.
export function encode(answers: Answers): string {
  const digits = STATEMENTS.map((s) => (answers[s.id] ?? -1) + 1);
  let code = "";
  for (let i = 0; i < digits.length; i += 2) code += (digits[i] * BASE + (digits[i + 1] ?? 0)).toString(36);
  return code;
}

export function decode(code: string): Answers | undefined {
  if (code.length !== Math.ceil(STATEMENTS.length / 2) || !/^[0-9a-z]+$/.test(code)) return undefined;
  const answers: Answers = {};
  STATEMENTS.forEach((s, i) => {
    const pair = parseInt(code[i >> 1], 36);
    const digit = i % 2 ? pair % BASE : Math.floor(pair / BASE);
    if (digit) answers[s.id] = digit - 1;
  });
  return Object.keys(answers).length ? answers : undefined;
}

export const isTakeLink = (hash: string): boolean => hash.startsWith("#take=");

export const decodeLink = (hash: string): Answers | undefined =>
  hash.startsWith(PREFIX) ? decode(hash.slice(PREFIX.length)) : undefined;

export const takeLink = (code: string): string => location.origin + location.pathname + PREFIX + code;
