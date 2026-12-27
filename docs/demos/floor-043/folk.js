// 城裡的人和任務用的物件，只在步行時出現。模型用共用 NPC，走近才下載，走遠就不畫。
import { loadModelFromUrl } from '../../shared/models/rig-loader.js';
import { T, Batch, canvas, group, metal, wood } from './kit.js';
import { bronze, brass } from './artisan.js';
import { forged } from './crew.js';
import { restore } from './plaza-props.js';
import { createFigure } from './figure.js';
import { wheel } from './yard.js';
import { people, things } from './story.js';

const { sin, cos, hypot, atan2, PI } = Math;
const wrap = (a) => a - 2 * PI * Math.floor((a + PI) / (2 * PI));
// 離多近開始下載、離多近看得見。
const NEAR = 130,
  SEEN = 75,
  SHADED = 28;

// 斷根鋸刃油壺：扁圓的鋼壺、黃銅壺嘴，壺底一圈磨刃用的鋸齒。
function flask(root, x, y, z) {
  const at = group(root, 0.4, x, y, z),
    turned = (profile, mat) => at.add(new T.Mesh(new T.LatheGeometry(profile.map((p) => new T.Vector2(...p)), 20), mat)),
    steel = new T.MeshStandardMaterial({ color: 0x59626a, roughness: 0.42, metalness: 0.7 }),
    trim = new T.MeshStandardMaterial({ color: 0xc08a3e, roughness: 0.36, metalness: 0.75 });
  turned([[0, 0.022], [0.074, 0.022], [0.082, 0.04], [0.08, 0.1], [0.05, 0.135], [0.022, 0.15]], steel);
  turned([[0, 0], [0.088, 0], [0.088, 0.022], [0.07, 0.024]], trim);
  turned([[0.024, 0.145], [0.026, 0.165], [0.013, 0.172], [0.01, 0.215], [0.016, 0.218], [0.016, 0.232], [0, 0.234]], trim);
  const teeth = new T.InstancedMesh(new T.ConeGeometry(0.009, 0.022, 4), trim, 16),
    m = new T.Matrix4();
  for (let k = 0; k < 16; k++) teeth.setMatrixAt(k, m.makeRotationZ(-PI / 2).setPosition(0.095, 0.011, 0).premultiply(new T.Matrix4().makeRotationY((k * PI) / 8)));
  at.add(teeth);
}
// 瓦爾的鋼心塔盾，斜背在身後。湖水和鹽霜把邊緣蝕得泛白，舊布條遮著徽記。
// 盾心有兩道細劍刺出的直槽，第二道往上偏十五度。
function shield(socket) {
  const s = new T.Shape(),
    [w, h] = [0.31, 0.56];
  s.moveTo(-w, -h + 0.16);
  s.quadraticCurveTo(-w * 0.8, -h, 0, -h - 0.05);
  s.quadraticCurveTo(w * 0.8, -h, w, -h + 0.16);
  s.lineTo(w, h - 0.08);
  s.quadraticCurveTo(0, h + 0.07, -w, h - 0.08);
  s.closePath();
  const at = group(socket, 0, 0.02, -0.06, -0.085);
  at.rotation.set(0.15, PI, 0.2);
  // 兩側往前彎，貼著背。
  const bend = (g) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - 0.55 * p.getX(i) ** 2);
    g.computeVertexNormals();
    return g;
  };
  const slab = new T.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 14 });
  at.add(new T.Mesh(bend(slab), new T.MeshStandardMaterial({ color: 0x8b949b, roughness: 0.5, metalness: 0.65 })));
  // 盾面用一片格狀的薄面，才彎得順。
  const face = new T.PlaneGeometry(2 * w - 0.05, 2 * h - 0.2, 12, 1);
  face.translate(0, 0.005, 0.0325);
  at.add(
    new T.Mesh(
      bend(face),
      new T.MeshStandardMaterial({
        roughness: 0.55,
        metalness: 0.45,
        map: canvas(512, (c) => {
          // 畫布是正方形，盾面高寬約為 1.65 比 1。
          c.scale(512 / 0.57, 512 / 0.92);
          c.translate(0.285, 0.46);
          c.fillStyle = '#7d8890';
          c.fillRect(-0.3, -0.5, 0.6, 1);
          for (const [x, y, r] of [[-0.28, -0.4, 0.2], [0.3, 0.1, 0.22], [-0.3, 0.36, 0.24], [0.2, 0.46, 0.2], [0.24, -0.46, 0.18]]) {
            const g = c.createRadialGradient(x, y, 0, x, y, r);
            g.addColorStop(0, '#dfe4e2cc');
            g.addColorStop(1, '#dfe4e200');
            c.fillStyle = g;
            c.fillRect(-0.3, -0.5, 0.6, 1);
          }
          c.strokeStyle = '#4d565d';
          c.lineWidth = 0.008;
          c.strokeRect(-0.25, -0.425, 0.5, 0.85);
          c.fillStyle = '#8d7f6c';
          c.beginPath();
          for (const [x, y] of [[-0.285, -0.33], [0.285, -0.25], [0.285, -0.16], [-0.285, -0.24]]) c.lineTo(x, y);
          c.fill();
          for (const [x, y, a] of [[-0.035, 0.05, PI / 2], [0.05, 0.045, PI / 2 - PI / 12]]) {
            c.save();
            c.translate(x, y);
            c.rotate(a);
            // 兩頭尖的深槽，一側翻起一道亮邊。
            for (const [color, dy, half] of [['#c3ccd1', 0.005, 0.0115], ['#1b1f23', 0, 0.009]]) {
              c.fillStyle = color;
              c.beginPath();
              for (const [u, v] of [[-0.14, 0], [-0.1, half], [0.11, half], [0.14, 0], [0.11, -half], [-0.1, -half]]) c.lineTo(u, v + dy);
              c.fill();
            }
            c.restore();
          }
        }),
      }),
    ),
  );
}
// 製輪院的工作桌：一塊厚木板、兩副木架、攤開的工圖和靠著的車輪。
function table(root) {
  const b = new Batch(),
    oak = 0xa86c3a;
  b.b(wood, oak, 0, 0.84, 0, 1.9, 0.08, 0.95);
  for (const s of [-1, 1]) {
    for (const d of [-1, 1]) b.beam(wood, 0x74451f, [s * 0.72, 0, d * 0.4], [s * 0.72, 0.8, d * 0.12], 0.085);
    b.b(wood, 0x74451f, s * 0.72, 0.36, 0, 0.07, 0.07, 0.56);
    b.b(metal, 0x4a3a30, s * 0.94, 0.84, 0, 0.02, 0.09, 0.96);
  }
  b.b(wood, 0x74451f, 0, 0.36, 0, 1.44, 0.07, 0.07);
  b.b(bronze, brass, 0.52, 0.892, 0.2, 0.5, 0.012, 0.045, 0.5);
  wheel(b, -1.2, 0.5, -0.3, 0.5, PI / 2 - 0.2, 10);
  b.finish(root, false);
  const paper = new T.Mesh(
    new T.PlaneGeometry(0.98, 0.66),
    new T.MeshStandardMaterial({
      roughness: 0.92,
      side: T.DoubleSide,
      map: canvas(512, (c) => {
        c.fillStyle = '#e6d6ae';
        c.fillRect(0, 0, 512, 512);
        c.strokeStyle = '#3d5f78';
        c.lineWidth = 3;
        // 五套裝備的草圖，以五個齒輪表示。
        for (let i = 0; i < 5; i++) {
          const x = 92 + (i % 3) * 164 + (i > 2 ? 82 : 0),
            y = i > 2 ? 356 : 150;
          for (const r of [16, 44, 58]) {
            c.beginPath();
            c.arc(x, y, r, 0, 2 * PI);
            c.stroke();
          }
          for (let k = 0; k < 10; k++) {
            const a = (k * PI) / 5;
            c.beginPath();
            c.moveTo(x + 16 * cos(a), y + 16 * sin(a));
            c.lineTo(x + 68 * cos(a), y + 68 * sin(a));
            c.stroke();
          }
          c.fillStyle = '#6b5a3c';
          for (let k = 0; k < 3; k++) c.fillRect(x - 50, y + 80 + k * 12, 100 - k * 22, 3);
        }
        c.strokeRect(14, 14, 484, 484);
      }),
    }),
  );
  paper.rotation.set(-PI / 2, 0, 0.14);
  paper.position.set(-0.16, 0.888, 0);
  const gifts = group(root);
  gifts.name = 'gifts';
  gifts.add(paper);
  flask(gifts, 0.66, 0.88, -0.24);
}
async function lookout(root) {
  const { whole, parts, instanced } = await restore('telescope', await forged('telescope'));
  const one = (geo, mat) => {
    const m = new T.InstancedMesh(geo, mat, 1);
    m.setMatrixAt(0, new T.Matrix4());
    root.add(m);
  };
  for (const { geo, mat } of whole.length ? whole : parts) one(geo, mat);
  if (!whole.length)
    for (const { geo, mat, rel, arr, count } of instanced) {
      const m = new T.InstancedMesh(geo, mat, count);
      for (let k = 0; k < count; k++) m.setMatrixAt(k, rel.clone().multiply(new T.Matrix4().fromArray(arr, k * 16)));
      root.add(m);
    }
}

