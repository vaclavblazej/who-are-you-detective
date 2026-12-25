import { ATTRIBUTES, SKILLS, attributeById, fullImageUrl, imageUrl, skillById, type Skill } from "./skills.js";
import { CONFIRMATION, FOLLOW_UPS, QUESTIONS, STATEMENTS, STRONG_LINK, type Question, type Statement } from "./questions.js";
import {
  averageRating, certainties, computeResult, credit, followUps, isReady, overallCertainty, reasons, SCALE, SURE,
  type Answers, type Result,
} from "./scoring.js";
import { decode, decodeLink, encode, isTakeLink, takeLink, VERSION } from "./share.js";

type View = "home" | "skills" | "quiz";

const STORAGE_KEY = `disco-questionnaire:ratings-v${VERSION}`;
const TAKES_KEY = `disco-questionnaire:takes-v${VERSION}`;
const INSIGHT_KEY = "disco-questionnaire:insight"; // "on" or "off"; missing while locked
const app = document.getElementById("app")!;
const nav = document.getElementById("nav")!;
// The same widths as in style.css.
const narrow = matchMedia("(max-width: 900px)");
const phone = matchMedia("(max-width: 650px)");

let view: View = "home";
let answers: Answers = load(); // may hold partly filled questions
let current = QUESTIONS[0];
let hasPrevious = false; // the browser history entry before this one is the previous question
let selected: string | null = null;
let notice = "";
let insight = localStorage.getItem(INSIGHT_KEY) === "on";
// Insight would give away what the statements test, so it opens for good once the quiz was finished.
const isUnlocked = (): boolean => localStorage.getItem(INSIGHT_KEY) !== null;

function load(): Answers {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Answers;
    // Keep only ratings of statements that still exist.
    return Object.fromEntries(STATEMENTS.filter((s) => s.id in saved).map((s) => [s.id, saved[s.id]]));
  } catch {
    return {};
  }
}

function save(): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
}

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  const { class: cls, ...rest } = props;
  if (cls) el.className = cls;
  Object.assign(el, rest);
  el.append(...children);
  return el;
}

// The pointed questions about skills in doubt. With none left, it shows the answered ones.
function looseEnds(): Question {
  const open = followUps(answers);
  return {
    id: "loose-ends",
    title: "Loose ends",
    text: "A few last statements to make your result clearer.",
    options: open.length ? open : FOLLOW_UPS.filter((s) => s.id in answers),
  };
}

// The confirmation is optional and opens after all situations are filled.
const situations = (): Question[] => (isReady(answers) ? [...QUESTIONS, ...CONFIRMATION] : QUESTIONS);
const isConfirmation = (q: Question): boolean => CONFIRMATION.includes(q);
const isLooseEnds = (q: Question): boolean => q.id === "loose-ends";

// What a browser history entry holds, so that Back and Forward work.
interface Place {
  view: View;
  question: string;
  options: string[]; // the loose ends change with the answers, so each entry keeps its own
  hasPrevious: boolean;
}

// Shows the new page. The title gets the focus, so that keyboard and screen reader users start at the top.
function arrive(replace = false): void {
  selected = null;
  render();
  const place: Place = { view, question: current.id, options: current.options.map((o) => o.id), hasPrevious };
  if (replace) history.replaceState(place, "");
  else history.pushState(place, "");
  scrollTo(0, 0);
  focusTitle();
}

function focusTitle(): void {
  const title = app.querySelector<HTMLElement>("h1")!;
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
}

// Returns false when the entry is not from this version of the page.
function restore(place: Place | null): boolean {
  if (!place?.view) return false;
  const options = STATEMENTS.filter((s) => place.options.includes(s.id));
  const isOld = place.question === "loose-ends" && (!isReady(answers) || !options.length);
  const question = place.question === "loose-ends" ? { ...looseEnds(), options } : situations().find((q) => q.id === place.question);
  view = "home"; // suggestion() looks at all situations when no question is open
  current = (isOld ? suggestion() : question) ?? QUESTIONS[0];
  view = place.view;
  hasPrevious = place.hasPrevious;
  notice = "";
  selected = null;
  render();
  return true;
}

