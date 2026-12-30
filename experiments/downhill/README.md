# Downhill

Third prototype, December 30, 2026. A new course every day, the same for everyone who rides on that date: six hills and three corners. The brief is in [ideas/casual-games.md](../../ideas/casual-games.md).

**What it tests:** are there real choices on each hill, and would you come back tomorrow?

**How it rides**
- **Hold** to go heavy and fast down a hill. **Let go** before the crest to spring off it.
- **Spin** is your speed times how late you let go. Early keeps speed and turns slowly. Right at the crest costs speed and whips round.
- **Hold in the air** stops the spin, dives and rights the bike, unless you are nearly upside down. The ring is green whenever holding from that moment would put both wheels down.
- **Landing.** Come down on both wheels after a flip and the bike sticks, keeps its speed and gets boost, on any ground. 1.3 seconds a flip, 1.8 for a perfect one on a downhill. Without a flip, flat ground costs speed and bounces. A bit off lands on one wheel: a wobble, but with a flip you keep 90% of your speed and get 0.9 seconds a flip. Far off throws you over the bars and takes the boost with it. The front wheel forgives less than the back.
- **Boost** shows as an orange bar under the clock and burns by itself, only on the road. It pushes hard when you are slow and runs out of breath near top speed.
- **Uphill, let go.** Holding on a climb is slow going, so holding all the way never wins.
- **Corners.** Hold to carve and gain a little, let go and you skid, or jump the whole thing.

**Is it balanced?** `solve` in `ride.js` looks for the best whole run on a course, with and without flips. A course only becomes a daily one if flipping saves at least 0.8 seconds there; over 179 of them it saves 1.7 on average, with one or two flips on most jumps. A great run is about 19 seconds, holding all the way about 28. Three stars at 1.28 times a great run, two at 1.48 times.

**What real runs changed.** Terence's first eight recorded runs, December 30: one second of boost took him from about 40 to 75 metres a second, then 5 seconds in the air, over 100 metres up, past a quarter of the course. The boost knob only changed how long it lasted, never how hard it pushed. Now the knob is the push, and jumps top out around 3.7 seconds and 53 metres up.

His next four runs went from 27.2 to 21.9 seconds, and the fastest skipped flipping on four of six jumps. Only about a third of the moments you could press landed clean. Holding now helps the bike upright, so over half do. Put through the new rules, every good landing of his came out the same, both back wheel landings held, and the crashes stayed crashes. A bot with human timing still loses about a second by flipping on every single jump, so picking your jumps is the skill.

His first six runs on a phone, all on one course: sideways took 23.0, 22.9 and 23.1 seconds without a crash, upright 26.5, 23.6 and 23.8 with one. In four of the six he kept holding up the last big climb and lost up to 1.5 seconds there, so holding on a climb now says Let go, on every run.

**Upright and sideways are equals.** Terence plays one handed, so upright matters most. The old upright camera showed about 0.7 seconds of road ahead against 1.5 sideways, an unfair start in a daily race. The new one shows about 1.3. Check both whenever a camera changes.

**Smooth on any screen.** Physics runs 120 times a second and the picture draws the bike in between those steps. A phone in power saver holds pages to about 30 frames a second; the game only lowers its detail between runs, and puts it back if that did not help. Recorded runs carry the frame rate and the worst frame.

**Ghosts.** Your best finished run on a course and your three latest others ride with you, replayed from their recorded presses, so they are exact. The best one is the darker blue and wears its time. At the bottom of each hill you see how far ahead of or behind it you are, and the end card says where the run places among your own. Only runs with the same knobs and physics version count. Ghosts on and off is in the Tune panel. The same replay is what other people's ghosts would use, and a run is tiny: his first six on a phone were 15 to 46 characters of presses each.

**Cameras.** The white button switches between Mix (default: side on the hills, 45° on the corners), Side and 45°.

**Tune.** The slider button opens eight knobs and six presets. Default is the feel Terence picked on December 30; 100 is always Balanced. Changes apply mid ride, stick on that device, and Copy settings link carries them to another one. A bot rides the course after each change and says what a great run is now, and whether flips still pay. The course never changes with the knobs, and best times are kept apart for each setting. The knobs are `KNOBS` and `PRESETS` in `ride.js`; to ship a new feel, change the `Default` preset.

**Recorded runs.** The last 60 runs are kept on the device, restarts included: every press, how each landing went, the course, the knobs and the screen. Nothing is sent anywhere. Copy my runs in the Tune panel copies them, and `node runs.js < pasted.txt` rides each one again exactly and sums them up. Bump `VERSION` in `ride.js` when the physics change.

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
