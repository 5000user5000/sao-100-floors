// ai_assisted: true · human_reviewed: false
import { openSave, getFlag, memoryAdapter, devFromURL } from '../../shared/aincrad-save/save.js';

const flag = key => 'flag_f054_' + key;
const guards = 'item-f054-hem-guards';
const fittings = ['receipt','short','long'];
const routes = ['raid','teach'];
const endings = ['shared','split'];
const needs = {
  cleared:['sample'],
  short:['receipt'], long:['receipt'], shared:fittings, split:fittings,
  pocket:['lining'], sheet:['folded'],
  sketch:['brief'], glint:['sketch'], moons:['glint']
};
const awards = {cleared:1200, shared:850, split:850, pocket:180, sheet:160};
// Older saves can already be in the party, inside the gallery or past the fight.
// Infer the briefing for those players without writing any missing flags.
const briefed = has => has('brief') || routes.some(has) || has('sample') || has('cleared');

// Never replace a damaged/newer save. Practice runs have no channel, legacy mirror or persistent adapter.
export async function journey() {
  const options = {floor:54, handle:'Rin', mirror:false, fallback:'readonly'};
  const temporary = () => openSave({...options,adapter:memoryAdapter(),channel:null,legacy:null,dev:false});
  let practice = devFromURL() || new URLSearchParams(location.search).has('practice');
  let slot = practice ? temporary() : openSave(options);
  let loaded = await slot.load();
  if (!['empty','ok'].includes(loaded.status) || !loaded.persistent) {
    slot.close(); slot = temporary(); loaded = await slot.load(); practice = true;
  }
  let doc = loaded.doc;
  const cleared = data => data?.progression?.cleared_bosses?.includes(54) === true;
  const has = k => !!getFlag(doc,flag(k)) || (k==='cleared'&&cleared(doc));
  return {
    has, practice,
    get cuffs(){return doc?.inventory?.items.find(x=>x.item_id===guards&&x.category==='equipment')},
    get equipped(){return doc?.inventory?.equipped?.accessory===guards},
    get accessory(){return doc?.inventory?.equipped?.accessory??null},
    get name(){return doc?.player?.handle || options.handle},
    get world(){return doc?.floor054_world || {}},
    get col(){return doc?.player?.col ?? 0},
    get briefed(){return briefed(has)},
    get complete(){return has('cleared')},
    get coatComplete(){return endings.some(has)},
    close(){slot.close()},
    async record(key, changes = {}) {
      const result = await slot.patch(w=>{
        const known = name=>!!w.flag(flag(name)) || (name==='cleared'&&cleared(w.get()));
        // Test both decisions against the transaction's latest flags, including other tabs.
        if(key==='wear'||key==='remove'){
          // A second tab can change the slot while the inspection is open.
          const slot=w.get().inventory.equipped?.accessory??null;
          if(slot!==changes.expected||!known('cleared'))return false;
          if(key==='remove'&&slot!==guards)return false;
          return w.equip('accessory',key==='wear'?guards:null);
        }
        if (key && known(key)) return false;
        if (endings.includes(key) && endings.some(known)) return false;
        if (key==='brief' && briefed(known)) return false;
        // The partner is local to this outing. Never mint a second quest
        // flag or overwrite another tab's already committed first dance.
        const world=w.world()||{};
        if (key==='dance') {
          if(world.firstDance || routes.some(known) || known('cleared'))return false;
          if(!known('brief') || !world.invitation || !['rain','boat'].includes(changes.firstDance))
            throw Error('Missing invitation or partner');
          w.setWorld({...world,firstDance:changes.firstDance});
          return true;
        }
        if (Object.hasOwn(changes,'firstDance') || (key!=='brief'&&Object.hasOwn(changes,'invitation')))
          throw Error('Invalid dance state');
        if (['sketch','glint','moons'].includes(key) && !['rain','boat'].includes(world.firstDance))
          throw Error('Missing first dance');
        if (routes.includes(key)) {
          if(world.invitation&&!world.firstDance)throw Error('Attend the Starfin Ball first');
          if (routes.some(known) || known('cleared')) return false;
          if (!known('brief') && !known('sample')) throw Error('Missing prerequisite');
        }
        if (key && needs[key]?.some(k=>!known(k))) throw Error('Missing prerequisite');
        // The arch records a completed handoff. Neither worker's fitting is a prerequisite.
        if ((key==='sample' || key==='cleared') && routes.filter(known).length!==1) throw Error('Missing prerequisite');
        const state = {...w.world(), ...changes};
        if('raidSize' in changes&&(![2,6,36].includes(changes.raidSize)||key!==null||changes.scene!=='boss'||changes.checkpoint!=='entry'))throw Error('Invalid raid size');
        if('result' in changes&&key!=='cleared')throw Error('Unexpected battle result');
        if(key==='cleared'){
          const size=world.raidSize??2;
          const result=changes.result??(size===2?{size,playerLast:true,playerDamage:25200,aiDamage:0}:null);
          if(!result||result.size!==size||typeof result.playerLast!=='boolean'||
            ![result.playerDamage,result.aiDamage].every(n=>Number.isSafeInteger(n)&&n>=0)||
            result.playerDamage+result.aiDamage!==25200||!(result.playerLast?result.playerDamage:result.aiDamage)||
            size===2&&result.aiDamage!==0)throw Error('Invalid contribution');
          const {playerLast,playerDamage,aiDamage}=result;
          const exp=Math.round(2000*playerDamage/25200*(playerLast?1.15:1));
          state.result={size,playerLast,playerDamage,aiDamage,exp};
        }
        const {discovered=[]}=changes;
        delete state.discovered;
        if (changes.visit||discovered.length){
          const before=Array.isArray(world.visits)?world.visits:[];
          state.visits=[...new Set([...before,...discovered,changes.visit].filter(Boolean))];
          delete state.visit;
        }
        if (key === 'rest') {
          if (!w.addCol(known('split') ? -2100 : -2400)) throw Error('Insufficient Col');
        } else if (key === 'drink') {
          const {potions:count=4} = w.world() || {};
          if(!Number.isSafeInteger(count)||count>4||count<0) throw Error('Invalid potion count');
          if(count < 1) return false;
          state.potions = count-1;
        } else if(key) {
          w.setFlag(flag(key),true);
          if(awards[key]&&!w.addCol(awards[key])) throw Error('Col overflow');
          if(key==='cleared'){
            w.clearBoss();
            if(state.result.exp&&!w.addExp(state.result.exp)) throw Error('EXP overflow');
            if(state.result.playerLast&&w.addLastAttackBonus(guards)) w.addItem(guards,1,{category:'equipment',durability:360,durability_max:360,weight_kg:.48,slot:'accessory',modifiers:{carry_kg:2},
              name_zh:'月桂護腕',name_en:'Laurel Cuffs'});
          }
        }
        // Older paired completions did not have a contribution table.
        if(key==='cleared'&&!changes.result)delete state.result;
        w.setWorld(state);
        w.enterFloor({scene:state.scene || 'town',safePoint:state.checkpoint || 'washhouse'});
        return true;
      });
      if(!result.ok){
        // A failed IndexedDB commit leaves this session permanently read-only.
        // Reconnect for the user's next retry without replaying any action here.
        if(!practice && result.status==='readonly' && result.reason==='storage'){
          slot.close();
          slot=openSave(options);
        }
        throw Error(result.reason||result.status);
      }
      doc = result.doc;
      return result.value;
    }
  };
}