function go(v: View, message = "", replace = v === view && v !== "quiz"): void {
  notice = message;
  if (v === "quiz") {
    current = suggestion() ?? QUESTIONS[0];
    hasPrevious = false;
  }
  view = v;
  arrive(replace);
}

interface Take {
  code: string;
  saved: string; // ISO date
}

// Read each time, because another tab may have changed the list.
function loadTakes(): Take[] {
  try {
    const takes = JSON.parse(localStorage.getItem(TAKES_KEY) ?? "[]") as Take[];
    return takes.filter((t) => decode(t.code));
  } catch {
    return [];
  }
}

const saveTakes = (takes: Take[]): void => localStorage.setItem(TAKES_KEY, JSON.stringify(takes));

// Replaces the current answers and keeps the old ones as a saved take.
function switchTo(next: Answers): void {
  const [oldCode, newCode] = [encode(answers), encode(next)];
  const takes = loadTakes().filter((t) => t.code !== oldCode && t.code !== newCode);
  if (Object.keys(answers).length && oldCode !== newCode) takes.unshift({ code: oldCode, saved: new Date().toISOString() });
  saveTakes(takes);
  answers = next;
  save();
}

function restart(): void {
  switchTo({});
  if (insight) {
    insight = false;
    localStorage.setItem(INSIGHT_KEY, "off");
  }
  go("quiz");
}

function openTake(next: Answers, message = "", replace = false): void {
  switchTo(next);
  go(isReady(next) ? "skills" : "quiz", message, replace);
}

// Opens the take in the address, if there is one.
function openLink(): boolean {
  if (!isTakeLink(location.hash)) return false;
  const next = decodeLink(location.hash);
  history.replaceState(null, "", location.pathname + location.search);
  if (!next) {
    go("home", "This link is damaged or made for another version of the questionnaire. Your own answers have not changed.", true);
    return true;
  }
  const replaces = Object.keys(answers).length > 0 && encode(answers) !== encode(next);
  openTake(next, "Opened from a link." + (replaces ? " Your previous answers are under Saved takes on the home page." : ""), true);
  return true;
}

function copyButton(code: string): HTMLElement {
  const button = h("button", { title: "The link holds all ratings of this take" }, "Copy link");
  button.onclick = async () => {
    const link = takeLink(code);
    try {
      await navigator.clipboard.writeText(link);
      button.textContent = "Copied";
      setTimeout(() => (button.textContent = "Copy link"), 2000);
    } catch {
      const field = h("input", { class: "link", readOnly: true, value: link, ariaLabel: "Link to copy" });
      button.replaceWith(field);
      field.select();
    }
  };
  return button;
}

function takeRow(take: Answers, label: string, buttons: HTMLElement[], remove: () => void): HTMLElement {
  const result = isReady(take) ? computeResult(take) : undefined;
  const title = result ? [result.archetype.name, ...(result.main ? [skillById.get(result.main)!.name] : [])].join(", ") : "Unfinished";
  const removeButton = h("button", {}, "Remove");
  removeButton.onclick = () => {
    if (!confirm(`Remove this take (${title})? This cannot be undone.`)) return;
    remove();
    render();
  };
  return h("li", {},
    h("div", {}, h("b", {}, title), h("small", {}, `${label} · certainty ${percent(overallCertainty(take))}`)),
    h("div", { class: "take-buttons" }, ...buttons, copyButton(encode(take)), removeButton));
}

function takesSection(): Node[] {
  const rows: HTMLElement[] = [];
  if (Object.keys(answers).length) {
    rows.push(takeRow(answers, "Current", [], () => {
      answers = {};
      save();
    }));
  }
  for (const t of loadTakes()) {
    const take = decode(t.code)!;
    const open = h("button", {}, "Open");
    open.onclick = () => openTake(take);
    const date = new Date(t.saved).toLocaleDateString("en-GB", { dateStyle: "medium" });
    rows.push(takeRow(take, `Saved ${date}`, [open], () => saveTakes(loadTakes().filter((x) => x.code !== t.code))));
  }
  return rows.length ? [h("section", { class: "takes" }, h("h2", { class: "plate" }, "Saved takes"), h("ul", {}, ...rows))] : [];
}

