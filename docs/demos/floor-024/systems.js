// The one place that says which provider plays each part. To replace a system, write its provider and change its line here.
import { createHud, createBareHud } from './hud.js';
import { openLocalStore } from './store.js';

const huds = new Map([['off',createBareHud]]);

export const systems = {
  hud:name => huds.get(name) ?? createHud, // ?hud=off
  store:openLocalStore
};
