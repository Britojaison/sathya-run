# Sathya Run — IDE agent handoff

Prepared on December 16, 2026 from the current project files.

## Product and user intent

Build a premium mobile browser endless runner for Sathya’s Jayanagar electronics showroom in Bengaluru. Players register with a name and mobile number, verify an SMS OTP, play, and see their position on a global leaderboard after each run. The highest eligible verified score wins a prize. The prize is undecided.

The user wants the game live as soon as practical and the competition to end on January 3. January 3, 2027 has been used as the working date. The exact closing time remains a proposal. Previous discussion proposed 23:59:59 IST.

The immediate priority is visual quality and asset integration. The user supplies free models and wants their visible detail preserved. They specifically requested removing geometry hidden from the game camera and varying tree heights. Continue from the existing game and assets.

The reference images in concepts/ establish the art direction. They are generated concept illustrations. Actual runtime graphics, loading and performance need separate evaluation.

## Current implementation and limits

This is a local, playable practice prototype. Implemented features include three-lane running, arrow keys and touch swipes, jump, slide, obstacles, collectibles, pause, game over, restart and a local personal best. The character, rickshaw, three tree types, four shops and one parked bus are integrated.

Authentication, SMS delivery, database, server scoring, global rankings, competition cutoff, admin dashboard, audio and deployment remain to be implemented. The home artwork contains a leaderboard illustration, but there is no functional leaderboard screen. The prototype must not be used to award the prize.

Existing code is JavaScript with Three.js 0.186.0 and Vite 7.3.8. Playwright 1.58.0 is installed as a development dependency. React and TypeScript were discussed, but neither is currently installed. There is no backend or database.

Recommended production direction is Three.js, TypeScript for shared simulation, Node.js with Fastify, PostgreSQL, an SMS OTP provider, and CDN-backed hosting for static assets. These are planned choices. Hosting and SMS providers remain open.

## Open and run the project

Current workspace on the original Mac is:

```text
/Users/brito.jaison88gb.in/88GB/sathya_run
```

Use a current Node.js version compatible with the locked Vite dependency. Node 24 was used during development.

```sh
cd /Users/brito.jaison88gb.in/88GB/sathya_run
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```

Open http://127.0.0.1:5173/. Start the server again if it has stopped. Localhost works on the computer running Vite. Phone testing requires an accessible development host or HTTPS staging URL.

```sh
npm run build
npx vite preview --host 127.0.0.1 --port 4173
```

Vite writes the production bundle to dist/. public/assets/ is copied into dist/assets/. A warning about a large JavaScript chunk currently appears. There are no lint, typecheck or unit-test scripts.

```sh
node smoke.mjs
```

The smoke script expects the development server on port 5173 and Google Chrome installed. It checks start, pause/resume, collision, retry and control entry points, and writes screenshots to /private/tmp/. Adapt those paths on another operating system. It logs page errors without failing on every error. A successful exit alone is insufficient evidence of visual quality.

## File map

All paths below are relative to the project root, for portability.

| File or directory | Responsibility |
|---|---|
| index.html | Page structure, CSS, home panel, HUD, pause and result panel |
| game.js | Scene setup, game state, inputs, camera, simulation, collisions, scoring and render loop |
| world.js | Road, kerbs, vendor carts, showroom image plane, lights, fallback runner and obstacles |
| runner.js | Loads the custom rigged character and drives procedural skeletal animation |
| trees.js | Three tree varieties, per-tree height/width, instancing, distance levels and canopy shadows |
| shops.js | Loads and repeats four shops and one parked bus |
| public/assets/ | Runtime models and brand images |
| concepts/ | Art direction images and some historical gameplay captures |
| character/ | Front, side and back reference PNGs and a historical gameplay screenshot |
| runner-views.zip | Three character reference images |
| smoke.mjs | Existing browser smoke check |
| package.json and package-lock.json | Scripts and dependency versions |
| dist/ | Generated build output |

## Coordinate system and gameplay contract

Three.js uses Y up. The runner stays near world Z = 0, faces negative Z and changes X. The street and obstacles move toward positive Z.

