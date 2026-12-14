# Odd Jobs, paper edition: how a job is made

The paper edition rebuilds every job of the riso game (`../js/games-*.js`) as a cut paper diorama.
The rules of play stay the same; only the look changes. The bar is a well funded studio: every scene
should look art directed, not programmer drawn. Study `jobs.js` (Swat, Water it, Serve the boss) and
`home.js` first: they are the reference for quality and technique.

## The look

- **Everything is coloured paper on a desk under one lamp (top left).** Shapes are cut by hand:
  `P.rect`, `P.ell`, `P.poly`, `P.band`, `P.star` give outlines with small seeded wobbles, and
  `P.lay(c, pts, colour, depth, { tex, edge })` lays one piece with fibre, a lit edge and a shadow that
  grows with depth (0 flat on the piece below, 1 to 2 normal, 3 to 4 lifted pieces).
- **Layering sells it.** Build objects from several pieces at different depths (a mug is body, band,
  handle). Prefer 3 to 6 pieces per object; a single flat shape looks cheap.
- **Palette: only `P.PAL`.** kraft, cream, card, teal, tomato, mustard, forest, leaf, navy, pink, grey,
  brown, coffee, ink, wall, carpet, slip, black, sky. Translucent overlays (tracing paper, gingham) are fine.
- **Backgrounds run to every edge of the view** (`g.view` can be wider or taller than 720 x 1280).
  Only what must be read or touched stays inside the 720 x 1280 stage.
- **Restraint.** One strong idea per scene, big readable shapes, nothing fussy at phone size.
  A stranger must read what to do in under a second.

## People

- **Never draw people, faces, hands or animals' faces yourself.** People are only the Vanity Fair
  caricatures in `cast/`, mounted on white card: `P.stand(c, d, x, feetY, h, dir, rot)`, or a puppet
  from `g.puppet(d)` (bob, hop, kick, talk) with `g.speak(p, { n, pitch, ask })` for babble.
  Get figures with `g.staff(n)` (never the boss) and `g.boss()`. Never pick a figure by id: the set changes.
- Where the riso job had a hand or finger, use an object instead (a swatter, a stamp, a glove cut as
  a simple mitten silhouette is fine) or nothing.
- Animals and creatures (flies, fish, a dog) are allowed as simple cut paper shapes, no faces beyond
  dots for eyes. Keep them graphic.

## Type

- The shell sets the command from `verb` (sentence case, a few words: `'Swat'`, `'Fill it'`). Don't
  draw your own command.
- In scene text: `'"Ultra"'` for signs and labels on objects, `'"Typer"'` (typewriter) for small print,
  `'"Hand"'` for handwriting. `P.text(c, s, x, y, size, font, colour, align)`. Words in scenes are rare.
- No em dashes or hyphens in any words a player sees.

## Performance (phones)

- Frames draw at about 30 fps. Anything static goes in `g.bake(key, c => ...)` once per run and is
  drawn with `g.put(sprite)`.
- Anything that moves is a sprite cut once with `P.sprite(key, w, h, c => ...)` (keys must be unique
  per look; include the seed or variant) and placed with `P.put(c, s, x, y, rot, sx, sy)`.
- Never call `P.lay` for many pieces every frame. A handful per frame is fine (small moving parts).

## The contract

```js
J.id = {
  id: 'id', verb: 'Fill it', hint: 'hold',      // hint: tap, drag, hold, swipe, wait, tilt...
  dur: 4,                                        // seconds at speed 1
  mode: 'survive',                               // optional: win when time runs out
  boss: true,                                    // optional: boss jobs
  fired: "Spilled it",                           // optional: the reason on the pink slip if this one is lost
  make(g) { ...; return { update(dt), draw(c), down(x, y), move(x, y), up(x, y) }; }
};
```

`g` has: `t, dur, level (1 to 3), speed, view, W, H, ptr {x, y, down}, done`; `win(), lose()`;
`rand, randi, chance, pick, shuffle, clamp, lerp, dist, ease`; `sfx(name, delay), beep, hiss,
hold(kind) -> {set, stop}, vibrate, shake(px)`; `burst(x, y, { n, colors, kind: scrap|dot|puff|drop|star|shard,
speed, angle, spread, up, life, size, grav, drag })`; `staff(n), boss(), puppet(d), speak(p, o)`;
`bake(key, fn), put(sprite)`. Sound names: see `../js/audio.js` (tap, whoosh, thud, swish, coin,
buzz, whap, boing, sparkle, stamp, splat, splash, pop, crash, ding, click, blip, tick, jump, blop...).

Keep the riso job's rules, timing and difficulty per level exactly, unless they depended on drawing
something we can't (then say what changed and why).

## Checking a job

`node tools/shot.cjs <id> <level> <outDir> 0.5,1.4,2.6` with `python3 -m http.server 8765` running at
the repo root. Look at every screenshot at full size: edges, shadows, overlaps, readability at phone
size. Check levels 1 and 3, a win and a loss. No page errors.
