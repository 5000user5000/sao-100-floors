// 給檢查和截圖用的把手：window.wilds。玩家用不到，遊戲邏輯也不依賴它。
import * as THREE from 'three';
import { groundHeight, pointOnRoad } from '../terrain/land.js';

export function exposeInspector({
  game,
  stage,
  fauna,
  player,
  view,
  sound,
  moments,
  journey,
  meter,
  enter,
  readNumbers,
  latePrograms,
  townsfolk,
  deeds,
  fight,
  potion,
}) {
  const onLand = (x, y, height) => new THREE.Vector3(x, groundHeight(x, y) + height, -y);

  window.wilds = {
    game,
    stage,
    fauna,
    player,
    view,
    sound,
    moments,
    journey,
    latePrograms,
    townsfolk,
    deeds,
    fight,
    potion,
    // 站到路上第幾公尺
    go(along, right = 0, facesBack = false) {
      enter();
      view.fixed = null;
      game.autoWalk = null;
      player.placeOnRoad(along, right, facesBack);
      view.face(player.heading);
      view.height = player.height;
      game.snap = game.hasJumped = true;
      return true;
    },
    // 換時刻與天氣；freeze 讓時鐘停住
    time(hour, rain = false, freeze = true) {
      journey.end();
      Object.assign(game, { hour, isRaining: Boolean(rain), isFrozen: freeze, snap: true });
      moments.reset();
      return true;
    },
    // 回到剛打開頁面的樣子：城門口，第一趟
    restart() {
      this.time(journey.startHour, false, false);
      journey.restart();
      return this.go(3);
    },
    // 自動沿著路走
    walk(to, runs = false) {
      view.fixed = null;
      game.autoWalk = { to, runs };
      return true;
    },
    // 固定機位：從 (x, y) 離地 height 看向 target
    look(x, y, height, target) {
      view.fixed = { position: onLand(x, y, height), target: onLand(target.x, target.y, target.height ?? 1) };
      return true;
    },
    lookAlong(from, to) {
      const a = pointOnRoad(from.along, from.right);
      const b = pointOnRoad(to.along, to.right);
      return this.look(a.x, a.y, from.height, { x: b.x, y: b.y, height: to.height });
    },
    // 快轉幾秒
    skip(seconds, step = 1 / 30) {
      for (let i = 0; i < seconds / step; i++) game.frame(step);
      return true;
    },
    // 停住畫面，之後只有 skip 會讓它往前
    hold(on = true) {
      game.isHeld = on;
      return true;
    },
    bare(on = true) {
      document.body.classList.toggle('bare', on);
      return true;
    },
    resetTimes() {
      meter.reset();
      return true;
    },
    stats: () => ({
      ...readNumbers(),
      heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6),
      life: Math.round(player.life),
      along: Math.round(player.along),
    }),
    // 面數最多的幾個網格
    heaviest(count = 12) {
      const found = [];
      stage.scene.traverseVisible(node => {
        if (!node.isMesh) return;
        const { geometry } = node;
        const faces = (geometry.index?.count ?? geometry.attributes.position.count) / 3;
        const copies = node.isInstancedMesh ? node.count : geometry.isInstancedBufferGeometry ? geometry.instanceCount : 1;
        found.push({ name: node.name || node.type, triangles: Math.round(faces * copies), shadow: node.castShadow });
      });
      return found.sort((a, b) => b.triangles - a.triangles).slice(0, count);
    },
  };
  return window.wilds;
}