| Setting | Current value or behavior |
|---|---|
| Lane centres | X = -2.4, 0, +2.4 |
| Camera | X follows player × 0.61, Y = 3.18, Z = 6 |
| Camera target | X follows player × 0.6, Y = 1.48, Z = -4 |
| Camera FOV | At least 57 degrees, expanded for portrait width |
| Speed | min(18, 9 + distance × 0.012) world units per second |
| Jump | 0.84 seconds, sine arc with 1.72-unit peak |
| Slide | 0.78 seconds |
| Score | floor(distance) + 10 × collected bolts |
| Local storage | sathyaBest |
| Street repetition | 160 units |
| Obstacle pool | 9 objects, 171-unit recycling span |
| Coin pool | 36 objects, 108-unit recycling span |
| Pixel ratio | Capped at 1.6 |

The state strings are home, run, pause and over. Hidden browser tabs pause active gameplay. Render frames subdivide elapsed time into steps up to 1/60 second and discard elapsed time above 0.12 seconds. This is not yet a deterministic fixed-tick simulation.

Obstacle types are inferred from array index modulo 3. Type 0 is the rickshaw, type 1 is a jumping barrier, and type 2 is a sliding barrier. Collisions use approximate X/Z thresholds. The rickshaw Z threshold is 1.38, barrier threshold is 0.37 and X threshold is 1.23. Jump barriers require jump height of at least 0.84. A slide timer clears the sliding barrier.

Math.random chooses recycled obstacle lanes. There is no seeded generator or replay verifier. Before adding more obstacle types, introduce an explicit type and collision definition instead of expanding index-based assumptions.

## General asset replacement procedure

1. Keep the original model and a backup of the currently working runtime GLB.
2. Inspect bounds, orientation, triangle count, UVs, material slots, embedded images, skeleton and clips.
3. For OBJ, collect the referenced MTL and all textures. An OBJ alone cannot carry skeletal animations. Resolve texture filenames and relative paths.
4. For Blender assets, pack textures before transfer. Save a source .blend alongside its exported runtime versions.
5. Export GLB with Y up, consistent scale and a deliberate ground pivot. Verify embedded textures by opening the GLB outside its source folder.
6. Create an optimized derivative appropriate to the asset’s screen size. Keep silhouettes, UV seams, logos, facial features and animation joints intact.
7. Put the runtime file under public/assets/ and update the loader path and model-specific transform.
8. Test the normal Play Now entry point, all lanes, close passes, repetition boundaries, pause and restart.
9. Run the production build and check the production preview. Absolute /assets/ paths currently assume deployment at the domain root.

The runtime GLBs work independently of original Downloads files. Generation scripts from this session live in temporary folders and are not a portable asset build pipeline. Establish a versioned pipeline before regenerating assets routinely.

Changing a visual model does not automatically change its collision shape. Tune collision dimensions separately and verify fairness from the player’s view.

## Character integration and replacement

Runtime asset is public/assets/runner.glb, approximately 2.56 MB and 41,998 triangles. It preserves the supplied 2K colour texture with JPEG compression. The original was an approximately 794,410-triangle OBJ with a PNG texture. A custom 13-bone skeleton and approximate skin weights were generated.

runner.js expects these exact node names:

```text
Hips
Spine
Head
ThighL ShinL FootL ArmL ForearmL
ThighR ShinR FootR ArmR ForearmR
Runner
```

Runner must be a skinned mesh with a single material and a colour texture at material.map. The source geometry is approximately one unit tall. setupRig scales it by 2.12 and drives its bones directly.

loadRunner(scene, placeholder, fallback) returns an update function accepting player X, jump height, slide timer, stride phase and delta time. It keeps the fallback visible until the model is ready.

The exported GLB includes the rig, but animation is implemented in runner.js. An external GLB viewer will not automatically play the game’s run cycle. Skin weights, shoulder deformation, foot contact and slides need further animation polish.

For a different rigged model:

- Inspect bone names and bind pose and add an explicit mapping.
- Update setupRig and its height, sole offsets and pose values, or replace the controller with AnimationMixer clips.
- For clip animation, map idle, run, jump, slide and fall explicitly. Blend transitions and choose in-place clips, since game.js owns movement.
- Test root motion, foot placement, backpack deformation, jump peak and slide clearance.
- Use SkeletonUtils.clone for independently animated character copies.
- Add an explicit animation reset method. The current phase < 0.03 reset condition may miss the first update after a restart.

Original character source on this Mac:

```text
~/Downloads/66f1e3dea44309219b4b89167af00d1a/
~/Downloads/untitled folder/66f1e3dea44309219b4b89167af00d1a/
```

## Rickshaw integration and replacement

