import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {collect} from './collect.mjs'
import {score,settle} from './score.mjs'

const source=file=>readFileSync(new URL(file,import.meta.url),'utf8')
const rules=JSON.parse(source('rules.json'))
const repo='waterdolphinkiller/sao-100-floors'
const dir=process.argv[2]||'ledger-report'
const data=process.argv[3]?JSON.parse(readFileSync(process.argv[3],'utf8')):await collect(repo,'HEAD')
if(data.repo!==repo) throw Error('倉庫不匹配')
const result=score(data,rules)
const base=rules.weights['可玩楼层']
const series=Array.from({length:5},(_,i)=>base*rules.repeatFactors[Math.min(i,rules.repeatFactors.length-1)])
const sum=series.reduce((a,b)=>a+b,0)
const example='同人同日同楼层提交 5 个可玩 PR，每次基分 '+base+'，单人署名。递减后依次为 '+series.join('、')+' 分，当天没有其他交付时共得 '+Math.min(sum,rules.dailyCaps['交付'])+' 分。'
const fields={...rules,...rules.dailyCaps,...rules.weights,repeatFactors:rules.repeatFactors.join('、'),example}
const guide=source('scoring.html').replace(/\{\{([^}]+)\}\}/g,(_,key)=>{
  if(!Object.hasOwn(fields,key)) throw Error('缺少規則 '+key)
  return String(fields[key]).replaceAll('&','&amp;').replaceAll('<','&lt;')
})
const json=JSON.stringify(result)
const html=source('board.html').replace('__SETTLE__',()=>settle.toString()).replace('__DATA__',()=>json.replaceAll('<','\\u003c'))
mkdirSync(dir,{recursive:true})
writeFileSync(join(dir,'scoring.html'),guide)
writeFileSync(join(dir,'index.html'),html)
writeFileSync(join(dir,'ledger.json'),json+'\n')
console.log(result.stats,result.warnings)
