# Plates

Three letters on a license plate, twenty seconds. Type a word with those letters in order. The fewer people who would say your word, the more it scores. Five plates a day, the same for everyone, then a share.

Inspired by the road trip license plate game, with rarity scoring like Farout.

## Files

- `index.html`: the whole game.
- `words.txt`: 267k English words grouped by how common they are. Each line is a Zipf frequency times 10, then the words (0 means rare or unknown).
- `build_words.py`: rebuilds `words.txt` (needs `pip install wordfreq`, the npm packages `word-list` and `naughty-words`, and a proper noun list from `dictionary-en`).

## How rarity works for now

There is no server yet, so rarity is an estimate: how likely a person racing a clock is to think of a word, from its English frequency, its length, and whether it starts with the plate's first letter (`weight()` in index.html). The page says "estimated" wherever these numbers show. Next step: store real answers and score against what players actually typed.

## Daily plates

Plate No. 1 is Dec 14, 2026. Each day's five plates come from a seeded random pick of three letters, kept only if they have 60 to 4000 valid words, at least six everyday words, no top answer over 40 percent, and nothing on the `NOPE` list.

Word data: wordfreq (CC BY SA 4.0), word list (MIT), naughty-words (CC BY 4.0), dictionary-en (MIT and BSD).