function portrait(s: Skill): HTMLImageElement {
  const img = h("img", { src: imageUrl(s), alt: "", decoding: "async" });
  img.onerror = () => img.remove();
  return img;
}

function pictureLink(href: string, img: HTMLImageElement): HTMLElement {
  const title = "Open the site with the full-size picture";
  return h("a", { class: "picture", href, target: "_blank", rel: "noreferrer", title, ariaLabel: title }, img);
}

// Marks the main skill as in the game. A question mark means that it is still uncertain.
function crown(s: Skill): HTMLElement {
  const label = isSure(s.id) ? "Main skill" : "Main skill, still uncertain";
  return h("span", { class: "crown", role: "img", ariaLabel: label, title: label }, isSure(s.id) ? "" : "?");
}

function tile(s: Skill, result?: Result): HTMLElement {
  const isSelected = selected === s.id;
  const btn = h("button", { class: "tile" + (isSelected ? " selected" : "") }, portrait(s));
  const label = h("span", { class: "tile-label" }, h("span", { class: "tile-name" }, s.name.replace("Electro", "Electro\u00ad").replace("Conceptual", "Conceptual\u00ad")));
  if (result) {
    if (result.main === s.id) {
      btn.append(crown(s));
    }
    label.append(h("span", { class: "tile-value" }, String(result.skills[s.id])));
  }
  btn.append(label);
  btn.style.setProperty("--attr", attributeById.get(s.attribute)!.color);
  btn.ariaPressed = String(isSelected);
  btn.dataset.skill = s.id;
  btn.onclick = () => {
    const top = btn.getBoundingClientRect().top;
    selected = s.id;
    render();
    const redrawn = document.querySelector<HTMLElement>(`[data-skill="${s.id}"]`)!;
    redrawn.focus({ preventScroll: true });
    // The details may have moved from above the tile to below it.
    if (narrow.matches) scrollBy(0, redrawn.getBoundingClientRect().top - top);
  };
  return btn;
}

function grid(result?: Result): HTMLElement {
  const g = h("div", { class: "grid" });
  for (const a of ATTRIBUTES) {
    const head = h("div", { class: "grid-head" });
    head.style.setProperty("--attr", a.color);
    if (result) {
      head.append(h("span", { class: "head-value" }, String(result.attributes[a.id])));
    }
    head.append(h("span", { class: "head-name" }, a.name));
    g.append(head);
    for (const s of SKILLS.filter((x) => x.attribute === a.id)) g.append(tile(s, result));
  }
  return g;
}

function rangeText(result: Result, skill: string): string {
  const [low, high] = result.ranges[skill];
  return low === high ? String(low) : `${low}–${high}`;
}

const listNames = (ids: string[]): string => new Intl.ListFormat("en").format(ids.map((id) => skillById.get(id)!.name));

// Says which of the linked skills got the credit for a rating.
function creditNote(statement: Statement): Node[] {
  const found = credit(answers, statement);
  if (!found) return [];
  const { levels } = computeResult(answers);
  const name = (id: string) => `${levels[id] > 0 ? "high" : "low"} ${skillById.get(id)!.name}`;
  const list = (ids: string[]) => new Intl.ListFormat("en").format(ids.map(name));
  const { because, despite } = found;
  if (!because.length) return [h("small", {}, "Doesn't fit your other answers well.")];
  if (Object.keys(statement.links).length < 2) return [];
  return [h("small", {}, `Explained by ${list(because)}${despite.length ? `, despite ${list(despite)}` : ""}.`)];
}

// The effect is the strength of the link times the distance of the rating from the average.
function describeEffect(effect: number, name: string): string {
  const size = Math.abs(effect);
  if (size < 0.1) return "little effect";
  const speaks = size < 0.5 ? "speaks slightly" : size < 1 ? "speaks" : "speaks strongly";
  return effect > 0 ? `▲ ${speaks} for ${name}` : `▼ ${speaks} against ${name}`;
}

