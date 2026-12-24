export type AttributeId = "intellect" | "psyche" | "physique" | "motorics";

export interface Attribute {
  id: AttributeId;
  name: string;
  color: string;
}

export interface Skill {
  id: string;
  name: string;
  attribute: AttributeId;
  blurb: string;
}

export const ATTRIBUTES: Attribute[] = [
  { id: "intellect", name: "Intellect", color: "#5ba4c9" },
  { id: "psyche", name: "Psyche", color: "#8c6cc4" },
  { id: "physique", name: "Physique", color: "#c45a4e" },
  { id: "motorics", name: "Motorics", color: "#d9a640" },
];

// Order matches the grid: one row of six per attribute.
export const SKILLS: Skill[] = [
  { id: "logic", name: "Logic", attribute: "intellect", blurb: "Reason step by step. Spot holes in arguments." },
  { id: "encyclopedia", name: "Encyclopedia", attribute: "intellect", blurb: "Remember facts, trivia and history, useful or not." },
  { id: "rhetoric", name: "Rhetoric", attribute: "intellect", blurb: "Win debates. Think in ideologies and positions." },
  { id: "drama", name: "Drama", attribute: "intellect", blurb: "Lie well. Notice when others are lying." },
  { id: "conceptualization", name: "Conceptualization", attribute: "intellect", blurb: "Create and judge art. See things in new ways." },
  { id: "visual-calculus", name: "Visual Calculus", attribute: "intellect", blurb: "Reconstruct scenes in your head. Think in space and physics." },

  { id: "volition", name: "Volition", attribute: "psyche", blurb: "Hold yourself together. Resist temptation." },
  { id: "inland-empire", name: "Inland Empire", attribute: "psyche", blurb: "Follow hunches and dreams. Talk to objects." },
  { id: "empathy", name: "Empathy", attribute: "psyche", blurb: "Feel what others feel. Read their mood." },
  { id: "authority", name: "Authority", attribute: "psyche", blurb: "Assert yourself. Make others respect you." },
  { id: "esprit-de-corps", name: "Esprit de Corps", attribute: "psyche", blurb: "Understand your team and your role in it." },
  { id: "suggestion", name: "Suggestion", attribute: "psyche", blurb: "Charm people. Nudge them gently your way." },

  { id: "endurance", name: "Endurance", attribute: "physique", blurb: "Keep going. Take hits and stay standing." },
  { id: "pain-threshold", name: "Pain Threshold", attribute: "physique", blurb: "Shrug off pain, of the body and the heart." },
  { id: "physical-instrument", name: "Physical Instrument", attribute: "physique", blurb: "Use raw strength. Intimidate with your body." },
  { id: "electrochemistry", name: "Electrochemistry", attribute: "physique", blurb: "Chase pleasure: food, drink, parties, thrills." },
  { id: "shivers", name: "Shivers", attribute: "physique", blurb: "Feel the place you are in. Sense the city." },
  { id: "half-light", name: "Half Light", attribute: "physique", blurb: "React to threats fast. Fear and aggression." },

  { id: "hand-eye-coordination", name: "Hand/Eye Coordination", attribute: "motorics", blurb: "Aim, throw and handle things with precision." },
  { id: "perception", name: "Perception", attribute: "motorics", blurb: "Notice small details: sights, sounds, smells." },
  { id: "reaction-speed", name: "Reaction Speed", attribute: "motorics", blurb: "Think and act quickly. Quick wit." },
  { id: "savoir-faire", name: "Savoir Faire", attribute: "motorics", blurb: "Move with style. Be cool, sneaky and agile." },
  { id: "interfacing", name: "Interfacing", attribute: "motorics", blurb: "Work with machines, tools and locks." },
  { id: "composure", name: "Composure", attribute: "motorics", blurb: "Keep a straight face. Never show weakness." },
];

export const skillById = new Map(SKILLS.map((s) => [s.id, s]));
export const attributeById = new Map(ATTRIBUTES.map((a) => [a.id, a]));

export const imageUrl = (s: Skill): string => `img/${s.id}.webp`;

// Wiki file names that differ from our ids.
const WIKI_NAMES: Record<string, string> = {
  conceptualization: "conceptualization_rank1",
  drama: "drama_rank1",
  "visual-calculus": "visual-calculus_rank1",
  "esprit-de-corps": "esprit-de-Corps",
  "hand-eye-coordination": "he_coordination",
  "reaction-speed": "reaction",
};

// Page with the full-size picture; the repo only holds small copies.
export const fullImageUrl = (s: Skill): string =>
  `https://discoelysium.fandom.com/wiki/File:Portrait_${WIKI_NAMES[s.id] ?? s.id}.png`;
