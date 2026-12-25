// How a high rating moves each skill: 1 is a strong sign for it, a negative number a sign against it.
export type Links = Record<string, number>;

// From here on a link counts as strong, below it as small.
export const STRONG_LINK = 0.5;

export interface Statement {
  id: string;
  text: string;
  links: Links; // a follow-up lists its main skill first
}

export interface Question {
  id: string;
  title: string;
  text: string;
  options: Statement[];
}

const statements = (id: string, list: [string, Links][]): Statement[] =>
  list.map(([text, links], i) => ({ id: `${id}.${i}`, text, links }));

const q = (id: string, title: string, text: string, list: [string, Links][]): Question => ({
  id,
  title,
  text,
  options: statements(id, list),
});

// Statements describe plain behaviour, and none of them gives away a single skill.
// Insight shows the links once the quiz is done.
export const QUESTIONS: Question[] = [
  q("dinner", "Heated dinner",
    "You are eating with a group of friends, and the talk turns to politics. One friend keeps repeating a claim that you are sure is false. Voices get louder, and somebody makes a harsh remark about you.", [
    ["I ask my friend to explain why they believe it.",
      { logic: 0.6, empathy: 0.6, "half-light": -0.3 }],
    ["I pour everyone more wine to calm things down.",
      { suggestion: 0.6, electrochemistry: 0.5, "esprit-de-corps": 0.4 }],
    ["I repeat the claim in my own words to make it sound silly.",
      { rhetoric: 0.7, drama: 0.5, empathy: -0.2 }],
    ["I snap back at the harsh remark before the person has finished.",
      { "reaction-speed": 0.7, "half-light": 0.6, composure: -0.5 }],
    ["I notice who at the table has gone quiet.",
      { perception: 0.7, empathy: 0.5 }],
    ["I let the topic go, even though I know that I'm right.",
      { volition: 0.7, "esprit-de-corps": 0.4, rhetoric: -0.5 }],
    ["I check the claim on my phone and read the facts out loud to everyone.",
      { encyclopedia: 0.7, rhetoric: 0.4, logic: 0.2 }],
    ["Nobody can see whether the harsh remark bothers me.",
      { composure: 0.7, drama: 0.4 }],
  ]),
  q("moving-day", "Moving day",
    "A friend has bought an old house that stood empty for years. You and a few others spend the whole day helping them move in. There are heavy boxes, a large sofa, a narrow staircase and a lock that won't open.", [
    ["Before I carry anything, I walk through the empty house and look around.",
      { "visual-calculus": 0.5, shivers: 0.5, conceptualization: 0.5 }],
    ["I carry the harder end of the sofa, walking backwards up the stairs.",
      { "physical-instrument": 0.5, "hand-eye-coordination": 0.5, "pain-threshold": 0.3 }],
    ["I keep the others going with bad jokes and the promise of pizza.",
      { suggestion: 0.6, "esprit-de-corps": 0.5, electrochemistry: 0.3 }],
    ["I skip the lunch break and keep carrying.",
      { endurance: 0.7, volition: 0.4, electrochemistry: -0.4 }],
    ["When I find an old key behind a cupboard, I wonder what it once opened.",
      { "inland-empire": 0.6, encyclopedia: 0.4 }],
    ["I plan the move: which things go in first, and who carries what.",
      { "visual-calculus": 0.6, authority: 0.6 }],
    ["I work on the stuck lock until it opens, even if it takes an hour.",
      { interfacing: 0.7, volition: 0.4, endurance: 0.2 }],
    ["I carry two boxes at once, so that I don't have to walk twice.",
      { "physical-instrument": 0.7, "hand-eye-coordination": 0.4 }],
  ]),
  q("party", "Party of strangers",
    "You are invited to a big party in a flat you have never visited. The one person you know is late, so you walk in alone. The music is loud, the rooms are full, and nobody has noticed you yet.", [
    ["I stand by the wall and watch people for a while.",
      { perception: 0.6, "half-light": 0.5, electrochemistry: -0.3 }],
    ["I look through the host's books and records.",
      { conceptualization: 0.6, encyclopedia: 0.5 }],
    ["I walk in as if I had been here many times.",
      { "savoir-faire": 0.6, composure: 0.6 }],
    ["I sit down next to somebody else who is alone.",
      { empathy: 0.6, "esprit-de-corps": 0.5 }],
    ["I'm on the dance floor before I know anyone's name.",
      { electrochemistry: 0.6, "savoir-faire": 0.5, "physical-instrument": 0.2, "half-light": -0.3 }],
    ["When people ask about my job, I tell each of them a different story.",
      { drama: 0.7, "reaction-speed": 0.4, "inland-empire": 0.2 }],
    ["I sense the mood of the party before I talk to anyone.",
      { shivers: 0.6, "inland-empire": 0.5 }],
    ["When the corkscrew breaks, I still get the wine open.",
      { interfacing: 0.6, "physical-instrument": 0.4, "hand-eye-coordination": 0.3 }],
  ]),
  q("crash", "Car crash",
    "You are waiting to cross a street when two cars crash right in front of you. There is broken glass and smoke. One driver is stuck behind a jammed door. No help has arrived yet, and people around you just stare.", [
    ["First I think about what else could go wrong, like a fire or another crash.",
      { logic: 0.5, "half-light": 0.5, encyclopedia: 0.4 }],
    ["I stay with the trapped driver and keep talking to them.",
      { empathy: 0.5, suggestion: 0.5, composure: 0.3 }],
    ["I run to the car without thinking.",
      { "reaction-speed": 0.7, "physical-instrument": 0.4, logic: -0.4 }],
    ["I look for another way to get the driver out, like a different door or a window.",
      { interfacing: 0.6, logic: 0.5, "physical-instrument": -0.4 }],
    ["Afterwards I can tell the police exactly how the crash happened.",
      { "visual-calculus": 0.7, perception: 0.5 }],
    ["I cut myself on the glass while helping, and I don't notice until later.",
      { "pain-threshold": 0.7, endurance: 0.4, perception: -0.4 }],
    ["I give the people around me jobs: you call an ambulance, you stop the traffic.",
      { authority: 0.7, drama: 0.2, volition: 0.3 }],
    ["I stay calm the whole time.",
      { volition: 0.5, composure: 0.6 }],
  ]),
  q("odd-story", "A story that doesn't add up",
    "Late in the evening, somebody you barely know rings at your door. They say they were robbed and need money for a ticket home. The story is long, and parts of it don't fit together. They seem upset and won't leave.", [
    ["I let them finish, and then I ask about a detail from the beginning.",
      { logic: 0.6, perception: 0.4, rhetoric: 0.4 }],
    ["I block the doorway so that they can't come in.",
      { "half-light": 0.5, authority: 0.4, "physical-instrument": 0.4 }],
    ["I give them the money, even though the story may not be true.",
      { empathy: 0.5, "inland-empire": 0.4, logic: -0.4, "half-light": -0.4 }],
    ["I tell them something I made up, to see how they react.",
      { drama: 0.7, rhetoric: 0.4 }],
    ["I decide within the first few seconds whether I trust them.",
      { "inland-empire": 0.5, "reaction-speed": 0.5, logic: -0.3 }],
    ["I compare the story with things I know, like when the last train leaves.",
      { encyclopedia: 0.6, logic: 0.4 }],
    ["I don't show whether I believe them.",
      { composure: 0.7, drama: 0.2 }],
    ["I say no, and I don't feel bad about it.",
      { "pain-threshold": 0.6, authority: 0.5, volition: 0.2, empathy: -0.5 }],
  ]),
  q("night-city", "Night in a strange city",
    "You are on a work trip with colleagues in a city you don't know. After a long evening you miss the last train. It is two in the morning, and your hotel is an hour away on foot. The streets are nearly empty.", [
    ["Secretly I'm glad that we missed the train.",
      { shivers: 0.6, electrochemistry: 0.5 }],
    ["I walk at the back to make sure that nobody gets lost.",
      { "esprit-de-corps": 0.7, perception: 0.3, "half-light": 0.3 }],
    ["I find the way without a map, by the river, the hills and the lights.",
      { "visual-calculus": 0.5, shivers: 0.5, "inland-empire": 0.3 }],
    ["I walk along the top of a low wall, just for fun.",
      { "savoir-faire": 0.7, "hand-eye-coordination": 0.5 }],
    ["I talk about politics and big ideas the whole way to the hotel.",
      { rhetoric: 0.7, conceptualization: 0.4 }],
    ["I throw pebbles at a street sign until I hit it.",
      { "hand-eye-coordination": 0.7, electrochemistry: 0.2 }],
    ["My shoes hurt, but I keep walking and don't complain.",
      { "pain-threshold": 0.6, endurance: 0.6 }],
    ["I stop to take a photo of something that others would find boring.",
      { conceptualization: 0.7, shivers: 0.3, perception: 0.2 }],
  ]),
];