function detail(s: Skill, result?: Result): HTMLElement {
  const attr = attributeById.get(s.attribute)!;
  const text = h("div", { class: "panel-text" }, h("h3", {}, s.name), h("p", {}, s.blurb));
  if (result) {
    const base = result.attributes[s.attribute];
    const total = result.skills[s.id];
    if (result.main === s.id) text.append(h("p", { class: "main-note" }, "Your main skill"));
    text.append(
      h(
        "div",
        { class: "sums" },
        h("div", {}, h("div", {}, `${attr.name}: ${base}`), h("div", {}, `Bonus: +${total - base}`)),
        h("div", { class: "total" }, "Total", h("b", {}, String(total)), h("span", { title: "The true value should be in this range about three times out of four" }, `Likely ${rangeText(result, s.id)}`)),
      ),
    );
    const list = h("ul", { class: "reasons" });
    for (const { statement, rating, effect } of reasons(answers, s.id, insight ? Infinity : undefined)) {
      const effectText = describeEffect(effect, s.name);
      list.append(
        h("li", {}, h("b", {}, String(rating + 1)), h("div", {}, statement.text, h("small", { class: "push" }, effectText), ...creditNote(statement))),
      );
    }
    if (insight) text.append(calculation(s, result));
    text.append(h("h4", {}, "Why: your answers, 1 to 5"), list);
  } else {
    text.append(h("p", { class: "muted" }, attr.name));
  }
  const panel = h("aside", { class: "panel" }, pictureLink(fullImageUrl(s), portrait(s)), text);
  panel.style.setProperty("--attr", attr.color);
  return panel;
}

const isSure = (skill: string): boolean => certainties(answers)[skill] >= SURE;

const percent = (x: number): string => `${Math.round(x * 100)}%`;

function calculation(s: Skill, result: Result): HTMLElement {
  const attr = attributeById.get(s.attribute)!;
  const row = SKILLS.filter((x) => x.attribute === s.attribute);
  const lowest = row.reduce((a, b) => (result.levels[b.id] < result.levels[a.id] ? b : a));
  const bonus = lowest.id === s.id
    ? `${s.name} is your lowest skill in ${attr.name}, so it gets no bonus.`
    : `Your lowest skill in ${attr.name} is ${lowest.name}. The distance from there to ${s.name} is the bonus.`;
  return h("div", { class: "insight" },
    h("p", {}, `${attr.name} comes from the average of its six skills.`),
    h("p", {}, bonus),
    h("p", {}, "The points are limited: the four attributes always add up to 12, and the bonuses share a fixed budget."),
    h("p", {}, `Certainty for ${s.name}: ${percent(certainties(answers)[s.id])}. Answers that disagree lower it.`),
    h("p", {}, "The likely range should hold the true value about three times out of four, if the links between statements and skills are right."),
  );
}

const KEEPS = "Your current answers stay under Saved takes on the home page";

// Says which skill leads and how sure that is.
function mainSkillNote(result: Result): Node[] {
  if (!result.main) return [h("p", {}, "No skill stands out. Your answers are very even, so try using more of the scale.")];
  const top = [...SKILLS].sort((x, y) => result.skills[y.id] - result.skills[x.id] || result.levels[y.id] - result.levels[x.id]);
  const strongest = h("p", {}, `Your strongest skills: ${top.slice(0, 3).map((s) => s.name).join(", ")}.`);
  if (result.rivals.length) {
    const close = result.rivals.length > 2 ? "several others are" : `${listNames(result.rivals)} ${result.rivals.length > 1 ? "are" : "is"}`;
    strongest.append(` The lead of ${skillById.get(result.main)!.name} is small: ${close} about as strong.`);
  }
  if (isSure(result.main)) return [strongest];
  const canSettle = followUps(answers).some((s) => result.main! in s.links);
  const doubt = `Your main skill, ${skillById.get(result.main)!.name}, is still uncertain, because your answers about it disagree or say little.`;
  return [strongest, h("p", { class: "doubt" }, doubt + (canSettle ? " The loose ends can settle it." : ""))];
}

