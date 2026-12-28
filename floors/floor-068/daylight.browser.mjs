// From the floor 068 harness directory, pass "tour" or "cost" and a comma-separated list of views.
// Force the end of sunrise in an isolated dev session before running the same benchmark.
import { pathToFileURL } from 'node:url';

export default async function (tools) {
  const [script, ...args] = tools.args;
  if (!['tour', 'cost'].includes(script)) throw Error('Expected tour or cost');
  const benchmark = await import(pathToFileURL(script + '.mjs'));
  await tools.ev(async () => {
    const g = __f068;
    if (!g.dev || !await g.stage.prepare()) throw Error('Dev mode and the shared sky are required');
    Object.assign(g.state, { reached: true, f068_bell_birth: true, f068_bell_rest: true, f068_mourner_defeated: true });
    g.stage.relieve(false, 24);
    g.stage.relieve(true);
    g.folk.rise();
    g.foes.reset();
  });
  await tools.wait(2);
  tools.log('sun elevation', await tools.ev(() => __f068.stage.daybreak.light.el));
  await benchmark.default({ ...tools, args });
}
