# sandbox

Terence's playground for fast prototypes. See README.md for how experiments are laid out.

- Each experiment lives in `experiments/<slug>`. Keep README.md's table and the root `index.html` gallery up to date.
- Commit and push to main; GitHub Pages deploys it. Give the live URL when done.
- Make decisions and say what you chose, rather than asking.
- Brainstorming or picking a new idea: use the `antialgorithm` skill (`.claude/skills/antialgorithm`, from mankidev/antialgorithm). On top of it, skip weak ideas before Terence sees them: check memory for ideas he already rejected, name the nearest existing product (the difference must be in what you do, not the look), and drop anything without an instant first ten seconds on a phone or a reason to share. Show one idea at a time.

## Graduating a project out of the sandbox

When an experiment becomes a real product (its own server, app or store listing), it moves to its own repo.
Big Two was the first (terekim/big-two, 2026-11-30). Every time:

1. **Terence creates the repo.** An empty, private repo under terekim with the project's name: no README, no
   license. Ask him to; don't create it yourself.
2. **Move it with its history.** This clone is shallow, so first `git fetch --depth=1000 origin main`, then
   `git subtree split --prefix=experiments/<slug> -b <slug>-export`, clone that branch to `/home/user/<slug>`,
   rename it main, set origin to the new repo and push. Delete the export branch afterwards.
3. **Give it its own root.** A README (what it is, the folder layout, how to run and deploy it), a CLAUDE.md (notes
   for future sessions: commands, what must stay in sync, the design rules, open work), and a `.gitignore`.
   Tidy loose files into folders (Big Two's comparison pages went to `design/`).
4. **Host it off GitHub Pages.** Free GitHub Pages doesn't serve private repos. Serve the web version from
   Cloudflare (Worker static assets or Pages), connected to the new repo so every push to main deploys. If there's
   a server, let it serve the web version too, so the page and the server share one address.
5. **Fix every link.** Absolute URLs (link preview images, share links, allowed origins) point at the new address
   once it exists.
6. **Retire the sandbox copy.** Once the new address is live, replace `experiments/<slug>` with a small page that
   redirects there, and mark it graduated (with the link) in README.md and the gallery.
7. **Suggest a fresh chat.** When the move is done, tell Terence it's a good point to start a new chat in the new
   repo. Make sure its CLAUDE.md has an "Open work" list so the new chat picks up where this one stopped.