function archetypeCard(result: Result): HTMLElement {
  const a = result.archetype;
  const again = h("button", { title: KEEPS }, "New take");
  again.onclick = restart;
  const text = h("div", { class: "archetype-text" },
    h("p", { class: "muted" }, "Your archetype"),
    h("h1", { class: "plate" }, a.name),
    ...(result.main || a.id !== "custom" ? [h("p", { class: "blurb" }, a.blurb)] : []),
    ...mainSkillNote(result),
    h("p", { class: "muted" }, `Certainty ${percent(overallCertainty(answers))}: how much your answers tell about each skill, and how well they agree. It is not a score.`),
    h("div", { class: "row" }, quizButton(), copyButton(encode(answers)), again),
  );
  const card = h("section", { class: "archetype" },
    pictureLink(a.source, h("img", { src: `img/archetypes/${a.id}.webp`, alt: "" })), text);
  if (result.main) {
    const main = skillById.get(result.main)!;
    card.append(h("div", { class: "lead" }, h("p", { class: "muted" }, "Main skill"), h("div", { class: "crowned" }, portrait(main), crown(main)), h("b", {}, `${main.name} ${result.skills[main.id]}`), h("p", { class: "muted" }, `Likely ${rangeText(result, main.id)}`)));
  }
  return card;
}

function sheet(result?: Result): HTMLElement {
  selected ??= result?.main ?? SKILLS[0].id;
  const skill = skillById.get(selected)!;
  const tiles = grid(result);
  const panel = detail(skill, result);
  if (!narrow.matches) return h("div", { class: "sheet" }, tiles, panel);
  // On small screens the details open below the row of the chosen tile.
  const columns = phone.matches ? 3 : 6;
  const place = SKILLS.filter((s) => s.attribute === skill.attribute).indexOf(skill);
  let last = tiles.querySelector(`[data-skill="${skill.id}"]`)!;
  for (let i = place % columns; i < columns - 1; i++) last = last.nextElementSibling!;
  last.after(panel);
  return h("div", { class: "sheet" }, tiles);
}

// Leads back to the questions, from the result or the home page.
function quizButton(): HTMLElement {
  const button = h("button", {}, suggestion() ? (CONFIRMATION.some((q) => fillOf(q) !== "full") && isReady(answers) ? "Confirm result" : "Improve certainty") : "Change answers");
  button.onclick = () => go("quiz");
  return button;
}

// Three portraits per attribute, one attribute per column.
const FACES = [0, 1, 2].flatMap((i) => ATTRIBUTES.map((a) => SKILLS.filter((s) => s.attribute === a.id)[2 * i]));

const CODE = "https://github.com/vaclavblazej/who-are-you-detective";

function renderHome(): Node[] {
  const started = Object.keys(answers).length > 0;
  const ready = isReady(answers);
  const start = h("button", { class: "primary" }, ready ? "See my result" : started ? "Continue" : "Start the questionnaire");
  start.onclick = () => go(ready ? "skills" : "quiz");
  const children: Node[] = [
    h("h1", { class: "plate" }, "Who are you, detective?"),
    h("p", { class: "muted" }, "An unofficial Disco Elysium skill quiz"),
    h("p", {}, "Which voices in your head are the loudest? This quiz turns your answers into a character from the game Disco Elysium: four attributes, 24 skills and an archetype. You don't need to know the game."),
    h("p", {}, `${QUESTIONS.length} situations, ${QUESTIONS[0].options.length} statements each. Imagine yourself in the situation and rate from 1 to ${SCALE.length} how well each statement fits you:`),
    h("ol", { class: "legend" }, ...SCALE.map((label, i) => h("li", {}, h("b", {}, String(i + 1)), label))),
    h("p", {}, "There are no right answers. Your ratings are compared with each other, so use the whole scale: if you rate everything high, no skill stands out."),
    h("p", {}, "Then you get your result. If you like, you can confirm it with three more situations, and settle what is still unclear. You can pause at any time."),
    h("p", {}, "It is free and ", h("a", { href: CODE, target: "_blank", rel: "noreferrer" }, "open source"), ", with no ads, no account, no tracking and no bullshit. All data stays in your browser, and your answers leave it only if you share a link yourself. This is for fun, not science: an AI (Claude) wrote the statements and chose which skills they count for. The result tells you how sure it is, and why."),
    start,
  ];
  if (ready) children.push(quizButton());
  if (started) {
    const reset = h("button", { title: KEEPS }, "New take");
    reset.onclick = restart;
    children.push(reset);
  }
  return [
    h("section", { class: "home" }, h("div", { class: "home-text" }, ...children), h("div", { class: "faces" }, ...FACES.map(portrait))),
    ...takesSection(),
  ];
}

