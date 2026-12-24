# DRIFT CITY

A 3D open-world driving and drifting game for the browser (computers and phones, in landscape).
It is built in stages:

- **Stage 1** was the foundation: a downtown city, one detailed car (the Rondo S2), real car physics and two camera views.
- **Stage 2** added:
  - day and night, with lit windows, street lamps and headlights
  - a ring highway with long curves, link roads across a grass belt, and a harbour district
  - skid marks, tyre smoke and grass that grips less
  - a minimap and a full map

- **The Neon update (0.3)** makes it look and play like the user's concept picture:
  - a neon night city: signs, a Ferris wheel and cherry trees
  - wet mirror roads (Medium/High)
  - a new title screen and HUD
  - drift scoring with combos, money and the Drift Challenge
  - a garage of 5 original cars, paint and wing customizing, and saved progress
  - tabbed settings

- **0.4** adds rain, headlight beams, a lit elevated expressway, hands on the wheel and crash sparks.

- **0.5** adds rain on the camera lens, tyre spray, neon light streaks and live car reflections.
- **0.12 (this version)** adds the mountain pass, real slopes and three missions.
- **Stage 8, first part (0.11)** added crash damage with repair spots, an engine sound for each car, working mirrors, photo mode, and draws only what you can see.
- **Stage 7 (0.10)** added races against computer rivals, nine missions with stars, ranks, nitro, a shop, fast travel, body kits and a new design for every screen.
- **Stages 3 to 6 (0.9)** added six events with medals, traffic and people, tuning parts and selling cars, and changing weather with wet grip.

Later stages add an Android app.

## Play it

- Online: https://keithraphaelkeiji-123.github.io/BiyaheTa-Bai/drift-city/
- On your computer: the game uses JavaScript modules, so it must be served by a small web server (opening
  `index.html` straight from disk will not work). From the repository root:

  ```
  cd driftcity/web
  python3 -m http.server 8000
  ```

  Then open http://localhost:8000 in Chrome, Edge, Firefox or Safari.
- One-file copy (opens straight from disk, no server): `python3 driftcity/tools/single-file.py drift-city.html`

## Controls

| Action | Keyboard | Touch (phone/tablet) | Game controller |
|---|---|---|---|
| Gas | W or ↑ | GAS | right trigger |
| Brake / reverse (hold when stopped) | S or ↓ | BRAKE | left trigger |
| Steer | A D or ← → | slide your left thumb (or arrows, or tilt) | left stick |
| Handbrake | SPACE | HAND BRAKE | A or X |
| Change camera | C (or V) | 🎥 | Y |
| Start the event you stopped at | E or Enter | START | B |
| Map | M | 🗺 | |
| Next song | N | Settings > Audio | |
| Reset car onto the nearest road (anywhere, including the ring) | R | ↺ | Back/Select |
| Pause | ESC (or P) | ❚❚ | Start |

How to drift: turn in, tap the handbrake, then hold the gas and steer the other way (countersteer) to hold
the slide. Lift off and straighten up to grip again. Full throttle with full lock from a slow speed also kicks
the rear out (power oversteer).

## How it is built (architecture)

- **No build step, no game engine.** Plain JavaScript modules plus **three.js 0.187** (the 3D library, a copy
  in `web/vendor/`, about 940 KB). Nothing is downloaded from other websites while playing.
- **Own car physics instead of a general physics engine.** General engines (Rapier, Cannon, Ammo) give
  "a box on springs". Making those drift well needs a lot of hidden tuning and adds a 1–2 MB download. Racing
  games use a dedicated vehicle model instead, and that is what this is (`core/vehicle.js`):
  - a "bicycle" model: front and rear axle
  - tyre grip curves (simplified Pacejka "magic formula"): grip rises with slip angle, then falls off as the tyre slides
  - weight transfer when braking and accelerating
  - rear-wheel drive with a friction circle: throttle uses up rear grip, which gives power oversteer
  - a handbrake that locks the rear wheels
  - an engine torque curve and automatic gears (up-shifts wait during a slide)
  - drag and rolling resistance
  - speed-sensitive steering that still lets you countersteer as far as the car slides
  - an optional drift assist that slows the spin past about 30° (it can be turned off in Settings)
  - a fixed step of 1/120 s, so it behaves the same at 20 or 144 frames per second

  Collisions use three circles along the car against boxes (buildings, parked cars, walls) and circles (posts,
  trees). The car bounces and spins, scrapes along walls and cannot pass through anything.
