# Catch & Stack: two editions

    index.html          Main menu. Reads both games' saves, never writes them.
    classic-edition/    Packs with a goal line, a difficulty slider and wind.
      js/config.js      Every tunable number. CS.LEVELS holds Easy, Medium and Hard side by side
      js/physics.js     Stack (bending, sliding, tipping) and wind
      js/               sim (rules), render, audio, storage (saves), main (screens)
      assets/           Glue and Slowdown pictures
    endless-edition/    The new game, with its own code.
      js/config.js      Every tunable number: objects, power-ups, levels, milestones, physics, spawning
      js/physics.js     Stack: mass, grip, centre of gravity, slipping, wobble
      js/scoring.js     Points, multiplier, one-time bonuses, player level
      js/powerups.js    Which power-up falls and which are running
      js/sim.js         Game rules     js/debris.js  Falling and breaking objects
      js/render.js      Drawing        js/audio.js   Sounds    js/storage.js  Saves    js/main.js  Screens
      assets/           Power-up pictures used only here
    shared-assets/img/  Pictures used by both games
    tests/              Automatic checks, not needed to play

## Start
Open `index.html` in a browser, or upload the folder to any web host. Each game also opens by itself from
`classic-edition/index.html` and `endless-edition/index.html`. Keep `shared-assets` next to both folders.

## Saves (browser Local Storage)
Classic: catch_stack_classic_profile, _settings, _stats. Endless: catch_stack_endless_profile, _settings, _stats, _progress.
The player name is copied once from the other edition if a game has none. Classic also reads the first version's
save (catch-and-stack-v1) once, if it is in the same browser and at the same address, and leaves it in place.

## Tests
    node tests/classic-test.js
    python3 tests/classic-e2e.py phone 390 780 1      (needs the server below)
    node tests/endless-test.js
    python3 -m http.server 8123    then    node tests/e2e.js phone 390 780 1