function renderSkills(): Node[] {
  if (isReady(answers)) {
    const result = computeResult(answers);
    return [archetypeCard(result), sheet(result)];
  }
  const start = h("button", { class: "primary" }, Object.keys(answers).length ? "Continue" : "Start the questionnaire");
  start.onclick = () => go("quiz");
  return [
    h("h1", { class: "plate" }, "Skills"),
    h("div", { class: "row intro" }, h("p", {}, "These are the 24 skills. Rate all the situations to see how strong each one is in you."), start),
    sheet(),
  ];
}

type Fill = "full" | "partial" | "empty";

const FILL_LABELS: Record<Fill, string> = { full: "filled", partial: "partly filled", empty: "not filled" };

function fillOf(q: Question): Fill {
  const rated = q.options.filter((o) => o.id in answers).length;
  return rated === 0 ? "empty" : rated < q.options.length ? "partial" : "full";
}

// The next unfinished situation, then the confirmation, then the loose ends.
function suggestion(): Question | undefined {
  const all = situations();
  const start = view === "quiz" ? all.indexOf(current) + 1 : 0;
  const open = [...all.slice(start), ...all.slice(0, start)].find((q) => fillOf(q) !== "full" && (view !== "quiz" || q !== current));
  if (open) return open;
  if (!isReady(answers)) return undefined;
  if (view === "quiz" && isLooseEnds(current) && fillOf(current) !== "full") return undefined;
  return followUps(answers).length ? looseEnds() : undefined;
}

// With nothing left to fill, Next still steps through the situations.
const nextQuestion = (): Question | undefined =>
  suggestion() ?? (isLooseEnds(current) ? undefined : situations()[situations().indexOf(current) + 1]);

function visit(q: Question, canReturn = view === "quiz"): void {
  if (view === "quiz" && q === current) return;
  hasPrevious = canReturn;
  current = q;
  notice = "";
  view = "quiz";
  arrive();
}

function renderQuiz(): Node[] {
  const q = current;
  const previous = situations()[situations().indexOf(q) - 1];
  const back = h("button", { disabled: !hasPrevious && !previous }, "Back");
  back.onclick = () => {
    if (hasPrevious) history.back();
    else visit(previous, false);
  };
  const next = h("button", { id: "next" });
  next.onclick = () => visit(nextQuestion()!);
  const finish = h("button", { id: "finish", title: "Needs all situations" }, "See result");
  finish.onclick = () => go("skills");

  return [h("section", { class: "quiz" },
    h("h1", { class: "plate" }, q.title),
    h("p", { id: "position" }),
    ...(isConfirmation(q) ? [h("p", { class: "muted" }, "This part is optional. It checks your result with new situations. You can skip it at any time.")] : []),
    h("p", { class: "question" }, q.text),
    ...(insight ? [insightIntro()] : []),
    h("div", { class: "scale-row" },
      h("span", { class: "muted" }, "Choose a rating again to clear it.", h("span", { class: "keys" }, " Keys 1 to 5 work too.")),
      h("div", { class: "scale-head" }, ...[SCALE[0], SCALE[SCALE.length - 1]].map((x) => h("span", {}, x))),
    ),
    ...q.options.map((o) => ratingRow(o)),
    h("div", { class: "row" }, back, next, finish),
  )];
}

