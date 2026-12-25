# samtikikas.github.io

My portfolio: **https://samtikikas.github.io/**

- **Front page** (`index.html`): who I am, one night in a product, three projects, and how to reach me.
- **Engineering Lab** (`lab.html`): five simulations you can break, one billing design and three decisions from my work.

In the Lab:

- **Intelligence** (`guard.js`): the agents are scripted, but the guard that limits them is real code.
- **Orchestration** (`plan.js`): works out which jobs can run together.
- **Infrastructure** (`sim.js`, `scene.js`): a 3D marble machine with load balancing, queues and failover.
- **Reliability** (`chaos.js`, `chaos-view.js`): break the system and watch it recover.

Plain HTML, CSS and JavaScript, with no build step. Three.js is in `vendor/` under its MIT licence.

```sh
python -m http.server 4173   # run it
node --test *.test.mjs       # test the simulations
```