world.js loadRickshaw() loads three GLBs and creates a Three.js LOD.

| Asset | Triangles | Switching distance |
|---|---:|---|
| auto-rickshaw.glb | 60,429 | Close |
| auto-rickshaw-mid.glb | 15,666 | 12 units with hysteresis |
| auto-rickshaw-far.glb | 3,673 | 24 units with hysteresis |

These shells were derived from progressively simplified geometry and trimmed using sampled camera visibility. They are specific to the current camera, orientation and driving direction. The result is not mathematically guaranteed invisible from every possible future camera.

All three use a shared source pivot. The loader scales by 1.7 / 0.606024, rotates Y by π and applies a specific position offset. Recalculate this transform for a replacement. Do not centre each LOD independently, because it can visibly jump during switching.

The supplied original had geometry only. Current colours are approximate vertex paint. It still needs separate convincing glass, canopy, tyre, metal and lamp materials.

The user prefers retaining visible exterior detail and removing hidden faces. Preserve interior parts visible through open sides. Recheck any cropped geometry if adding reflections, dynamic shadow casting, different cameras or a vehicle turn.

## Tree integration and replacement

Runtime assets are avenue-tree.glb, birch-tree.glb and blossom-tree.glb, together approximately 2 MB. Names are internal identifiers rather than verified botanical species.

Every tree GLB must expose mesh nodes named near, far and canopy. trees.js assumes:

- near and far are alternative trunk/branch meshes.
- canopy has one material with a loaded colour texture at material.map.
- Geometry includes valid bounds. Compute boundingBox and boundingSphere explicitly if a new loader/export leaves them absent.
- Foliage is arranged as four-vertex cards. The shadow generator samples every fourth vertex.
- Trees are grounded at Y = 0 and have positive canopy height.

The original trees had millions of polygons. Current versions retain simplified trunks and branches and rebuild foliage clusters from recovered original leaf/petal images. Crown shapes and low branches were adjusted for camera clearance. Current foliage is an approximation of the original arrangement.

Near tree totals are approximately 10,029, 9,316 and 11,029 triangles. Branch detail decreases at Z = -25. The canopy is shared between levels. Alpha-masked foliage uses embedded WebP textures and EXT_texture_webp.

Each entry in rows is [speciesIndex, heightMetres]. Species indices are 0 avenue, 1 birch and 2 blossom. A null entry leaves a gap. Heights deliberately range from 6.5 to 16.2 metres. Left and right sequences differ.

Width varies independently. The code narrows low crowns whose rotated geometry could intrude into the runner’s view. Preserve this check when changing heights or placements.

Rendering uses InstancedMesh batches with per-frame instance matrices. Trees outside Z -88 through +16 are excluded. Shadows use reusable transparent canopy masks on road planes. These are approximate projected shadows.

For a new tree type, add a GLB satisfying the node contract, extend varieties and rows, then inspect canopy coverage and every lane. For a materially different foliage structure, update shadowMaterial rather than relying on four-vertex sampling.

## Shops, bus and showroom

shops.js loads public/assets/shops/shop1.glb through shop4.glb and bus.glb. The shops repeat every 160 units. Four varieties alternate along both sides. Right-hand indices 1–3 are reserved for the Sathya showroom.

Shops are rotated by side × π/2. Their street edge is positioned behind the footpath using model bounds. Each source can have a different front axis. A generic rotation does not prove every storefront is correct. Inspect individual façades when replacing or finishing them.

shop1 has textures recovered from the matching BlenderKit source. shop2 has an MTL but missing referenced images. shop3 references Melt_Shop.mtl and shop4 references 3d-model.mtl, both absent from the supplied folder. These three have temporary materials.

The bus references a missing Untitled.mtl and also uses temporary material. It was reduced with a Blender Decimate modifier. It is parked at X = -5.85 with an initial Z of -47. It is decorative and has no collision. To make it a gameplay obstacle, add an obstacle type, spawning rules and collision dimensions, then preserve a reachable escape lane.

Current shops are roughly normalized to an eight-unit footprint. The bus is roughly ten units long. Review model proportions and orientation against the street.

The showroom is still a textured image plane using public/assets/store.jpg. Its large red trim and image are created in world.js. A custom 3D storefront remains future work. public/assets/logo.png is the supplied official logo.

## UI, effects and sound replacement

index.html contains inline CSS and the DOM. game.js queries existing selectors such as #home button, nav, #result, h1 and strong. When replacing the interface, update those references or retain compatible elements.