// Refreshes what depends on the ratings, without redrawing the rows.
function updateQuiz(): void {
  const useful = suggestion();
  const next = document.getElementById("next") as HTMLButtonElement;
  const finish = document.getElementById("finish") as HTMLButtonElement;
  const following = nextQuestion();
  const rated = current.options.filter((o) => o.id in answers).length;
  const place = isLooseEnds(current) ? "" :
    isConfirmation(current) ? `Confirmation ${CONFIRMATION.indexOf(current) + 1} of ${CONFIRMATION.length} · ` :
    `Situation ${QUESTIONS.indexOf(current) + 1} of ${QUESTIONS.length} · `;
  document.getElementById("position")!.textContent = `${place}${rated} of ${current.options.length} rated`;
  next.textContent = !following ? "Next" : isLooseEnds(following) && isLooseEnds(current) ? "More loose ends" :
    isConfirmation(following) && !isConfirmation(current) ? "Confirm with 3 more situations" : `Next: ${following.title}`;
  next.disabled = !following;
  finish.disabled = !isReady(answers);
  finish.textContent = isConfirmation(current) && fillOf(current) !== "full" ? "Skip to result" : "See result";
  next.classList.toggle("primary", !!useful);
  finish.classList.toggle("primary", !useful);
  updateInsight();
}

function insightIntro(): HTMLElement {
  return h("div", { class: "insight" },
    h("p", {}, "Every answer is a hint about several skills. ▲ means that agreeing speaks for the skill, ▼ that it speaks against it. Two marks mean a strong effect, one a small effect. If a statement needs all its skills, the weakest one counts most. Ratings below your own average turn this around."),
    h("p", { id: "average" }, averageText()),
  );
}

function averageText(): string {
  if (!Object.keys(answers).length) return "You have no average yet.";
  return `Your average so far: ${(averageRating(answers) + 1).toFixed(1)}`;
}

function updateInsight(): void {
  if (insight) document.getElementById("average")!.textContent = averageText();
}

function skillTags(s: Statement): HTMLElement {
  const tags = Object.entries(s.links).map(([id, link]) => {
    const skill = skillById.get(id)!;
    const tag = h("b", { title: skill.blurb }, `${(link > 0 ? "▲" : "▼").repeat(Math.abs(link) >= STRONG_LINK ? 2 : 1)} ${skill.name}`);
    tag.style.setProperty("--attr", attributeById.get(skill.attribute)!.color);
    return tag;
  });
  return h("small", { class: "tests" }, ...tags, ...(s.needsAll ? ["needs all of these"] : []));
}

function rate(id: string, value: number | undefined): void {
  if (value === undefined) delete answers[id];
  else answers[id] = value;
  save();
  if (isReady(answers) && !isUnlocked()) localStorage.setItem(INSIGHT_KEY, "off");
  renderNav();
  updateQuiz();
}

function ratingRow(s: Statement): HTMLElement {
  const scale = h("div", { class: "scale" });
  SCALE.forEach((label, value) => {
    const isChosen = () => answers[s.id] === value;
    const input = h("input", { type: "radio", name: s.id, value: String(value), checked: isChosen(), ariaLabel: label });
    input.onclick = () => {
      const clear = isChosen();
      if (clear) input.checked = false;
      rate(s.id, clear ? undefined : value);
    };
    scale.append(h("label", { title: label }, input, h("span", {}, String(value + 1))));
  });
  return h("fieldset", { class: "rating" }, h("legend", {}, s.text, ...(insight ? [skillTags(s)] : [])), scale);
}

function viewButton(v: View, label: string): HTMLElement {
  const button = h("button", {}, label);
  if (view === v) button.setAttribute("aria-current", "page");
  button.onclick = () => go(v);
  return button;
}

