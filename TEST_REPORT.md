# Orbit Sling — Test Report

Date: 2 Dec 2026 (WIB). Tester: builder B (automated Playwright Chromium + headless Node simulation). Finisher pass 2 Dec ~20:50 WIB: wave-1 softening, new game-over headline, re-shot cover.

## How it was served

- `node serve.ts --port 8080` (the repo's own static server, stdlib only), game at `http://localhost:8080/`.
- Playwright Chromium (chromium-1255 from `~/.cache/ms-playwright`), viewport 1280x720, headless.
- Driver: `/tmp/shot-tool/shoot.mjs` — loads each `?shot=` URL, waits for `window.__shotReady`, screenshots as JPEG quality 82, then runs a live input test. Game-over + restart checked separately by `/tmp/shot-tool/over-restart.mjs`.

## Live play-test (real keyboard + mouse, no shot params)

Inputs sent, in order:

1. `Space` — launch from the title screen.
2. `ArrowUp` held 900 ms, `ArrowRight` held 700 ms — nudge thrust.
3. `Space` held 400 ms — brake.
4. Mouse drag from (640, 430) to (560, 500) and release — sling (aim preview + impulse).
5. `P` — pause (screenshot `/tmp/shot-tool/live-pause.jpg`), `P` again — resume.
6. Waited 2 s more (screenshot `/tmp/shot-tool/live-play.jpg`).

Result: canvas 1280x720 present, status line read `Playing.` after resume; the pause screenshot shows the PAUSED panel.

## Game over + restart (real keyboard, no shot params)

`/tmp/shot-tool/over-restart.mjs`: launched with `Space`, then thrust blindly in rotating directions. The ship died after 51.1 s — status `Game over. Final score 1725. Best 1725. Press R to fly again.` — then `R` restarted the run: status `Playing. 3 hull credits. Collect every shard to warp on.` 0 console errors during this run.

## Console errors / network

- Final run: **0 console errors, 0 failed requests, 0 responses >= 400.**
- First run (original build) showed 2 console errors, both `Failed to load resource: 404` for the browser's automatic `/favicon.ico` request. Fixed by adding `<link rel="icon" href="data:,">` to `game/index.html`; the re-run above is clean.

## Screenshots (real renders of the game's own code)

| File | Size | SHA-256 |
| --- | --- | --- |
| 1-start.jpg | 43,895 B | `7aeade5abcbcda9231c44d1da6fe281a3bba957d6204e4cccfc7f1ea7aa0a20b` |
| 2-play.jpg | 44,335 B | `ff8f3801b34434b9cbea60be753de5412415f0e45f294680499c2ee72e0d611d` |
| 3-end.jpg | 51,127 B | `bfcf87a5cac9dd91361c34d6c2b07158c699cddf0833c3089d5beaea8327f2e4` |
| 4-action.jpg | 41,869 B | `07e2a3c29cfab84ab7ebf915ed9f299924f34ce1443e534af05e62817e141602` |

All four are under the 256 KiB cap, 1280x720 (long side 1280, short side 720).

Shot states (from `shots.json`, all deterministic):

- `1-start.jpg` — `?shot=play&seed=19`: mid-action cover, wave 2, score 002475, hull 2/3, 5 shards left, ship top-left with a long comet trail among planets and mines.
- `2-play.jpg` — `?shot=play&seed=16`: live play, wave 2, score 002150, hull 1/3, 8 shards left, ship mid-field near a shard.
- `3-end.jpg` — `?shot=end&seed=1`: game over, headline `LOST TO THE VOID`, FINAL SCORE 16550, WAVE 4, BEST 16550, `PRESS R TO FLY AGAIN`, hull 0/3.
- `4-action.jpg` — `?shot=play&seed=10`: wave 2, score 004150, hull 1/3, 4 shards left, ship bottom-right with trail among mines.

The title screen is no longer one of the four screenshots (the cover is now mid-action gameplay); the title screen still exists in the game itself. Every shot shows the full HUD: score top centre, hull top-left, wave top-right, shards remaining under the score, velocity gauge bottom-left.

## Determinism check

`?shot=play&seed=1` captured twice in the same run, JPEG quality 82:

- run 1: `b11977c41d938bc32d62eabfd5fa9075fcb7567c9d3d26ff561173ac2a8eed35`
- run 2: `b11977c41d938bc32d62eabfd5fa9075fcb7567c9d3d26ff561173ac2a8eed35`
- Identical: **true** (byte-identical, not just near-identical).

## Autopilot scan (headless Node, `sim.mjs` / `scan.mjs`)

The shot autopilot (proportional navigation + gravity-integrated danger check) was scanned over seeds 1–20 for the 30 s play scene.

- Before the wave-1 softening: survives the full 30 s on 3/20 seeds (4, 8, 12).
- After the softening: survives the full 30 s on **11/20 seeds (1, 5, 6, 7, 8, 10, 12, 13, 16, 18, 19)**. Survivors score 300–4,775 and reach wave 2 on 5 of them; the other 9 seeds still end in game over, so the opening is gentler without being trivial. The reckless end-scene pilot still dies naturally on all seeds 1–6 (scores 1,650–16,550, waves 2–4).

What the softening changed (all wave 1 only, except invulnerability): mines 4 → 2, planets 3 → 2, well gravity ×0.5, post-crash invulnerability 2.0 s → 4.0 s. A crash-cause diagnostic (`/tmp/shot-tool/diag.mjs`) showed ~90% of autopilot deaths were planet hits, which is why gravity, not mines, was the lever that moved survival; lengthening invulnerability alone changed nothing (crashes are spaced out, not double-hits). The comet trail was also lengthened (42 → 64 points) so the play frame reads busier at thumbnail size.

## Dossier build

- `rm -rf out && MAKEFUN_OUTPUT_DIR=out node main.ts` → exit 0, `main.ts: wrote out/dossier.json`.
- `out/dossier.json`: 293,296 bytes, SHA-256 `23526fe39fb2df29f5a25294b36bb4212b586dbb702a65efe89012484ca9dfdc`.
- `out/` removed afterwards (it is git-ignored).
- `game/`: 9 files, 48,922 bytes total — well inside the 993-file / 48 MiB caps.
- `vendor/makefun-game.ts` verified byte-identical to the kit copy (`diff` clean).

## Known defects / tuning notes

- The end scene for a seed where the reckless pilot survives the 600 s cap ends the run by forcing hull to 0 while keeping the earned score (documented in `shots.js`); no seed used for the shipped screenshots hits that fallback (seed 1 dies naturally at wave 4).
- Audio is synthesized WebAudio only and starts on first input; headless screenshots are silent by design (no user gesture), and no audio path was observed throwing.
