/* Simulação de entrevista (DCPM): pergunta, tempo para responder, resposta-modelo com áudio. */
(function(){
'use strict';
var D=JSON.parse(document.getElementById('d').textContent);
var BASE=D.audioBase||'../audio/simulacao/';
var $=function(s,r){return (r||document).querySelector(s)};
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function n2(i){return ('0'+i).slice(-2)}
var app=$('#app'),au=new Audio(),idx=0,timer=null,left=0,total=D.tempo,recOn=false,rec=null,chunks=[],myUrl=null,stream=null,stats={answered:0,recorded:0},mine=[];
au.preload='auto';
var showPT=D.traducao,showPR=D.traducao;
var DB=null;
function dbOpen(cb){if(DB||!window.indexedDB){cb(DB);return}try{var r=indexedDB.open('dcpm-sim',1);r.onupgradeneeded=function(){r.result.createObjectStore('r')};r.onsuccess=function(){DB=r.result;cb(DB)};r.onerror=function(){cb(null)}}catch(e){cb(null)}}
function dbPut(i,blob){dbOpen(function(db){if(!db)return;try{db.transaction('r','readwrite').objectStore('r').put(blob,D.key+'-'+i)}catch(e){}})}
function dbGetAll(cb){dbOpen(function(db){if(!db){cb([]);return}var out=[],n=D.q.length,k=0;function one(i){try{var q=db.transaction('r').objectStore('r').get(D.key+'-'+i);q.onsuccess=function(){out[i]=q.result||null;if(++k===n)cb(out)};q.onerror=function(){out[i]=null;if(++k===n)cb(out)}}catch(e){out[i]=null;if(++k===n)cb(out)}}for(var i=0;i<n;i++)one(i)})}
function dbClear(){dbOpen(function(db){if(!db)return;for(var i=0;i<D.q.length;i++){try{db.transaction('r','readwrite').objectStore('r').delete(D.key+'-'+i)}catch(e){}}})}
function ext(b){return /mp4|aac/.test(b.type)?'m4a':/ogg/.test(b.type)?'ogg':'webm'}
function recList(arr,title){
  var h='<div class="sc"><span class="tag">'+title+'</span>',any=false;
  arr.forEach(function(b,i){if(!b)return;any=true;var u=URL.createObjectURL(b);
    h+='<div class="m-line"><div class="m-en" style="font-size:.9rem">Pergunta '+(i+1)+': '+esc(D.q[i].en)+'</div><audio controls src="'+u+'" style="width:100%;margin-top:6px"></audio><a class="btn ghost sm" style="margin-top:6px;display:inline-block" download="'+D.key+'-resposta-'+n2(i+1)+'.'+ext(b)+'" href="'+u+'">Baixar</a></div>'});
  if(!any)h+='<p class="q-pt">Nenhuma resposta gravada.</p>';
  return h+'</div>';
}
function play(src,cb){try{au.pause()}catch(e){}au.src=src;au.playbackRate=1;au.onended=cb||null;var p=au.play();if(p&&p.catch)p.catch(function(){if(cb)cb()})}
function stopAll(){try{au.pause()}catch(e){}au.onended=null;clearInterval(timer)}
function progress(){return '<div class="sim-progress"><i style="width:'+Math.round(idx/D.q.length*100)+'%"></i></div><div class="sim-count"><span>Pergunta '+Math.min(idx+1,D.q.length)+' de '+D.q.length+'</span><span>'+D.nivel+'</span></div>'}
function opts(){
  if(!D.traducao)return '';
  return '<div class="opts"><button class="btn ghost sm" id="tpt" aria-pressed="'+showPT+'">Tradução</button><button class="btn ghost sm" id="tpr" aria-pressed="'+showPR+'">Como se fala</button></div>';
}
function bindOpts(){
  var a=$('#tpt'),b=$('#tpr');
  if(a)a.onclick=function(){showPT=!showPT;this.setAttribute('aria-pressed',showPT);app.classList.toggle('hide-pt',!showPT)};
  if(b)b.onclick=function(){showPR=!showPR;this.setAttribute('aria-pressed',showPR);app.classList.toggle('hide-pr',!showPR)};
  app.classList.toggle('hide-pt',!showPT);app.classList.toggle('hide-pr',!showPR);
}
/* ---------- tela inicial ---------- */
function start(){
  stopAll();idx=0;stats={answered:0,recorded:0};mine=[];
  app.innerHTML='<div class="sc"><span class="tag">'+esc(D.nivel)+'</span><h2 style="font-size:1.25rem;margin-bottom:6px">'+esc(D.titulo)+'</h2><p class="q-pt" style="margin-bottom:8px">'+esc(D.intro)+'</p>'
  +'<ul class="intro-list"><li>'+D.q.length+' perguntas, cerca de '+D.duracao+' minutos.</li><li>Você ouve a pergunta e tem <b>'+D.tempo+' segundos</b> para responder em voz alta.</li><li>Depois ouve e lê uma resposta-modelo'+(D.traducao?', com o jeito de falar e a tradução':'')+'.</li><li>Fone de ouvido ajuda. Fale mesmo, não só pense: é assim que a entrevista funciona.</li></ul>'
  +'<div class="sc" style="background:rgba(255,255,255,.04)"><label style="display:flex;gap:10px;align-items:flex-start;cursor:pointer;font-weight:700"><input type="checkbox" id="rc" checked style="margin-top:4px"><span>Gravar minha voz para eu me ouvir depois<br><small style="font-weight:500;color:var(--mut)">A gravação fica só no seu aparelho. Ao começar, o navegador vai pedir permissão do microfone: toque em Permitir.</small></span></label>'
  +'<div class="acts" style="margin-top:10px"><button class="btn ghost sm" id="mt">Testar o microfone</button></div><div class="hint" id="ms"></div></div>'
  +'<div class="acts"><button class="btn" id="go">Começar a simulação</button></div><div id="prev"></div>'
  +(D.links?'<p class="warn">'+D.links+'</p>':'')+'</div>';
  function ms(t,ok){var e=$('#ms');if(e){e.textContent=t;e.style.color=ok?'var(--ok,#5ad19a)':'var(--no,#ff7a7a)'}}
  function getMic(cb){
    if(stream&&stream.active){cb(true);return}
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder){cb(false,'Este navegador não permite gravar aqui. Você pode fazer a simulação sem gravar.');return}
    navigator.mediaDevices.getUserMedia({audio:true}).then(function(s){stream=s;cb(true)}).catch(function(){cb(false,'Microfone bloqueado. Toque no cadeado ao lado do endereço, permita o microfone e teste de novo. Se estiver na plataforma, abra a página em tela cheia ou em uma nova aba.')});
  }
  $('#mt').onclick=function(){ms('Pedindo permissão...',true);getMic(function(ok,msg){ms(ok?'Microfone funcionando. Pode começar!':msg,ok)})};
  $('#go').onclick=function(){
    recOn=$('#rc').checked;
    if(!recOn){ask();return}
    getMic(function(ok,msg){if(ok){dbClear();ask()}else{recOn=false;ms(msg+' Toque em Começar de novo para seguir sem gravar.',false);$('#rc').checked=false}});
  };
  dbGetAll(function(arr){if(arr.some(Boolean)){var p=$('#prev');if(p){p.innerHTML='<div class="acts" style="margin-top:10px"><button class="btn ghost sm" id="old">Ouvir minhas respostas da última vez</button></div><div id="oldl"></div>';$('#old').onclick=function(){$('#oldl').innerHTML=recList(arr,'Suas respostas da última vez');this.remove()}}}});
}
/* ---------- pergunta ---------- */
function ask(){
  stopAll();var q=D.q[idx];
  app.innerHTML=progress()+opts()+'<div class="sc"><div class="who"><div class="av">'+esc(D.entrevistador[0])+'</div><div><b>'+esc(D.entrevistador)+'</b><span>Entrevistadora</span></div></div>'
  +'<div class="q-en">'+esc(q.en)+'</div><div class="q-pt">'+esc(q.pt)+'</div>'
  +'<div class="acts" style="margin-top:14px"><button class="btn ghost sm" id="rep">Ouvir de novo</button></div></div>'
  +'<div class="hint" id="st">Ouça a pergunta...</div>';
  bindOpts();
  $('#rep').onclick=function(){play(BASE+D.key+'-q-'+n2(idx+1)+'.mp3?v=2')};
  play(BASE+D.key+'-q-'+n2(idx+1)+'.mp3?v=2',function(){answer()});
}
/* ---------- tempo para responder ---------- */
function answer(){
  var q=D.q[idx];left=total;chunks=[];if(myUrl){URL.revokeObjectURL(myUrl);myUrl=null}
  var c=$(".sc");
  var st=$('#st');if(st)st.remove();
  c.insertAdjacentHTML('afterend','<div class="sc" id="ans"><div class="who"><div class="av c">Eu</div><div><b>Sua vez</b><span>Responda em voz alta, em inglês</span></div></div>'
   +'<div class="timer"><div class="ring" id="ring"><div><span><b id="sec">'+left+'</b><small>segundos</small></span></div></div></div>'
   +(recOn?'<div class="rec">Gravando</div>':'')
   +'<div class="acts"><button class="btn" id="done">Terminei, ver resposta-modelo</button><button class="btn ghost sm" id="more">+15 s</button><button class="btn ghost sm" id="ps">Pausar</button></div></div>');
  $('#rep').onclick=function(){play(BASE+D.key+'-q-'+n2(idx+1)+'.mp3?v=2')};
  if(recOn&&stream&&window.MediaRecorder){try{rec=new MediaRecorder(stream);rec.ondataavailable=function(e){if(e.data&&e.data.size)chunks.push(e.data)};rec.start()}catch(e){rec=null}}
  function tick(){
    $('#sec').textContent=left;var r=$('#ring');r.style.setProperty('--p',Math.max(0,left/total));r.classList.toggle('low',left<=5);
    if(left<=0){clearInterval(timer);finishAnswer();return}
    left--;
  }
  tick();timer=setInterval(tick,1000);
  var paused=false;
  $('#ps').onclick=function(){
    paused=!paused;this.textContent=paused?'Continuar':'Pausar';
    if(paused){clearInterval(timer);if(rec&&rec.state==='recording'){try{rec.pause()}catch(e){}}}
    else{if(rec&&rec.state==='paused'){try{rec.resume()}catch(e){}}timer=setInterval(tick,1000)}
    var r=$('.rec');if(r)r.style.opacity=paused?.4:1;
  };
  $('#more').onclick=function(){left+=15;total=Math.max(total,left)};
  $('#done').onclick=function(){clearInterval(timer);if(rec&&rec.state==='paused'){try{rec.resume()}catch(e){}}finishAnswer()};
}
function finishAnswer(){
  stats.answered++;
  if(rec&&rec.state!=='inactive'){
    rec.onstop=function(){if(chunks.length){var bl=new Blob(chunks,{type:rec.mimeType||'audio/webm'});myUrl=URL.createObjectURL(bl);mine[idx]=bl;dbPut(idx,bl);stats.recorded++}model()};
    try{rec.stop()}catch(e){model()}
  }else model();
}
/* ---------- resposta-modelo ---------- */
function model(){
  stopAll();var q=D.q[idx];
  var h=progress()+opts()+'<div class="sc"><div class="who"><div class="av">'+esc(D.entrevistador[0])+'</div><div><b>'+esc(D.entrevistador)+'</b><span>'+esc(q.en)+'</span></div></div></div>';
  h+='<div class="sc"><span class="tag">Resposta-modelo · '+esc(D.candidato)+'</span>';
  q.a.forEach(function(l){
    h+='<div class="m-line"><div class="m-en">'+esc(l[0])+'</div>'+(D.traducao?'<div class="m-pr">'+esc(l[1])+'</div><div class="m-pt">'+esc(l[2])+'</div>':'')+'</div>';
  });
  h+='<div class="acts" style="margin-top:12px"><button class="btn" id="pm">Ouvir resposta-modelo</button><button class="btn ghost sm" id="sl">Devagar</button></div>';
  if(myUrl)h+='<div class="mine"><p>Compare com a sua resposta:</p><audio controls src="'+myUrl+'" style="width:100%"></audio></div>';
  h+='</div><div class="acts"><button class="btn" id="nx">'+(idx+1<D.q.length?'Próxima pergunta':'Finalizar')+'</button></div>';
  app.innerHTML=h;bindOpts();
  var slow=false;
  $('#sl').onclick=function(){slow=!slow;this.classList.toggle('ghost',!slow);au.playbackRate=slow?.75:1;au.preservesPitch=true};
  $('#pm').onclick=function(){au.onended=null;au.src=BASE+D.key+'-a-'+n2(idx+1)+'.mp3?v=2';au.playbackRate=slow?.75:1;au.play().catch(function(){})};
  $('#nx').onclick=function(){stopAll();idx++;if(idx<D.q.length)ask();else finish()};
  /* toca a resposta-modelo sozinha */
  setTimeout(function(){var b=$('#pm');if(b)b.click()},350);
}
/* ---------- fim ---------- */
function finish(){
  stopAll();idx=D.q.length;
  app.innerHTML=progress()+'<div class="sc"><div class="big">🎉</div><h2 style="text-align:center;font-size:1.25rem">Simulação concluída!</h2>'
  +'<div class="sum"><div><b>'+stats.answered+'</b>perguntas respondidas</div><div><b>'+stats.recorded+'</b>respostas gravadas</div></div>'
  +'<p class="q-pt" style="text-align:center">'+esc(D.fim)+'</p>'
  +'<div class="acts" style="margin-top:14px"><button class="btn" id="fa">Ouvir o encerramento</button><button class="btn ghost" id="again">Refazer a simulação</button></div></div>';
  if(stats.recorded){app.insertAdjacentHTML('beforeend',recList(mine,'Suas respostas gravadas')+'<p class="hint">Elas ficam salvas neste aparelho: ao abrir a simulação de novo, você pode ouvir de novo. Se quiser guardar, toque em Baixar.</p>')}
  $('#fa').onclick=function(){play(BASE+D.key+'-fim.mp3?v=2')};
  $('#again').onclick=start;
  play(BASE+D.key+'-fim.mp3?v=2');
}
start();
})();
