# sandbox

A personal playground for fast, polished front-end experiments. Every experiment is a self-contained static page, so you can open any one by double-clicking its `index.html`. No build step, no dependencies.

**Live site:** https://terekim.github.io/sandbox/

## How it works

- Each experiment lives in its own folder under [`experiments/`](experiments/), named with a short kebab-case slug.
- Default stack is plain HTML, CSS, and vanilla JS. Frameworks only when a specific experiment calls for one.
- The root [`index.html`](index.html) is a gallery that links to every experiment, and the whole repo deploys as one static site via GitHub Pages.
- Built mobile-first. Most of these are made to be viewed on a phone.

## Experiments

| Experiment | Description |
|------------|-------------|
| [downhill](experiments/downhill/) | Gray prototype of a one thumb cycling game. Hold to go faster, let go at the top to fly and flip. Seen from high up, with absurd physics. Clean flips fill a boost, bad landings throw you off. A new course every day. |
| [tock](experiments/tock/) | An art toy for every minute. The arms are the clock hands, so the time sets the pose, and special times make rare finishes. Keep one a day on a shelf, share it, or look up the minute you were born. Shelf is on the device; one owner per minute needs a server. Test with `?now=11:10:50` and `?free`. |
| [daycorder](experiments/daycorder/) | A selfie video diary that feels like a camcorder from 1999. Power dial, red record button, date stamp burned into every clip, a tape per month that winds as it fills, playback with scanning. All on the device. |
| [plates](experiments/plates/) | Three letters, twenty seconds: find a word with them in order. Rarer words score more. Five daily plates, streak, share, practice. Rarity is estimated from word frequency until real player counts exist. |
| [odd-jobs](experiments/odd-jobs/) | A shift of tiny jobs, about four seconds each, at a very old office. Printed like a two colour risograph, staffed by public domain caricatures. Figure each job out fast, keep your coffee, find all 40. Fully offline, installable. |
| [big-two](https://big-two.terence-taehee-kim.workers.dev/) | Graduated to its own repo (terekim/big-two). Big Two, the card game: friend rooms, a public lobby, bots with styles, and an iPhone and Android app. |
| [character-creator](experiments/character-creator/) | Make your own Campfire character: shape, size, colour, hair, and face. Saves to the campfire so your creation becomes "you" at the fire. |
| [style](experiments/style/) | Living art-direction style guide for the Campfire project: character system (the quality bar) with live examples, palette, motion, and in-progress environment. |
| [campfire](experiments/campfire/) | Sit at a fire and actually talk with the labelled AI characters (brings your own Anthropic key, stored in your browser). Send warmth, feed the flames, share a log, wander and sit with quiet strangers. |
| [held](experiments/held/) | Leave one small anonymous line, hold a stranger's, and learn yours was held too. Ambient anonymous co-presence. MVP runs on a local mock; wire Firebase for real strangers. |
| [dirtbags](experiments/dirtbags/) | Turn-based artillery worms. Destructible terrain, wind, three weapons, and an AI opponent. Fully offline, installable. |
| [motherlode](experiments/motherlode/) | A mining incremental to sink hours into. Dig, automate, descend through strata, collapse to prestige. Fully offline, installable. |
| [typo-derby](experiments/typo-derby/) | The daily typing derby. Race the gang on one shared track a day, or practice offline. Installable as a PWA. |
| [typo-derby-flat](experiments/typo-derby-flat/) | Typo Derby restyled: a new cast of hand-inked blobs and a chunky, rounded UI. Same game, separate PWA. |
| [critters](experiments/critters/) | Roll a critter and keep it. Bodies are generated from math, every critter gets googly eyes and two legs, and your collection saves on your device or travels with a save link. |
| [tippy-taps](https://tippytaps.io/) | Graduated to its own repo (terekim/tippy-taps). Tippy Taps (formerly Typelings), a typing race for tiny critters: quick races, a daily story with a leaderboard, and live races against real people. |
| [type-a-saurus](experiments/type-a-saurus/) | Typing race with hand-drawn blob runners and little stories to type. Quick races, a daily story, and online lobbies filled out by AI typists. Installable, works offline. |
| [typo-derby-doodle](experiments/typo-derby-doodle/) | The blob gang in a calm, editorial layout: big character hero, open paper, thin rules, Bricolage Grotesque type. |

## Ideas

[Three casual games](ideas/casual-games.md): NYC Pigeons, First Tracks, Downhill Cycling.

## Running locally

Clone the repo and open any `index.html` directly in a browser, or serve the root for the full gallery:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.
