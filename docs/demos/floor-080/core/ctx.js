// F-10b：共用物件。renderer、scene、共用 uniform 和跨模組會改寫的狀態；其他在 index.html 建立的物件由它掛到 ctx 上（getter）。
import * as THREE from "three";
import { createAincradMoodUniforms } from "../cinema-chunks.js";

const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.82;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const moodUniforms = createAincradMoodUniforms();
const tdSharedTime = { value: 0.0 };
const tdSharedIsDay = { value: 1.0 };

// 會被不同模組改寫的狀態（原本是 index.html 裡的 let）
export const state = { isDayMode: true, duskT: 0.0, tdEmberFrame: 0 };
// 之後由 index.html 掛上 camera、compositeMat 等物件
export const ctx = {};


export { moodUniforms, renderer, scene, tdSharedIsDay, tdSharedTime };
