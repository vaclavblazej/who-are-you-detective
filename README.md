# Who Are You, Detective?

An unofficial Disco Elysium skill quiz on one page. It works out your attributes, skills and archetype.

Try it: https://vaclavblazej.github.io/who-are-you-detective/
TypeScript, no framework, no backend.

<a href="https://0rwx.com/"><picture><source media="(prefers-color-scheme: dark)" srcset="public/ai-x-dark.svg"><img src="public/ai-x-light.svg" alt="AI:X" width="64" height="64"></picture></a>

This project is entirely vibe-coded: an AI (Claude Code) wrote the code, the statements and the scoring, directed by a human. In the [0rwx framework](https://0rwx.com/) that is level X, "Execute".

## Build

```sh
sh build.sh        # output: /tmp/disco_questionnaire/dist
npm run serve      # http://localhost:8000
```

The build installs TypeScript into `/tmp/disco_questionnaire`, so the source folder stays clean.
Set `BUILD_DIR` to build somewhere else.

## How it works

Six situations have eight statements each. Three more situations are an optional confirmation. The statements describe plain behaviour, and most are linked to several skills, up or down, so there is no obvious way to max a skill. Each skill is the main one of two statements, and of one more in the confirmation. An AI (Claude) wrote the statements and chose the link strengths. They are judgement calls, not measured data.

- Every answer is a fuzzy hint. A small probability model turns all answers into a level and a certainty for each skill.
- Some statements need all their skills (`NEEDS_ALL`). There the weakest skill limits the rating, so the equations are solved in a few rounds.
- Answers that disagree about a skill lower its certainty. Uncertain skills get pointed questions on the "Loose ends" page (the `?` step). All others stay hidden.
- Points are limited. The average level of a row sets its attribute, and the four attributes add up to 12. The lowest skill in a row equals the attribute, and the skills above it share a fixed bonus budget. The attributes pick the archetype whose build in the game is closest, as long as its strongest attribute is at most one point below your highest one. The main skill only breaks ties. When nothing is close enough, the result is "Your own mix".
- Each skill shows a likely range, and the result says when the lead of the main skill is too small to be sure. The "Why" list says which skills explain each rating.

"Certainty" in the header is the average over all skills. The model and its settings are in `src/scoring.ts`.

## Insight

The "Insight" button in the header shows which skills each statement is linked to. Knowing that can bias the answers, so the button stays locked until somebody has filled all six situations once in this browser. After that it works at any point, also on new takes. A new take starts with it switched off.

## Takes and links

"New take" keeps the current answers under "Saved takes" on the home page, where each take can be opened, shared or removed. "Copy link" puts all ratings of a take into the link itself, after the `#`, so nothing is sent to a server. Opening such a link makes that take the current one and saves the previous answers. The format is in `src/share.ts`.

## Add content

- Questions: `src/questions.ts`. Situations are in `QUESTIONS`, the optional ones in `CONFIRMATION`, pointed statements in `FOLLOW_UPS`. Give each statement its links, from -1 to 1: about 0.7 for a strong effect, 0.2 to 0.4 for a small one, negative when it speaks against the skill. The page shows strong and small effects differently. If you change what a statement means, or add, remove or reorder statements, raise `VERSION` (`src/share.ts`). Old ratings, takes and links are then dropped, because they are stored by position.
- Skill pictures: put `public/img/<skill-id>.webp` (ids are in `src/skills.ts`). Tiles without a picture show a plain colour.

## Deploy

`.github/workflows/pages.yml` builds and deploys to GitHub Pages on every push to `main`.
The link preview needs full addresses. If the site moves, change them in `public/index.html`.
In the repo settings, set Pages → Source to "GitHub Actions".

## Credits

Skill portraits are from Disco Elysium, © ZA/UM, taken from [disco-elysium-skill-editor](https://github.com/quilliepie/disco-elysium-skill-editor). This is an unofficial fan project.

The background is the game's [Steam library artwork](https://cdn.cloudflare.steamstatic.com/steam/apps/632470/library_hero.jpg), scaled down.

Archetype pictures are screenshots from the same game, via the [PlayStation Blog](https://blog.playstation.com/2021/03/29/what-kind-of-detective-to-become-in-disco-elysium-the-final-cut/) and [Gamers Decide](https://gamersdecide.com/articles/best-disco-elysium-archetypes).

The AI label is from the [0rwx framework](https://0rwx.com/) by Namtao Productions (CC0).

The interface font is [Fira Sans Condensed](https://fonts.google.com/specimen/Fira+Sans+Condensed) (SIL Open Font License, see `public/fonts/LICENSE`).

## License

The code is under the [MIT license](LICENSE). The license covers only the code. It does not cover the game's portraits, artwork and screenshots (© ZA/UM) or the font (SIL Open Font License).
