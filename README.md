# samtikikas.github.io

My portfolio: **https://samtikikas.github.io/**

One night, six layers of a digital product, and a lot going wrong. Every demo runs in your browser.

- **Intelligence** (`guard.js`): AI agents prepare a proposal. The agents are scripted, but the guard that limits them is real code.
- **The morning report** (`report.js`): counts what you did during the night. Nothing is made up.
- **Orchestration** (`plan.js`): works out which jobs can run together.
- **Infrastructure** (`sim.js`, `scene.js`): a 3D marble machine with load balancing, queues and failover.
- **Reliability** (`chaos.js`, `chaos-view.js`): break the system and watch it recover.

Plain HTML, CSS and JavaScript, with no build step. Three.js is in `vendor/` under its MIT licence.

```sh
python -m http.server 4173   # run it
node --test *.test.mjs       # test the simulations
```
