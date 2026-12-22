/* Offshore Connect — transferência local, sem acesso direto ao HealthKit. */
(function(root){
'use strict';
const LIMIT=30*1024*1024;
function date(v){
 if(typeof v!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(v)||!Number.isFinite(Date.parse(v)))throw Error('Data inválida: use ISO 8601 com fuso.');
 return new Date(v).toISOString();
}
function number(v,min,max,required=false){
 if(v==null&&!required)return null;
 if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw Error('Métrica fora do formato ou intervalo aceito.');
 return v;
}
function normalize(w,source){
 if(!w||typeof w!=='object'||Array.isArray(w))throw Error('Treino inválido.');
 const start=date(w.start),end=date(w.end),span=(Date.parse(end)-Date.parse(start))/1000;
 if(span<=0||span>7*86400)throw Error('Intervalo de treino inválido.');
 if(typeof w.activity!=='string'||!w.activity.trim()||w.activity.length>160)throw Error('Informe o tipo de treino.');
 if(w.id!=null&&(typeof w.id!=='string'||!w.id.trim()||w.id.length>160))throw Error('Identificador inválido.');
 const durationSec=number(w.durationSec,0.001,span+2,true);
 const avgHeartRateBpm=number(w.avgHeartRateBpm,1,300),maxHeartRateBpm=number(w.maxHeartRateBpm,1,300);
 if(avgHeartRateBpm!=null&&maxHeartRateBpm!=null&&avgHeartRateBpm>maxHeartRateBpm)throw Error('Frequências cardíacas inconsistentes.');
 return {id:w.id||null,source,activity:w.activity.trim(),start,end,durationSec,activeEnergyKcal:number(w.activeEnergyKcal,0,100000),avgHeartRateBpm,maxHeartRateBpm,effortScore:number(w.effortScore,1,10)};
}
function same(a,b){
 return !!a&&!!b&&((a.id&&b.id&&a.id===b.id)||(a.start===b.start&&a.end===b.end));
}
function parseJSON(text){
 const v=JSON.parse(text);
 if(v?.schema!=='offshore-connect/v1'||!['healthkit','ios-shortcut'].includes(v.source)||!Array.isArray(v.workouts)||!v.workouts.length||v.workouts.length>500)throw Error('Use um JSON Offshore Connect v1 com 1–500 treinos.');
 return {workouts:v.workouts.map(w=>normalize(w,v.source)),skipped:0};
}
function parseXML(text){
 // Descartar o cabeçalho/DTD do export da Apple. Nunca interpretar entidades externas.
 const start=text.indexOf('<HealthData');
 if(start<0)throw Error('XML não reconhecido como exportação do Apple Saúde.');
 const xml=new DOMParser().parseFromString(text.slice(start),'application/xml');
 if(xml.documentElement.tagName!=='HealthData'||xml.querySelector('parsererror'))throw Error('XML inválido.');
 const iso=s=>s?.replace(' ','T').replace(/ ([+-]\d\d)(\d\d)$/,'$1:$2');
 const unit=(value,u,kind)=>{
  if(value==null||value==='')return null;
  const n=Number(value);if(!Number.isFinite(n))return null;
  if(kind==='time')return u==='min'?n*60:u==='s'?n:u==='h'?n*3600:null;
  if(kind==='energy')return u==='kcal'?n:u==='kJ'?n/4.184:null;
  return u==='count/min'||u==='bpm'?n:null;
 };
 let skipped=0,workouts=[];
 for(const node of xml.documentElement.children){
  if(node.tagName!=='Workout')continue;
  const a=k=>node.getAttribute(k);
  const stats=Array.from(node.children).filter(n=>n.tagName==='WorkoutStatistics');
  const stat=k=>stats.find(n=>n.getAttribute('type')==='HKQuantityTypeIdentifier'+k);
  const e=stat('ActiveEnergyBurned'),hr=stat('HeartRate');
  const val=(n,k,kind)=>n?unit(n.getAttribute(k),n.getAttribute('unit'),kind):null;
  try{workouts.push(normalize({activity:(a('workoutActivityType')||'').replace('HKWorkoutActivityType',''),start:iso(a('startDate')),end:iso(a('endDate')),durationSec:unit(a('duration'),a('durationUnit'),'time'),activeEnergyKcal:val(e,'sum','energy')??unit(a('totalEnergyBurned'),a('totalEnergyBurnedUnit'),'energy'),avgHeartRateBpm:val(hr,'average','hr'),maxHeartRateBpm:val(hr,'maximum','hr')},'apple-health-xml'))}catch{skipped++}
 }
 workouts.sort((a,b)=>b.end.localeCompare(a.end));skipped+=Math.max(0,workouts.length-500);
 if(!workouts.length)throw Error('Nenhum treino compatível no XML.');
 return {workouts:workouts.slice(0,500),skipped};
}
function parse(text){
 if(typeof text!=='string'||text.length>LIMIT)throw Error('Arquivo excede o limite de 30 MB.');
 text=text.trim();return text.startsWith('<')?parseXML(text):parseJSON(text);
}
// Only unambiguous one-to-one matches; never overwrite, and never infer a match
// from an activity type or from a distant session. The UI must ask confirmation.
function suggest(workouts,history){
 const candidates=workouts.filter(w=>!history.some(h=>same(h.appleWorkout,w)) && workouts.filter(x=>same(x,w)).length===1);
 const sessions=history.filter(h=>h.id&&Number.isFinite(Date.parse(h.date)));
 const eligible=(w,h)=>Math.abs(Date.parse(h.date)-Date.parse(w.end))<=15*60000;
 return candidates.flatMap(w=>{
  const matches=sessions.filter(h=>eligible(w,h));
  if(matches.length!==1||matches[0].appleWorkout)return [];
  const h=matches[0];
  // All workout rows count as competing evidence, even duplicate rows.
  if(workouts.filter(x=>eligible(x,h)).length!==1 || history.filter(x=>x.id===h.id).length!==1)return [];
  return [{workout:w,sessionId:h.id}];
 });
}
root.OffshoreConnect={parse,same,suggest,LIMIT};
})(typeof window==='undefined'?globalThis:window);
