import { ATTRIBUTES, SKILLS, attributeById, fullImageUrl, imageUrl, skillById, type Skill } from "./skills.js";
import { QUESTIONS, type Question } from "./questions.js";
import {
  accuracy, attributePush, baseline, computeResult, isReady, mostUseful, reasons, SCALE, skillAccuracy, skillAverages,
  type Answers, type Result,
} from "./scoring.js";
import { decode, decodeLink, encode, isTakeLink, takeLink, VERSION } from "./share.js";

type View = "home" | "skills" | "quiz";

const STORAGE_KEY = `disco-questionnaire:ratings-v${VERSION}`;
const TAKES_KEY = `disco-questionnaire:takes-v${VERSION}`;
const INSIGHT_KEY = "disco-questionnaire:insight"; // "on" or "off"; missing while locked
const app = document.getElementById("app")!;
const nav = document.getElementById("nav")!;

let view: View = "home";
let answers: Answers = load(); // may hold partly filled questions
let current = QUESTIONS[0];
let visited: Question[] = [];
let selected: string | null = null;
let notice = "";
// Opening the page with ?insight unlocks insight early.
if (new URLSearchParams(location.search).has("insight")) localStorage.setItem(INSIGHT_KEY, "on");
let insight = localStorage.getItem(INSIGHT_KEY) === "on";

function load(): Answers {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Answers;
    // Keep only ratings of statements that still exist.
    const kept: Answers = {};
    for (const q of QUESTIONS) {
      const ratings = saved[q.id] ?? {};
      const known = q.options.filter((o) => o.skill in ratings).map((o) => [o.skill, ratings[o.skill]]);
      if (known.length) kept[q.id] = Object.fromEntries(known);
    }
    return kept;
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

function go(v: View, message = ""): void {
  notice = message;
  if (v === "quiz") {
    current = mostUseful(QUESTIONS, answers) ?? QUESTIONS[0];
    visited = [];
  }
  view = v;
  selected = null;
  render();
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
  go("quiz");
}

function openTake(next: Answers, message = ""): void {
  switchTo(next);
  go(isReady(next) ? "skills" : "quiz", message);
  scrollTo(0, 0);
}

// Opens the take in the address, if there is one.
function openLink(): boolean {
  if (!isTakeLink(location.hash)) return false;
  const next = decodeLink(location.hash);
  history.replaceState(null, "", location.pathname + location.search);
  if (!next) {
    go("home", "This link is damaged or made for another version of the questionnaire. Your own answers have not changed.");
    return true;
  }
  const replaces = Object.keys(answers).length > 0 && encode(answers) !== encode(next);
  openTake(next, "Opened from a link." + (replaces ? " Your previous answers are under Saved takes on the home page." : ""));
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
      prompt("Copy this link:", link);
    }
  };
  return button;
}

