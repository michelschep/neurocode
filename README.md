# NeuroBots Arena

Robocode-style tank battles in the browser (p5.js), with a bot driven by a neural network that learns by evolution.

## Run

Open `index.html` in a browser. p5.js and js-beautify are loaded from cdnjs, so you need an internet connection.

## Layout

| Path | Content |
|---|---|
| `index.html`, `css/style.css` | Page and styling |
| `js/core.js`, `js/evolution.js` | Constants, network, genetic training, Elo |
| `js/sim.js`, `js/bots.js` | Battle simulation and bots |
| `js/neurobot2.js`, `js/nb2-seed.js` | NeuroBot 2, its training and pre-trained start |
| `js/battle.js`, `js/view.js`, `js/arena-draw.js`, `js/main.js` | Battles, controls, rendering and startup |
| `js/editor.js`, `js/custom-bots.js` | Bot editor |
| `js/schedule.js`, `js/backups.js`, `js/storage.js`, `js/state.js` | Training schedule and persistence |
| `js/export.js`, `js/csharp-template.js`, `js/csharp-arena.js` | C# and JavaScript export |

The scripts are classic scripts that share one global scope, so the order in `index.html` matters. `main.js` comes last.

## Test

`node tests/smoke.js`

## Features

- Physics, collisions and scoring based on Robocode Tank Royale (simplified)
- NeuroBot: 18 inputs, 12 hidden, 5 outputs, population of 60
- NeuroBot 2: wave surfer plus GuessFactor gun with learned corrections (22 inputs, 10 hidden, 4 outputs), using Robocode-interface information only
- Eight scripted opponents, including simplified wave surfing, GuessFactor and minimum risk bots
- Melee and 1v1 battles with Elo ratings and statistics
- Training schedule, brain backups
- Bot editor (JavaScript) and bot console
- Export of every built-in bot and both neurobots to C# (Tank Royale .NET API) or JavaScript

## Storage

The brain, ratings, own bots and backups are kept in `localStorage`. When the page runs as a Claude artifact, they are also stored with the artifact. None of that data is in this repository.
