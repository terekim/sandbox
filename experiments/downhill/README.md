# Downhill

First prototype, December 29, 2026. One fixed gray route, six hills, three sharp turns the bike takes by itself. The brief is in [ideas/casual-games.md](../../ideas/casual-games.md).

**What it tests:** is hold and let go fun on its own, and do the turns feel thrilling or unfair? One turn is on a flat, one just after a crest, one halfway down the longest drop.

**How it rides.** Holding makes the bike heavy: faster down a slope, slower up one, quicker to land. Let go at the top and you fly. Land along a downslope and you keep your speed, land flat or uphill and you lose some.

**What skill is worth** (bots, seconds): never touching 47, holding all the way 35, good timing 24. Three stars at 25, two at 31.

**The turns only hide what comes next.** They never slow the bike or throw you off.

**Stand ins.** The city, bike and rider are gray blocks until a look is picked.

## Files

- `ride.js` the route and the physics. Hills and turns are two short lists at the top; the city lays itself out along them
- `world.js` streets, buildings, water, mountains, the bike
- `game.js` thumb, camera, clock
- `sound.js` every sound, synthesised
- `three.js` three.js 0.170, only the parts used (same file as nyc-pigeons)

## Test switches

`?auto` rides itself, `?go` skips the title, `?s=440` starts that far along, `?film` waits for `STEP(seconds)`.
