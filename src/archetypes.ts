import { ATTRIBUTES, type AttributeId } from "./skills.js";

export interface Archetype {
  id: string;
  name: string;
  blurb: string;
  source: string; // page with the full-size picture
  minimum?: Record<AttributeId, number>;
  signature?: string;
}

const PLAYSTATION_BLOG =
  "https://blog.playstation.com/2021/03/29/what-kind-of-detective-to-become-in-disco-elysium-the-final-cut/";

const ARCHETYPES: Required<Archetype>[] = [
  {
    id: "thinker",
    name: "Thinker",
    blurb: "You live in your head. Facts, theories and new ideas come first, and people come second.",
    source: PLAYSTATION_BLOG,
    minimum: { intellect: 5, psyche: 1, physique: 2, motorics: 4 },
    signature: "encyclopedia",
  },
  {
    id: "sensitive",
    name: "Sensitive",
    blurb: "You go by feeling. You read people and places deeply, sometimes more deeply than is good for you.",
    source: PLAYSTATION_BLOG,
    minimum: { intellect: 1, psyche: 5, physique: 4, motorics: 2 },
    signature: "inland-empire",
  },
  {
    id: "physical",
    name: "Physical",
    blurb: "You act first. Your body gets things done while others are still talking.",
    source: PLAYSTATION_BLOG,
    minimum: { intellect: 1, psyche: 2, physique: 5, motorics: 4 },
    signature: "hand-eye-coordination",
  },
];

const CUSTOM: Archetype = {
  id: "custom",
  name: "Your own",
  blurb: "You don't fit any of the ready-made types. Your mix is your own.",
  source: "https://gamersdecide.com/articles/best-disco-elysium-archetypes",
};

// More missing points than this and no ready-made type fits.
const MAX_MISSING = 2;

export function missingPoints(a: Required<Archetype>, attributes: Record<AttributeId, number>): number {
  return ATTRIBUTES.reduce((sum, { id }) => sum + Math.max(0, a.minimum[id] - attributes[id]), 0);
}

// Best fit: the fewest points below the archetype's minimums. Ties go to the stronger signature skill.
export function bestArchetype(attributes: Record<AttributeId, number>, averages: Record<string, number>): Archetype {
  const [best] = [...ARCHETYPES].sort(
    (a, b) =>
      missingPoints(a, attributes) - missingPoints(b, attributes) || averages[b.signature] - averages[a.signature],
  );
  return missingPoints(best, attributes) <= MAX_MISSING ? best : CUSTOM;
}
