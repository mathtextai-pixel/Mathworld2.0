# Math World

A game companion for enVision Mathematics, Grade 7. Each level goes with one lesson and is built to
develop the idea behind the skill, not to drill it.

**Built so far:** Level 5-2, Solve Two-Step Equations.

## How a level works

Every level has the same four sections.

1. **Explore** – students act on a model before any rule is given.
2. **Name it** – the idea is stated and tied to the book's Key Concept.
3. **Use it** – varied problems, including working backwards.
4. **Boss** – find someone's mistake, then solve a problem in an unfamiliar form.

In 5-2 one equation is shown three ways at once: the equation, a bar diagram, and a build / undo strip.
In Explore each form takes a turn as the one students act on (the bar, then the build / undo rows, then the
equation), then they connect them and choose freely. In the Boss only the equation is shown. A step's `drive`
setting in the data file controls which forms are live.
Students choose their own moves. Unhelpful moves and one-side-only moves are allowed and play out, so
students see why the properties of equality matter.

## Using it with a class

- Site: `https://mathtextai-pixel.github.io/Mathworld2.0/`
- Direct link to a level: `.../levels/5-2.html`
- Jump to a section: add `?beat=explore`, `?beat=nameit`, `?beat=useit` or `?beat=boss`.
  Students can only jump to sections they have reached; add `&unlock` to open all of them (for teachers).
- Progress is saved in the browser on that device. There are no accounts and nothing is sent anywhere.
- The finish screen shows first-try accuracy, Boss attempts and the date, plus a discussion question.

## Turning on GitHub Pages

Repository **Settings → Pages → Build and deployment → Deploy from a branch**, choose `main` and `/ (root)`, then Save.

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | Home page: the topic's levels and saved progress. |
| `levels/5-2.html` | One small page per level. |
| `data/topic5.js` | List of lessons shown on the home page. |
| `data/lessons/5-2.js` | The level's content: stories, instructions, questions, discussion prompt. Edit wording here. |
| `js/rational.js`, `js/equation.js` | Exact arithmetic and the equation model (moves, truth check, build / undo stages). |
| `js/generator.js` | Random problem generators with calculator-free numbers. |
| `js/solver.js`, `js/views.js` | The solving workspace, bar diagram and build / undo strip. |
| `js/steps.js`, `js/runner.js`, `js/store.js` | Screen types, level flow, saved progress. |
| `tests/` | `npm test` checks the engine and every generator. `playthrough.cjs` plays the level in a browser. |

There is no build step. The files in this repository are exactly what the site serves.

## Adding a level

1. Add `data/lessons/<id>.js` with its `steps`, and any new generators to `js/generator.js`.
2. Copy `levels/5-2.html` and point it at the new data file.
3. Set `ready: true` for the lesson in `data/topic5.js`.
4. Run `npm test`.

Problems are original and generated; the site does not reproduce textbook problems.
