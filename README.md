# samtikikas.github.io

My portfolio: **https://samtikikas.github.io/**

One request, "Can I come in on Tuesday?", travels through six layers of a digital product. Every demo runs in your browser.

- **Intelligence** (`build.js`): AI agents add a cancel button. The agents are scripted, but the tests really run and really catch the bug.
- **Orchestration** (`plan.js`): works out which jobs can run together.
- **Infrastructure** (`sim.js`, `scene.js`): a 3D marble machine with load balancing, queues and failover.
- **Reliability** (`chaos.js`, `chaos-view.js`): break a payment system and watch it recover.

Plain HTML, CSS and JavaScript, with no build step. Three.js is in `vendor/` under its MIT licence.

```sh
python -m http.server 4173   # run it
node --test *.test.mjs       # test the simulations
```
