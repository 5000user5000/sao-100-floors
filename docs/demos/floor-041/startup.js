// All milestones are relative to navigation. Stage durations include browser
// waits only where explicitly labelled. Resource transfers can overlap CPU.
import {debug, englishUI, directLink, startup} from './options.js'
const classic = startup === 'classic'
export const progressive = !classic && startup !== 'prebuilt' && !directLink
const report = window.f041Loading = {progressive, prebuilt:false, stages:[]}
let last = 0
export function stage(name) {
  const end = performance.mark('041:' + name).startTime
  report.stages.push({name, ms:Math.round(end-last), elapsed:Math.round(end)})
  last = end
}
export async function pause() {
  if (!progressive) return
  await new Promise(resolve=>setTimeout(resolve,0))
  stage('browser wait')
}
export function milestone(name) {
  stage(name)
  report[name] = Math.round(last)
  if (debug) {
    const panel = document.querySelector('#startupTiming') || document.createElement('button')
    panel.id = 'startupTiming'
    panel.style.cssText = 'position:fixed;right:12px;top:20%;z-index:1000;padding:8px;background:#102738de;color:white;border:0;white-space:pre;text-align:left;font:12px/1.5 monospace'
    const en = englishUI
    panel.textContent = (en ? 'Playable ' : '可操作 ') + report.playable + ' ms'
    if (report.complete) {
      panel.textContent += (en ? '   Full scene ' : '   全圖 ') + report.complete + ' ms'
      for (const item of report.stages.slice().sort((a,b)=>b.ms-a.ms).slice(0,5))
        panel.textContent += '\n' + item.name.padEnd(25) + String(item.ms).padStart(5) + ' ms'
    }
    panel.onclick = ()=>panel.remove()
    document.body.append(panel)
  }
  if (name !== 'complete') return
  report.resources = performance.getEntriesByType('resource').map(r=>({
    file:r.name.split('/').pop(), ms:Math.round(r.duration), bytes:r.transferSize,
    start:Math.round(r.startTime), end:Math.round(r.responseEnd)
  }))
  if (debug) {
    console.table(report.stages)
    console.table(report.resources)
  }
}

// Gzip of quantized columns and a JSON plan; pack_layout() is the encoder.
// Each value is a zigzag delta, split into three byte planes.
function columns(bytes) {
  const n = bytes.length/3
  let i = 0
  return (out,offset,step,count,scale)=>{
    let value = 0
    for (const end=i+count; i<end; i++, offset+=step) {
      const delta = bytes[i] | bytes[i+n]<<8 | bytes[i+2*n]<<16
      value += delta>>>1 ^ -(delta&1)
      out[offset] = value/scale
    }
  }
}
// A missing artifact or unsupported decoder keeps the procedural path usable.
async function loadLayout() {
  if (classic || !globalThis.DecompressionStream) return null
  try {
    const response = await fetch(new URL('./layout-v2.bin.gz',import.meta.url))
    if (!response.ok) throw Error(response.status)
    const startDecode = performance.now()
    const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
    const data = await new Response(stream).arrayBuffer()
    const end = data.byteLength-4
    const start = end-new DataView(data).getUint32(end,true)
    const plan = JSON.parse(new TextDecoder().decode(new Uint8Array(data,start,end-start)))
    if (!plan.blocks.length || plan.blocks.some(count=>!Number.isInteger(count) || count<=0 || count%4)) throw Error('Invalid facade')
    if (start !== 3*(481*481+11*plan.blocks.reduce((a,b)=>a+b))) throw Error('Invalid buffer size')
    const read = columns(new Uint8Array(data,0,start)), heights = new Float32Array(481*481)
    read(heights,0,1,heights.length,1024)
    // Position, colour, UV and normal follow each other inside a block.
    plan.blocks = plan.blocks.map(count=>{
      const block = new Float32Array(count*11)
      let first = 0
      for (const [width,scale] of [[3,1024],[3,65536],[2,65536],[3,127]]) {
        for (let axis=0; axis<width; axis++) read(block,first+axis,width,count,scale)
        first += width*count
      }
      return block
    })
    if (!plan.parcels?.length || !Number.isInteger(plan.seed)) throw Error('Invalid layout')
    report.decodeElapsed = Math.round(performance.now()-startDecode)
    report.prebuilt = true
    return {...plan,heights}
  } catch (error) {
    console.warn('Using procedural districts',error)
    return null
  }
}

// This small module runs before the scene modules finish loading.
export const prebuilt = loadLayout()
export const districtData = progressive ? fetch(new URL('./blockout.json',import.meta.url))
  .then(response=>response.json()).catch(()=>null) : null
