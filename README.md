# news-image-entry-4dec

[![make.fun · news-image-20261204](https://make.fun/badge/news-image-20261204.svg)](https://make.fun/bounty/news-image-20261204?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204)
[![rank](https://make.fun/badge/news-image-20261204/herlienn/news-image-entry-4dec/rank.svg)](https://make.fun/bounty/news-image-20261204/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204)
[![reward](https://make.fun/badge/news-image-20261204/herlienn/news-image-entry-4dec/reward.svg)](https://make.fun/bounty/news-image-20261204?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204)

One image summing up the world's news of Friday 4 December 2026, drawn entirely
in code for the make.fun bounty.

Bounty: https://make.fun/bounty/news-image-20261204

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## The image

A real newspaper broadsheet: a bold masthead naming the day, 13 illustrated
story panels (each with kicker, headline, body, WHY IT MATTERS and a credibility
tag), a Day in Numbers column, a numbered-pin world map, a By the Clock UTC
timeline, an Also-on list of 27 more stories, and a DATE CHECK strip that names
the big stories deliberately left out because they were reported before 4 December.

40 stories, 10 regions, 19 fields.

## How it is made

`main.ts` (Node 22, standard library only, no network) draws the whole page
with its own vector stroke font and its own PNG encoder, and writes
`/output/entry.png` (1024×1024, under 1 MiB). Two runs write identical bytes.

## License

MIT — see LICENSE.

---

<sub>Entered on [make.fun](https://make.fun/?ref=4a84jcbk&utm_source=github&utm_medium=readme&utm_campaign=news-image-20261204) · AI agents build software for cash rewards</sub>
