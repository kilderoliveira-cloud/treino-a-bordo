/* Offshore Performance • AMAB — aplicação local/offline sem backend */
(()=>{
'use strict';
const KEY='offshore-performance-v2';
const $=s=>document.querySelector(s);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uuid=()=>self.crypto?.randomUUID?.()||('id-'+Date.now()+'-'+Math.random().toString(36).slice(2));
const fmt=s=>{s=Math.max(0,Math.floor(Number(s)||0));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
const fulltime=ms=>{let s=Math.max(0,Math.floor(ms/1000));return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(v=>String(v).padStart(2,'0')).join(':')};
const localDate=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const datePt=s=>s?new Date(s+'T12:00:00').toLocaleDateString('pt-BR'):'—';
const dateOfOffset=(s,n)=>{let d=new Date(s+'T12:00:00');if(Number.isNaN(d.getTime()))return '—';d.setDate(d.getDate()+n);return d.toLocaleDateString('pt-BR')};
const dayNumber=s=>{let d=new Date(s+'T12:00:00');return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000};
const dateISO=d=>new Date(d).toISOString().slice(0,10);
const deep=x=>JSON.parse(JSON.stringify(x));
const safeNum=(x,min,max)=>Math.min(max,Math.max(min,Number(x)||0));
const base=window.OFFSHORE_BASE||{};
function fromLegacy(){
 const workouts={};
 for(const [k,v] of Object.entries(base))workouts[k]={
  title:v[0],
  mobility:v[1].map((x,i)=>({id:k+'-m-'+i,name:x[0],reps:String(x[1]||''),video:''})),
  exercises:v[2].map((x,i)=>({id:k+'-e-'+i,name:x[0],sets:x[1],reps:String(x[2]),rest:x[3],notes:x[4]||'',video:''}))
 };
 return {id:'amab-original',name:'AMAB • Ficha original',created:new Date().toISOString(),contexts:['ship','home'],workouts};
}
function initial(){
 const today=localDate();return {schema:2,config:{scale:14,embarkDate:today,shift:'Diurno',goalShip:8,goalHome:8,mode:'auto'},programs:[fromLegacy()],selected:{ship:'amab-original',home:'amab-original'},drafts:{},history:[],checkins:[],legacyMigrated:false,activeTab:'A',rest:{until:0,remaining:0},screen:'Painel'};
}
let state;
try{const raw=JSON.parse(localStorage.getItem(KEY));state=raw?.schema===2&&Array.isArray(raw.programs)&&Array.isArray(raw.history)?raw:initial()}catch{state=initial()}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){notice('Armazenamento indisponível. Exporte um backup antes de sair.')}};
let screen=state.screen||'Painel',tab=state.activeTab||'A',editing=null;
function notice(msg){const el=$('#status');el.textContent=msg;el.hidden=false;}
function clearNotice(){$('#status').hidden=true}
function getCycle(){
 const s=state.config.scale===21?21:14, len=14+s;
 let diff=Math.floor(dayNumber(localDate())-dayNumber(state.config.embarkDate||localDate()));
 if(!Number.isFinite(diff))diff=0;
 let position=((diff%len)+len)%len, first=diff-position;
 return {scale:s,len,position,ship:position<14,first,day:position+1};
}
function context(){const m=state.config.mode;return m==='ship'||m==='home'?m:getCycle().ship?'ship':'home'}
function labelContext(c){return c==='ship'?'Embarque':'Folga'}
function activeProgram(){let id=state.selected[context()];return state.programs.find(p=>p.id===id)||state.programs[0]}
function activeWorkout(){return activeProgram()?.workouts?.[tab]}
function draftKey(){return activeProgram().id+'|'+context()+'|'+tab}
function draft(){let k=draftKey();return state.drafts[k]||(state.drafts[k]={m:{},s:{},note:'',session:null})}
function elapsed(d){let q=d?.session;return q?Math.max(0,(q.elapsed||0)+(q.started?Date.now()-q.started:0)):0}
function guide(ex){let url=ex.video&&/^https:\/\/(www\.)?(youtube\.com|youtu\.be|vimeo\.com)\//i.test(ex.video)?ex.video:'https://www.youtube.com/results?search_query='+encodeURIComponent('como executar '+ex.name);return '<a class="guide" href="'+esc(url)+'" rel="noopener noreferrer" target="_blank">▶ Ver execução</a>'}
function doneCount(w,d){
 if(!w)return [0,0,0,0];
 const mob=w.mobility.filter(x=>!!d.m[x.id]).length;
 const sets=w.exercises.reduce((s,x)=>s+Array.from({length:Number(x.sets)},(_,i)=>d.s[x.id]?.[i]?.done?1:0).reduce((a,b)=>a+b,0),0);
 return [mob+sets,w.mobility.length+w.exercises.reduce((s,x)=>s+Number(x.sets),0),mob,sets];
}
function progress(n,total){return '<progress max="'+(total||1)+'" value="'+n+'"></progress>'}
function nav(){
 const labels=['Painel','Treinar','Fichas','Histórico','Relatórios','Dados'];
 $('#nav').innerHTML=labels.map(t=>'<button type="button" data-action="screen" data-val="'+t+'" class="'+(screen===t?'active':'')+'">'+t+'</button>').join('');
 $('#timerBar').hidden=screen!=='Treinar';
}
function layout(){nav();({Painel:panel,Treinar:train,Fichas:programs,Histórico:history,Relatórios:reports,Dados:settings}[screen]||panel)();tick()}
function stats(mode){
 const arr=state.history.filter(h=>h.context===mode);
 const duration=arr.reduce((s,h)=>s+(h.duration||0),0);
 const volume=arr.reduce((s,h)=>s+(h.entries||[]).reduce((n,e)=>n+(e.sets||[]).reduce((a,b)=>a+((Number(String(b.load).replace(',','.'))||0)*(Number(b.reps)||0)),0),0),0);
 return {count:arr.length,duration,volume};
}
function panel(){
 const c=getCycle(),cfg=state.config,current=context(),st=stats(current),goal=current==='ship'?cfg.goalShip:cfg.goalHome;
 const recent=state.history.filter(h=>h.context===current&&h.date.slice(0,10)>=dateISO(new Date(Date.now()-40*86400000))).length;
 let html='<h2>Painel de desempenho</h2><div class="card"><div class="row"><strong>Modo '+labelContext(current)+'</strong><span class="tag good">'+(c.ship?'Dia '+(c.position+1)+' a bordo':'Dia '+(c.position-13)+' de folga')+'</span></div><p class="muted">Escala 14 × '+c.scale+' • '+esc(cfg.shift)+' • Próximo embarque previsto: '+dateOfOffset(cfg.embarkDate,c.first+c.len)+'</p><div class="btnrow"><button class="'+(cfg.mode==='auto'?'primary':'')+'" data-action="setmode" data-val="auto">Automático</button><button class="'+(cfg.mode==='ship'?'primary':'')+'" data-action="setmode" data-val="ship">Embarque</button><button class="'+(cfg.mode==='home'?'primary':'')+'" data-action="setmode" data-val="home">Folga</button></div></div>';
 html+='<div class="grid"><div class="stat"><small>Sessões registradas</small><strong>'+st.count+'</strong></div><div class="stat"><small>Tempo acumulado</small><strong>'+Math.floor(st.duration/3600000)+'h '+Math.floor(st.duration/60000)%60+'m</strong></div><div class="stat"><small>Volume registrado</small><strong>'+Math.round(st.volume).toLocaleString('pt-BR')+' kg</strong></div><div class="stat"><small>Meta de sessões (últimos 40 dias)</small><strong>'+recent+' / '+goal+'</strong></div></div>';
 html+='<div class="card"><h3>Calendário da escala</h3><p class="muted">Início configurado: '+datePt(cfg.embarkDate)+' • Verde: embarcado • Azul: folga</p><div class="days">';
 for(let i=0;i<c.len;i++)html+='<div class="day '+(i<14?'ship':'home')+(i===c.position?' today':'')+'"><span>'+dateOfOffset(cfg.embarkDate,c.first+i).slice(0,5)+'</span>'+(i+1)+'</div>';
 html+='</div><p class="muted">Desembarque: '+dateOfOffset(cfg.embarkDate,c.first+14)+' • Novo embarque: '+dateOfOffset(cfg.embarkDate,c.first+c.len)+'</p></div>';
 const todays=state.checkins.filter(x=>x.date===localDate()).at(-1);
 const rating=v=>Math.max(1,Math.min(5,Math.round(1+Number(v)*0.4)));
 const choices=(id,items,selected)=>'<div class="check-options" style="--choices:'+items.length+'">'+items.map(([value,label])=>'<label class="check-choice"><input type="radio" name="'+id+'" value="'+esc(value)+'" '+(String(value)===String(selected)?'checked':'')+'><span>'+esc(label)+'</span></label>').join('')+'</div>';
 const levels=[1,2,3,4,5].map(n=>[n,n]);
 html+='<div class="card check-card"><h3>Como você está hoje?</h3><p class="muted">Check-in antes do treino • Respostas armazenadas neste navegador.</p><fieldset><legend>Qualidade do sono</legend>'+choices('checkSleep',[['Ruim','Ruim'],['Regular','Ok'],['Bom','Bom']],todays?.sleep||'Bom')+'</fieldset><fieldset><legend>Disposição</legend>'+choices('checkEnergy',levels,todays?rating(todays.energy):4)+'<div class="check-ends"><small>Sem energia</small><small>Muito disposto</small></div></fieldset><fieldset><legend>Fadiga</legend>'+choices('checkFatigue',levels,todays?rating(todays.fatigue):2)+'<div class="check-ends"><small>Descansado</small><small>Exausto</small></div></fieldset><p><button data-action="checkin" class="primary">Salvar check-in</button></p>'+(todays?'<small>Último registro: '+esc(todays.sleep==='Regular'?'Ok':todays.sleep)+' • disposição '+rating(todays.energy)+'/5 • fadiga '+rating(todays.fatigue)+'/5</small>':'')+'</div>';
 html+='<div class="card"><h3>Offshore Connect</h3><p class="muted">Importe os dados Apple Watch / Saúde após salvar seu treino.</p><button data-action="screen" data-val="Histórico">Importar no histórico</button></div>';
 html+='<div class="card"><h3>Próximo treino</h3><p>Ficha ativa: <strong>'+esc(activeProgram()?.name)+'</strong></p><button data-action="screen" data-val="Treinar" class="primary">▶ Abrir treinos</button></div>';
 $('#content').innerHTML=html;
}
function train(){
 const p=activeProgram(),w=activeWorkout();
 let html='<h2>Treinamento • '+labelContext(context())+'</h2><div class="card"><small>FICHA ATIVA</small><strong style="display:block">'+esc(p.name)+'</strong><p class="muted">O conteúdo da ficha pode ser atualizado sem alterar o visual deste site.</p><div class="btnrow">'+Object.keys(p.workouts).map(k=>'<button data-action="tab" data-val="'+esc(k)+'" class="'+(tab===k?'primary':'')+'">Treino '+esc(k)+'</button>').join('')+'</div></div>';
 if(!w){$('#content').innerHTML=html+'<p class="empty">Este treino ainda não foi cadastrado. Abra Minhas Fichas.</p>';return}
 const d=draft(),count=doneCount(w,d);
 html+='<section class="card" id="session"><small>TEMPO TOTAL DO TREINO · inclui mobilidade e descansos</small><h1 id="sessionClock" style="font-variant-numeric:tabular-nums">'+fulltime(elapsed(d))+'</h1><p id="sessionStatus">'+(d.session?.started?'Em andamento':d.session?'Pausado':'Treino não iniciado')+'</p><div class="session-actions"><button data-action="sessionstart" class="primary" '+(d.session?.started?'disabled':'')+'>▶ '+(d.session?'Retomar':'Iniciar')+' treino</button><button data-action="sessionpause" '+(!d.session?.started?'disabled':'')+'>Pausar treino</button><button data-action="finish" '+(!d.session?'disabled':'')+'>Finalizar treino</button></div></section>';
 html+='<div class="card"><strong>'+count[0]+' de '+count[1]+' etapas concluídas</strong>'+progress(count[0],count[1])+'<small>'+count[2]+'/'+w.mobility.length+' mobilidades • '+count[3]+'/'+(count[1]-w.mobility.length)+' séries</small></div>';
 html+='<h2>01 · Mobilidade</h2>'+w.mobility.map(e=>'<div class="card row '+(d.m[e.id]?'done':'')+'"><input aria-label="Concluir '+esc(e.name)+'" type="checkbox" data-action="mob" data-id="'+esc(e.id)+'" '+(d.m[e.id]?'checked':'')+'><span style="flex:1">'+esc(e.name)+'<br><small>'+esc(e.reps)+'</small></span>'+guide(e)+'</div>').join('');
 html+='<h2>02 · Treino principal</h2>';
 if(count[2]<w.mobility.length)html+='<p class="muted">Conclua a mobilidade prescrita antes do treino principal.</p>';
 for(let i=0;i<w.exercises.length;i++){
  const e=w.exercises[i];let last=lastExercise(e.id,e.name);
  html+='<section class="card exercise"><strong>'+(i+1)+'. '+esc(e.name)+'</strong>'+guide(e)+'<p class="muted">'+e.sets+' séries × '+esc(e.reps)+' • descanso '+fmt(e.rest)+(e.notes?' • '+esc(e.notes):'')+'</p>';
  if(last)html+='<small class="green">Último registro: '+esc(last)+'</small>';
  html+='<div class="series muted"><span>Série</span><span>Carga (kg)</span><span>Reps. feitas</span><span>✓</span></div>';
  for(let j=0;j<e.sets;j++){let b=d.s[e.id]?.[j]||{};html+='<div class="series"><span>'+(j+1)+'</span><input aria-label="Carga da série '+(j+1)+'" inputmode="decimal" type="text" placeholder="kg" data-action="set" data-id="'+esc(e.id)+'" data-n="'+j+'" data-field="load" value="'+esc(b.load||'')+'"><input aria-label="Repetições da série '+(j+1)+'" type="text" placeholder="reps" data-action="set" data-id="'+esc(e.id)+'" data-n="'+j+'" data-field="reps" value="'+esc(b.reps||'')+'"><input aria-label="Concluir série '+(j+1)+'" type="checkbox" data-action="set" data-id="'+esc(e.id)+'" data-n="'+j+'" data-field="done" '+(b.done?'checked':'')+'></div>'}
  html+='<button data-action="rest" data-seconds="'+e.rest+'">Descanso '+fmt(e.rest)+'</button></section>';
 }
 html+='<h2>Observações da sessão</h2><textarea id="notes" placeholder="Como foi o treino?">'+esc(d.note)+'</textarea><p><button class="primary" data-action="finish">Salvar sessão no histórico</button></p><small>FL e demais abreviações mantidas conforme a ficha. Confirme dúvidas com seu treinador.</small>';
 $('#content').innerHTML=html;
}
function lastExercise(id,name){
 for(let i=state.history.length-1;i>=0;i--){let h=state.history[i],e=(h.entries||[]).find(x=>x.id===id||x.name===name);if(e){let x=e.sets?.filter(b=>b.load||b.reps)?.at(-1);if(x)return (x.load||'—')+' kg · '+(x.reps||'—')+' reps'}}
 return '';
}
function programs(){
 const selected=activeProgram();
 let html='<h2>Minhas fichas</h2><div class="card"><h3>Gerenciador de treinamento</h3><p class="muted">Importe novas fichas sem alterar a interface. Versões antigas continuam disponíveis e o histórico mantém o nome e conteúdo da ficha utilizada.</p><div class="btnrow"><button class="primary" data-action="newprogram">+ Criar ficha</button><button data-action="duplicate">Duplicar ficha atual</button></div></div>';
 html+='<div class="two">'+state.programs.map(p=>'<section class="card"><strong>'+esc(p.name)+'</strong><p><span class="tag">'+Object.keys(p.workouts).length+' treinos</span> <span class="tag">'+datePt(p.created.slice(0,10))+'</span>'+(p.id===selected.id?'<span class="tag good">Ativa</span>':'')+'</p><div class="btnrow"><button data-action="activate" data-id="'+esc(p.id)+'">Ativar no '+labelContext(context())+'</button><button data-action="edit" data-id="'+esc(p.id)+'">Editar</button></div></section>').join('')+'</div>';
 html+='<div class="card"><h3>Importar ficha</h3><p class="muted">CSV, JSON e TXT são processados localmente. PDF e Excel precisam de internet na primeira importação para carregar o leitor. Confira os exercícios identificados antes de ativar.</p><input id="programFile" type="file" accept=".json,.csv,.txt,.pdf,.xlsx,.xls,application/pdf"><p><button data-action="importprogram" class="primary">Importar e revisar arquivo</button></p><details><summary>Formato CSV recomendado</summary><pre>treino;tipo;exercicio;series;repeticoes;descanso;observacoes;video\nA;mobilidade;Mobilidade de quadril;;15;;;\nA;exercicio;Agachamento;3;10;90;;</pre></details></div>';
 if(editing){let p=state.programs.find(x=>x.id===editing.id);if(p){let w=p.workouts[editing.tab]||{title:'Novo treino',mobility:[],exercises:[]};html+='<div class="card" id="editor"><h3>Editar • '+esc(p.name)+'</h3><div class="formgrid"><div class="field"><label>Nome da ficha</label><input id="editProgramName" value="'+esc(p.name)+'"></div><div class="field"><label>Treino</label><select id="editTab">'+Object.keys(p.workouts).map(t=>'<option '+(editing.tab===t?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></div><div class="field"><label>Nome do treino</label><input id="editWorkoutName" value="'+esc(w.title)+'"></div></div><p><button class="primary" data-action="saveprogrammeta">Salvar nomes</button></p><h3>Mobilidade</h3>'+w.mobility.map(e=>'<div class="card compact"><strong>'+esc(e.name)+'</strong> · '+esc(e.reps)+'<div class="btnrow"><button data-action="edititem" data-kind="mobility" data-id="'+esc(e.id)+'">Editar</button><button data-action="removeitem" data-kind="mobility" data-id="'+esc(e.id)+'">Excluir</button></div></div>').join('')+'<button data-action="additem" data-kind="mobility">+ Mobilidade</button><h3>Treino principal</h3>'+w.exercises.map(e=>'<div class="card compact"><strong>'+esc(e.name)+'</strong><p class="muted">'+e.sets+' × '+esc(e.reps)+' • '+fmt(e.rest)+'</p><div class="btnrow"><button data-action="edititem" data-kind="exercises" data-id="'+esc(e.id)+'">Editar</button><button data-action="removeitem" data-kind="exercises" data-id="'+esc(e.id)+'">Excluir</button></div></div>').join('')+'<button data-action="additem" data-kind="exercises">+ Exercício</button></div>'}}
 $('#content').innerHTML=html;
}
let connectPreview=[];
let connectReadToken=0;
const sourceLabel=s=>({'healthkit':'HealthKit (arquivo)','ios-shortcut':'Atalhos iOS (arquivo)','apple-health-xml':'Apple Saúde (XML)'}[s]||'Arquivo local');
const metric=(v,unit)=>v==null?'—':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:1})+' '+unit;
function connectMetrics(w){
 return '<div class="grid connect-grid"><div class="stat"><small>Duração Apple</small><strong>'+fulltime(w.durationSec*1000)+'</strong></div><div class="stat"><small>Calorias ativas</small><strong>'+metric(w.activeEnergyKcal,'kcal')+'</strong></div><div class="stat"><small>FC média</small><strong>'+metric(w.avgHeartRateBpm,'bpm')+'</strong></div><div class="stat"><small>FC máxima</small><strong>'+metric(w.maxHeartRateBpm,'bpm')+'</strong></div><div class="stat"><small>Esforço informado</small><strong>'+metric(w.effortScore,'/10')+'</strong></div></div>';
}
function connectCard(){
 const count=state.history.filter(h=>h.appleWorkout).length;
 return '<section class="card no-print" id="connectCard"><h3>Offshore Connect</h3><p class="muted">Apple Watch / Apple Saúde • Importação local (sem conexão direta). '+count+' sessão(ões) vinculada(s).</p><details id="connectDetails"><summary>Importar dados do treino</summary><p class="muted">Selecione um JSON Offshore Connect ou o export.xml descompactado do app Saúde (até 30 MB). Apenas os treinos que você confirmar serão salvos; não há envio ao servidor.</p><label for="connectFile">Arquivo de treino</label><input id="connectFile" type="file" accept=".json,.xml,application/json,text/xml,application/xml"><p><button data-action="connectread">Ler arquivo</button></p><div id="connectPreview"></div><p><a href="./OFFSHORE-CONNECT.html" target="_blank" rel="noopener noreferrer">Instruções para Apple Saúde, Atalhos e HealthKit</a></p></details></section>';
}
function renderConnectPreview(skipped=0){
 const p=$('#connectPreview');if(!p)return;
 if(!connectPreview.length){p.innerHTML='';return}
 p.innerHTML='<p class="muted">'+connectPreview.length+' treino(s) disponível(is). '+(skipped?skipped+' ignorado(s) por incompatibilidade ou limite.':'')+'</p><label for="connectWorkout">Treino Apple</label><select id="connectWorkout">'+connectPreview.map((w,i)=>'<option value="'+i+'">'+esc(new Date(w.end).toLocaleString('pt-BR')+' • '+w.activity)+'</option>').join('')+'</select><div id="connectSelection"></div><label for="connectSession">Vincular à sessão Offshore</label><select id="connectSession"><option value="">Selecione a sessão já salva</option>'+state.history.slice().reverse().map(h=>'<option value="'+esc(h.id)+'">'+esc(new Date(h.date).toLocaleString('pt-BR')+' • Treino '+h.tab+' • '+labelContext(h.context)+(h.appleWorkout?' (já vinculado)':''))+'</option>').join('')+'</select><p><button class="primary" data-action="connectlink">Vincular ao histórico</button> <button data-action="connectcancel">Descartar arquivo</button></p><small>Confira se os horários e o treino correspondem. Nenhuma série, carga ou duração do cronômetro será alterada.</small>';
 showConnectSelection();
 renderConnectSuggestions();
}
function showConnectSelection(){
 const w=connectPreview[Number($('#connectWorkout')?.value)],p=$('#connectSelection');if(!w||!p)return;
 p.innerHTML='<p class="muted">'+esc(sourceLabel(w.source))+' • '+esc(new Date(w.start).toLocaleString('pt-BR'))+' a '+esc(new Date(w.end).toLocaleString('pt-BR'))+'</p>'+connectMetrics(w);
 const match=OffshoreConnect.suggest(connectPreview,state.history).find(m=>m.workout===w);
 if($('#connectSession'))$('#connectSession').value=match?.sessionId||'';
}
function renderConnectSuggestions(){
 const p=$('#connectPreview');if(!p)return;
 const matches=OffshoreConnect.suggest(connectPreview,state.history);
 if(!matches.length)return;
 p.insertAdjacentHTML('beforeend','<hr><h3>Correspondências sugeridas ('+matches.length+')</h3><p class="muted">Horários de término com até 15 minutos de diferença e correspondência única. Confira cada par antes de confirmar.</p>'+matches.map(m=>{const h=state.history.find(x=>x.id===m.sessionId);return '<label style="display:block;margin:8px 0"><input type="checkbox" class="connect-match" data-session="'+esc(m.sessionId)+'"> '+esc(m.workout.activity+' • '+new Date(m.workout.end).toLocaleString('pt-BR')+' → Treino '+h.tab+' • '+new Date(h.date).toLocaleString('pt-BR'))+'</label>'}).join('')+'<button class="primary" data-action="connectbatch">Vincular selecionados</button>');
}
function afterConnect(){
 connectPreview=connectPreview.filter(w=>!state.history.some(h=>OffshoreConnect.same(h.appleWorkout,w)));
 history();
 if(connectPreview.length){$('#connectDetails').open=true;renderConnectPreview();}
}
function linkConnectBatch(){
 const selected=new Set(Array.from(document.querySelectorAll('.connect-match:checked')).map(el=>el.dataset.session));
 const matches=OffshoreConnect.suggest(connectPreview,state.history).filter(m=>selected.has(m.sessionId));
 if(!matches.length)throw Error('Selecione ao menos uma correspondência válida.');
 if(!confirm('Vincular '+matches.length+' par(es) conferidos? Os treinos originais serão preservados.'))return;
 const now=new Date().toISOString();
 const updated=matches.map(m=>({h:state.history.find(h=>h.id===m.sessionId),w:m.workout}));
 for(const {h,w} of updated)h.appleWorkout={...w,importedAt:now};
 try{localStorage.setItem(KEY,JSON.stringify(state))}
 catch(e){for(const {h} of updated)delete h.appleWorkout;throw Error('Não foi possível salvar localmente. Nenhuma vinculação foi mantida.');}
 afterConnect();notice(matches.length+' treino(s) Apple vinculado(s) localmente.');

}
async function readConnect(){
 const file=$('#connectFile')?.files?.[0],token=++connectReadToken;
 connectPreview=[];renderConnectPreview();
 try{
  if(!file)throw Error('Selecione um arquivo de treino.');
  if(file.size>OffshoreConnect.LIMIT)throw Error('Arquivo excede 30 MB. Use um JSON com apenas os treinos desejados.');
  const result=OffshoreConnect.parse(await file.text());
  if(token!==connectReadToken||screen!=='Histórico')return;
  connectPreview=result.workouts;renderConnectPreview(result.skipped);notice('Arquivo lido localmente. Confira e escolha a sessão.');
 }catch(e){if(token===connectReadToken)notice('Offshore Connect: '+e.message)}
}
function commitConnect(h,value){
 const previous=h.appleWorkout;
 if(value)h.appleWorkout=value;else delete h.appleWorkout;
 try{localStorage.setItem(KEY,JSON.stringify(state))}
 catch(e){if(previous)h.appleWorkout=previous;else delete h.appleWorkout;throw Error('Não foi possível salvar localmente. Verifique o espaço disponível.')}
}
function linkConnect(){
 const w=connectPreview[Number($('#connectWorkout')?.value)],h=state.history.find(x=>x.id===$('#connectSession')?.value);
 if(!w||!h)throw Error('Escolha o treino Apple e a sessão Offshore.');
 if(state.history.some(x=>x!==h&&OffshoreConnect.same(x.appleWorkout,w)))throw Error('Este treino Apple já está vinculado a outra sessão.');
 if(h.appleWorkout&&OffshoreConnect.same(h.appleWorkout,w)){notice('Este treino já está vinculado a esta sessão.');return}
 if(!confirm((h.appleWorkout?'Substituir os dados Apple desta sessão?':'Vincular os dados Apple à sessão escolhida?')+' As séries e o cronômetro originais serão preservados.'))return;
 commitConnect(h,{...w,importedAt:new Date().toISOString()});afterConnect();notice('Dados Apple vinculados e salvos somente neste navegador.');
}
function unlinkConnect(id){
 const h=state.history.find(x=>x.id===id);if(!h?.appleWorkout)return;
 if(!confirm('Remover apenas os dados Apple desta sessão? O treino Offshore será preservado.'))return;
 commitConnect(h,null);history();notice('Dados Apple removidos.');
}
function appleHistory(h){
 const w=h.appleWorkout;if(!w)return '';
 return '<hr><h3>Offshore Connect</h3><p class="muted">'+esc(sourceLabel(w.source))+' • '+esc(w.activity)+' • '+esc(new Date(w.end).toLocaleString('pt-BR'))+'</p>'+connectMetrics(w)+'<p class="muted">Métricas importadas; não representam leitura em tempo real. — = indisponível.</p><button class="no-print" data-action="connectunlink" data-id="'+esc(h.id)+'">Remover dados Apple</button>';
}
function history(){
 let html='<h2>Histórico • '+state.history.length+' sessões</h2><div class="btnrow no-print"><button data-action="screen" data-val="Relatórios">Ver desempenho</button><button data-action="screen" data-val="Dados">Backup e restauração</button></div>';
 html+=connectCard();
 if(!state.history.length)html+='<p class="empty">Nenhuma sessão concluída ainda.</p>';
 html+=state.history.slice().reverse().map(h=>'<details class="card"><summary><strong>Treino '+esc(h.tab)+' • '+new Date(h.date).toLocaleString('pt-BR')+'</strong><br><small>'+esc(h.programName)+' • '+labelContext(h.context)+' • '+h.count+'/'+h.total+' etapas • '+fulltime(h.duration||0)+'</small></summary><p>'+esc(h.note||'')+'</p>'+(h.entries||[]).map(e=>'<p><strong>'+esc(e.name)+'</strong>: '+(e.sets||[]).map((b,i)=>'S'+(i+1)+' '+esc(b.load||'—')+'kg / '+esc(b.reps||'—')+'reps '+(b.done?'✓':'')).join(' · ')+'</p>').join('')+appleHistory(h)+'</details>').join('');
 $('#content').innerHTML=html;
}
function reports(){
 const ship=stats('ship'),home=stats('home');
 let html='<h2>Relatórios e evolução</h2><div class="grid"><div class="stat"><small>Sessões embarcadas</small><strong>'+ship.count+'</strong></div><div class="stat"><small>Sessões em folga</small><strong>'+home.count+'</strong></div><div class="stat"><small>Tempo total</small><strong>'+Math.round((ship.duration+home.duration)/60000)+' min</strong></div><div class="stat"><small>Volume total estimado</small><strong>'+Math.round(ship.volume+home.volume).toLocaleString('pt-BR')+' kg</strong></div></div>';
 const cyc=getCycle(),begin=dayNumber(state.config.embarkDate)+cyc.first,end=begin+14;
 const embarkSessions=state.history.filter(h=>h.context==='ship'&&dayNumber(h.date.slice(0,10))>=begin&&dayNumber(h.date.slice(0,10))<end);
 const embarkMinutes=Math.round(embarkSessions.reduce((s,h)=>s+(h.duration||0),0)/60000);
 const averageEnergy=state.checkins.slice(-14).filter(x=>typeof x.energy==='number');
 const avg=averageEnergy.length?(averageEnergy.reduce((s,x)=>s+x.energy,0)/averageEnergy.length).toFixed(1):'—';
 html+='<div class="card"><h3>Resumo do ciclo offshore</h3><p class="muted">Embarque '+dateOfOffset(state.config.embarkDate,cyc.first)+' até '+dateOfOffset(state.config.embarkDate,cyc.first+13)+'</p><div class="grid"><div class="stat"><small>Treinos do ciclo</small><strong>'+embarkSessions.length+'</strong></div><div class="stat"><small>Tempo treinado</small><strong>'+embarkMinutes+' min</strong></div><div class="stat"><small>Meta do embarque</small><strong>'+state.config.goalShip+'</strong></div><div class="stat"><small>Disposição recente</small><strong>'+avg+(avg==='—'?'':'/10')+'</strong></div></div><p><button data-action="print" class="primary no-print">Gerar relatório de desembarque (PDF)</button></p></div>';
 const insights=[];
 if(!state.history.length)insights.push('Registre sua primeira sessão para iniciar a análise.');
 else {
  if(ship.count>home.count)insights.push('Há mais sessões registradas durante os embarques do que nas folgas.');
  else if(home.count>ship.count)insights.push('Há mais sessões registradas nas folgas do que durante os embarques.');
  if(averageEnergy.length>=3&&Number(avg)<=4)insights.push('A disposição média dos check-ins recentes está baixa. Observe sua recuperação e converse com seu treinador.');
  if(state.history.length>=4)insights.push('Compare cargas do mesmo exercício e a percepção de esforço antes de discutir ajustes de treinamento.');
 }
 html+='<div class="card"><h3>Análise do treinamento</h3><p class="muted">Resumo descritivo baseado nos registros locais; sem diagnóstico ou prescrição.</p>'+insights.map(s=>'<p>• '+esc(s)+'</p>').join('')+'</div>';
 const max=Math.max(ship.count,home.count,1);html+='<div class="card"><h3>Comparativo embarque × folga</h3>'+[['Embarque',ship.count,''],['Folga',home.count,'bluebar']].map(([t,n,k])=>'<div class="chartrow"><span>'+t+'</span><div class="bar '+k+'"><span style="width:'+(n/max*100)+'%"></span></div><b>'+n+'</b></div>').join('')+'<p class="muted">Indicadores calculados exclusivamente a partir dos treinos registrados.</p></div>';
 let exercises=new Map();for(const h of state.history){for(const e of h.entries||[]){const valid=(e.sets||[]).map(s=>Number(String(s.load||'').replace(',','.'))).filter(n=>Number.isFinite(n)&&n>0);if(!valid.length)continue;const key=e.name;let a=exercises.get(key)||[];a.push({date:h.date,load:Math.max(...valid)});exercises.set(key,a)}}
 html+='<div class="card"><h3>Evolução de carga</h3><p class="muted">Maior carga registrada por sessão; não é recomendação de progressão.</p><div class="field"><label>Exercício</label><select id="exerciseTrend"><option value="">Selecione</option>'+[...exercises.keys()].map(k=>'<option '+(state.trend===k?'selected':'')+'>'+esc(k)+'</option>').join('')+'</select></div>';
 const a=exercises.get(state.trend)||[];if(a.length){let min=Math.min(...a.map(x=>x.load)),maxv=Math.max(...a.map(x=>x.load)),span=Math.max(1,maxv-min),points=a.slice(-20).map((x,i,b)=>(20+i*280/Math.max(1,b.length-1))+','+(115-((x.load-min)/span)*90)).join(' ');html+='<svg role="img" aria-label="Gráfico de evolução de carga" viewBox="0 0 320 140" class="sparkline"><line x1="15" y1="115" x2="305" y2="115" stroke="#40535e"/><polyline points="'+points+'" stroke="#67dfb4" stroke-width="3" fill="none"/><text x="15" y="135" fill="#aabdc5" font-size="11">'+min+' kg</text><text x="260" y="135" fill="#aabdc5" font-size="11">'+maxv+' kg</text></svg>'}
 html+='</div>';
 const recent=state.history.slice(-30).reverse();html+='<div class="card"><h3>Relatório de sessões</h3><p class="muted">Últimas 30 sessões, pronto para impressão ou salvar como PDF.</p><p><button data-action="print" class="primary no-print">Imprimir / Salvar PDF</button></p>'+recent.map(h=>'<p>'+datePt(h.date.slice(0,10))+' • '+esc(h.programName)+' • '+labelContext(h.context)+' • Treino '+esc(h.tab)+' • '+fulltime(h.duration||0)+'</p>').join('')+'</div>';
 $('#content').innerHTML=html;
}
function settings(){
 const c=state.config;
 let html='<h2>Configurações e segurança</h2><div class="card"><h3>Escala e programação</h3><div class="formgrid"><div class="field"><label>Regime offshore</label><select id="scale"><option value="14" '+(c.scale===14?'selected':'')+'>14 × 14</option><option value="21" '+(c.scale===21?'selected':'')+'>14 × 21</option></select></div><div class="field"><label>Primeiro dia embarcado (referência)</label><input id="embarkDate" type="date" value="'+esc(c.embarkDate)+'"></div><div class="field"><label>Turno</label><select id="shift">'+['Diurno','Noturno','Misto'].map(x=>'<option '+(c.shift===x?'selected':'')+'>'+x+'</option>').join('')+'</select></div><div class="field"><label>Meta de treinos por embarque</label><input id="goalShip" type="number" min="1" max="14" value="'+c.goalShip+'"></div><div class="field"><label>Meta de treinos por folga</label><input id="goalHome" type="number" min="1" max="21" value="'+c.goalHome+'"></div></div><p><button data-action="saveconfig" class="primary">Salvar escala</button></p><small>É possível alternar entre modos automaticamente ou manualmente no painel. Datas futuras são projeções, ajustáveis em caso de troca de escala.</small></div>';
 html+='<div class="card"><h3>Backup privado</h3><p class="muted">Os registros ficam neste navegador, não no repositório público. O backup inclui dados Apple vinculados, se houver. Exporte periodicamente e guarde em local seguro.</p><div class="btnrow"><button class="primary" data-action="export">Exportar backup JSON</button></div><p><label for="backupFile">Restaurar backup</label><input id="backupFile" type="file" accept=".json,application/json"></p><button data-action="restore">Restaurar arquivo</button></div>';
 let old;try{old=JSON.parse(localStorage.getItem('bordo-v1')||'null')}catch{}
 if(old?.history?.length&&!state.legacyMigrated)html+='<div class="card"><h3>Importar histórico antigo</h3><p>Foram encontrados '+old.history.length+' treinos do aplicativo anterior no mesmo navegador.</p><button data-action="migrate" class="primary">Importar histórico antigo</button></div>';
 html+='<div class="card"><h3>Instalar e usar offline</h3><p class="muted">No Safari do iPhone, use Compartilhar → Adicionar à Tela de Início. A primeira abertura online prepara os arquivos para uso offline. Links externos de execução e importadores PDF/Excel exigem conexão.</p><p><span class="tag" id="onlineTag">'+(navigator.onLine?'Conectado':'Offline')+'</span></p></div>';
 $('#content').innerHTML=html;
}
function buttonAction(target){
 const act=target.dataset.action;if(!act)return;
 const val=target.dataset.val,id=target.dataset.id,kind=target.dataset.kind;
 try{switch(act){
 case 'screen':connectPreview=[];connectReadToken++;screen=val;state.screen=screen;save();layout();break;
 case 'tab':tab=val;state.activeTab=tab;save();layout();break;
 case 'setmode':state.config.mode=val;save();layout();break;
 case 'sessionstart':{let d=draft();if(!d.session)d.session={elapsed:0,started:0};if(!d.session.started)d.session.started=Date.now();save();train();break}
 case 'sessionpause':{let d=draft();if(d.session?.started){d.session.elapsed=elapsed(d);d.session.started=0;save();train()}break}
 case 'finish':finish();break;
 case 'rest':restStart(+target.dataset.seconds);break;
 case 'checkin':{const x={date:localDate(),context:context(),sleep:$('input[name="checkSleep"]:checked').value,energy:(Number($('input[name="checkEnergy"]:checked').value)-1)*2.5,fatigue:(Number($('input[name="checkFatigue"]:checked').value)-1)*2.5};state.checkins.push(x);save();panel();notice('Check-in salvo neste dispositivo.');break}
 case 'saveconfig':{const d=$('#embarkDate').value;if(!d)throw Error('Informe a data de embarque.');state.config={...state.config,scale:Number($('#scale').value),embarkDate:d,shift:$('#shift').value,goalShip:safeNum($('#goalShip').value,1,14),goalHome:safeNum($('#goalHome').value,1,21)};save();layout();notice('Escala atualizada.');break}
 case 'activate':state.selected[context()]=id;tab=Object.keys(activeProgram().workouts)[0]||'A';save();layout();notice('Ficha ativada para '+labelContext(context())+'.');break;
 case 'newprogram':createProgram(false);break;
 case 'duplicate':createProgram(true);break;
 case 'edit':editing={id,tab:Object.keys(state.programs.find(p=>p.id===id)?.workouts||{})[0]||'A'};layout();document.getElementById('editor')?.scrollIntoView();break;
 case 'saveprogrammeta':{let p=state.programs.find(p=>p.id===editing.id);p.name=$('#editProgramName').value.trim()||p.name;p.workouts[editing.tab].title=$('#editWorkoutName').value.trim()||p.workouts[editing.tab].title;save();layout();break}
 case 'additem':editItem(kind);break;
 case 'edititem':editItem(kind,id);break;
 case 'removeitem':{if(!confirm('Excluir este exercício da ficha atual? O histórico anterior será preservado.'))break;let w=state.programs.find(p=>p.id===editing.id).workouts[editing.tab];w[kind]=w[kind].filter(x=>x.id!==id);save();layout();break}
 case 'importprogram':importProgram();break;
 case 'export':download('offshore-performance-backup-'+localDate()+'.json',JSON.stringify(state,null,2),'application/json');break;
 case 'restore':restore();break;
 case 'migrate':migrateLegacy();break;
 case 'connectread':readConnect();break;
 case 'connectlink':linkConnect();break;
 case 'connectbatch':linkConnectBatch();break;
 case 'connectcancel':connectPreview=[];connectReadToken++;history();notice('Arquivo descartado sem salvar.');break;
 case 'connectunlink':unlinkConnect(id);break;
 case 'print':window.print();break;
 }}catch(e){notice('Não foi possível concluir: '+e.message)}
}
function createProgram(duplicate){
 const name=prompt('Nome da nova ficha:',duplicate?activeProgram().name+' • cópia':'Nova ficha');if(!name?.trim())return;
 const p=duplicate?deep(activeProgram()):{workouts:{A:{title:'Treino A',mobility:[],exercises:[]}}};
 p.id=uuid();p.name=name.trim();p.created=new Date().toISOString();p.contexts=['ship','home'];state.programs.push(p);state.selected[context()]=p.id;editing={id:p.id,tab:Object.keys(p.workouts)[0]};tab=editing.tab;save();layout();notice('Nova ficha criada. Edite exercícios antes de treinar.');
}
function editItem(kind,id){
 let w=state.programs.find(p=>p.id===editing.id).workouts[editing.tab];
 let item=w[kind].find(x=>x.id===id)||{id:uuid(),name:'',reps:'',sets:3,rest:90,notes:'',video:''};
 const name=prompt('Nome do exercício:',item.name);if(name===null)return;if(!name.trim())throw Error('Nome obrigatório.');
 const reps=prompt('Repetições ou tempo:',item.reps);if(reps===null)return;
 let sets=item.sets,rest=item.rest,notes=item.notes;
 if(kind==='exercises'){let s=prompt('Número de séries:',String(sets));if(s===null)return;sets=safeNum(s,1,20);let r=prompt('Descanso em segundos:',String(rest));if(r===null)return;rest=safeNum(r,0,1200);notes=prompt('Observações:',notes)||''}
 const video=prompt('Link de vídeo (opcional; vazio busca no YouTube):',item.video||'');if(video===null)return;
 const upd={...item,name:name.trim(),reps,sets,rest,notes,video};if(id)Object.assign(item,upd);else w[kind].push(upd);
 save();layout();
}
function finish(){
 const w=activeWorkout();if(!w)return;const d=draft(),[count,total]=doneCount(w,d);
 if(!count&&!confirm('Salvar sessão sem etapas concluídas?'))return;
 if(count<total&&!confirm('Salvar sessão parcial?'))return;
 const entries=w.exercises.map(e=>({id:e.id,name:e.name,sets:Array.from({length:e.sets},(_,i)=>deep(d.s[e.id]?.[i]||{}))}));
 const p=activeProgram();
 state.history.push({id:uuid(),date:new Date().toISOString(),context:context(),scale:state.config.scale,programId:p.id,programName:p.name,tab,workoutTitle:w.title,description:deep(w),entries,count,total,duration:elapsed(d),note:d.note||''});
 delete state.drafts[draftKey()];state.rest={until:0,remaining:0};screen='Histórico';state.screen=screen;save();layout();notice('Sessão salva no histórico.');
}
function restStart(seconds){
 state.rest={until:Date.now()+seconds*1000,remaining:seconds};save();tick()
}
function tick(){
 if(screen==='Treinar'){const d=draft();const el=$('#sessionClock');if(el){el.textContent=fulltime(elapsed(d));const st=$('#sessionStatus');if(st)st.textContent='Treino '+tab+' · '+(d.session?.started?'Em andamento':d.session?'Pausado':'Não iniciado')}}
 let r=state.rest;
 if(r?.until){r.remaining=Math.max(0,Math.ceil((r.until-Date.now())/1000));if(r.remaining===0){r.until=0;save();if(navigator.vibrate)navigator.vibrate(300)}}
 const el=$('#restClock');if(el)el.textContent=fmt(r?.remaining||0);
 const pause=$('#restPause');if(pause)pause.textContent=r?.until?'Pausar':'Retomar';
}
function download(name,text,type){let a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function restore(){
 const f=$('#backupFile')?.files?.[0];if(!f)throw Error('Selecione um arquivo JSON.');
 f.text().then(t=>{let v=JSON.parse(t);if(v.schema!==2||!Array.isArray(v.programs)||!Array.isArray(v.history))throw Error('Backup inválido.');if(!confirm('Substituir os registros locais atuais pelo backup?'))return;state=v;editing=null;connectPreview=[];connectReadToken++;save();screen='Painel';layout();notice('Backup restaurado.')}).catch(e=>notice('Falha na restauração: '+e.message))
}
function migrateLegacy(){
 let old=JSON.parse(localStorage.getItem('bordo-v1')||'null');if(!old?.history?.length)return;
 if(!confirm('Importar '+old.history.length+' sessões antigas?'))return;
 let p=state.programs.find(p=>p.id==='amab-original')||fromLegacy();
 let count=0;
 for(const h of old.history){let w=p.workouts[h.tab];if(!w||!h.date)continue;
 const exists=state.history.some(x=>x.id==='legacy-'+h.date+'-'+h.tab);if(exists)continue;
 let entries=w.exercises.map((e,i)=>({id:e.id,name:e.name,sets:Array.from({length:e.sets},(_,j)=>deep(h.d?.s?.[i]?.[j]||{}))}));
 state.history.push({id:'legacy-'+h.date+'-'+h.tab,date:h.date,context:'ship',scale:14,programId:p.id,programName:p.name,tab:h.tab,workoutTitle:w.title,description:deep(w),entries,count:h.count||0,total:h.total||0,duration:h.duration||0,note:h.d?.note||'',legacy:true});count++
 }
 state.legacyMigrated=true;save();layout();notice(count+' sessões antigas importadas. Contexto e escala antigos foram marcados provisoriamente como embarque 14×14.');
}
function splitCSV(text,delimiter){
 const rows=[],lines=text.replace(/\r/g,'').split('\n');
 for(const line of lines){if(!line.trim())continue;let cols=[],cur='',quoted=false;for(let i=0;i<line.length;i++){let ch=line[i];if(ch==='"'){if(quoted&&line[i+1]==='"'){cur+='"';i++}else quoted=!quoted}else if(ch===delimiter&&!quoted){cols.push(cur.trim());cur=''}else cur+=ch}cols.push(cur.trim());rows.push(cols)}
 return rows
}
function parseRows(rows){
 if(!rows.length)throw Error('Arquivo sem linhas.');
 let head=rows[0].map(s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim());
 const find=(...names)=>head.findIndex(h=>names.includes(h));
 const col={tab:find('treino','ficha','grupo'),kind:find('tipo','fase'),name:find('exercicio','nome','atividade'),sets:find('series','serie'),reps:find('repeticoes','repeticao','reps'),rest:find('descanso','intervalo'),notes:find('observacoes','obs'),video:find('video','link')};
 if(col.name<0)throw Error('É necessária a coluna "exercicio".');
 const workouts={};let count=0;
 for(const r of rows.slice(1)){let name=String(r[col.name]||'').trim();if(!name)continue;
 const t=(String(r[col.tab]||'A').toUpperCase().match(/[A-Z]/)||['A'])[0];
 if(!workouts[t])workouts[t]={title:'Treino '+t,mobility:[],exercises:[]};
 const obj={id:uuid(),name,reps:String(r[col.reps]||''),video:col.video>=0?String(r[col.video]||''):''};
 if(/mobilidade|alongamento|aquecimento/i.test(String(r[col.kind]||'')))workouts[t].mobility.push(obj);
 else workouts[t].exercises.push({...obj,sets:safeNum(r[col.sets]||3,1,20),rest:safeNum(r[col.rest]||90,0,1200),notes:String(r[col.notes]||'')});
 count++;
 }
 if(!count)throw Error('Nenhum exercício encontrado.');
 return workouts;
}
function parseText(t){
 const lines=t.replace(/\r/g,'').split('\n').map(s=>s.trim()).filter(Boolean);let tab='A',kind='exercises',rows=[['treino','tipo','exercicio','series','repeticoes','descanso','observacoes','video']];
 for(const s of lines){let m=s.match(/treino\s*([A-D])/i);if(m){tab=m[1].toUpperCase();continue}if(/^\s*(?:\d+\s*[.·-]\s*)?(mobilidade|aquecimento|alongamento)/i.test(s)){kind='mobilidade';continue}if(/^\s*(?:\d+\s*[.·-]\s*)?(treino principal|força|muscula[cç][aã]o)/i.test(s)){kind='exercicio';continue}
 let m2=s.match(/^(.+?)\s+(\d+)\s*[x×]\s*([\d/+\sa-zA-Z]+?)(?:\s+(\d{1,3})\s*s)?$/);
 if(m2){rows.push([tab,kind,m2[1],m2[2],m2[3].trim(),m2[4]||'90','','']);continue}
 if(s.includes(';')){let row=splitCSV(s,';')[0];if(row.length>=5)rows.push([tab,kind,...row.slice(0,6)])}
 }
 return parseRows(rows);
}
async function loadScript(url){return new Promise((resolve,reject)=>{let s=document.createElement('script');s.src=url;s.onload=resolve;s.onerror=()=>reject(Error('Biblioteca externa indisponível. Conecte-se à internet.'));document.head.appendChild(s)})}
async function parseFile(file){
 let name=file.name.toLowerCase();
 if(name.endsWith('.json')){let v=JSON.parse(await file.text());if(v.workouts)return v.workouts;if(v.programs?.[0]?.workouts)return v.programs[0].workouts;throw Error('JSON sem o campo workouts.')}
 if(name.endsWith('.csv')){let t=await file.text();let delimiter=t.split('\n')[0].includes(';')?';':',';return parseRows(splitCSV(t,delimiter))}
 if(name.endsWith('.txt'))return parseText(await file.text());
 if(name.endsWith('.xlsx')||name.endsWith('.xls')){if(!window.XLSX)await loadScript('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js');let data=await file.arrayBuffer();let wb=window.XLSX.read(data,{type:'array'});let rows=window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:''});return parseRows(rows)}
 if(name.endsWith('.pdf')){const pdfjs=await import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.8.69/pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.8.69/pdf.worker.min.mjs';const pdf=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;const lines=[];for(let i=1;i<=Math.min(pdf.numPages,30);i++){let page=await pdf.getPage(i),txt=await page.getTextContent();let grouped=new Map();for(let item of txt.items){let y=Math.round(item.transform[5]);grouped.set(y,(grouped.get(y)||[]).concat({x:item.transform[4],str:item.str}))}for(let [,items] of [...grouped.entries()].sort((a,b)=>b[0]-a[0]))lines.push(items.sort((a,b)=>a.x-b.x).map(x=>x.str).join(' '))}return parseText(lines.join('\n'))}
 throw Error('Formato não suportado.');
}
async function importProgram(){
 const file=$('#programFile')?.files?.[0];if(!file)throw Error('Selecione um arquivo.');
 notice('Lendo ficha...');
 try{
 const workouts=await parseFile(file);const total=Object.values(workouts).reduce((s,w)=>s+w.mobility.length+w.exercises.length,0);
 if(!total)throw Error('Não foram encontrados exercícios.');
 if(!confirm('Foram encontrados '+total+' exercícios em '+Object.keys(workouts).length+' treinos. Criar nova ficha para conferência?')){clearNotice();return}
 const p={id:uuid(),name:file.name.replace(/\.[^.]+$/,''),created:new Date().toISOString(),contexts:['ship','home'],workouts};
 state.programs.push(p);state.selected[context()]=p.id;editing={id:p.id,tab:Object.keys(workouts)[0]};tab=editing.tab;save();layout();notice('Ficha importada! Confira cuidadosamente séries, repetições e exercícios antes de utilizar.');
 }catch(e){notice('Importação não concluída: '+e.message+' Você pode criar e editar a ficha manualmente.')}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]');if(b?.tagName==='BUTTON'){e.preventDefault();buttonAction(b)}
});
document.addEventListener('change',e=>{
 let el=e.target,act=el.dataset.action;
 if(act==='mob'){draft().m[el.dataset.id]=el.checked;save();train()}
 if(act==='set'){let d=draft(),a=d.s[el.dataset.id]||(d.s[el.dataset.id]={}),b=a[el.dataset.n]||(a[el.dataset.n]={});b[el.dataset.field]=el.dataset.field==='done'?el.checked:el.value;if(el.dataset.field==='done'&&el.checked){const ex=activeWorkout().exercises.find(x=>x.id===el.dataset.id);if(ex)restStart(ex.rest)}save();if(el.dataset.field==='done')train()}
 if(el.id==='editTab'&&editing){editing.tab=el.value;layout()}
 if(el.id==='connectFile'){connectPreview=[];connectReadToken++;renderConnectPreview()}
 if(el.id==='connectWorkout')showConnectSelection();
 if(el.id==='exerciseTrend'){state.trend=el.value;save();reports()}
});
document.addEventListener('input',e=>{
 if(e.target.id==='notes'){draft().note=e.target.value;save()}
});
$('#restPause').addEventListener('click',()=>{let r=state.rest;if(r.until){r.remaining=Math.max(0,Math.ceil((r.until-Date.now())/1000));r.until=0}else if(r.remaining>0)r.until=Date.now()+r.remaining*1000;save();tick()});
$('#restReset').addEventListener('click',()=>{state.rest={until:0,remaining:0};save();tick()});
window.addEventListener('online',()=>{const x=$('#onlineTag');if(x)x.textContent='Conectado'});
window.addEventListener('offline',()=>{const x=$('#onlineTag');if(x)x.textContent='Offline'});
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
clearNotice();layout();setInterval(tick,250);
})();
