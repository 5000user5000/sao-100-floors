// 草窩裡驚起的幾隻燕子，沿玩家看出去的方向散開。
import { Bird } from '../../beasts/bird.js';
import { groundHeight } from '../../terrain/land.js';

export function flushBirds(scene) {
  let birds, origin;
  return (dt, t, foe, player) => {
    if (t < 0) return;
    if (!origin) {
      const angle = Math.atan2(foe.y - player.y, foe.x - player.x);
      origin = { dx: Math.cos(angle), dy: Math.sin(angle) };
      birds ??= Array.from({ length: 4 }, (_, i) => {
        const bird = new Bird('swallow', { size: 1.55, seed: i / 4 });
        scene.add(bird.mesh);
        return bird;
      });
    }
    const { dx, dy } = origin;
    birds.forEach((bird, i) => {
      const age = t - .075 * i;
      bird.mesh.visible = age >= 0 && foe.fall > 0;
      if (!bird.mesh.visible) return;
      const side = (i % 2 ? 1 : -1) * (1.1 + i * .18);
      const a = 4 + 3 * age, b = side * (1 + 3 * age);
      const x = foe.x + dx * a - dy * b, y = foe.y + dy * a + dx * b;
      bird.mesh.position.set(x, groundHeight(x, y) + .15 + age * (5.6 + i * .4), -y);
      bird.mesh.rotation.y = Math.atan2(dy, dx) + Math.PI / 2 + Math.atan(side);
      bird.update(dt, { beat: 6 + i * .45, pitch: .6, roll: side * .25, fan: .7 });
    });
    if (foe.fall <= 0) origin = null;
  };
}
