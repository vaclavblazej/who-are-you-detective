import { ATTRIBUTES, type AttributeId } from "./skills.js";

export interface Archetype {
  id: string;
  name: string;
  blurb: string;
  source: string; // page with the full-size picture
  build?: Record<AttributeId, number>; // the attributes it has in the game
}

const PLAYSTATION_BLOG =
  "https://blog.playstation.com/2021/03/29/what-kind-of-detective-to-become-in-disco-elysium-the-final-cut/";

const ARCHETYPES: Required<Archetype>[] = [
  {
    id: "thinker",
    name: "Thinker",
    blurb: "You live in your head. Facts, theories and new ideas come first, and people come second.",
    source: PLAYSTATION_BLOG,
    build: { intellect: 5, psyche: 1, physique: 2, motorics: 4 },
  },
  {
    id: "sensitive",
    name: "Sensitive",
    blurb: "You go by feeling. You read people and places deeply, sometimes more deeply than is good for you.",
    source: PLAYSTATION_BLOG,
    build: { intellect: 1, psyche: 5, physique: 4, motorics: 2 },
  },
  {
    id: "physical",
    name: "Physical",
    blurb: "You act first. Your body gets things done while others are still talking.",
    source: PLAYSTATION_BLOG,
    build: { intellect: 1, psyche: 2, physique: 5, motorics: 4 },
  },
];

const CUSTOM: Archetype = {
  id: "custom",
  name: "Your own mix",
  blurb: "None of the game's ready-made types fits you.",
  source: "https://gamersdecide.com/articles/best-disco-elysium-archetypes",
};

// Describes a custom mix by its two strongest attributes, in the order of ATTRIBUTES.
const MIXES: Record<string, string> = {
  "intellect psyche": "You think things through, and you also feel them strongly. Your head and your heart both get a say.",
  "intellect physique": "You are clever and tough. You work out a plan, and then you have the strength to push it through.",
  "intellect motorics": "You are clever and precise. You like to know how things work, and your hands can keep up.",
  "psyche physique": "You feel strongly, and you trust your gut. People notice when you walk in.",
  "psyche motorics": "You sense what people want, and you react quickly. You move through a crowd with ease.",
  "physique motorics": "You are at home in your body. You are tough and quick, and you learn best by doing.",
};

const BALANCED = "You are balanced. No side of you clearly leads, so your single skills say more about you.";

// The highest attribute must have at least this many points, so balanced builds match nothing.
const SUPPORT = 4;
// Most points the strongest attribute of an archetype may lie below the highest one.
const MAX_GAP = 1;
// Most points of difference to the build in the game, summed over the attributes.
const MAX_DISTANCE = 6;

// The attributes pick the archetype with the closest build in the game. The main skill only breaks ties.
export function findArchetype(attributes: Record<AttributeId, number>, mainGroup?: AttributeId): Archetype {
  const top = Math.max(...Object.values(attributes));
  const matches = ARCHETYPES.map((archetype) => {
    const { build } = archetype;
    const group = ATTRIBUTES.reduce((x, y) => (build[y.id] > build[x.id] ? y : x)).id;
    const distance = ATTRIBUTES.reduce((sum, { id }) => sum + Math.abs(build[id] - attributes[id]), 0);
    return { archetype, group, distance };
  }).filter((m) => top >= SUPPORT && top - attributes[m.group] <= MAX_GAP && m.distance <= MAX_DISTANCE);
  matches.sort((a, b) => a.distance - b.distance
    || Number(b.group === mainGroup) - Number(a.group === mainGroup)
    || attributes[b.group] - attributes[a.group]);
  const found = matches[0]?.archetype;
  if (found) return found;
  const isBalanced = Object.values(attributes).every((x) => x === top);
  // Ties go to the group of the main skill.
  const rank = (id: AttributeId) => attributes[id] + (id === mainGroup ? 0.5 : 0);
  const strongest = [...ATTRIBUTES].sort((a, b) => rank(b.id) - rank(a.id)).slice(0, 2);
  const mix = ATTRIBUTES.filter((a) => strongest.includes(a)).map((a) => a.id).join(" ");
  return { ...CUSTOM, blurb: `${CUSTOM.blurb} ${isBalanced ? BALANCED : MIXES[mix]}` };
}
