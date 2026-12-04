# The World in One Page — Thursday 3 December 2026

[![make.fun · news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/luthfi130502/news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/luthfi130502/news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

One image that sums up the world's news of Thursday 3 December 2026:
a dense newspaper collage — masthead with the date, one lead story
(Russian strikes kill at least 24 across Ukraine; the German embassy in
Kyiv damaged), and nine regional blocks holding 36 dated stories from
Europe, the Middle East, Asia, the war, tech + AI, markets, the Americas,
Africa, and sport + science. Sources: BBC, Reuters, AFP, Al Jazeera, AP, FT.

`main.ts` draws the whole image itself in pure Node (standard library
only): a hand-made 5×7 bitmap font, vector pictograms, and a hand-rolled
PNG encoder. No network, no dependencies. Run:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/entry.png (1024x1024)
```

Built for the [make.fun bounty](https://make.fun/bounty/news-image-20261203).
