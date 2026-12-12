# Monstros · El Polvorín

[Play the duel](https://sergrdz.pages.dev/labs/monstros/) · [3D garage](https://sergrdz.pages.dev/labs/monstros/?garage=1) · [Watch a round](https://sergrdz.pages.dev/labs/monstros/?duel=1)

Los Cobres and Las Ánimas are two fictional cartel crews disputing a scrapyard in Sonora. Choose Cinder, Vanta or Chalk, then take the wheel against the other crew. Play a single duel or a first-to-two series. A draw awards neither side a point. Each subsequent round gets a fresh seed. Golden hour, blue hour and overcast lighting rotate across the series.

![Cinder in the garage](./garage.webp)

## Driving

| Input | Action |
|---|---|
| W / S or up / down arrows | Forward and reverse |
| A / D or left / right arrows | Steer |
| Space or primary mouse button on the canvas | Fire arcade pulses |
| Q / E | Manual aim |
| Shift / X | Boost and brake |
| P / R | Pause and resume, or reset the current round |

On a touchscreen hold multiple controls at once. The settings button opens the driving guide, graphics and touch options. The garage lets you rotate each vehicle, zoom and preview wear. Watch mode runs a seeded computer duel. The replay studio saves and checks individual rounds. Scores in the surrounding series do not change the 30-tick simulation.

## Local run

Serve the repository root with a static web server and open /labs/monstros/. Three.js and OrbitControls are included locally under their accompanying MIT license. The Anton typeface is included under the SIL Open Font License. Direct links with ?play=1, ?duel=1 and ?embed=1 are supported. Use ?plan=1 to check the overhead renderer on a WebGL-capable device.

The 3D camera interpolates between fixed simulation states. Lower detail limits the render rate. Reduced motion quiets camera animation and impact effects. The overhead canvas shares the same inputs, simulation and replay data. Sound is synthesized locally and starts only after you enable it.

From the repository root:

```text
node labs/monstros/tests.mjs
node labs/monstros/tests3d.mjs
node labs/monstros/tests-mesh-detail.mjs
node labs/monstros/tests-presentation.mjs
node labs/monstros/tests-play.mjs
node labs/monstros/series-tests.mjs
```

## Rules and evidence boundary

- Simulation time advances at 30 fixed steps per second. Playback speed affects the clock-to-tick schedule, never the step calculations.
- Two fictional units move around geometric cover and emit abstract arcade pulses. A pulse that meets cover disappears; a pulse that meets the other vehicle subtracts invented shield points.
- The seed drives one documented 32-bit linear congruential generator. Movement order, event order, rounding in the exported summary, and the arcade constants are fixed in `model.mjs`.
- A match ends when a shield reaches zero or at 2,400 ticks (80 simulated seconds). At the time limit, the greater proportion of initial shield remaining wins. Equal proportions draw.
- This is an intentionally small simulation. Movement and collision checks use discrete ticks, not continuous physical dynamics. The units are arbitrary game coordinates. There is no physical calibration or real-world inference.
- Pulses are capped at 40 and the event ledger at 400 entries. Exported values contain setup, bounded events and a deterministic result rather than executable code.

## Replay verification

Export is available at tick zero, during a match, and after completion. The browser import accepts JSON up to 256 KiB and routes supported schemas to their own verifiers. Watch exports retain `monstros-replay/v1` and `monstros-arena/v1`; `replayRecord()` reconstructs that autonomous match from its setup. Drive exports use `monstros-play-replay/v2` and `monstros-drive/v2`; `replayPlayRecord()` executes the saved canonical input runs and compares the result and event history. A run is `[ticks, throttleMilli, steerMilli, aimMilli, flags]`; axes are bounded integers at thousandth resolution, with flags for fire, aim assist, boost and brake. Runs are positive, adjacent equal runs merge, and total input length equals the tick count. Changed inputs/results/events, noncanonical runs, unsupported versions and terminal tick padding are rejected.

This establishes consistency with this engine, not authenticity or a digital signature. An author can construct a new valid replay by running the public rules. Keep the engine version with the replay; future rule changes require a new version.

## Source

`model.mjs` contains the unchanged pure fixed-step transition and replay verifier. `app3d.mjs` owns playback, controls, status and downloads. `scene3d.mjs` owns the renderer, cameras, lighting, particles, tracers and resource teardown. `trucks3d.mjs` constructs the authored meshes and reversible damage states. `terrain3d.mjs` builds the seeded ground, ruts, vegetation, hills and yard structures. `app.mjs` retains the prior 2D presentation for source history and is not loaded by this page.

`play-model.mjs` adds the separate pure driving engine: gradual acceleration, reverse, speed-dependent steering, independently aimed turret, boost, bounded collisions, a progressing opponent, and swept pulse intersections. All mechanics remain invented arcade choices. `input3d.mjs` contains keyboard and pointer ownership; it never handles editable fields as driving input, clears held controls on pause/focus loss, and captures touch pointers until release/cancellation. `tests-play.mjs` adds 33 checks for mechanics, collisions, deterministic recorded actions and hostile replay inputs. Together with the existing suites, this revision has 84 passing headless checks; UI and GPU behavior are verified separately.

`tests.mjs` exercises determinism, bounded completion, reset behavior, input gates, partial replay, tamper rejection and output ownership. `tests3d.mjs` checks geometry, damage reset, anchors and terrain contracts. The UI calls game shield points “hull” without changing the replay schema or interpreting those points as armor strength.

The detail revision adds compound tapered and chamfered cab/hood sections, rounded tire profiles and staggered tread, recessed wheels, chassis shafts, leaf springs, dampers, door hardware, and closed plate meshes whose vertices dent progressively. Repair restores the original vertex positions exactly. `tests-mesh-detail.mjs` checks these contracts. `presentation3d.mjs` builds the garage, sky, bounded fragment pool and wheel-trail ring buffer; seven checks in `tests-presentation.mjs` cover finite geometry, capacities, expiry and reset. `audio3d.mjs` owns the optional Web Audio lifecycle. The 14 engine, 21 original 3D, 9 mesh-detail and 7 presentation checks total 51 base checks; the driving suite brings the total to 84. Browser visuals and controls require separate verification.

A local copy of `narco-tank-1.jpg` is credited to ZestyMasterOfZesty, Wikimedia Commons, CC BY-SA 4.0. The original file is unchanged; the page displays it with responsive sizing and a saturation filter under the same license. See `source-records.json` for exact source, license, provenance limits, and file hash. The photograph-informed original truck visual studies are also provided under CC BY-SA 4.0 with that attribution; renderer dependencies retain their MIT license in `vendor/THREE-LICENSE.txt`.

The scene adds perspective cameras, rotating wheels, separately aimed roof props, recoil, muzzle flashes, tracers, dirt plumes, impact debris, bent panels, damaged lamps/windows, scorch, smoke and a wreck stance. Terrain relief and effects are cosmetic and do not change the deterministic match. Historical organization attribution stays in the cited archive. Cartel Kit's published-source model audit remains a separate, attributed research artifact.
