# Disco Questionnaire

A one-page quiz that works out your Disco Elysium attributes and skills.
TypeScript, no framework, no backend.

## Build

```sh
sh build.sh        # output: /tmp/disco_questionnaire/dist
npm run serve      # http://localhost:8000
```

The build installs TypeScript into `/tmp/disco_questionnaire`, so the source folder stays clean.
Set `BUILD_DIR` to build somewhere else.

## Insight

The "Insight" button in the header shows which skill each statement tests, and how each rating changes the result. Knowing the skill can bias the answers, so the button appears only after every situation has been filled in once. To unlock it early, open the page with `?insight`.

## Accuracy

Accuracy estimates how well the ratings pin down each skill. More ratings raise it, and so do ratings that agree with each other. "Next" opens the situation that would raise it the most. The formula is in `src/scoring.ts`.

## Takes and links

"New take" keeps the current answers under "Saved takes" on the home page, where each take can be opened, shared or removed. "Copy link" puts all ratings of a take into the link itself, after the `#`, so nothing is sent to a server. Opening such a link makes that take the current one and saves the previous answers. The format is in `src/share.ts`.

## Add content

- Questions: `src/questions.ts`. Each situation has 12 statements, rated from 1 to 5. Every two situations in a row cover all 24 skills once. If you change what a statement means, raise `VERSION` (`src/share.ts`), so old ratings, takes and links are dropped. Do the same if you add, remove or reorder situations or skills, because links store ratings by position.
- Skill pictures: put `public/img/<skill-id>.webp` (ids are in `src/skills.ts`). Tiles without a picture show a plain colour.

## Deploy

`.github/workflows/pages.yml` builds and deploys to GitHub Pages on every push to `main`.
In the repo settings, set Pages → Source to "GitHub Actions".

## Credits

Skill portraits are from Disco Elysium, © ZA/UM, taken from [disco-elysium-skill-editor](https://github.com/quilliepie/disco-elysium-skill-editor). This is an unofficial fan project.

The background is the game's [Steam library artwork](https://cdn.cloudflare.steamstatic.com/steam/apps/632470/library_hero.jpg), scaled down.

Archetype pictures are screenshots from the same game, via the [PlayStation Blog](https://blog.playstation.com/2021/03/29/what-kind-of-detective-to-become-in-disco-elysium-the-final-cut/) and [Gamers Decide](https://gamersdecide.com/articles/best-disco-elysium-archetypes).

The interface font is [Fira Sans Condensed](https://fonts.google.com/specimen/Fira+Sans+Condensed) (SIL Open Font License, see `public/fonts/LICENSE`).
