# Odd Jobs: the look

Every frame is a two colour risograph print of a strange old office. Paper, two inks, halftone
dots, grain, a little misregistration. The staff are public domain caricatures (1790s to 1910s)
cut out as paper stickers with heads that are too big. No drawn faces anywhere else.

## The press (js/press.js)

- Each frame is drawn twice, once per drum. Colours you set are separated into two ink
  densities. `Press.tone(a, b)` (also `g.tone`) asks for exact densities: `a` dark ink, `b`
  light ink, 0..1. `Press.tone(a, b, 0.9)` overprints: it does not knock out what is under it,
  so the two inks mix where they cross.
- An opaque fill knocks out everything under it on both drums, so painter's order works.
  `tone(0, 0)` is bare paper. Anything see through (alpha below about 0.92) prints a lighter
  tint and knocks nothing out. So never fade a paper shape with globalAlpha: it turns into a
  brown smear. Move it, scale it or cut it instead.
- `Ink.C.ink` prints as solid dark ink. Ink outlines stay: they are the key line.
- Each job gets its own ink pair from its id (`Press.pairFor`), or `inks: ['teal', 'orange']`
  in its spec. Pairs and inks are listed at the top of press.js.
- Draw passes must be pure: draw runs twice per frame. No state changes, no counters, no
  `push` in draw. Math.random in draw is seeded per frame (same both passes), but avoid it.

## Rules for a job's picture

1. **Two inks, used on purpose.** Pick tones with `g.tone` for the big areas. A background is
   paper or one ink as a light tint (0.15 to 0.35). Avoid big fields where both inks are half
   tone at once: that prints as mud. Solid ink (1) is for small, important shapes.
2. **The thing to touch is the loudest thing on screen.** Solid ink, paper knock out, or a key
   line. Background stays quiet.
3. **No cartoon faces on objects.** Remove googly eyes, smiles and blush from balloons, fruit,
   animals and blobs. Objects are objects. Characters come from the cast.
4. **People and creatures are the cast.** Where a job has a person (a coworker, a boss, a
   customer, a head in a hole, a mouth to feed), use `g.cast`: `Cast.draw` (whole figure, feet
   at x, y), `Cast.bust` (neck at x, y, body hanging below behind something), `Cast.head` (just
   the head). Make a puppet in make(): `const p = g.cast.puppet(id)`, call `p.update(dt)` in
   update, `p.kick(v)` to bob the head, `g.speak(p, { n })` to babble with the mouth moving,
   `p.open` to hold the mouth open (0..1). Pick ids with `g.cast.ids({ noBoss: true })`;
   `g.cast.BOSS` is the boss. Their names: `g.cast.name(id)`. Animals that are not people can
   stay simple shapes (a fly is a dot with wings), but no faces.
5. **Type.** `Ink.text` now uses Anton (tall, narrow) and the UI font is Space Mono. Labels on
   things look printed: ink on paper, no thick outlines around text inside the scene.
6. **Shapes stay simple and geometric.** Rectangles, circles, clean polygons. Texture comes from
   halftone and grain, not from detail.
7. **Colour critical jobs** (sort, match, odd one, repeat, plug in, which one, how many) must be
   readable with two inks: tell things apart by ink (dark, light, both), density, and shape or
   pattern, never by hue alone. Check each pair a level can pick.
8. **Gameplay does not change.** Same rules, timing, hit areas and difficulty. Only the picture
   and its feel. Keep the first second clear for the command word.

## Checking

Screenshot every job on an iPhone 13 viewport about 1.2 s in, and once at the result. Zoom in on
faces, edges and labels. No console errors.
