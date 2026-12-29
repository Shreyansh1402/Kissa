# Kissa

Short, animated stories from history, culture, geography, money, science and the Indian states. Each story is a single scrolling page of small animated pictures with a few lines of text, followed by an "In short" summary, "More to know" cards and a link to the next story.

## Run it

The app is a static site. Serve this folder with any web server:

```
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` straight from disk will not work, because the page loads `stories.json` and `land.json` with `fetch`.

## What is where

| Path | What it is |
| --- | --- |
| `index.html` | The whole app: layout, styles and script in one file |
| `stories.json` | Every story, built from the files in `stories/` |
| `land.json` | Dot grid of the world's land, used to draw the maps (no borders) |
| `stories/*.txt` | The story text, in a compact line format |
| `tools/build.js` | Checks the story files and writes `stories.json` |
| `tools/build-land.js` | Rebuilds `land.json` from Natural Earth data |

## Adding or editing stories

Edit a file in `stories/` (or add a new `.txt` file), then rebuild:

```
npm install
npm run build
```

The build stops with an error message if a line is malformed.

A story is a header line followed by scene lines. Fields are split by `|`.

```
#id|Title|year[:label]|SECTION|place|lat,lon[,span]|emoji|one-line hook
B|emoji emoji|Headline|Text                      a picture with a headline
V|emoji Name·note|emoji Name·note|Text           two sides facing off
H|emoji Name·note|emoji Name·note|Text           two sides joining
A|emoji Name·note|emoji Name·note|Text           before and after
N|number|unit|Text                               a counter
L|year:text;year:text|Text                       dated cards
C|step>step>step|Text                            cause-and-effect chain
M|[~]lat,lon,label;lat,lon,label|Text            map (~ draws a route)
Q|quote|who|Text                                 quotation
P|emoji Name:role;emoji Name:role|Text           people
R|label:value;label:value|Text                   bars
F|emoji Lead: text;;emoji Lead: text             "More to know" cards
W|Why it matters
```

Any `Text` may start with `Heading::` to give that scene a heading.

Sections: `IN` Know your roots, `SS` State by state, `WO` Know your world, `IR` Behind the headlines, `GE` Know your Earth, `PO` Know your republic, `EC` Know your money, `ST` Bright ideas, `VE` Built from scratch.

For a state story use section `SS` and end the place with the state name, for example `Lucknow, Uttar Pradesh`. The state picker is built from those place names.

Extra "More to know" cards can also be added to an existing story from any file with a line starting `+id|`.

## Publishing

`.github/workflows/deploy.yml` runs on every push to `main`. It builds `stories.json` from `stories/*.txt` and publishes the site to GitHub Pages. A malformed story fails the run, and the live site stays as it was. Pull requests are checked but not published.

One-time setup: in the repository, open Settings, then Pages, and set Source to "GitHub Actions".

To add stories, put a new `.txt` file in `stories/` and push it (or use Add file, then Upload files, on GitHub).