- **Day and night** (`core/time.js`): one game hour per real minute, or a fixed time from Settings.
  - The sun crosses the sky; colours blend through dawn, noon, sunset and night; stars and the moon come out.
  - Office windows and shop fronts light up, and street lamps glow.
  - The pools of light under the lamps are painted glow, not real lights: hundreds of real lights would be far too slow on a phone. The car's headlights are a real spotlight.
- **The wider world** (`core/outskirts.js`, `core/world.js`):
  - a 2.26 km ring highway (six lanes, four sweeping curves) with a concrete barrier and chevron boards
  - link roads from downtown across a grass belt (grass has 55 % grip and more drag)
  - the harbour south of the ring: container rows to weave through, four gantry cranes, warehouses, an open yard, the quay, the sea and a cargo ship
- **Logic separated from graphics.** Everything in `core/` runs without a browser, so the physics and the city
  plan are tested in Node by actually driving the car in numbers.
- **Built for phones too.** Everything of one kind is merged into one mesh: all roads, all sidewalks, all
  buildings of a style. Repeated objects (lamps, trees, traffic lights) are drawn as instances, and the parked
  cars are merged into a few meshes, and the player car's ~140 parts are merged into about 35 meshes. A frame is
  about 100 draw calls on Low (measured), about 165 on Medium including the shadow pass.

  There are three graphics levels, picked automatically (phones Low, computers Medium or High) or chosen in
  Settings:

  | Level | Shadows | Reflections | Glow and colour grading |
  |---|---|---|---|
  | Low | no | yes | no |
  | Medium | yes | clear-coat paint | yes |
  | High | sharper | yes | yes, plus sun rays |

## Files

```
driftcity/
  web/                      the game (this folder is what gets published)
    index.html              screens: loading, title, HUD, touch buttons, pause, settings, controls, rotate
    css/style.css           layout (landscape phones down to about 844 x 390)
    js/main.js              starts everything and runs the loop
    js/core/vehicle.js      car physics (no graphics)
    js/core/cars.js         car data (the Rondo S2: mass, engine, gears, tyres...)
    js/core/city.js         the city plan: blocks, roads, buildings, props, colliders, ground height, reset spots
    js/core/input.js        keyboard, touch and game controller
    js/core/touch-steer.js  thumb slider and tilt steering (tested in Node)
    js/core/lesson.js       the first-drive lesson
    js/core/streets.js      drift zones, speed cameras, lucky cats, near-miss combo
    js/core/daily.js        three goals a day, days in a row
    js/world/streets3d.js   their arrows, signs, poles and the golden cat
    js/core/audio.js        engine, tyre squeal, wind and crash sounds made in code
    js/core/settings.js     settings saved in the browser; graphics level picker
    js/core/rng.js          seeded random numbers (the city is the same every time)
    js/core/time.js         clock, sun direction, sky colours and light for every hour
    js/core/outskirts.js    ring highway, link roads, grass belt, harbour (no graphics)
    js/core/world.js        city + outskirts together; reset spot anywhere
    js/world/outskirts3d.js builds the ring, harbour, sea, ship, hills in 3D
    js/world/tyre-fx.js     skid marks and tyre smoke / grass dust
    js/ui/minimap.js        minimap (turns with the car) and the full map
    js/core/drift.js        drift scoring: points, combo multiplier, banking, crashes, the Drift Challenge
    js/core/save.js         money, owned cars, colours, best drift (saved in the browser)
    js/world/neon.js        neon signs and their light streaks on the road
    js/world/wet.js         wet mirror roads (a mirror camera drawn each frame)
    js/world/garage.js      the garage showroom and the car pictures
    js/core/events.js       the nine missions: routes, rules, medals, prizes
    js/core/racers.js       the race rivals and their computer driver
    js/core/progress.js     stars, ranks and bonuses
    js/core/mountain.js     the mountain: road line, ground height, slopes, rails
    js/world/mountain3d.js  the mountain in 3D
    js/core/damage.js       crash damage and the repair spots
    js/core/engine-sound.js the engine of each car, made in code
    js/world/near.js        draws only what is near or in view
    js/world/mirrors.js     cockpit mirrors; js/world/repairs3d.js repair rings
    js/ui/photo.js          photo mode
    js/core/smooth.js       Auto graphics: fewer pixels on slow devices
    js/core/signals.js      the traffic light timetable
    js/core/traffic.js      computer cars: lanes, lights, right of way, crashes, near misses
    js/core/peds.js         people walking and jumping clear
    js/core/upgrades.js     tuning parts, nitro, neon, selling
    js/core/weather.js      clear, rain, storm, fog; how wet the road is
    js/ui/events-ui.js      event list, countdown, timer, arrow, result
    js/world/events3d.js    start markers and checkpoint gates
    js/world/traffic3d.js   draws the traffic (one draw per kind of car)
    js/world/peds3d.js      draws the people and their umbrellas
    js/world/shops.js       shop fronts and the rooms you see behind glass
    js/world/streetlife.js  vending machines, café tables, bus shelters, lanterns...
    js/world/lamplight.js   street lamps that light your car, and shadows under cars
    js/world/rain.js        rain streaks round the camera, sparks from crashes, tyre spray on wet roads
    js/world/car-reflect.js live street reflections on the car (High graphics)
    js/world/city3d.js      builds the 3D city from the plan
    js/world/textures.js    asphalt, sidewalks, building fronts, shop fronts... painted in code
    js/world/sky.js         sky, sun, shadows, sky reflections
    js/world/post.js        camera effects (bloom, colour grading, sun rays, neon streaks, lens rain drops)
    js/vehicles/car-shape.js the body of each car as one smooth skin (from `body` in core/cars.js)
    js/vehicles/car-face.js paints the faces and tails: lamps, grille, plate, bumper
    js/core/music.js        the radio: three songs played by code
    assets/textures/        photo surfaces (Poly Haven, CC0; made by tools/make-textures.py)
    js/vehicles/car-model.js the 3D car with its cockpit; parked cars
    js/camera/cameras.js    chase and cockpit cameras
    vendor/                 three.js
  tests/logic.test.mjs      physics and city tests (Node, no packages)
  tests/e2e.test.mjs        browser tests: drive the real game in a hidden Chrome
  tools/single-file.py      packs the game into one HTML file (also used for the Claude artifact)
```