function takeRow(take: Answers, label: string, buttons: HTMLElement[], remove: () => void): HTMLElement {
  const result = isReady(take) ? computeResult(take) : undefined;
  const title = result ? `${result.archetype.name}, ${skillById.get(result.main)!.name}` : "Unfinished";
  const removeButton = h("button", {}, "Remove");
  removeButton.onclick = () => {
    if (!confirm(`Remove this take (${title})? This cannot be undone.`)) return;
    remove();
    render();
  };
  return h("li", {},
    h("div", {}, h("b", {}, title), h("small", {}, `${label} · accuracy ${percent(accuracy(take))}`)),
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

function tile(s: Skill, result?: Result): HTMLElement {
  const isSelected = selected === s.id;
  const btn = h("button", { class: "tile" + (isSelected ? " selected" : "") }, portrait(s));
  const label = h("span", { class: "tile-label" }, h("span", { class: "tile-name" }, s.name.replace("Electro", "Electro\u00ad").replace("Conceptual", "Conceptual\u00ad")));
  if (result) {
    if (result.main === s.id) {
      btn.classList.add("main");
      btn.append(h("span", { class: "badge" }, "Main skill"));
    }
    label.append(h("span", { class: "tile-value" }, String(result.skills[s.id])));
  }
  btn.append(label);
  btn.style.setProperty("--attr", attributeById.get(s.attribute)!.color);
  btn.ariaPressed = String(isSelected);
  btn.dataset.skill = s.id;
  btn.onclick = () => {
    selected = s.id;
    render();
    document.querySelector<HTMLElement>(`[data-skill="${s.id}"]`)?.focus({ preventScroll: true });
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
        h("div", {}, h("div", {}, `${attr.name} base: +${base}`), h("div", {}, `Bonus from answers: +${total - base}`)),
        h("div", { class: "total" }, "Total", h("b", {}, String(total))),
      ),
    );
    const list = h("ul", { class: "reasons" });
    for (const x of reasons(QUESTIONS, answers, s.id, insight ? Infinity : undefined)) {
      list.append(
        h(
          "li",
          {},
          h("b", { title: SCALE[x.rating] }, String(x.rating + 1)),
          h("div", {}, x.statement, h("small", {}, x.question),
            ...(insight ? [h("small", { class: "push" }, `${attr.name} ${signed(attributePush(answers, s.id, x.rating))}`)] : [])),
        ),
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

const percent = (x: number): string => `${Math.round(x * 100)}%`;
const signed = (x: number): string => (x < 0 ? "−" : "+") + Math.abs(x).toFixed(2);

function calculation(s: Skill, result: Result): HTMLElement {
  const attr = attributeById.get(s.attribute)!;
  const row = SKILLS.filter((x) => x.attribute === s.attribute);
  const lowest = row.reduce((a, b) => (result.averages[b.id] < result.averages[a.id] ? b : a));
  const rating = (x: number) => (x + 1).toFixed(1);
  const bonus = lowest.id === s.id
    ? `${s.name} has your lowest average rating in ${attr.name} (${rating(result.averages[s.id])}), so it gets no bonus.`
    : `Your average for ${s.name} is ${rating(result.averages[s.id])}. Your lowest in ${attr.name} is ${lowest.name}, ${rating(result.averages[lowest.id])}. The rounded difference is the bonus.`;
  return h("div", { class: "insight" },
    h("p", {}, `${attr.name} starts at 3. Your ratings for its ${row.length} skills move it to ${result.ideal[s.attribute].toFixed(1)}. Fitting all attributes into 12 points, from 1 to 6 each, makes it ${result.attributes[s.attribute]}.`),
    h("p", {}, bonus),
    h("p", {}, `Accuracy for ${s.name}: ${percent(skillAccuracy(answers, s.id))}. More ratings that agree with each other raise it.`),
  );
}

function archetypeCard(result: Result): HTMLElement {
  const a = result.archetype;
  const stats = h("div", { class: "stats" });
  for (const attr of ATTRIBUTES) {
    const yours = result.attributes[attr.id];
    const min = a.minimum?.[attr.id];
    stats.append(
      h(
        "div",
        { class: min !== undefined && yours < min ? "short" : "" },
        h("b", {}, String(yours)),
        h("span", {}, attr.name),
        ...(min === undefined ? [] : [h("small", {}, `min ${min}`)]),
      ),
    );
  }
  return h(
    "section",
    { class: "archetype" },
    pictureLink(a.source, h("img", { src: `img/archetypes/${a.id}.webp`, alt: "" })),
    h("div", {}, h("p", { class: "muted" }, "Your archetype"), h("h3", {}, a.name), h("p", {}, a.blurb), stats),
  );
}

function sheet(result?: Result): HTMLElement {
  selected ??= result?.main ?? SKILLS[0].id;
  return h("div", { class: "sheet" }, grid(result), detail(skillById.get(selected)!, result));
}

const KEEPS = "Your current answers stay under Saved takes on the home page";

// Leads back to the questions, from the result or the home page.
function quizButton(): HTMLElement {
  const button = h("button", {}, mostUseful(QUESTIONS, answers) ? "Improve accuracy" : "Change answers");
  button.onclick = () => go("quiz");
  return button;
}

function renderHome(): Node[] {
  const started = Object.keys(answers).length > 0;
  const ready = isReady(answers);
  const start = h("button", { class: "primary" }, ready ? "See my result" : started ? "Continue" : "Start the questionnaire");
  start.onclick = () => go(ready ? "skills" : "quiz");
  const children: Node[] = [
    h("h1", { class: "plate" }, "Who are you, detective?"),
    h("p", {}, `${QUESTIONS.length} situations, ${QUESTIONS[0].options.length} statements each. Imagine yourself in the situation and rate how well each statement fits you.`),
    h("p", {}, "You get a result once every skill has a rating, which takes two situations. Each further situation makes it more accurate. You can pause at any time."),
    start,
  ];
  if (ready) children.push(quizButton());
  if (started) {
    const reset = h("button", { title: KEEPS }, "New take");
    reset.onclick = restart;
    children.push(reset);
  }
  return [h("section", { class: "home" }, ...children), ...takesSection()];
}

function renderSkills(): Node[] {
  if (!isReady(answers)) return [h("h2", { class: "plate" }, "Skills"), sheet()];
  const result = computeResult(answers);
  const again = h("button", { title: KEEPS }, "New take");
  again.onclick = restart;
  return [
    h("h2", { class: "plate" }, "Your stats"),
    archetypeCard(result),
    sheet(result),
    h("div", { class: "row" }, quizButton(), copyButton(encode(answers)), again),
  ];
}

type Fill = "full" | "partial" | "empty";

const FILL_LABELS: Record<Fill, string> = { full: "filled", partial: "partly filled", empty: "not filled" };

function fillOf(q: Question): Fill {
  const rated = Object.keys(answers[q.id] ?? {}).length;
  return rated === 0 ? "empty" : rated < q.options.length ? "partial" : "full";
}

// Treats the open situation as filled, so the suggestion is what helps after it.
function suggestion(): Question | undefined {
  if (view !== "quiz") return mostUseful(QUESTIONS, answers);
  const averages = skillAverages(answers);
  const expected = Object.fromEntries(current.options.map((o) => [o.skill, averages[o.skill]]));
  return mostUseful(QUESTIONS, { ...answers, [current.id]: { ...expected, ...answers[current.id] } });
}

function show(q: Question): void {
  current = q;
  notice = "";
  view = "quiz";
  render();
  scrollTo(0, 0);
}

function visit(q: Question): void {
  if (view === "quiz" && q !== current) visited.push(current);
  show(q);
}

function renderQuiz(): Node[] {
  const q = current;
  const back = h("button", { disabled: visited.length === 0 }, "Back");
  back.onclick = () => show(visited.pop()!);
  const next = h("button", { id: "next" });
  next.onclick = () => visit(suggestion()!);
  const finish = h("button", { id: "finish", title: "Needs at least one rating of every skill" }, "See result");
  finish.onclick = () => go("skills");

  return [h("section", { class: "quiz" },
    h("h2", { class: "plate" }, q.title),
    h("p", { class: "question" }, q.text),
    ...(insight ? [insightIntro()] : []),
    h("div", { class: "scale-row" },
      h("span", { class: "muted" }, "Click a rating again to clear it."),
      h("div", { class: "scale-head" }, h("span", {}, SCALE[0]), h("span", {}, SCALE[SCALE.length - 1])),
    ),
    ...q.options.map((o) => ratingRow(o.skill, o.text)),
    h("div", { class: "row" }, back, next, finish),
  )];
}

// Refreshes what depends on the ratings, without redrawing the rows.
function updateQuiz(): void {
  const useful = suggestion();
  const next = document.getElementById("next") as HTMLButtonElement;
  const finish = document.getElementById("finish") as HTMLButtonElement;
  next.textContent = useful ? `Next: ${useful.title}` : "Next";
  next.disabled = !useful;
  finish.disabled = !isReady(answers);
  next.classList.toggle("primary", !!useful);
  finish.classList.toggle("primary", !useful);
  updateInsight();
}

function insightIntro(): HTMLElement {
  return h("div", { class: "insight" },
    h("p", {}, "Each statement tests one skill. A rating above your own average raises that skill and its attribute. A rating below it lowers them."),
    h("p", { id: "average" }, averageText()),
  );
}

function averageText(): string {
  if (!Object.keys(answers).length) return "You have no average yet.";
  return `Your average so far: ${(baseline(answers).mean + 1).toFixed(1)}`;
}

function effectText(skill: string): string {
  const s = skillById.get(skill)!;
  const rating = answers[current.id]?.[skill];
  if (rating === undefined) {
    const count = QUESTIONS.filter((q) => q.options.some((o) => o.skill === skill)).length;
    return `1 of ${count} statements for this skill`;
  }
  const names = `${s.name} and ${attributeById.get(s.attribute)!.name}`;
  const difference = rating - baseline(answers).mean;
  if (Math.abs(difference) < 0.25) return "Close to your average: little effect";
  return difference > 0 ? `▲ Raises ${names}` : `▼ Lowers ${names}`;
}

// Every rating moves the average, so all rows can change.
function updateInsight(): void {
  if (!insight) return;
  document.getElementById("average")!.textContent = averageText();
  for (const el of document.querySelectorAll<HTMLElement>("[data-effect]")) el.textContent = effectText(el.dataset.effect!);
}

function skillTag(skill: string): HTMLElement {
  const s = skillById.get(skill)!;
  const attr = attributeById.get(s.attribute)!;
  const effect = h("span", {}, effectText(skill));
  effect.dataset.effect = skill;
  const tag = h("small", { class: "tests" }, h("b", { title: s.blurb }, `${s.name} · ${attr.name}`), effect);
  tag.style.setProperty("--attr", attr.color);
  return tag;
}

function rate(skill: string, value: number | undefined): void {
  const ratings = { ...answers[current.id] };
  if (value === undefined) delete ratings[skill];
  else ratings[skill] = value;
  if (Object.keys(ratings).length) answers[current.id] = ratings;
  else delete answers[current.id];
  save();
  const finished = QUESTIONS.every((q) => fillOf(q) === "full");
  if (finished && localStorage.getItem(INSIGHT_KEY) === null) localStorage.setItem(INSIGHT_KEY, "off");
  renderNav();
  updateQuiz();
}

function ratingRow(skill: string, text: string): HTMLElement {
  const scale = h("div", { class: "scale" });
  SCALE.forEach((label, value) => {
    const isChosen = () => answers[current.id]?.[skill] === value;
    const input = h("input", { type: "radio", name: skill, value: String(value), checked: isChosen(), ariaLabel: label });
    input.onclick = () => {
      const clear = isChosen();
      if (clear) input.checked = false;
      rate(skill, clear ? undefined : value);
    };
    scale.append(h("label", { title: label }, input, h("span", {}, String(value + 1))));
  });
  return h("fieldset", { class: "rating" }, h("legend", {}, text, ...(insight ? [skillTag(skill)] : [])), scale);
}

function viewButton(v: View, label: string): HTMLElement {
  const button = h("button", { class: view === v ? "active" : "" }, label);
  button.onclick = () => go(v);
  return button;
}

function stepButtons(): HTMLElement {
  const steps = h("div", { class: "steps", role: "group", ariaLabel: "Questions" });
  const useful = suggestion();
  QUESTIONS.forEach((q, i) => {
    const fill = fillOf(q);
    const label = `${q.title}, ${FILL_LABELS[fill]}${q === useful ? ", most useful next" : ""}`;
    const step = h("button", { class: fill + (q === useful ? " useful" : ""), title: label, ariaLabel: `${i + 1}: ${label}` }, String(i + 1));
    if (view === "quiz" && q === current) step.setAttribute("aria-current", "step");
    step.onclick = () => {
      visit(q);
      document.querySelector<HTMLElement>(".steps [aria-current]")?.focus({ preventScroll: true });
    };
    steps.append(step);
  });
  return steps;
}

function renderNav(): void {
  const value = percent(accuracy(answers));
  const fill = h("div", { class: "progress-fill" });
  fill.style.width = value;
  const right = h("div", { class: "nav-side" }, viewButton("skills", "Skills"));
  if (localStorage.getItem(INSIGHT_KEY) !== null) right.append(insightToggle());
  nav.replaceChildren(
    h("div", { class: "nav-side" },
      h("span", { class: "accuracy", title: "How well your ratings pin down each skill" }, `Accuracy ${value}`),
      viewButton("home", "Home")),
    stepButtons(),
    right,
    h("div", { class: "progress" }, fill),
  );
}

function insightToggle(): HTMLElement {
  const toggle =h("button", { id: "insight", title: "Show what each statement tests and how it changes your result", ariaPressed: String(insight) },
    `Insight: ${insight ? "on" : "off"}`);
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

document.addEventListener("keydown", (e) => {
  if (view !== "quiz" || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement) && fillOf(current) === "full") {
    document.querySelector<HTMLElement>(".row .primary")?.click();
    return;
  }
  // 1 to 5 rates the first statement without a rating.
  const open = current.options.find((o) => !(o.skill in (answers[current.id] ?? {})));
  if (open && /^[1-5]$/.test(e.key)) {
    document.querySelector<HTMLInputElement>(`input[name="${open.skill}"][value="${Number(e.key) - 1}"]`)?.click();
  }
});

addEventListener("hashchange", openLink);

// Continue where the person left off.
if (!openLink()) go(!Object.keys(answers).length ? "home" : mostUseful(QUESTIONS, answers) ? "quiz" : "skills");
