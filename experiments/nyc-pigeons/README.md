# NYC Pigeons

First prototype, December 29, 2026. One block, one pigeon, one beanie, three rival flocks (Brooklyn, Queens, The Bronx), 90 seconds. All rivals are bots.

**What it tests:** does the hat landing on a recruit feel good, does growing a flock feel good, and does the miniature city look right.

**How a fight works.** One rule: a bird changes hats when more rivals than friends stand around it. Birds far from their leader count for less, and crowds slow down in tight spots. Half the birds lost in a fight join the winner, the rest bolt across town. Staged runs: 20 birds head on against 120 get wiped out. The same 20 waiting in the side alley and cutting the line cost the 120 about 23 to 37 birds, and gain 11 to 17 (four runs).

**Scaring people pays.** Nine birds around a person makes them run and drop their food, which brings strays.

**Stand ins.** The pigeon and the wooden peg people are placeholders until a look is picked.

## Files

- `city.js` the block, painted ground, signs, cars, where birds can walk, and cutting buildings open when they hide your flock
- `crowd.js` the pigeon, people and food models, animated in the vertex shader (one draw call per crowd)
- `game.js` flocks, rivals, fights, camera, round
- `sound.js` every sound, synthesised
- `three.js` three.js 0.170, only the parts used

## Test switches

`?auto` plays itself, `?flock=200` starts with that many, `?t=20` sets the seconds, `?go` skips the title.
