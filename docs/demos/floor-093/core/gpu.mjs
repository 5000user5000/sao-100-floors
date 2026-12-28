// 有沒有真的顯示卡。遠端桌面、雲端瀏覽器、自動化環境常常沒有，全靠處理器一點一點畫：正常畫質一秒只有一格（2026-12-25 用同樣的環境重現過）。
// 這時改用最低的畫質，至少走得動、看得到。?gpu=soft 可以在一般電腦上試
let known = null;
export function software() {
  if (known !== null) return known;
  if (new URLSearchParams(location.search).get('gpu') === 'soft') return (known = true);
  const gl = document.createElement('canvas').getContext('webgl2'),
    info = gl?.getExtension('WEBGL_debug_renderer_info'),
    name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return (known = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name));
}