Home imagery is in concepts/home.png. Artwork includes rendered text and button imagery. Replace baked UI elements with real accessible controls during production UI work to avoid duplicate or misleading controls.

The layout is portrait-first with a desktop width constrained by viewport height. Check small phones, orientation changes and browser safe areas.

world.js owns hemisphere/sun lighting, fog and the sky gradient. game.js owns renderer resolution and the character shadow. trees.js owns foliage shadow masks. Current lighting has no full production shadow system.

Add sounds through an audio manager unlocked by a user gesture. Provide mute controls, pause handling and licensed audio. Audio is currently absent.

## Validation and known shortcomings

Completed historical checks included successful Vite builds and Chrome gameplay captures, model loading, pause/resume, collisions and restart. Latest code changes should be checked again in the target environment.

Real phone performance, long sessions, weak networks, Safari, context loss and campaign load have not been validated. No production performance or capacity guarantee has been established.

Review these issues before release:

- Initial loading lacks coordinated progress and retry UI. Models can appear after play starts.
- Character and asset failures mostly log to the console.
- Runtime assets, procedural controls and asset transforms are tightly coupled.
- Dense prototype code needs careful modular refactoring as features are added.
- Source generation scripts and original assets are outside the repository.
- Most shop and bus textures are missing.
- Imported shop facing, scale and ground contact need a dedicated per-model review.
- Character motion is procedural and still needs refinement.
- Trees use simplified foliage and approximate shadows.
- Previous sessions reported a 404 in Chrome. Identify the URL before classifying it as harmless.
- Asset rights and attribution details have not been recorded.
- The build reports a JavaScript chunk above 500 KB and home artwork is several megabytes.
- The app uses root-relative asset URLs, which need configuration for subpath hosting.

## Optimization and asset quality policy

Optimize according to measured visibility and cost. Compare the original and runtime derivative at the same game-camera angle and phone resolution. Preserve exterior silhouettes, essential textures and animation joints.

Use LODs with consistent transforms and shared materials. Profile foliage overdraw, draw calls, shader cost and texture memory as well as triangle count. Prefer alpha masks for foliage where appropriate. Instance repeated props and pool obstacles. Dispose resources only when they are no longer shared.

Consider geometry compression and KTX2/Basis texture compression after establishing a repeatable pipeline and decoder setup. They are not configured universally in the current game.

Proposed targets are 60 FPS on capable phones and 30 FPS on a supported budget Android device. Measure frame times during busy scenes, memory after repeated runs, download size and time to first play. Set final budgets from real measurements.

## Production roadmap and acceptance criteria

### Milestone 1 — Finish the art and asset pipeline

Recover missing textures, review all models from the gameplay camera, improve rickshaw materials, refine character animation, create a real 3D Sathya storefront, and add road/pavement materials. Preserve tree height variety. Establish versioned source conversion scripts, manifests and asset licence records.

Acceptance means complete assets load correctly, silhouettes and brand marks remain clear, lanes remain readable and the target phones meet agreed performance budgets.

### Milestone 2 — Stabilize gameplay

Extract simulation rules from rendering into TypeScript, introduce a fixed tick and seeded obstacle generator, add explicit obstacle metadata and deterministic input recording, and handle reset, pause, retries and game interruption.

Acceptance means the same seed and tick-indexed input log produce the same score and collision outcome in browser and server. Add targeted tests for frame-rate differences, impossible inputs and collision boundaries.

### Milestone 3 — Registration and OTP

Build name/mobile registration and OTP request/verification screens. Use server-side provider credentials, expiry, retry limits, resend cooldowns and durable sessions. Resolve the live SMS provider and approved sender setup with Sathya.

Store normalized phone numbers privately. Public leaderboard names should use a controlled display form. Keep optional marketing consent separate from competition participation. Provide privacy and contest terms based on the actual campaign.

Acceptance includes first-time registration, returning login, expired/incorrect codes, delivery failures, abuse limits and session expiry on actual devices. Development OTP helpers must be explicitly disabled in production.

### Milestone 4 — Verified scores and rankings

Suggested API surface, subject to implementation design:

| Endpoint | Responsibility |
|---|---|
| POST /auth/otp/request | Start a verification challenge |
| POST /auth/otp/verify | Verify and create a session |
| POST /runs | Issue a run ID, seed, rules version and expiry |
| POST /runs/{id}/finish | Accept input events and verify the run |
| GET /leaderboard | Return paginated verified rankings |
| GET /me/rank | Return personal best and current rank |
| GET /campaign | Return server campaign status and closing time |

