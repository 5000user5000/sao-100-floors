// ai_assisted: true. Host coordinates use metres, +Y up and +Z forward at yaw=0.
// Root motion remains on the rig until the next action starts. Never move it twice.
import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { Senses, STRIDE, FPS, frames } from './senses.mjs'
import { PoseBridge } from './pose.mjs'

export class Hare {
  constructor(template, clips, options, onRelease) {
    const { origin = [0, 0, 0], yaw = 0, runway = 2.4, policy = {} } = options
    if (
      !Array.isArray(origin) ||
      origin.length !== 3 ||
      !origin.every(Number.isFinite) ||
      !Number.isFinite(yaw) ||
      !Number.isFinite(runway) ||
      runway < 0
    )
      throw new RangeError('請檢查位置、朝向與活動範圍')
    this.brain = new Senses(policy)
    this.group = new T.Group()
    this.group.position.fromArray(origin)
    this.group.rotation.y = yaw
    this.runway = runway
    this.mesh = clone(template)
    this.group.add(this.mesh)
    this.root = this.mesh.getObjectByName('Root')
    this.forward = new T.Vector3()
    this.mixer = new T.AnimationMixer(this.mesh)
    this.bridge = new PoseBridge(this.mesh)
    this.clips = clips
    this.onRelease = onRelease
    this.reset()
  }
  reset() {
    if (this.disposed) throw new Error('物件已卸載')
    this.brain.reset()
    this.bridge.clear()
    this.mixer.stopAllAction()
    this.mesh.position.set(0, 0, 0)
    this.clip = null
    this.progress = 0
    this.mode = 'senses'
    this.carry = 0
    this._pose('idle', 1, false)
  }
  inspect(frame = 1, action = 'hop') {
    if (this.disposed) throw new Error('物件已卸載')
    if (!Object.hasOwn(frames, action) || !Number.isInteger(frame) || frame < 1 || frame > frames[action])
      throw new RangeError('動作或幀數不在試接範圍')
    if (this.mode !== 'hop') {
      this.reset()
      this.mode = 'hop'
    }
    this._pose(action, frame, false)
  }
  _pose(clip, frame, transition) {
    this.bridge.before(transition)
    if (this.clip !== clip || frame === 1) {
      this.mixer.stopAllAction()
      const a = this.mixer.clipAction(this.clips.get(clip)).reset().setLoop(T.LoopOnce, 1)
      a.clampWhenFinished = true
      a.paused = true
      this.current = a.play()
    }
    this.current.time = (frame - 1) / FPS
    this.mixer.update(0)
    this.bridge.show(frame)
    this.group.updateWorldMatrix(true, true)
    this.clip = clip
    this.frame = frame
  }
  get state() {
    return this.mode === 'hop' ? 'hop' : this.brain.state
  }
  get position() {
    return this.root.getWorldPosition(new T.Vector3())
  }
  distanceTo(observer) {
    if (!observer || !Number.isFinite(observer.x) || !Number.isFinite(observer.z))
      throw new RangeError('請提供觀察者在場景的 x、z 座標')
    const p = this.position
    return Math.hypot(observer.x - p.x, observer.z - p.z)
  }
  tick(observer) {
    if (this.disposed) throw new Error('物件已卸載')
    if (this.mode !== 'senses') throw new Error('請先重設再切換回習性模式')
    const finish = this.clip === 'escape' && this.frame === frames.escape
    const nextProgress = this.progress + (finish ? STRIDE : 0)
    // Only the host-authorized +Z corridor exists. Evaluate in world space
    // (including the parent transform) before choosing a full, unbroken stride.
    // An observer ahead blocks takeoff even when the final point is far enough.
    const distance = this.distanceTo(observer)
    const start = this.position
    this.group.getWorldDirection(this.forward)
    const along = (observer.x - start.x) * this.forward.x + (observer.z - start.z) * this.forward.z
    const room = this.runway + 1e-6 >= nextProgress + STRIDE
    this.brain.advance(distance, room, along <= 1e-8)
    if (finish) {
      this.progress = nextProgress
      this.mesh.position.z = this.progress
    }
    this._pose(this.brain.clip, this.brain.frame, this.clip !== this.brain.clip)
  }
  update(seconds, observer) {
    if (!Number.isFinite(seconds) || seconds < 0 || seconds > 1)
      throw new RangeError('每次更新須為 0 到 1 秒')
    if (this.disposed || this.mode !== 'senses') throw new Error('請先載入並重設習性模式')
    this.distanceTo(observer)
    this.carry += seconds * FPS
    while (this.carry >= 1) {
      this.tick(observer)
      this.carry--
    }
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.group.removeFromParent()
    this.bridge.clear()
    this.mixer.stopAllAction()
    this.mixer.uncacheRoot(this.mesh)
    const skeletons = new Set()
    this.mesh.traverse(o => {
      if (o.isSkinnedMesh) skeletons.add(o.skeleton)
    })
    for (const s of skeletons) s.dispose()
    this.onRelease(this)
  }
}
