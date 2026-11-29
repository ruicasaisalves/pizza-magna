#!/usr/bin/env node
/* Exports the game data from index.html to the 3DS port (pizza-magna-3ds/game/data.lua), so both share one source.
   Runs the LANGUAGE and DATA sections and the kitchen weight constants in a sandbox and writes them as Lua.
   Run again after changing toppings, combos, prices or I18N: node tools/export_3ds.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..');
// the 3DS port's repository (ruicasaisalves/pizza-magna-3ds), checked out beside this one unless PM3DS says where
const PM3DS=process.env.PM3DS||path.join(root,'..','pizza-magna-3ds');
if(!require('fs').existsSync(path.join(PM3DS,'game')))throw new Error('No 3DS checkout at '+PM3DS+' (set PM3DS)');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);if(i<0||j<0)throw new Error('marker not found: '+a+' / '+b);return html.slice(i,j)};
const src=[
  cut('/* ================= LANGUAGE','/* ================= HELPERS'),
  cut('// Prices: a plain thin pizza','const wdName='),
  cut('const GRATED_W=','const fmtG='),
  cut('const CATS=','function ingCat'),
  cut('const CAT_ICON=','function pantryHTML'),
  'var state={day:1};',
  cut('const OVEN_CAP=','const expectedCustomers='),cut('const BANK_RATE=','const ownMoney='),
  cut('const CITY_CASH=','/* The bank'),cut('const RIVAL_HOOD=','const CV='),cut('const HOOD_STYLE=','// one shop'),cut('const SELL_SHARE=','function closeShop'),
  cut('const MANAGER_MARKUP=','/* Who runs'),cut('const TIER_FEE=','const gramPrice='),
  cut('/* ---- restaurant room','let roomAC'),
  // what the 3DS needs worked out here: the starter room's seats and atmosphere (no room editor there yet),
  // and the topping, least wanted topping and combo of the week for the first 400 weeks (weekly() hashes with Math.imul)
  `var RM=roomAnalyse(starterRoom(0)),ROOM={seats:RM.seats,tables:RM.tables,atm:RM.atm};
   var WEEKS=[];for(var w=0;w<400;w++){var k=weekly(w*7+1);WEEKS.push({ing:k.ing,low:k.low,combo:k.combo.id})}`,
  'this.OUT={I18N,DOUGHS,SAUCES,ING,PACKS,COMBOS,SEG,CASA:[...CASA],EXOTIC:[...EXOTIC],WEEK_BONUS,VALUE_CAP,APPEAL_W,'+
  'GRATED_W,BIG_SHRED:[...BIG_SHRED],SHRED_W,WHOLE_W,CENTRED:[...CENTRED],GRAMS,GRAMS_GRATED,CATS,HERBS,FAV,EXTRAS,CAT_ICON,'+
  'BASE_PRICE,MARKUP,SUPPLIER,STUDY_COST,RIVAL_BIAS,THEME_IDS:THEMES.map(x=>x.id),NPCS,WK_MUL,RENT,SALARY,ENTRY_FEE,'+
  'WD,WD_EN,GOAL_MONEY,GOAL_REP,GOAL_ON,DAY_SECONDS,OVEN_CAP,COOK_CAP,MANAGER_MARKUP,ROOM,WEEKS,'+
  'WAITER_CAP,WAITER_SALARY,HIRE_COST,MAX_STAFF,STAFF_NAMES,BANK_RATE,BANK_MAX,HIST_DAYS,CITY_CASH,RIVAL_HOOD,HOOD_STYLE,SELL_SHARE};'
].join('\n');
const ctx={navigator:{languages:['en'],language:'en'},localStorage:{getItem:()=>null,setItem(){}},
  document:{documentElement:{lang:''},querySelectorAll:()=>[]},window:{},console};
vm.createContext(ctx);vm.runInContext(src.replace(/^(const|let) /gm,'var '),ctx);
const O=ctx.OUT;
// the city (city.js: every lot from fixed seeds) for the 3DS City screen; its map picture is made by tools/export_3ds_city.js.
// city.js makes a canvas when it loads, so it runs here with a canvas that draws nothing
{const nop=new Proxy(function(){},{get:()=>nop,apply:()=>nop});
  const cctx={document:{createElement:()=>({width:0,height:0,getContext:()=>nop})},Math,console};vm.createContext(cctx);
  vm.runInContext(fs.readFileSync(path.join(root,'city.js'),'utf8').replace(/^const CITY=/m,'this.CITY=')+';this.CITY=CITY;',cctx);
  const C=cctx.CITY;
  O.CITY={LW:C.LW,LH:C.LH,HOODS:C.HOODS,KCOL:C.KCOL,LOTS:C.LOTS.map(l=>{const o={x:l.x,y:l.y,w:l.w,h:l.h,hood:l.hood,kind:l.kind,side:l.side};
    for(const k of ['name','land','biz','addr','traffic','rent','price','cond','works'])if(l[k]!=null)o[k]=l[k];return o})};}
// the names are filled from I18N at runtime in the 3DS game; keep the data language-free
for(const k in O.ING)delete O.ING[k].n;for(const k in O.DOUGHS)delete O.DOUGHS[k].n;for(const k in O.SAUCES)delete O.SAUCES[k].n;
for(const k in O.SEG)delete O.SEG[k].n;for(const c of O.COMBOS){delete c.n;delete c.quote}
O.VERSION=(html.match(/const VERSION='([^']+)'/)||[])[1]||'?';   // the build, shown on the 3DS (boot screen, Shop) so bug reports say which
O.ING_ORDER=Object.keys(O.ING);O.DOUGH_ORDER=Object.keys(O.DOUGHS);O.SAUCE_ORDER=Object.keys(O.SAUCES);O.SEG_ORDER=Object.keys(O.SEG);
const str=s=>'"'+String(s).replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/\n/g,'\\n')+'"';
const key=k=>/^[0-9]+$/.test(k)?'['+k+']':/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)&&!['and','or','not','end','if','then','do','for','in','local','function','nil','true','false','repeat','until','while','return','break','else','elseif'].includes(k)?k:'['+str(k)+']';
function lua(v,ind=''){
  if(v===null||v===undefined)return 'nil';
  if(typeof v==='number'||typeof v==='boolean')return String(v);
  if(typeof v==='string')return str(v);
  if(Array.isArray(v))return '{'+v.map(x=>lua(x,ind)).join(',')+'}';
  const ks=Object.keys(v),inner=ind+' ',long=ks.length>6;
  return '{'+ks.map(k=>(long?'\n'+inner:'')+key(k)+'='+lua(v[k],inner)).join(',')+(long?'\n'+ind:'')+'}';
}
let out='-- Generated by tools/export_3ds.js from index.html. Do not edit by hand.\nlocal D={}\n';
for(const k of Object.keys(O))out+='D.'+k+'='+lua(O[k])+'\n';
out+='return D\n';
fs.writeFileSync(path.join(PM3DS,'game/data.lua'),out);
console.log('pizza-magna-3ds/game/data.lua:',out.length,'bytes,',O.ING_ORDER.length,'toppings,',O.COMBOS.length,'combos');