Suggested PostgreSQL entities are players, auth challenges/sessions, campaigns, runs, best scores and admin audit events. Store run seed, rules version, start time, received time, validation result and input log or replay reference.

Recompute scores on the server. Treat duplicate submissions idempotently and update personal best and rank data transactionally. Define strict event count, tick, duration and payload limits. Record server timing and session ownership.

A valid replay alone cannot prove a human played it. Add anomaly review and winner verification. Publish contest rules before opening ranked play.

Proposed ranking policy is one entry per verified mobile number, highest valid score, and earliest server-verified achievement as the tie-breaker. Attempts are unlimited in the proposal. Eligibility, shared phone behavior and exact tie rules require campaign agreement.

### Milestone 5 — Deadline and campaign administration

January 3, 2027 is the assumed campaign date. The proposed 23:59:59 IST time corresponds to 18:29:59 UTC on January 3. Keep the timezone explicit and persist a server-enforced timestamp.

Define whether runs must finish and arrive before the deadline or whether a limited completion grace period applies. Earlier planning proposed rejecting late submissions. Confirm and publish the rule, including how pre-deadline submissions awaiting validation are treated.

Enforce closure on every ranked write even if the scheduler fails. Stop new ranked starts, settle eligible pending validation, archive an immutable final standings snapshot and review the leader before declaring a winner. Practice play can continue.

The admin dashboard should expose campaign status, participation, OTP delivery metrics, suspicious runs, replay review and winner contact details to authorized staff. Record disqualification reasons and admin actions.

### Milestone 6 — Deploy and operate

Choose hosting for static assets, Node API and PostgreSQL. Configure HTTPS, secrets, database backups, migrations, errors, metrics, health checks and rollback. Cache fingerprinted assets at the CDN. Keep the HTML and campaign status appropriately fresh.

Test the complete OTP-to-ranked-result flow, concurrency, duplicate submissions, cutoff boundaries, invalid replays, high traffic and recovery from failure. Load-test against the expected campaign size. Start with a staff pilot before public launch.

## Proposed future extensions

After the core competition works, consider Kannada/English UI, shareable scorecards, an in-store television leaderboard, participation coupons, more characters, additional Jayanagar zones and recurring campaigns. These are optional ideas. Prize details remain configurable and undecided.

## Source assets and temporary tooling on the original Mac

Current source folder is ~/Downloads/untitled folder/. It contains tree1.obj, tree2.obj, pinktree1.obj, shop1.obj through shop4.obj, bus.obj, some MTL files and earlier reference assets.

Original rickshaw is ~/Downloads/a9e439c76cace8a7bbe87bb2f09ac694.glb. Official showroom photo is ~/Downloads/Sathya Jayanagar 1.jpg. Official logo was supplied under ~/Downloads/Sathya Logo/Removed Tagline/Sathya Logo English.png.

Recovered BlenderKit sources are under ~/blenderkit_data/models/. Preserve source and licence information when transferring them.

Temporary working folders include /private/tmp/sathya-cull, /private/tmp/sathya-character, /private/tmp/sathya-trees and /private/tmp/sathya-buildings. They contain Python, Node, C++ and Swift scripts, intermediate geometry and test screenshots. They have absolute paths, dependencies on other temporary files and experimental passes. Audit and port them before reuse. Temporary files can disappear.

Blender 4.5 LTS is installed at /Applications/Blender.app/Contents/MacOS/Blender on the original Mac. BlenderKit/Blendkit was installed for that profile. Blender is an asset preparation tool and is not required to run the exported web game.

## Suggested prompt for the receiving Iremove thee sathya billboardDE agent

Read IDE_AGENT_HANDOFF.md and inspect the current project before editing. Continue Sathya Run, a premium mobile browser runner for the Sathya Jayanagar store. The user is currently prioritizing assets and visual quality. Preserve the playable flow, supplied brand assets and varied trees. Verify each replacement in the real game camera, handle materials and LOD transforms explicitly, and report measured results. Recover the missing shop and bus textures where available, otherwise identify the specific missing files. Keep production authentication, verified scoring and the January 3 competition roadmap in view. Implement the next user-requested milestone and distinguish completed behavior from proposals.