## Tests

```
node driftcity/tests/logic.test.mjs
NODE_PATH=$(npm root -g) node driftcity/tests/e2e.test.mjs     # needs Playwright; takes several minutes
```

GitHub runs both on every change (`.github/workflows/driftcity.yml`).

## Known limitations (honest list)

- Traffic stays on the city grid and the ring road; it does not use the link roads or the harbour. The streets are cleared during events.
- People always jump clear. You can't hit them, on purpose.
- Real reflections on wet roads need Medium or High graphics. On Low they are painted streaks.
- The cars are made in code, so they are simpler than a studio's 3D car models. Car names and designs are original, not real brands.
- There's no QUIT button: a web page can't close itself, so it would be a fake button.
- Night street light on the road is painted glow, not real light, so it does not light up the car body.
- The far hills and skyline are scenery: you cannot drive there. The world ends at the ring barrier and the harbour walls.
- Car damage is not shown, only bumps and sounds.
- The car and city are made in code, not by a 3D artist. They look clean and detailed for a browser game, but
  not like a big studio game such as Forza or GTA.
- The engine sound is synthesised, not recorded from a real car.
- Performance was tested in software 3D on a server (very slow). It has not been measured on a real phone
  yet. If it stutters, choose Low graphics in Settings.
- Driving onto sidewalks is allowed (a curb bump). The city edge is a concrete wall.

## Stages

1. **Foundation (done):** city, one detailed car, physics, chase and cockpit cameras, controls, HUD, sound,
   settings.
2. **Driving feel and the world (done):** day/night, street lights, ring highway, harbour, skid marks and
   smoke, grass grip, minimap and map. (Hills with real slopes need slope physics: moved to a later stage.)
3. **Drift scoring and events (done):** drift points, combos, time trials, checkpoint rushes, drift trials, medals.
4. **Traffic and life (done):** AI cars that follow lanes and traffic lights, near misses, people on sidewalks.
5. **Garage and economy (done):** money, five cars, tuning parts, paint finishes, neon, selling.
6. **Weather (done):** clear, rain and storm (wet grip), fog.
7. Save system, progression and missions.
8. Polish: damage, better sound, menus, performance on phones.
9. Release: game websites, Android app.
