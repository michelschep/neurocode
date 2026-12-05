// Run with: node tests/smoke.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const source = ['core', 'bots', 'sim', 'evolution', 'neurobot2']
  .map(name => fs.readFileSync(path.join(__dirname, '..', 'js', name + '.js'), 'utf8')).join('\n');

vm.runInNewContext(source + `
for (let i = 0; i < SCRIPTS.length; i++) {
  const sim = new Sim([{ name: 'a', ai: neural(new Net()) }, { name: 'b', ai: SCRIPTS[i].fn() }], i);
  while (!sim.over) sim.step();
  if (sim.bots.some(b => !Number.isFinite(b.x + b.y + b.e))) throw new Error('Invalid state: ' + SCRIPTS[i].name);
}
const evo = new Evo();
while (evo.gen < 3) evo.work();
const evo2 = new Evo2();
while (evo2.gen < 2) evo2.work();
console.log('ok: ' + SCRIPTS.length + ' opponents, 2 generations, NeuroBot 2 trains');
`, { console });
