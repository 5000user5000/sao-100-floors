// 一大片固定在世界裡的東西（樹、灌木、草束、石頭）。
// 開場就決定好每一個在哪，之後只挑「看得到的方塊」交給顯示卡，位置永遠不變，所以不會重排。
// 每一筆八個數字：x、高度、z、大小；後四個由使用的人決定，最後一個一定是 rank。
// rank 是 0～1 的順位：越小越晚消失，變疏時從大的開始縮。
import * as THREE from 'three';

export const RECORD_LENGTH = 8;

// 這一格一株都沒有的那幾批不送去畫：送了畫不出東西，卻照樣要換一次著色器，手機上每張白跑十幾次。
// 名單挑好以後、畫之前叫一次。plants：名字是下面這幾種開頭的網格
export const isPlanted = ({ name, geometry }) => /^(grass|trees|undergrowth)-/.test(name) && Boolean(geometry?.isInstancedBufferGeometry);
export function hideEmpty(plants) {
  for (const plant of plants) plant.visible = plant.geometry.instanceCount > 0;
}

class Chunk {
  constructor(records, { top }) {
    records.sort((a, b) => a[7] - b[7]);
    this.count = records.length;
    this.data = new Float32Array(records.flat());
    this.ranks = Float32Array.from(records, record => record[7]);
    this.bounds = new THREE.Box3();
    const point = new THREE.Vector3();
    for (const [x, y, z, size] of records) {
      const reach = size * top;
      this.bounds.expandByPoint(point.set(x - reach * 0.6, y - 1, z - reach * 0.6));
      this.bounds.expandByPoint(point.set(x + reach * 0.6, y + reach, z + reach * 0.6));
    }
  }

  nearestTo(eye) {
    const { min, max } = this.bounds;
    const dx = Math.max(min.x - eye.x, 0, eye.x - max.x);
    const dz = Math.max(min.z + eye.y, 0, -eye.y - max.z);
    return Math.hypot(dx, dz);
  }

  farthestFrom(eye) {
    const { min, max } = this.bounds;
    const dx = Math.max(eye.x - min.x, max.x - eye.x);
    const dz = Math.max(-eye.y - min.z, max.z + eye.y);
    return Math.hypot(dx, dz);
  }

  // 順位小於 limit 的有幾筆
  countUpTo(limit) {
    if (limit >= 1) return this.count;
    let low = 0;
    let high = this.count;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.ranks[middle] < limit) low = middle + 1;
      else high = middle;
    }
    return low;
  }
}

export class ScatterField {
  // top：大小為 1 時有多高，用來算會不會進畫面
  constructor({ top }) {
    this.top = top;
    this.chunks = [];
    this.total = 0;
  }

  addChunk(records) {
    if (records.length === 0) return;
    this.chunks.push(new Chunk(records, { top: this.top }));
    this.total += records.length;
  }
}

// 顯示卡上的一份名單，掛在一個 InstancedBufferGeometry 上
export class ScatterList {
  constructor(geometry, capacity = 256) {
    this.geometry = geometry;
    this.lastPicks = null;
    this.#allocate(capacity);
  }

  #allocate(capacity) {
    this.capacity = capacity;
    this.values = new Float32Array(capacity * RECORD_LENGTH);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.values, RECORD_LENGTH);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('place', new THREE.InterleavedBufferAttribute(this.buffer, 4, 0));
    this.geometry.setAttribute('look', new THREE.InterleavedBufferAttribute(this.buffer, 4, 4));
  }

  // 一筆一筆挑好的名單。records：[{ chunk, i }]
  fillOneByOne(records) {
    this.lastPicks = null;
    this.geometry.instanceCount = records.length;
    if (records.length > this.capacity) {
      this.geometry.dispose();
      this.#allocate(Math.ceil(records.length * 1.5));
    }
    for (const [n, { chunk, i }] of records.entries()) {
      for (let k = 0; k < RECORD_LENGTH; k++) this.values[n * RECORD_LENGTH + k] = chunk.data[i * RECORD_LENGTH + k];
    }
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, records.length * RECORD_LENGTH);
    this.buffer.needsUpdate = true;
    return records.length;
  }

  // picks：[{ chunk, count }]。跟上一格相同就不用重傳
  fill(picks) {
    // 比對塊的身分和筆數，不必為每一格產生上千個臨時字串。
    const last = this.lastPicks;
    if (last && last.length === picks.length &&
        picks.every(({ chunk, count }, i) => last[i].chunk === chunk && last[i].count === count)) {
      this.geometry.instanceCount = this.total;
      return this.total;
    }
    const total = picks.reduce((sum, pick) => sum + pick.count, 0);
    this.total = this.geometry.instanceCount = total;
    this.lastPicks = picks;
    if (total > this.capacity) {
      this.geometry.dispose(); // 換一塊大一點的緩衝
      this.#allocate(Math.ceil(total * 1.5));
    }
    let offset = 0;
    for (const { chunk, count } of picks) {
      this.values.set(chunk.data.subarray(0, count * RECORD_LENGTH), offset);
      offset += count * RECORD_LENGTH;
    }
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0, offset);
    this.buffer.needsUpdate = true;
    return total;
  }
}
