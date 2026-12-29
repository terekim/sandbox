# Downhill

Second prototype, December 29, 2026. One fixed route, six hills, three sharp turns the bike takes by itself. The brief is in [ideas/casual-games.md](../../ideas/casual-games.md).

The first version sat behind the bike and rode realistically. Terence asked for a high angled view and absurd physics, so this one has both.

**What it tests:** is it fun to fly off every hill, do the turns feel thrilling or unfair, and which camera is right? The white button switches between Mix, 45° and Side. Terence found Side best to play and 45° most immersive, so Mix rides the hills from the side and drops in behind for the corners. On an upright phone it only goes part of the way round, because a full side view shows too little road ahead.

**How it rides.** Hold to go heavy and fast down a hill. Let go before the crest and it springs off the top. Thumb up in the air and it backflips; hold to swing upright and dive. Land clean on a downslope and every flip gives you speed. Land flat, uphill or on your head and it bounces.

**The street reacts.** Cars and trees near a hard landing hop.

**What skill is worth** (bots, seconds): never touching 50, holding all the way 38, good timing with slow thumbs about 30, very good 21. Three stars at 26, two at 31.

**Stand ins.** The city, bike and rider are gray blocks until a look is picked.

## Files

- `ride.js` the route and the physics. Hills, turns and the silly numbers are short lists at the top; the city lays itself out along them
- `world.js` streets, buildings, water, mountains, the bike
- `game.js` thumb, cameras, clock
- `sound.js` every sound, synthesised
- `three.js` three.js 0.170, only the parts used (same file as nyc-pigeons)

## Test switches

`?auto` rides itself, `?go` skips the title, `?s=440` starts that far along, `?film` waits for `STEP(seconds)`, `?view=0` to `2` picks a camera.
