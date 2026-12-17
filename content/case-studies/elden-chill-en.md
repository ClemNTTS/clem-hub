## The project

Elden Chill is an incremental RPG that runs in the browser. You prepare your character, set off on an expedition, it fights automatically, and you decide when to fall back to camp.

It is a non-profit fan project with no connection to FromSoftware. Elden Ring and its world belong to FromSoftware Inc.

## The game loop

- **Risk management.** Runes earned on an expedition are not safe: lose before falling back and everything is gone.
- **Fervour.** Each cycle chained without retreating raises the bonus and toughens the enemies. The bonus is only paid out on a voluntary retreat.
- **Three-slot builds.** Weapon, armour, accessory: few choices, so each one matters. Three saved loadouts can be swapped in one action.
- **Zone contracts.** One objective at a time, giving a reason to return to zones you have already cleared.

## What is interesting technically

**No framework, no dependencies, no build step.** JavaScript ES modules, HTML and CSS.

**A two-layer architecture, enforced by a test.** Data modules must never import the display layer. Cycles used to cross that boundary, which made the engine impossible to import outside a browser, and therefore impossible to test. A test now guards the boundary.

**An engine that can be tested without a browser.** The suite runs on Node's built-in test runner and a DOM stub. Each case comes from a real regression, validated by reintroducing the original bug.

**A sealed save file, described honestly.** Progress lives in `localStorage`, in an envelope signed with HMAC-SHA256 that detects manual edits. The key ships with the game: the goal is to prevent trivial editing, not to protect a secret.

**Lint debt handled gradually.** In CI, lint is blocking on files changed by the branch and informational on the rest.
