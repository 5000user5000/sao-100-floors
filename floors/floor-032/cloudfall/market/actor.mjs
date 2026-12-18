// AI 協作。離線介面改編自 #407 (0637add) 的 floor-001 與 floor-032，來源見 README。
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

import * as T from 'three'
export async function makeRig(assets) {
  function readBytes(name) {
    if (!assets || !assets[name]) throw Error('M10 missing ' + name)
    const b64 = assets[name]
    if (__PAGES__ && b64 instanceof Uint8Array) return b64
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(b64)
    const text = atob(b64),
      u = new Uint8Array(text.length)
    for (let i = 0; i < u.length; i++) u[i] = text.charCodeAt(i)
    return u
  }

  const ROLE_TUNE = {
    player: {
      envMap: 1.25,
      normalScale: 1.05,
      isWeapon: false,
      autoRig: true,
      armLineBase: 0.1,
      armSlope: 0.21,
      relaxZ: 0.44,
      shoulderY: 0.77,
    },
    ally: {
      envMap: 1.28,
      normalScale: 1.05,
      isWeapon: false,
      autoRig: true,
      armLineBase: 0.098,
      armSlope: 0.24,
      relaxZ: 0.48,
      shoulderY: 0.76,
    },
    npc_argo: {
      envMap: 1.18,
      normalScale: 1.05,
      isWeapon: false,
      autoRig: true,
      armLineBase: 0.112,
      armSlope: 0.24,
      relaxZ: 0.4,
      shoulderY: 0.76,
    },
    npc_blacksmith: {
      envMap: 1.15,
      normalScale: 1.08,
      isWeapon: false,
      autoRig: true,
      armLineBase: 0.128,
      armSlope: 0.22,
      relaxZ: 0.34,
      shoulderY: 0.76,
    },
    boss: {
      envMap: 1.18,
      normalScale: 1.15,
      isWeapon: false,
      autoRig: true,
      armLineBase: 0.145,
      armSlope: 0.22,
      relaxZ: 0.2,
      shoulderY: 0.75,
      emissiveTint: 0xffcc55,
      emissiveIntensity: 4.6,
    },
    minion: {
      envMap: 1.12,
      normalScale: 1.12,
      isWeapon: false,
      autoRig: true,
      armLineBase: 0.14,
      armSlope: 0.22,
      relaxZ: 0.22,
      shoulderY: 0.75,
    },
    weapon_sword: {
      envMap: 1.65,
      normalScale: 1.05,
      isWeapon: true,
      autoRig: false,
    },
    weapon_rapier: {
      envMap: 1.7,
      normalScale: 1.05,
      isWeapon: true,
      autoRig: false,
    },
    weapon_axe: {
      envMap: 1.38,
      normalScale: 1.15,
      isWeapon: true,
      autoRig: false,
    },
    weapon_nodachi: {
      envMap: 1.72,
      normalScale: 1.08,
      isWeapon: true,
      autoRig: false,
      subtleEmissive: 0x6b1020,
      subtleEmissiveIntensity: 0.22,
    },
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-6)))
    return t * t * (3 - 2 * t)
  }

  function enhanceNativePbrMaterial(mat, role) {
    const cfg = ROLE_TUNE[role] || ROLE_TUNE.player
    const maps = [
      mat.map,
      mat.normalMap,
      mat.roughnessMap,
      mat.metalnessMap,
      mat.emissiveMap,
      mat.aoMap,
    ]
    for (const tex of maps) {
      if (tex) {
        tex.anisotropy = 8
        tex.needsUpdate = true
      }
    }
    if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace
    if (mat.normalMap && mat.normalScale) {
      mat.normalScale.set(cfg.normalScale, cfg.normalScale)
    }
    mat.envMapIntensity = cfg.envMap

    if (mat.emissiveMap) {
      mat.emissiveMap.colorSpace = THREE.SRGBColorSpace
      mat.emissive = new THREE.Color(cfg.emissiveTint || 0xffffff)
      mat.emissiveIntensity = cfg.emissiveIntensity || 3.2
    } else if (cfg.subtleEmissive) {
      mat.emissive = new THREE.Color(cfg.subtleEmissive)
      mat.emissiveIntensity = cfg.subtleEmissiveIntensity || 0.2
    }

    if (typeof mat.roughness === 'number' && !mat.roughnessMap) {
      mat.roughness = cfg.isWeapon ? 0.24 : 0.52
    }
    mat.needsUpdate = true
    return mat
  }

  /**
   * Converts an unrigged A-pose humanoid model into a clean 11-bone GPU SkinnedMesh
   * in canonical meter coordinates (feet at y = 0, centered x/z = 0, height = H).
   *
   * Bone indices:
   *   0: hips          (0, 0.50*H, 0)
   *   1: spine         (0, 0.64*H, 0)
   *   2: head          (0, 0.83*H, 0)
   *   3: leftArm       (+sx, sy, 0)
   *   4: leftForeArm   (+ex, ey, 0)
   *   5: rightArm      (-sx, sy, 0)
   *   6: rightForeArm  (-ex, ey, 0)
   *   7: leftUpperLeg  (+lx, 0.48*H, 0)
   *   8: leftLowerLeg  (+lx, 0.26*H, 0)  [Knee joint!]
   *   9: rightUpperLeg (-lx, 0.48*H, 0)
   *  10: rightLowerLeg (-lx, 0.26*H, 0)  [Knee joint!]
   *   + rightHand (non-weighted socket child of rightForeArm)
   *   + backSocket (child of spine for snug back-slung scabbard!)
   */
  function buildAutoSkinnedHumanoid(model, box, size, center, H, role) {
    const cfg = ROLE_TUNE[role] || ROLE_TUNE.player
    const s = size.y > 0.001 ? H / size.y : 1.0

    // Canonical transform matrix mapping raw mesh vertices into exact meters (min.y = 0, center x/z = 0)
    const normMat = new THREE.Matrix4().compose(
      new THREE.Vector3(-center.x * s, -box.min.y * s, -center.z * s),
      new THREE.Quaternion(),
      new THREE.Vector3(s, s, s),
    )

    // Build 11-bone anatomical skeleton (including real knee joints!) in canonical meters
    const sx = cfg.armLineBase * H
    const sy = cfg.shoulderY * H
    const ex = (cfg.armLineBase + 0.068) * H
    const ey = (cfg.shoulderY - 0.145) * H
    const lx = 0.068 * H

    const hips = new THREE.Bone()
    hips.name = 'Hips'
    hips.position.set(0, 0.5 * H, 0)
    const spine = new THREE.Bone()
    spine.name = 'Spine'
    spine.position.set(0, 0.14 * H, 0)
    const head = new THREE.Bone()
    head.name = 'Head'
    head.position.set(0, 0.19 * H, 0)
    const leftArm = new THREE.Bone()
    leftArm.name = 'LeftArm'
    leftArm.position.set(sx, sy - 0.64 * H, 0)
    const leftForeArm = new THREE.Bone()
    leftForeArm.name = 'LeftForeArm'
    leftForeArm.position.set(ex - sx, ey - sy, 0)
    const rightArm = new THREE.Bone()
    rightArm.name = 'RightArm'
    rightArm.position.set(-sx, sy - 0.64 * H, 0)
    const rightForeArm = new THREE.Bone()
    rightForeArm.name = 'RightForeArm'
    rightForeArm.position.set(-(ex - sx), ey - sy, 0)
    const leftUpperLeg = new THREE.Bone()
    leftUpperLeg.name = 'LeftUpperLeg'
    leftUpperLeg.position.set(lx, -0.02 * H, 0)
    const leftLowerLeg = new THREE.Bone()
    leftLowerLeg.name = 'LeftLowerLeg'
    leftLowerLeg.position.set(0, -0.22 * H, 0)
    const rightUpperLeg = new THREE.Bone()
    rightUpperLeg.name = 'RightUpperLeg'
    rightUpperLeg.position.set(-lx, -0.02 * H, 0)
    const rightLowerLeg = new THREE.Bone()
    rightLowerLeg.name = 'RightLowerLeg'
    rightLowerLeg.position.set(0, -0.22 * H, 0)

    // Non-weighted attachment sockets that move 100% natively with Spine / RightHand!
    const rightHandSocket = new THREE.Group()
    rightHandSocket.name = 'RightHandSocket'
    rightHandSocket.position.set(-0.045 * H, -0.135 * H, 0.025 * H)
    rightForeArm.add(rightHandSocket)

    const backSocket = new THREE.Group()
    backSocket.name = 'BackSocket'
    backSocket.position.set(0, 0.04 * H, -0.075 * H)
    spine.add(backSocket)

    hips.add(spine, leftUpperLeg, rightUpperLeg)
    spine.add(head, leftArm, rightArm)
    leftArm.add(leftForeArm)
    rightArm.add(rightForeArm)
    leftUpperLeg.add(leftLowerLeg)
    rightUpperLeg.add(rightLowerLeg)

    const bones = [
      hips,
      spine,
      head,
      leftArm,
      leftForeArm,
      rightArm,
      rightForeArm,
      leftUpperLeg,
      leftLowerLeg,
      rightUpperLeg,
      rightLowerLeg,
    ]
    const rootGroup = new THREE.Group()
    rootGroup.add(hips)
    rootGroup.updateMatrixWorld(true)

    const skeleton = new THREE.Skeleton(bones)

    const tmpPos = new THREE.Vector3()
    const tmpNorm = new THREE.Vector3()
    const normalMat = new THREE.Matrix3()
    let primaryMaterial = null

    model.updateMatrixWorld(true)
    const sourceMeshes = []
    model.traverse((n) => {
      if (n.isMesh) sourceMeshes.push(n)
    })

    for (const srcMesh of sourceMeshes) {
      const srcGeo = srcMesh.geometry
      const posAttr = srcGeo.attributes.position
      if (!posAttr) continue

      // Bake mesh world matrix + canonical height scaling into crisp Float32 buffers
      // (Eliminates KHR_mesh_quantization skinning issues while keeping 100% of UVs & indices intact!)
      const bakeMat = new THREE.Matrix4().multiplyMatrices(
        normMat,
        srcMesh.matrixWorld,
      )
      normalMat.getNormalMatrix(bakeMat)

      const vCount = posAttr.count
      const newPos = new Float32Array(vCount * 3)
      const skinIndices = new Uint16Array(vCount * 4)
      const skinWeights = new Float32Array(vCount * 4)

      const srcNorm = srcGeo.attributes.normal
      const newNorm = srcNorm ? new Float32Array(vCount * 3) : null

      for (let i = 0; i < vCount; i++) {
        tmpPos.fromBufferAttribute(posAttr, i).applyMatrix4(bakeMat)
        const x = tmpPos.x
        const y = tmpPos.y
        const z = tmpPos.z
        newPos[i * 3] = x
        newPos[i * 3 + 1] = y
        newPos[i * 3 + 2] = z

        if (srcNorm && newNorm) {
          tmpNorm
            .fromBufferAttribute(srcNorm, i)
            .applyMatrix3(normalMat)
            .normalize()
          newNorm[i * 3] = tmpNorm.x
          newNorm[i * 3 + 1] = tmpNorm.y
          newNorm[i * 3 + 2] = tmpNorm.z
        }

        // Compute clean, smooth 4-bone anatomical skin weights
        const yn = y / H
        const absX = Math.abs(x)

        // Arm boundary slopes outward below the shoulder (matches A-pose cleanly, never pinches coat waist!)
        // Lower cutoff 0.35 ensures fingertips (down to yn ~0.41) stay 100% bound to ForeArm with zero spikes!
        const armEdge =
          (cfg.armLineBase +
            Math.max(0, cfg.shoulderY - 0.01 - yn) * cfg.armSlope) *
          H
        const armMask =
          smoothstep(armEdge - 0.015 * H, armEdge + 0.03 * H, absX) *
          smoothstep(0.35, 0.4, yn) *
          (1.0 - smoothstep(0.81, 0.86, yn))

        let b0 = 0,
          b1 = 1,
          b2 = 0,
          b3 = 0
        let w0 = 0,
          w1 = 0,
          w2 = 0,
          w3 = 0

        if (armMask > 0.01) {
          const isLeft = x >= 0
          const armBone = isLeft ? 3 : 5
          const foreBone = isLeft ? 4 : 6
          // Blend smoothly from upper arm to forearm below elbow height
          const foreBlend = smoothstep(
            cfg.shoulderY - 0.11,
            cfg.shoulderY - 0.21,
            yn,
          )
          const wArm = armMask * (1.0 - foreBlend)
          const wFore = armMask * foreBlend
          const wTorso = 1.0 - armMask
          b0 = armBone
          w0 = wArm
          b1 = foreBone
          w1 = wFore
          b2 = 1
          w2 = wTorso // Spine
        } else if (yn >= 0.48) {
          // Upper body: Hips -> Spine -> Head
          const headW = smoothstep(0.8, 0.86, yn)
          const spineW = smoothstep(0.49, 0.59, yn) * (1.0 - headW)
          const hipsW = Math.max(0, 1.0 - spineW - headW)
          b0 = 0
          w0 = hipsW
          b1 = 1
          w1 = spineW
          b2 = 2
          w2 = headW
        } else {
          // Lower body: smooth Hips -> UpperLeg -> LowerLeg (Knee) split!
          // Preserves coat silhouette near pelvis while giving authentic knee bend on thighs & shins.
          const legDepth = smoothstep(0.49, 0.36, yn)
          const kneeBlend = smoothstep(0.3, 0.2, yn)
          const leftRatio = smoothstep(-0.028 * H, 0.028 * H, x)
          const wH = 1.0 - legDepth
          const wL = legDepth * leftRatio
          const wR = legDepth * (1.0 - leftRatio)

          if (wL >= wR) {
            b0 = 0
            w0 = wH
            b1 = 7
            w1 = wL * (1.0 - kneeBlend) // LeftUpperLeg
            b2 = 8
            w2 = wL * kneeBlend // LeftLowerLeg (Knee)
            b3 = 9
            w3 = wR // Subtle center coat bridge to RightUpperLeg
          } else {
            b0 = 0
            w0 = wH
            b1 = 9
            w1 = wR * (1.0 - kneeBlend) // RightUpperLeg
            b2 = 10
            w2 = wR * kneeBlend // RightLowerLeg (Knee)
            b3 = 7
            w3 = wL // Subtle center coat bridge to LeftUpperLeg
          }
        }

        const sum = w0 + w1 + w2 + w3 || 1.0
        skinIndices[i * 4] = b0
        skinIndices[i * 4 + 1] = b1
        skinIndices[i * 4 + 2] = b2
        skinIndices[i * 4 + 3] = b3
        skinWeights[i * 4] = w0 / sum
        skinWeights[i * 4 + 1] = w1 / sum
        skinWeights[i * 4 + 2] = w2 / sum
        skinWeights[i * 4 + 3] = w3 / sum
      }

      const skinnedGeo = new THREE.BufferGeometry()
      skinnedGeo.setAttribute('position', new THREE.BufferAttribute(newPos, 3))
      if (newNorm)
        skinnedGeo.setAttribute('normal', new THREE.BufferAttribute(newNorm, 3))
      if (srcGeo.attributes.uv)
        skinnedGeo.setAttribute('uv', srcGeo.attributes.uv.clone())
      if (srcGeo.attributes.tangent)
        skinnedGeo.setAttribute('tangent', srcGeo.attributes.tangent.clone())
      if (srcGeo.index) skinnedGeo.setIndex(srcGeo.index.clone())
      skinnedGeo.setAttribute(
        'skinIndex',
        new THREE.Uint16BufferAttribute(skinIndices, 4),
      )
      skinnedGeo.setAttribute(
        'skinWeight',
        new THREE.Float32BufferAttribute(skinWeights, 4),
      )
      if (!newNorm) skinnedGeo.computeVertexNormals()
      skinnedGeo.computeBoundingSphere()

      const mat = Array.isArray(srcMesh.material)
        ? srcMesh.material.map((m) => enhanceNativePbrMaterial(m.clone(), role))
        : enhanceNativePbrMaterial(srcMesh.material.clone(), role)
      if (!primaryMaterial) primaryMaterial = Array.isArray(mat) ? mat[0] : mat

      const skMesh = new THREE.SkinnedMesh(skinnedGeo, mat)
      skMesh.castShadow = true
      skMesh.receiveShadow = true
      skMesh.frustumCulled = false
      skMesh.bind(skeleton)
      rootGroup.add(skMesh)
    }

    // Natural rest-pose & biomechanical human gait controller usable by BOTH Town World and Boss Arena!
    const baseHipsY = 0.5 * H
    const relaxZ = cfg.relaxZ

    function updatePose({
      speed = 0, // 0 = idle, ~0.55 = jog/walk, 1.0 = sprint
      walkPhase = 0, // advancing foot-locked gait phase in radians
      time = 0, // elapsed seconds for breathing / idle micro-motion
      combatReady = false, // true in Boss Arena (raises right arm slightly to hold sword forward!)
      attackType = 'none', // 'none' | 'attack' | 'skill' | 'parry' | 'dodge'
      attackProg = 0, // 0..1 progress of current combat swing
      turnBank = 0, // subtle -1..+1 banking lean when curving left/right
    } = {}) {
      const moveBlend = Math.max(0, Math.min(1, speed))
      const runBlend = smoothstep(0.48, 0.95, moveBlend)
      const phi = walkPhase
      const sL = Math.sin(phi)
      const sR = -sL
      const cL = Math.cos(phi)
      const cR = -cL
      const breath = Math.sin(time * 2.1) * 0.008

      // 1. Hips: true human double-bounce gravity (HIGHEST at mid-stance cos(2*phi)=+1, LOWEST at wide stride -1!)
      //    + subtle lateral weight transfer over the supporting foot + natural pelvic yaw
      const gravityBounce =
        (Math.cos(2.0 * phi) * (0.018 + 0.012 * runBlend) -
          (0.012 + 0.02 * runBlend)) *
        H *
        moveBlend
      hips.position.y = baseHipsY + gravityBounce
      hips.position.x = -sL * 0.012 * H * moveBlend
      hips.rotation.y = -sL * (0.075 + 0.035 * runBlend) * moveBlend
      hips.rotation.z = sL * 0.018 * moveBlend - turnBank * 0.07 * moveBlend

      // 2. Spine: natural athletic forward lean + contralateral counter-twist against hips + turn banking
      spine.rotation.x = 0.025 + moveBlend * (0.07 + 0.12 * runBlend) + breath
      spine.rotation.y = sL * (0.1 + 0.05 * runBlend) * moveBlend
      spine.rotation.z = -turnBank * 0.06 * moveBlend

      // 3. Head stays horizon-stabilized & gently alive
      head.rotation.x = -spine.rotation.x * 0.72 + Math.sin(time * 1.35) * 0.02
      head.rotation.y =
        -spine.rotation.y * 0.45 +
        Math.sin(time * 0.7) * 0.05 * (1.0 - moveBlend)
      head.rotation.z = -hips.rotation.z * 0.6

      // 4. Legs with REAL KNEE FLEXION!
      //    Right-hand rule around +X on downward (-Y) limbs:
      //      rotation.x < 0 => swings FORWARD (+Z)
      //      rotation.x > 0 => swings/bends BACKWARD (-Z)  [Human knees ONLY bend >= 0!]
      const hipSwingAmp = (0.42 + 0.3 * runBlend) * moveBlend
      const kneeLiftAmp = (0.62 + 0.56 * runBlend) * moveBlend

      // Gently draw wide A-pose stance legs inward for natural athletic footing
      const stanceNarrow = 0.052
      leftUpperLeg.rotation.z = -stanceNarrow
      rightUpperLeg.rotation.z = stanceNarrow

      // Left thigh & knee
      leftUpperLeg.rotation.x = -(sL * hipSwingAmp + 0.04 * moveBlend)
      const leftSwingKnee = Math.max(0, Math.cos(phi - 0.38)) * kneeLiftAmp
      const leftImpactKnee =
        Math.max(0, Math.sin(phi - 0.48)) * 0.16 * moveBlend
      leftLowerLeg.rotation.x =
        leftSwingKnee + leftImpactKnee + 0.04 * moveBlend

      // Right thigh & knee (180 degrees out of phase)
      rightUpperLeg.rotation.x = -(sR * hipSwingAmp + 0.04 * moveBlend)
      const rightSwingKnee =
        Math.max(0, Math.cos(phi + Math.PI - 0.38)) * kneeLiftAmp
      const rightImpactKnee =
        Math.max(0, Math.sin(phi + Math.PI - 0.48)) * 0.16 * moveBlend
      rightLowerLeg.rotation.x =
        rightSwingKnee + rightImpactKnee + 0.04 * moveBlend

      // 5. Arms: relaxed out of A-pose & contralateral sagittal swing (Right arm forward when Left leg forward!)
      const armSwingAmp = (0.34 + 0.34 * runBlend) * moveBlend
      leftArm.rotation.z = -relaxZ - 0.03 * moveBlend
      leftArm.rotation.x = sL * armSwingAmp + (combatReady ? -0.18 : 0.02)
      leftArm.rotation.y = 0
      leftForeArm.rotation.x = -(
        0.14 +
        moveBlend * (0.22 + 0.36 * runBlend) +
        Math.max(0, -sL) * (0.22 + 0.24 * runBlend)
      )
      leftForeArm.rotation.z = 0.05

      // Right arm: natural contralateral swing in Town, or combat-ready / full-arm sword slash in Boss Arena!
      if (attackType === 'attack' || attackType === 'skill') {
        const p = Math.max(0, Math.min(1, attackProg))
        const swing = Math.sin(p * Math.PI)
        const slashArc = -1.95 + p * 2.15
        spine.rotation.y +=
          (0.32 - p * 0.72) * (attackType === 'skill' ? 1.25 : 0.85)
        spine.rotation.x += 0.14 * swing
        rightArm.rotation.z = relaxZ * 0.25 + swing * 0.22
        rightArm.rotation.x = slashArc
        rightArm.rotation.y = -0.35 + p * 0.78
        rightForeArm.rotation.x = -0.34
        rightForeArm.rotation.z = -0.1
      } else if (attackType === 'parry') {
        spine.rotation.y -= 0.22
        rightArm.rotation.z = relaxZ * 0.22
        rightArm.rotation.x = -0.78
        rightArm.rotation.y = 0.58
        rightForeArm.rotation.x = -0.65
        rightForeArm.rotation.z = -0.22
      } else if (combatReady) {
        rightArm.rotation.z = relaxZ * 0.72
        rightArm.rotation.x = -0.26 + sR * 0.2 * moveBlend
        rightArm.rotation.y = 0.1
        rightForeArm.rotation.x = -0.32
        rightForeArm.rotation.z = -0.06
      } else {
        rightArm.rotation.z = relaxZ + 0.03 * moveBlend
        rightArm.rotation.x = sR * armSwingAmp + 0.02
        rightArm.rotation.y = 0
        rightForeArm.rotation.x = -(
          0.14 +
          moveBlend * (0.22 + 0.36 * runBlend) +
          Math.max(0, -sR) * (0.22 + 0.24 * runBlend)
        )
        rightForeArm.rotation.z = -0.05
      }
    }

    // Apply relaxed natural idle pose immediately on frame 0!
    updatePose({ speed: 0, walkPhase: 0, time: 0, combatReady: false })

    return {
      group: rootGroup,
      material: primaryMaterial,
      skeleton,
      bones: {
        hips,
        spine,
        head,
        leftArm,
        leftForeArm,
        rightArm,
        rightForeArm,
        leftLeg: leftUpperLeg,
        rightLeg: rightUpperLeg,
        leftUpperLeg,
        leftLowerLeg,
        rightUpperLeg,
        rightLowerLeg,
      },
      rightHandSocket,
      backSocket,
      updatePose,
    }
  }

  /**
   * Loads a Meshopt 360° PBR .glb model, enhances its native PBR textures,
   * automatically upgrades unrigged A-pose humanoid characters into real GPU 9-bone
   * SkinnedMeshes (so they relax arms, walk/run naturally, and swing swords cleanly),
   * scales precisely to targetHeight, and grounds min.y = 0.
   */
  async function loadSmartGlb(
    filename,
    {
      targetHeight = 1.72,
      role = 'player',
      centerOrigin = false,
      enableAutoRig = true,
    } = {},
  ) {
    if (!assets['demos/floor-001/models/' + filename]) return null
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const cfg = ROLE_TUNE[role] || ROLE_TUNE.player

    return new Promise((resolve) => {
      loader.parse(
        readBytes('demos/floor-001/models/' + filename).buffer,
        '',
        (gltf) => {
          const model = gltf.scene
          model.updateMatrixWorld(true)

          const box = new THREE.Box3().setFromObject(model)
          const size = new THREE.Vector3()
          const center = new THREE.Vector3()
          box.getSize(size)
          box.getCenter(center)

          let hasNativeSkin = false
          let nativeRightHandBone = null
          model.traverse((n) => {
            if (n.isSkinnedMesh) hasNativeSkin = true
            if (
              n.isBone &&
              !nativeRightHandBone &&
              /righthand|hand_r|r_hand|mixamorigrighthand/i.test(n.name)
            ) {
              nativeRightHandBone = n
            }
          })

          // If this is an unrigged A-pose humanoid character, convert into a real 9-bone GPU SkinnedMesh!
          if (!hasNativeSkin && cfg.autoRig && enableAutoRig) {
            const rigged = buildAutoSkinnedHumanoid(
              model,
              box,
              size,
              center,
              targetHeight,
              role,
            )
            resolve({
              group: rigged.group,
              model: rigged.group,
              material: rigged.material,
              animations: gltf.animations || [],
              hasSkin: true,
              isProceduralRig: true,
              bones: rigged.bones,
              rightHandBone: rigged.rightHandSocket,
              backSocket: rigged.backSocket,
              updatePose: rigged.updatePose,
              aspect: size.x / Math.max(0.001, size.y),
            })
            return
          }

          // Otherwise (weapons or already externally rigged .glb): preserve native hierarchy & enhance PBR
          let primaryMaterial = null
          model.traverse((n) => {
            if (n.isMesh) {
              n.castShadow = true
              n.receiveShadow = true
              const mats = Array.isArray(n.material) ? n.material : [n.material]
              for (const m of mats) {
                if (!m) continue
                enhanceNativePbrMaterial(m, role)
                if (!primaryMaterial) primaryMaterial = m
              }
            }
          })

          const wrapper = new THREE.Group()
          if (size.y > 0.001) {
            const s = targetHeight / size.y
            model.scale.setScalar(s)
            model.position.x = -center.x * s
            model.position.z = -center.z * s
            model.position.y = centerOrigin ? -center.y * s : -box.min.y * s
          }
          wrapper.add(model)

          resolve({
            group: wrapper,
            model,
            material: primaryMaterial,
            animations: gltf.animations || [],
            hasSkin: hasNativeSkin,
            isProceduralRig: false,
            rightHandBone: nativeRightHandBone,
            backSocket: null,
            updatePose: null,
            aspect: size.x / Math.max(0.001, size.y),
          })
        },
        () => resolve(null),
      )
    })
  }

  async function loadTownPlayer() {
    const options = { targetHeight: 1.74, role: 'player' }
    const player = await loadSmartGlb('player-run.glb', {
      ...options,
      enableAutoRig: false,
    })
    const chest = player?.model.getObjectByName('Chest')
    const run = player?.animations.find((clip) => clip.name === 'Run')
    const idle = player?.animations.find((clip) => clip.name === 'Idle')
    if (
      !player?.hasSkin ||
      !chest?.isBone ||
      !run?.duration ||
      !idle?.duration
    ) {
      return loadSmartGlb('player_swordsman.glb', options)
    }

    // Preserve the town attachment's axes regardless of the authored bone roll.
    player.group.updateMatrixWorld(true)
    const socket = new THREE.Group()
    socket.position.set(0, 1.74 * 0.68, -1.74 * 0.075)
    player.group.add(socket)
    chest.attach(socket)
    player.backSocket = socket

    const mixer = new THREE.AnimationMixer(player.model)
    const standing = mixer.clipAction(idle).play()
    const running = mixer.clipAction(run).play()
    player.updatePose = ({ speed, time, walkPhase, turnBank }) => {
      // Sample both clips at explicit times so loading mid-stride never restarts the cycle.
      const blend = THREE.MathUtils.smoothstep(speed, 0, 0.5)
      standing.time = (time * 0.35) % idle.duration
      running.time = ((walkPhase / (2 * Math.PI)) % 1) * run.duration
      standing.setEffectiveWeight(1 - blend)
      running.setEffectiveWeight(blend)
      mixer.update(0)
      player.group.rotation.z = -turnBank * blend * 0.08
    }
    player.updatePose({ speed: 0, time: 0, walkPhase: 0, turnBank: 0 })
    return player
  }

  async function traveller() {
    const rig = await loadTownPlayer()
    if (!rig?.updatePose) throw Error('共用跑姿未載入')
    const bones = [],
      nativeMeshes = []
    rig.model.traverse((o) => {
      if (o.isBone) bones.push(o)
      if (o.isMesh) {
        nativeMeshes.push([o, o.visible])
        o.frustumCulled = false
      }
    })
    if (!nativeMeshes.some(([o, shown]) => shown && o.isSkinnedMesh))
      throw Error('共用角色缺少可見蒙皮')
    rig.group.updateMatrixWorld(true)
    const joint = (name) => bones.find((o) => o.name === name)
    // Measure contact in the authored cycle. Cancel tangential movement of each
    // supporting sole, not the ankle (which is meant to roll over the toe).
    const pose = rig.updatePose,
      feet = ['FootL', 'FootR'].map(joint)
    const overlay = [
      'ThighL',
      'CalfL',
      'ArmL',
      'ArmR',
      'ThighR',
      'CalfR',
      'FootL',
      'FootR',
    ].map(joint)
    const base = overlay.map((o) => o.quaternion.clone()),
      rest = feet.map((o) => o.position.clone())
    const sampleCount = 96
    // Build a small support hull from the rendered boots in the normalized idle pose.
    const skin = [[], []]
    const soles = [[], []],
      vtx = new T.Vector3()
    const footX = feet.map((o) => o.getWorldPosition(new T.Vector3()).x)
    for (const [mesh, shown] of nativeMeshes) {
      if (!shown || !mesh.isSkinnedMesh) continue
      const unique = new Set()
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, vtx).applyMatrix4(mesh.matrixWorld)
        if (vtx.y >= 0.09) continue
        const j = +(Math.abs(vtx.x - footX[1]) < Math.abs(vtx.x - footX[0]))
        soles[j].push(vtx.clone())
        const key = [vtx.x, vtx.y, vtx.z].join(',')
        if (unique.has(key)) continue
        unique.add(key)
        skin[j].push({ mesh, i })
      }
    }
    const shoePoints = feet.map((o, j) => {
      const points = soles[j],
        toLocal = o.matrixWorld.clone().invert()
      if (!points.length) throw Error('共用角色腳底取樣失敗')
      const hull = new Set()
      for (const tilt of [0, 0.15, 0.4, 1, 3, 15]) {
        for (let k = 0; k < 16; k++) {
          const a = (k * Math.PI) / 8,
            x = Math.cos(a) * tilt,
            z = Math.sin(a) * tilt
          let min = Infinity,
            best
          for (const p of points) {
            const score = p.x * x + p.y + p.z * z
            if (score < min) {
              min = score
              best = p
            }
          }
          hull.add(best)
        }
      }
      return Array.from(hull, (p) => p.applyMatrix4(toLocal))
    })
    function sample(speed, stride) {
      const frames = []
      for (let k = 0; k < sampleCount; k++) {
        pose({
          speed,
          time: 0,
          walkPhase: (k * 2 * Math.PI) / sampleCount,
          turnBank: 0,
        })
        rig.group.updateMatrixWorld(true)
        frames.push(
          feet.map((o, j) => {
            const pts = shoePoints[j].map((v) =>
              v.clone().applyMatrix4(o.matrixWorld),
            )
            let low = 0
            for (let i = 1; i < pts.length; i++)
              if (pts[i].y < pts[low].y) low = i
            return { low, pts }
          }),
        )
      }
      return feet.map((o, j) => {
        const center = Math.round((j ? 0.092 : 0.59) * sampleCount)
        const curve = Array.from({ length: sampleCount }, () => new T.Vector3())
        const at = (n) => frames[(n + sampleCount) % sampleCount][j]
        for (const dir of [-1, 1]) {
          let dx = 0,
            dz = 0
          for (let step = 0; step <= sampleCount / 2; step++) {
            const k = center + dir * step,
              a = at(k),
              b = at(k + dir)
            const fade =
              1 -
              T.MathUtils.smoothstep(
                step / sampleCount,
                speed < 0.5 ? 0.248 : 0.12,
                speed < 0.5 ? 0.39 : 0.205,
              )
            const floor = a.pts[a.low].y
            // Slow walking needs toe support through heel strike. Keep the
            // approach to the ground and the faster running cycles unchanged.
            const lift = T.MathUtils.smoothstep(
              step / sampleCount,
              speed < 0.5 ? (dir > 0 ? 0.26 : 0.214) : 0.071,
              speed < 0.5 ? (dir > 0 ? 0.425 : 0.335) : 0.145,
            )
            const dy =
              speed < 0.5
                ? 0.003 + 0.066 * lift - floor
                : Math.max((0.003 - floor) * fade, 0.003 + 0.064 * lift - floor)
            const target = curve[(k + sampleCount) % sampleCount]
            target.set(dx * fade, dy, dz * fade)
            const id = dir === 1 ? a.low : b.low
            dx += a.pts[id].x - b.pts[id].x
            dz += a.pts[id].z - b.pts[id].z - (dir * stride) / sampleCount
          }
        }
        return curve
      })
    }
    const walk = sample(0.275, 1.32),
      run = sample(0.6, 2.75),
      sprint = sample(0.6, 3.32)
    pose({ speed: 0, time: 0, walkPhase: 0, turnBank: 0 })
    feet.forEach((o, j) => rest[j].copy(o.position))
    overlay.forEach((o, i) => base[i].copy(o.quaternion))
    // Reuse scratch space for the two legs and the successive terrain solves.
    const h = new T.Vector3(),
      k = new T.Vector3(),
      f = new T.Vector3(),
      leg = new T.Vector3(),
      bend = new T.Vector3(),
      axis = new T.Vector3(),
      mid = new T.Vector3(),
      forward = new T.Vector3(),
      source = new T.Vector3(),
      dest = new T.Vector3(),
      parent = new T.Quaternion(),
      rotation = new T.Quaternion(),
      local = new T.Quaternion(),
      arc = new T.Quaternion(),
      heading = new T.Quaternion()
    function aim(bone) {
      bone.parent.getWorldQuaternion(parent)
      arc.setFromUnitVectors(source.normalize(), dest.normalize())
      bone.quaternion.premultiply(
        local.copy(parent).invert().multiply(arc).multiply(parent),
      )
    }
    // Analytical two-link leg solve. Keep limb lengths and the recorded foot roll.
    function solve(foot, offset) {
      const knee = foot.parent,
        hip = knee.parent
      foot.getWorldQuaternion(rotation)
      hip.getWorldPosition(h)
      knee.getWorldPosition(k)
      foot.getWorldPosition(f)
      rig.group.getWorldQuaternion(heading)
      const a = k.distanceTo(h),
        b = f.distanceTo(k)
      axis.copy(f).add(offset.applyQuaternion(heading)).sub(h)
      const r = T.MathUtils.clamp(
        axis.length(),
        Math.abs(a - b) + 0.001,
        a + b - 0.0001,
      )
      axis.normalize()
      const along = (r * r + a * a - b * b) / (2 * r),
        bow = Math.sqrt(Math.max(0, a * a - along * along))
      // Project the recorded knee plane onto the solved leg direction.
      // Near full extension the old goal-relative pole could flip sideways.
      leg.subVectors(f, h).normalize()
      bend.subVectors(k, h)
      bend.addScaledVector(leg, -bend.dot(leg))
      bend.addScaledVector(axis, -bend.dot(axis))
      forward.set(0, 0, 1).applyQuaternion(heading)
      forward.addScaledVector(axis, -forward.dot(axis)).normalize()
      bend.addScaledVector(forward, Math.max(0.025, 0.075 - bend.dot(forward)))
      mid
        .copy(h)
        .addScaledVector(axis, along)
        .addScaledVector(bend.normalize(), bow)
      source.subVectors(k, h)
      dest.subVectors(mid, h)
      aim(hip)
      foot.getWorldPosition(source).sub(mid)
      dest.copy(h).addScaledVector(axis, r).sub(mid)
      aim(knee)
      foot.quaternion.copy(
        knee.getWorldQuaternion(parent).invert().multiply(rotation),
      )
    }
    const delta = new T.Vector3(),
      point = new T.Vector3(),
      origin = rig.group.position,
      previous = origin.clone(),
      inverse = new T.Quaternion(),
      target = new T.Vector3()
    const contacts = feet.map((foot) => ({
      idle: foot.getWorldPosition(new T.Vector3()),
      restRotation: foot.getWorldQuaternion(new T.Quaternion()),
      anchor: new T.Vector3(),
      start: new T.Vector3(),
      release: new T.Vector3(),
      sole: null,
      pivot: 0,
      replant: -1,
      quickStep: false,
      low: Infinity,
    }))
    let lastTime = -1,
      lastYaw = 0,
      moving = false,
      pivoting = false,
      stop = null

    // During braking, plant the lower boot and step the other one home first.
    // Track a material point through a turn so rolling onto the toe is still possible.
    function placeFeet({ time, speed, jump }) {
      const dt = time - lastTime,
        yaw = rig.group.rotation.y
      const distance = Math.hypot(origin.x - previous.x, origin.z - previous.z)
      const reset =
        lastTime < 0 || dt <= 0 || dt > 0.1 || distance > 0.5 || jump > 0
      const yawDelta = yaw - lastYaw,
        turning = Math.abs(yawDelta) > 0.0001
      // A standstill turn can rotate before the first horizontal step. Only
      // shorten the pivot steps when entering such a turn from rest.
      if (reset || Math.abs(yawDelta) <= dt * 4) pivoting = false
      else if (speed < 0.001) pivoting = true
      const braking = !reset && !turning && distance < 0.0001
      if (!braking) stop = null
      else if (moving && speed > 0.001) {
        stop = {
          time: lastTime,
          first: contacts[1].low > contacts[0].low ? 1 : 0,
        }
      }
      lastTime = time
      lastYaw = yaw
      previous.copy(origin)
      moving = !reset && distance >= 0.0001
      if (reset || (speed < 0.001 && !pivoting)) {
        contacts.forEach((c) => {
          c.pivot = 0
          c.sole = null
          c.replant = -1
        })
        stop = null
        if (reset && jump > 0) return
      }
      inverse.copy(rig.group.quaternion).invert()
      // The body can turn in place before drive resumes. Stagger the boots
      // instead of rotating both soles together on the pavement.
      const openTurn =
        pivoting && speed < 0.001 && contacts[1].sole && !contacts[1].pivot
      const reach = turning ? 0.1 : 0.14
      feet.forEach((foot, j) => {
        const c = contacts[j]
        const t = stop
          ? T.MathUtils.clamp(
              (time - stop.time - (j === stop.first ? 0 : 0.16)) / 0.2,
              0,
              1,
            )
          : 0
        // Absorb the first part of a turn at the hip. The supporting boot
        // keeps its world heading and unwinds as the leg swings through.
        c.pivot =
          c.sole && !stop && time > c.replant
            ? T.MathUtils.clamp(c.pivot + yawDelta, -0.58, 0.58)
            : c.pivot * Math.exp(-Math.max(dt, 0) * 25)
        if (Math.abs(c.pivot) > 0.001) {
          foot.parent.getWorldQuaternion(parent).invert()
          forward.set(0, 1, 0).applyQuaternion(parent)
          foot.quaternion.premultiply(arc.setFromAxisAngle(forward, -c.pivot))
        }
        // Rotate the swinging boot into its idle pitch before touchdown.
        if (t > 0) {
          foot.parent
            .getWorldQuaternion(local)
            .invert()
            .multiply(rig.group.quaternion)
            .multiply(c.restRotation)
          foot.quaternion.slerp(local, T.MathUtils.smoothstep(t, 0.15, 0.8))
        }
        foot.updateWorldMatrix(true, false)
        let low = Infinity,
          sole
        for (const v of shoePoints[j]) {
          point.copy(v).applyMatrix4(foot.matrixWorld)
          if (point.y < low) {
            low = point.y
            sole = v
          }
        }
        low -= origin.y
        delta.set(0, 0, 0)
        if (stop) {
          target.copy(c.start).lerp(c.idle, T.MathUtils.smoothstep(t, 0.2, 0.8))
          point
            .setFromMatrixPosition(foot.matrixWorld)
            .sub(origin)
            .applyQuaternion(inverse)
          delta.copy(target).sub(point)
          // Carry the same material toe / heel through the planted portion
          // of braking while the recorded foot pitch returns to rest.
          if (c.sole && t < 0.5) {
            point.copy(c.sole).applyMatrix4(foot.matrixWorld)
            delta.lerp(
              target.copy(c.anchor).sub(point).applyQuaternion(inverse),
              1 - T.MathUtils.smoothstep(t, 0.17, 0.45),
            )
          }
          const lift = 0.056 * Math.sin(Math.PI * t) ** 2
          const landing = j === stop.first ? 0.2 : 0.115
          const remaining =
            1 - T.MathUtils.smoothstep(time - stop.time, 0, landing)
          delta.y = Math.max(lift + 0.002, c.low * remaining) - low
        } else {
          if (c.sole && low < 0.05 && time > c.replant) {
            point.copy(c.sole).applyMatrix4(foot.matrixWorld)
            delta.copy(c.anchor).sub(point).applyQuaternion(inverse)
            delta.y = 0
            // Release an unreachable footprint with a short lift instead of sliding it sideways.
            delta
              .clampLength(0, reach + 0.14)
              .multiplyScalar(1 - T.MathUtils.smoothstep(low, 0.022, 0.05))
            if (
              delta.length() > reach ||
              Math.abs(c.pivot) >= 0.57 ||
              (openTurn && j === 0)
            ) {
              c.replant =
                time + (pivoting ? (speed < 0.1 ? 0.078 : 0.064) : 0.112)
              c.release.copy(delta)
              c.quickStep = pivoting
            }
          }
          if (time <= c.replant) {
            const t = (c.replant - time) / (c.quickStep ? 0.1 : 0.138)
            delta
              .copy(c.release)
              .multiplyScalar(T.MathUtils.smoothstep(t, 0.1, 0.7))
            delta.y = Math.max(
              0,
              (c.quickStep ? 0.04 : 0.048) * Math.sin(Math.PI * t) - low,
            )
          }
          delta.y = Math.max(delta.y, 0.003 - low)
          c.low = low + delta.y
          // A boot may touch down between physics steps. Restore
          // anchoring as soon as the first material point has landed.
          if (c.low < 0.024) c.replant = -1
        }
        if (delta.lengthSq() > 1e-8) {
          solve(foot, delta)
          foot.updateWorldMatrix(true, false)
        }
        if (!stop)
          c.start
            .setFromMatrixPosition(foot.matrixWorld)
            .sub(origin)
            .applyQuaternion(inverse)
        c.sole = low + delta.y < 0.024 ? sole : null
        c.anchor.copy(sole).applyMatrix4(foot.matrixWorld)
      })
    }
    let pelvisDrop = 0,
      terrainStep = 0,
      paving
    const modelY = rig.model.position.y
    const floorTargets = feet.map(() => ({ lift: 0, down: 0 }))
    // Nearby map pins can move less than half a metre or only change facing.
    // A teleport still needs a new stance on its very first frame.
    rig.resetContacts = () => {
      lastTime = -1
    }
    rig.updatePose = (data) => {
      terrainStep = data.time - lastTime
      if (
        terrainStep <= 0 ||
        terrainStep > 0.1 ||
        data.jump > 0 ||
        origin.distanceTo(previous) > 0.5
      ) {
        pelvisDrop = 0
        terrainStep = 0
      }
      rig.model.position.y = modelY
      overlay.forEach((o, i) => o.quaternion.copy(base[i]))
      feet.forEach((o, j) => o.position.copy(rest[j]))
      pose(data)
      overlay.forEach((o, i) => base[i].copy(o.quaternion))
      feet.forEach((o, j) => rest[j].copy(o.position))
      const air = Math.min(1, (data.jump || 0) * 5)
      if (air) {
        joint('ThighL').rotateX(-0.52 * air)
        joint('CalfL').rotateX(0.65 * air)
        joint('ArmL').rotateZ(0.32 * air)
        joint('ArmR').rotateZ(-0.32 * air)
      }
      if (data.speed > 0.001 && air < 1) {
        const k = ((data.walkPhase / (2 * Math.PI)) % 1) * sampleCount,
          i = Math.floor(k)
        const track =
          (data.velocity || 0) > 6
            ? sprint
            : (data.velocity || 0) > 2.5
              ? run
              : walk
        const magnitude =
          T.MathUtils.smoothstep(
            data.speed,
            0,
            data.velocity > 2.5 ? 0.5 : 0.275,
          ) *
          (1 - air)
        rig.group.updateWorldMatrix(true, false)
        feet.forEach((o, j) => {
          const a = track[j]
          delta
            .lerpVectors(a[i], a[(i + 1) % a.length], k - i)
            .multiplyScalar(magnitude)
          solve(o, delta)
        })
      }
      placeFeet(data)
      // A boot can brush a raised stone just before the reference point lands.
      // Use the same paving as the previous grounded pose, correcting upward only.
      if (air && data.jump < 0.1 && paving) {
        rig.group.updateMatrixWorld(true)
        feet.forEach((o, j) => {
          let lift = 0
          for (const { mesh, i } of skin[j]) {
            mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld)
            lift = Math.max(lift, paving(point.x, -point.z) + 0.003 - point.y)
          }
          if (lift > 0) solve(o, delta.set(0, lift, 0))
        })
      }
    }
    // A second solve uses actual paving facets under each sole throughout the route.
    rig.followGround = (surface) => {
      paving = surface
      let drop = 0
      rig.group.updateWorldMatrix(true, false)
      feet.forEach((o, j) => {
        o.updateWorldMatrix(true, false)
        let gap = Infinity,
          low = Infinity
        for (const v of shoePoints[j]) {
          point.copy(v).applyMatrix4(o.matrixWorld)
          low = Math.min(low, point.y - rig.group.position.y)
          // Include the narrow lip between heel/toe samples, including the
          // 4 mm joints in the stone. Never pull a supported heel through it.
          const sill =
            Math.abs(point.z - 892.82) < 4.4 &&
            Math.abs(Math.abs(point.x - 6.97) - 4.19) < 0.315
          gap = Math.min(
            gap,
            point.y - (sill ? 0.18 : surface(point.x, -point.z)),
          )
        }
        // Only a potential downward reach into a hollow needs the more
        // expensive deforming sole. The hull alone misses stones under the arch.
        if (low < 0.067 && gap > low + 0.012) {
          rig.group.updateMatrixWorld(true)
          for (const { mesh, i } of skin[j]) {
            mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld)
            gap = Math.min(gap, point.y - surface(point.x, -point.z))
          }
        }
        const support = 1 - T.MathUtils.smoothstep(low, 0.02, 0.067)
        // Preserve intentional braking and pivot lifts. Ease the normal
        // toe-off sample towards its contact height on uneven ground.
        const release =
          stop || contacts[j].replant >= lastTime
            ? 1
            : T.MathUtils.smoothstep(low, 0.019, 0.026)
        const clearance = T.MathUtils.clamp(
          low * (0.5 + 0.5 * release),
          0.003,
          0.041,
        )
        const target = floorTargets[j]
        target.lift =
          T.MathUtils.clamp(clearance - gap, -0.115, 0.2) *
          (gap < clearance ? 1 : support)
        target.down = 0
        if (target.lift >= 0) return
        // A vertical correction must not drag a planted heel sideways when the
        // knee is already fully extended. Find the available vertical reach.
        o.parent.parent.getWorldPosition(h)
        o.parent.getWorldPosition(k)
        o.getWorldPosition(f)
        const reach = k.distanceTo(h) + f.distanceTo(k) - 0.0001
        const span2 = (h.x - f.x) ** 2 + (h.z - f.z) ** 2
        target.down = Math.max(
          0,
          Math.sqrt(Math.max(0, reach * reach - span2)) - (h.y - f.y),
        )
        drop = Math.max(drop, (-target.lift - target.down) * support)
      })
      // Bend at the pelvis before stretching either leg past its reach. Keep
      // the collision centre, camera target and phase independent of the rig.
      // Settle quickly onto the leading heel, recover more slowly into swing.
      pelvisDrop += T.MathUtils.clamp(
        Math.min(0.045, drop) - pelvisDrop,
        -0.55 * terrainStep,
        1.1 * terrainStep,
      )
      drop = pelvisDrop
      rig.model.position.y = modelY - drop
      feet.forEach((o, j) => {
        const target = floorTargets[j]
        const lift = Math.max(-target.down, target.lift + drop)
        if (Math.abs(lift) > 0.0005) solve(o, delta.set(0, lift, 0))
      })
    }
    const equipment = {}
    for (const [id, name, role] of [
      ['sword', 'straight_sword', 'weapon_sword'],
      ['rapier', 'rapier', 'weapon_rapier'],
    ]) {
      const res = await loadSmartGlb('weapon_' + name + '.glb', {
        role,
        targetHeight: 1.18,
      })
      if (!res) throw Error('裝備載入失敗 ' + name)
      const o = (equipment[id] = res.group)
      rig.backSocket.add(o)
      o.position.set(-0.2, 0.34, 0.028)
      o.rotation.set(0.06, 0.08, -2.62)
    }
    rig.equip = (e) => {
      for (const k in equipment) equipment[k].visible = k === e.main_hand
    }
    return rig
  }

  return traveller()
}
