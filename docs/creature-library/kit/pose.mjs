// ai_assisted: true. Cross the upper body from the last displayed pose, even on re-interruption.
// Restore the unblended sample before every AnimationMixer update, including constant tracks.
const parts = [
  'Head',
  'EarL',
  'EarR',
  'TipL',
  'TipR',
  'Nose',
  'Mouth',
  'EyeL',
  'EyeR',
  'IrisL',
  'IrisR',
  'PupilL',
  'PupilR',
]
const take = b => ({ p: b.position.clone(), r: b.quaternion.clone(), s: b.scale.clone() })
export class PoseBridge {
  constructor(scene) {
    this.bind(scene)
  }
  bind(scene) {
    this.bones = parts.map(n => scene.getObjectByName(n))
    this.raw = null
  }
  before(snapshot = false) {
    if (snapshot) {
      this.from = this.bones.map(take)
      const head = this.bones[0]
      this.headOrientation = head.getWorldQuaternion(head.quaternion.clone())
    }
    if (this.raw) {
      this.bones.forEach((b, i) => {
        const v = this.raw[i]
        b.position.copy(v.p)
        b.quaternion.copy(v.r)
        b.scale.copy(v.s)
      })
      this.raw = null
    }
  }
  clear() {
    this.before()
    this.from = null
  }
  show(frame) {
    if (!this.from) return
    if (frame >= 6) {
      this.from = null
      return
    }
    this.raw = this.bones.map(take)
    // Compensate for the parent's new orientation without stretching the neck or moving paws.
    const head = this.bones[0]
    this.from[0].r
      .copy(head.parent.getWorldQuaternion(head.quaternion.clone()))
      .invert()
      .multiply(this.headOrientation)
    const t = frame / 6,
      weight = 1 - t * t * (3 - 2 * t)
    this.bones.forEach((bone, i) => {
      const prior = this.from[i]
      bone.position.lerp(prior.p, weight)
      bone.quaternion.slerp(prior.r, weight)
      bone.scale.lerp(prior.s, weight)
    })
  }
}
