/**
 * 第 56 層 — 望遠鏡互動（Jimmy 2026-12-27 實玩修復第 8 項）
 * 原本按 E「用望遠鏡看整層」只跳字幕、鏡頭不動。本模組接管相機：
 * 眼位固定在望遠鏡目鏡、FOV 拉近（54→27）、先緩慢自動環視整層，
 * 玩家拖曳（既有 camTheta/camPitch）即接手方向；按 E / Esc / 移動鍵退出，
 * FOV 與相機平滑回復。圓形目鏡遮罩用單一池化 DOM overlay。
 * 效能：update 零配置（重用預配置 Vector3），不新增光源/draw call。
 */
let kernel;
let state = null;       // {x,y,z,t,auto,lastTheta}
let overlay = null;
const _look = { x: 0, y: 0, z: 0 };

function ensureOverlay() {
  if (overlay || typeof document === "undefined") return;
  overlay = document.createElement("div");
  overlay.id = "telescope-mask";
  overlay.style.cssText = "position:fixed;inset:0;pointer-events:none;" +
    "z-index:40;display:none;background:radial-gradient(circle at 50% 50%," +
    "transparent 34vmin,rgba(4,8,12,.55) 42vmin,rgba(4,8,12,.96) 52vmin)";
  document.body.appendChild(overlay);
}

function startTelescope(x, y, z, yaw, label) {
  const P = kernel.P;
  if (!P || !P.started) return false;
  ensureOverlay();
  /* view dir=(sinφ,cosφ)；既有相機 θ 使視線=-(sinθ,cosθ)，故 θ=φ+π */
  P.camTheta = (yaw || 0) + Math.PI;
  P.camPitch = .06;
  state = { x, y, z, t: 0, auto: true, lastTheta: P.camTheta,
    label: label || "望遠鏡" };
  kernel.telescopeActive = true;
  if (overlay) overlay.style.display = "block";
  kernel.toast(state.label + " · 拖曳環視整層（按 E 或移動鍵離開望遠鏡）", 3.4);
  if (kernel.SFX) kernel.SFX.ui();
  return true;
}

function stopTelescope(silent) {
  if (!state) return;
  state = null;
  kernel.telescopeActive = false;
  if (overlay) overlay.style.display = "none";
  if (!silent) kernel.toast("離開望遠鏡", 1.6);
}

/* camera.js 每幀先問：回傳 true 表示已接管相機 */
function telescopeCamera(dt, time) {
  if (!state) return false;
  const P = kernel.P, cam = kernel.camera;
  state.t += dt;
  const k = kernel.keys || {};
  if (state.t > .4 && (k.KeyW || k.KeyA || k.KeyS || k.KeyD ||
      k.ArrowUp || k.ArrowDown || k.ArrowLeft || k.ArrowRight)) {
    stopTelescope();
    return false;
  }
  /* 玩家拖曳（camTheta 被 input 改動）→ 停止自動環視 */
  if (Math.abs(P.camTheta - state.lastTheta) > .002) state.auto = false;
  if (state.auto) P.camTheta -= dt * .07;   // 緩慢環視整層
  state.lastTheta = P.camTheta;
  const pitch = kernel.clamp(-P.camPitch + .04, -.42, .5);
  const phi = P.camTheta - Math.PI;
  const cp = Math.cos(pitch);
  _look.x = state.x + Math.sin(phi) * cp * 60;
  _look.y = state.y + Math.sin(pitch) * 60;
  _look.z = state.z + Math.cos(phi) * cp * 60;
  /* 眼位平滑移到目鏡後方一點，避免瞬跳 */
  const ex = state.x - Math.sin(phi) * .35;
  const ez = state.z - Math.cos(phi) * .35;
  cam.position.x = kernel.damp(cam.position.x, ex, 7, dt);
  cam.position.y = kernel.damp(cam.position.y, state.y, 7, dt);
  cam.position.z = kernel.damp(cam.position.z, ez, 7, dt);
  kernel.camLook.set(_look.x, _look.y, _look.z);
  cam.lookAt(kernel.camLook);
  if (Math.abs(cam.fov - 27) > .05) {
    cam.fov = kernel.damp(cam.fov, 27, 5, dt);
    cam.updateProjectionMatrix();
  }
  P.shake *= Math.exp(-7 * dt);
  return true;
}

export function register(context) {
  kernel = context;
  kernel.telescopeActive = false;
  kernel.startTelescope = startTelescope;
  kernel.stopTelescope = stopTelescope;
  kernel.telescopeCamera = telescopeCamera;
}
export async function init(context) { kernel = context; }
