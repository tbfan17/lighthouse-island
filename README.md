# Lighthouse Island

A lighthouse on a small island, with a keeper, a cat, and a log.

**[Open the island](https://tbfan17.github.io/lighthouse-island/)** in any modern browser.

To run it on your own computer, download the code (**Code → Download ZIP** on GitHub, then unzip it) and
double-click `index.html`. Or, from a terminal on a Mac:

```bash
git clone https://github.com/tbfan17/lighthouse-island.git
open lighthouse-island/index.html
```

There is nothing to install or build, and once downloaded it works offline.

Nothing is saved. The sun, moon, weather, lying snow, supply boat, chess game and every page of the log are
computed from the current time alone, so the island is exactly where it should be whether you last looked an
hour ago or never. Any past or future day can be visited, and two people looking at the same local hour see the
same weather.

- The sun and moon are real, for 57°N on your own meridian. The stars are not.
- The log is written at nine in the evening. Before then, the last page is yesterday's.
- A supply boat is due every 14 days and lands when the sea allows. It carries one chess move each way.
- The chess game is Anderssen v. Kieseritzky, London 1851. The keeper has Black.
- "Let it run" passes an hour every second.

`world.js` is the island, `index.html` draws it, and `node test.js` checks the moon against published eclipses,
the length of the day, that asking twice gives the same answer, and a century of boats and log pages.
