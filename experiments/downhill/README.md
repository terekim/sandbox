# Downhill

Third prototype, December 30, 2026. A new course every day, the same for everyone who rides on that date: six hills and three corners. The brief is in [ideas/casual-games.md](../../ideas/casual-games.md).

**What it tests:** are there real choices on each hill, and would you come back tomorrow?

**How it rides**
- **Hold** to go heavy and fast down a hill. **Let go** before the crest to spring off it.
- **Spin** is your speed times how late you let go. Early keeps speed and turns slowly. Right at the crest costs speed and whips round.
- **Hold in the air** stops the spin where it is and dives. Press when the wheels point at the road; the ring turns green.
- **Landing.** Perfect fills 1.2 seconds of boost per flip, decent fills about half. A bit off lands on one wheel, wobbles and loses speed. Far off throws you over the bars and takes the boost with it. The front wheel forgives less than the back. Flat or uphill bounces.
- **Boost** burns only on the road. It is worth most on a climb, and it can throw you past the next good landing.
- **Corners.** Hold to carve and gain a little, let go and you skid, or jump the whole thing.

**Is it balanced?** Bots rode the first 180 daily courses and 60 practice ones, and all were rideable. On a sample of 8, the best run mixed no flip, one flip and two flips, and never flipping cost 2 to 4 seconds. Holding all the way takes about 47 seconds against about 27. Stars are set for each course from the bot's time: three at 1.22 times, two at 1.48 times.

**Cameras.** The white button switches between Mix (default: side on the hills, 45° on the corners), Side and 45°.

**Tune.** The slider button opens eight knobs and five presets (Balanced, Easy, Rocket, Moon, Pro). 100 is always Balanced. Changes apply mid ride, stick on that device, and Copy link carries them to another one. A bot rides the course after each change and says what a great run is now, and whether flips still pay. The course never changes with the knobs, and best times are kept apart for each setting. The knobs are `KNOBS` and `PRESETS` in `ride.js`; to ship a new feel, change what 100 means in `tune()`.

**Not here yet.** Your place among everyone who rode today. That needs a server, so nothing pretends to show it.

**Stand ins.** The city, bike and rider are gray blocks until a look is picked.

## Files

- `ride.js` the route and the physics. The silly numbers are at the top; `draft` makes a course from a seed and the city lays itself out along it
- `world.js` streets, buildings, water, mountains, the bike
- `game.js` thumb, cameras, clock
- `sound.js` every sound, synthesised
- `three.js` three.js 0.170, only the parts used (same file as nyc-pigeons)

## Test switches

`?day=12` rides the twelfth daily course, `?auto` rides itself, `?go` skips the title, `?s=440` starts that far along, `?film` waits for `STEP(seconds)`, `?view=0` to `2` picks a camera, `?tune=` takes the eight knobs in order.