function stepButtons(): HTMLElement {
  const steps = h("div", { class: "steps", role: "group", ariaLabel: "Questions" });
  situations().forEach((q, i) => {
    const fill = fillOf(q);
    const label = `${q.title}, ${FILL_LABELS[fill]}${isConfirmation(q) ? ", optional" : ""}`;
    const step = h("button", { class: fill + (isConfirmation(q) ? " optional" : ""), title: label, ariaLabel: `${i + 1}: ${label}` }, String(i + 1));
    if (view === "quiz" && q === current) step.setAttribute("aria-current", "step");
    step.onclick = () => visit(q);
    steps.append(step);
  });
  const onLooseEnds = view === "quiz" && isLooseEnds(current);
  const ends = onLooseEnds ? current : looseEnds();
  const available = isReady(answers) && ends.options.length > 0;
  const label = available ? `${ends.title}, ${FILL_LABELS[fillOf(ends)]}` : `${ends.title}: ${isReady(answers) ? "nothing is unclear" : "fill all situations first"}`;
  const step = h("button", { class: available ? fillOf(ends) : "", disabled: !available && !onLooseEnds, title: label, ariaLabel: label }, "?");
  if (onLooseEnds) step.setAttribute("aria-current", "step");
  step.onclick = () => {
    if (!onLooseEnds) visit(looseEnds());
  };
  steps.append(step);
  return steps;
}

function renderNav(): void {
  const value = percent(overallCertainty(answers));
  const fill = h("div", { class: "progress-fill" });
  fill.style.width = value;
  const right = h("div", { class: "nav-side" }, viewButton("skills", "Skills"));
  right.append(insightToggle());
  nav.replaceChildren(
    h("div", { class: "nav-side" },
      h("span", { class: "certainty", title: "How well your ratings pin down each skill" }, `Certainty ${value}`),
      viewButton("home", "Home")),
    stepButtons(),
    right,
    h("div", { class: "progress" }, fill),
  );
}

function insightToggle(): HTMLElement {
  const isOpen = isUnlocked();
  const title = isOpen ? "Show what each statement tests and how it changes your result" : "Finish the quiz once to unlock this";
  const label = isOpen ? (insight ? "on" : "off") : "locked";
  const toggle = h("button", { id: "insight", title, disabled: !isOpen, ariaPressed: String(insight) }, `Insight: ${label}`);
  toggle.onclick = () => {
    insight = !insight;
    localStorage.setItem(INSIGHT_KEY, insight ? "on" : "off");
    render();
    document.getElementById("insight")?.focus();
  };
  return toggle;
}

function render(): void {
  renderNav();
  const nodes =
    view === "home" ? renderHome() :
    view === "skills" ? renderSkills() :
    renderQuiz();
  app.replaceChildren(...(notice ? [h("p", { class: "notice", role: "status" }, notice)] : []), ...nodes);
  if (view === "quiz") updateQuiz();
}

let usesPointer = false; // a mouse click leaves the focus on a row that is done
document.addEventListener("keydown", (e) => {
  if (view !== "quiz" || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement) && fillOf(current) === "full") {
    document.querySelector<HTMLElement>(".row .primary")?.click();
    return;
  }
  if (!/^[1-5]$/.test(e.key)) {
    usesPointer = false;
    return;
  }
  // 1 to 5 rates the statement chosen by keyboard, or else the first one without a rating.
  const focused = usesPointer ? undefined : current.options.find((o) => o.id === (e.target as HTMLInputElement).name);
  const target = focused ?? current.options.find((o) => !(o.id in answers));
  if (!target) return;
  const value = Number(e.key) - 1;
  const inputOf = (s: Statement, v: number) => document.querySelector<HTMLInputElement>(`input[name="${s.id}"][value="${v}"]`)!;
  if (answers[target.id] !== value) inputOf(target, value).click();
  if (!focused) return;
  // Go on to the next statement without a rating.
  const following = current.options.slice(current.options.indexOf(target) + 1).find((o) => !(o.id in answers));
  (following ? inputOf(following, 0) : inputOf(target, value)).focus();
});

addEventListener("pointerdown", () => (usesPointer = true));

addEventListener("hashchange", openLink);
addEventListener("popstate", (e) => {
  if (restore(e.state as Place | null)) focusTitle();
});
for (const query of [narrow, phone]) {
  query.addEventListener("change", () => {
    if (view === "skills") render();
  });
}

// Continue where the person left off.
if (!openLink() && !restore(history.state as Place | null)) {
  go(!Object.keys(answers).length ? "home" : !isReady(answers) ? "quiz" : "skills", "", true);
}