// Pointed questions, two per skill. Only those about skills that are still unclear are shown.
export const FOLLOW_UPS: Statement[] = statements("follow-up", [
  ["Does it bother you when somebody contradicts themselves?", { logic: 0.8 }],
  ["Do you change your mind when somebody proves you wrong?", { logic: 0.7, volition: 0.2 }],
  ["Do you remember useless facts better than people's birthdays?", { encyclopedia: 0.8 }],
  ["Do you often look up one thing and end up reading for an hour?", { encyclopedia: 0.7, conceptualization: 0.2, volition: -0.2 }],
  ["Can you argue well for an opinion that you don't share?", { rhetoric: 0.7, drama: 0.4 }],
  ["Do you notice the politics behind everyday remarks?", { rhetoric: 0.8 }],
  ["Are you good at lying?", { drama: 0.8 }],
  ["Can you tell when somebody's laugh is fake?", { drama: 0.6, perception: 0.3, empathy: 0.3 }],
  ["Do you prefer art that is strange and original to art that is simply pretty?", { conceptualization: 0.8 }],
  ["Do everyday things give you ideas for a painting, a song or a story?", { conceptualization: 0.7, "inland-empire": 0.3 }],
  ["Before you pack a car, can you picture how all the bags will fit?", { "visual-calculus": 0.8 }],
  ["Could you draw the floor plan of a flat after one visit?", { "visual-calculus": 0.7, perception: 0.3 }],
  ["Do you keep promises that you made only to yourself?", { volition: 0.8, electrochemistry: -0.3 }],
  ["After a very bad day, do you still believe in yourself the next morning?", { volition: 0.7, "pain-threshold": 0.3 }],
  ["Do you let dreams or omens influence your decisions?", { "inland-empire": 0.8, logic: -0.3 }],
  ["Have you ever felt sorry for an object, like an old chair?", { "inland-empire": 0.7, empathy: 0.2 }],
  ["Does another person's sadness stay with you for the rest of the day?", { empathy: 0.8, "pain-threshold": -0.2 }],
  ["Do people tell you things they haven't told anyone else?", { empathy: 0.6, suggestion: 0.3 }],
  ["When somebody ignores you, do you make sure that they listen next time?", { authority: 0.8, "half-light": 0.2 }],
  ["Do people stop talking and listen when you speak?", { authority: 0.7, composure: 0.2 }],
  ["Would you take the blame for a teammate without being asked?", { "esprit-de-corps": 0.8 }],
  ["Can you often guess what your close friends are about to say?", { "esprit-de-corps": 0.6, empathy: 0.3 }],
  ["Can you make people believe that your idea was their own?", { suggestion: 0.8 }],
  ["When somebody says no, can you often change their mind without pushing?", { suggestion: 0.7, rhetoric: 0.2 }],
  ["Do you keep going when everyone else is too tired?", { endurance: 0.8, volition: 0.2 }],
  ["Can you do hard physical work all day, and again the next day?", { endurance: 0.7, "physical-instrument": 0.3 }],
  ["Do you find bruises and have no idea where they came from?", { "pain-threshold": 0.6, perception: -0.2 }],
  ["Can you ignore pain until the work is done?", { "pain-threshold": 0.8, endurance: 0.2 }],
  ["When a door or a lid is stuck, do you simply pull harder?", { "physical-instrument": 0.8, interfacing: -0.4 }],
  ["Do people step out of your way because you look strong?", { "physical-instrument": 0.7, authority: 0.3 }],
  ["When something feels good, do you find it hard to stop?", { electrochemistry: 0.8, volition: -0.4 }],
  ["Do you do fun things even when you know you will regret them tomorrow?", { electrochemistry: 0.7, volition: -0.3 }],
  ["Does an empty street or a change in the wind give you goosebumps?", { shivers: 0.8 }],
  ["Do you miss places as much as you miss people?", { shivers: 0.7, conceptualization: 0.2 }],
  ["Do you choose the seat from which you can see the door?", { "half-light": 0.7, perception: 0.3 }],
  ["When somebody startles you, do you instantly feel ready to fight?", { "half-light": 0.8, composure: -0.3 }],
  ["Can you hit the bin with a paper ball from across the room?", { "hand-eye-coordination": 0.8 }],
  ["Do your hands stay steady when you thread a needle?", { "hand-eye-coordination": 0.7, composure: 0.2 }],
  ["Do you notice when one thing in a room has been moved?", { perception: 0.8, "visual-calculus": 0.2 }],
  ["Does a dripping tap two rooms away keep you awake?", { perception: 0.7 }],
  ["Do you usually think of a good reply right away, and not hours later?", { "reaction-speed": 0.8, rhetoric: 0.2 }],
  ["Do you often catch things as they fall?", { "reaction-speed": 0.7, "hand-eye-coordination": 0.4 }],
  ["Do you care about looking good even when you do something boring?", { "savoir-faire": 0.7 }],
  ["Can you walk across a creaking floor at night without waking anyone?", { "savoir-faire": 0.7, "hand-eye-coordination": 0.2 }],
  ["Do you take things apart just to see how they work?", { interfacing: 0.8 }],
  ["Can you often get a machine to work after others have given up?", { interfacing: 0.7 }],
  ["Do people tell you that they can't read your face?", { composure: 0.8 }],
  ["Could you win at poker with bad cards, just by bluffing?", { composure: 0.7, drama: 0.5 }],
]);

export const STATEMENTS: Statement[] = [...QUESTIONS.flatMap((x) => x.options), ...FOLLOW_UPS];
