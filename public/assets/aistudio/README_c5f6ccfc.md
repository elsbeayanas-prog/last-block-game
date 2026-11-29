# LAST BLOCK — Prototype 0.1

A lightweight, offline-capable, single-page 2.5D isometric action prototype. It uses Canvas 2D with an isometric projection so it can run without a build step or external dependencies.

## Run it

- Open `index.html` in a modern desktop or mobile browser.
- For a local server: `python -m http.server 8000` from this folder, then open `http://localhost:8000`.
- Best experience: landscape orientation on a phone, or desktop with WASD/arrow keys.

## Controls

- Move: on-screen joystick or WASD / arrow keys
- Attack: HIT button or Space
- Dodge: DODGE button or Shift
- Special: SPECIAL button or E (requires 45 energy)

## Current playable scope

- Old Quarter arena
- Six enemies across three archetypes
- Enemy chase and attack AI
- Light attacks, combo counter, dodge/invulnerability window, area special
- Coin drops, player health, boss spawn after six defeats, boss health bar, win/lose screens
- Responsive touch controls and keyboard input

## Art / identity notes

`assets/references/hero-character-sheet.png` is the generated visual identity reference for the hero. `assets/references/enemies-and-world-concept.png` is the enemy/world concept reference. `assets/references/hero-photo-reference.jpg` is the original portrait reference supplied for this project.

The current in-game hero and enemies are procedural placeholder illustrations, not rigged 3D models. The prototype is a functional gameplay foundation; the next art pass should replace these placeholders with optimized animated sprites or low-poly 3D models while preserving the hero reference.

## Next development pass

1. Replace procedural character drawings with consistent character sprites / rigged low-poly models.
2. Add actual level geometry and obstacle collision.
3. Add vehicle chase encounter and a light weapon pickup.
4. Add stage selection, upgrades, persistent save data, sound and music.
5. Package for Android after testing on target devices.
