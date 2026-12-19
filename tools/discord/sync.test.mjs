import test from 'node:test'
import assert from 'node:assert/strict'
import {sync} from './sync.mjs'

const card = {id:'a',embed:{title:'new'}}
const fail = async()=>{throw Error('unexpected I/O')}

test('未設任何 Webhook 時不讀資料也不發送', async()=>{
  const state={}
  await sync('sync','all',{},state,fail,fail)
  assert.deepEqual(state,{})
})

test('預演不發送、不修改狀態，測試只觸及選取的頻道並靜默建基準',async()=>{
  const state={}
  const hooks={claims:'claims-url',demo:'demo-url'}
  await sync('preview','claims',hooks,state,async()=>[card],fail)
  assert.deepEqual(state,{})
  const sent=[]
  await sync('test','claims',hooks,state,async()=>[card],async(url,body)=>sent.push([url,body.embeds[0].title]))
  assert.equal(sent.length,1)
  assert.match(sent[0][1],/測試/)
  assert.equal(sent[0][0],'claims-url')
  assert.deepEqual(state,{claims:['a']})
  await sync('sync','claims',hooks,state,async()=>[card],fail)
})

test('單一頻道失敗不影響其他頻道，保留已送達進度',async()=>{
  const state={demo:[],claims:[]}
  const hooks={demo:'ok',claims:'bad'}
  await assert.rejects(sync('sync','all',hooks,state,async()=>[card],async url=>{
    if(url==='bad') throw Error('Discord HTTP 404')
  }))
  assert.deepEqual(state,{demo:['a'],claims:[]})
})

test('測試指定未設定的頻道時提供可操作的錯誤',async()=>{
  await assert.rejects(sync('test','demo',{}, {},fail,fail),/DISCORD_DEMO_WEBHOOK/)
})