export function createFolk({ scene, sun, ground, admit }) {
  const crowd = group(scene);
  crowd.name = 'floor43_folk';
  const cast = [...people, ...things].map((spec) => ({
    spec,
    at: { x: spec.x, y: ground.heightAt(spec) ?? 0, z: spec.z },
    yaw: spec.yaw,
    state: 'away',
    away: Infinity,
    // 說話的對象。
    heed: null,
    age: spec.x % 7,
  }));
  const find = (id) => cast.find((c) => c.spec.id === id);
  let veil = null;

  async function summon(c) {
    c.state = 'coming';
    const root = new T.Group(),
      { spec } = c;
    root.name = 'floor43_' + spec.id;
    try {
      if (spec.model) {
        const made = await loadModelFromUrl(new URL(spec.model, import.meta.url).href, { targetHeight: spec.height, role: spec.tune, frustumCulled: false });
        if (!made) throw Error('model unavailable');
        root.add(made.group);
        if (spec.shield && made.backSocket) shield(made.backSocket);
        c.pose = made.updatePose;
        c.bones = made.bones;
        if (!c.pose && made.animations.length) {
          c.mixer = new T.AnimationMixer(made.model);
          const clip = (name) => made.animations.find((a) => a.name === name);
          c.idle = c.mixer.clipAction(clip('Idle') ?? made.animations[0]).play();
          c.talk = clip('Talk') && c.mixer.clipAction(clip('Talk'));
        }
      } else if (spec.id === 'telescope') await lookout(root);
      else table(root);
      c.body = createFigure(root, spec.model ? { wide: 0.7, tall: 1.9 } : { wide: 1.6, tall: 1.6 });
      c.body.dress();
      c.body.plant(c.at, c.yaw, sun);
      root.visible = false;
      crowd.add(root);
      crowd.updateMatrixWorld(true);
      admit(root, () => (c.state = 'here'));
    } catch (e) {
      // 模型下載失敗時人不出現，對話和任務照常。走遠再回來會重試。
      console.warn('[floor-043] folk', spec.id, e);
      c.state = 'missing';
    }
  }
  function speak(c, on) {
    if (!c.talk) return;
    const [from, to] = on ? [c.idle, c.talk] : [c.talk, c.idle];
    to.reset().fadeIn(0.25).play();
    from.fadeOut(0.25);
  }
  return {
    // 說話時看著對方。to 為 null 表示說完了。
    attend(id, to) {
      const c = find(id);
      if (!c?.spec.model) return;
      const turn = !c.heed !== !to;
      c.heed = to;
      if (turn) speak(c, !!to);
    },
    // 看望遠鏡時不畫鏡筒。
    veil(id) {
      veil = id;
    },
    state: (id) => find(id).state,
    // 工圖和油壺收下以後桌上就不再有。
    take(gone) {
      const gifts = find('desk').body?.root.getObjectByName('gifts');
      if (gifts) gifts.visible = !gone;
    },
    leave() {
      veil = null;
      for (const c of cast) {
        if (c.heed) this.attend(c.spec.id, null);
        if (c.body) c.body.root.visible = false;
      }
    },
    // 傳回有沒有人出現、離開或轉身。
    advance(dt, eye, lively, camera) {
      let changed = false;
      for (const c of cast) {
        c.away = hypot(c.at.x - eye.x, c.at.z - eye.z);
        if (c.state === 'away' && c.away < NEAR) summon(c);
        if (c.state === 'missing' && c.away > NEAR + 40) c.state = 'away';
        if (c.state !== 'here') continue;
        const { root } = c.body,
          show = c.away < SEEN && veil !== c.spec.id && !!c.body.patch(camera);
        if (root.visible !== show) {
          root.visible = show;
          changed = true;
        }
        if (!show) continue;
        c.body.cast(c.away < SHADED);
        const want = c.heed ? atan2(c.heed.x - c.at.x, c.heed.z - c.at.z) : c.spec.yaw,
          turn = wrap(want - c.yaw);
        if (Math.abs(turn) > 0.004) {
          c.yaw = wrap(c.yaw + turn * (1 - Math.exp(-6 * dt)));
          changed ||= !lively;
        }
        if (lively) {
          c.age += dt;
          c.mixer?.update(dt);
          if (c.pose) {
            c.pose({ time: c.age });
            if (c.heed) {
              c.bones.rightArm.rotation.x -= 0.28 + 0.1 * sin(c.age * 2.3);
              c.bones.rightForeArm.rotation.x -= 0.75 + 0.2 * sin(c.age * 3.1);
              c.bones.head.rotation.x += 0.05 * sin(c.age * 3.7);
            }
          }
        }
        c.body.plant(c.at, c.yaw, sun);
      }
      return changed;
    },
    patches: (view) => cast.filter((c) => c.body?.root.visible).map((c) => c.body.patch(view)),
    dispose() {
      for (const c of cast) c.body?.dispose();
      crowd.removeFromParent();
    },
  };
}
