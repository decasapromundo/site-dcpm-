/* Essential Ship English · prática (DCPM). Áudio, flashcards com repetição espaçada e quiz. */
(function(){
'use strict';
var AUDIO_BASE=(document.currentScript&&document.currentScript.getAttribute('data-audio'))||'../../audio/ese/';
var $=function(s,r){return (r||document).querySelector(s)};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var ICON_PLAY='<svg class="p1" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg><svg class="p2" viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
var ICON_SPK='<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>';
function store(k,v){try{if(v===undefined){return JSON.parse(localStorage.getItem(k)||'null')}localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function clipUrl(key,i){return AUDIO_BASE+key+'-'+('0'+(i+1)).slice(-2)+'.mp3'}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t}return a}

/* ---------- player único ---------- */
var P={au:new Audio(),slow:false,cb:null};
P.au.preload='auto';
P.play=function(src,onend){
  try{P.au.pause()}catch(e){}
  P.au.src=src;P.au.playbackRate=P.slow?.7:1;P.au.preservesPitch=true;P.au.webkitPreservesPitch=true;
  P.cb=onend||null;
  var pr=P.au.play();if(pr&&pr.catch)pr.catch(function(){});
};
P.au.addEventListener('ended',function(){var c=P.cb;P.cb=null;if(c)c()});
P.stop=function(){try{P.au.pause()}catch(e){}P.cb=null};

/* ---------- repetição espaçada (Leitner) ---------- */
var SK='ese-fc-v1',INTERVAL=[0,0,1,3,7,16];
function allState(){return store(SK)||{}}
function getCard(id){var s=allState();return s[id]||{b:0,d:0}}
function setCard(id,ok){var s=allState();var c=s[id]||{b:0,d:0};
  c.b=ok?Math.min(5,c.b+1):1;c.d=Date.now()+INTERVAL[c.b]*86400000;c.t=Date.now();s[id]=c;store(SK,s)}
function isDue(id){var c=allState()[id];return !c||c.d<=Date.now()}

/* ---------- ouvir ---------- */
function mountListen(root,L){
  var h='<div class="bar-actions"><button class="btn" id="all">Ouvir todas em sequência</button><button class="btn ghost sm" id="slow" aria-pressed="false">Devagar</button><button class="btn ghost sm" id="tpt" aria-pressed="true">Tradução</button><button class="btn ghost sm" id="tpr" aria-pressed="true">Como se fala</button></div>';
  L.items.forEach(function(it,i){
    h+='<div class="row" data-i="'+i+'"><button class="pl" aria-label="Ouvir">'+ICON_PLAY+'</button><div class="tx"><div class="en">'+esc(it[0])+'</div>'+(it[1]?'<div class="pr">'+esc(it[1])+'</div>':'')+'<div class="pt">'+esc(it[2])+'</div><div class="pg"><i></i></div></div></div>';
  });
  root.innerHTML=h;
  var rows=$$('.row',root),seq=false;
  function clear(){rows.forEach(function(r){r.classList.remove('on');$('.pg i',r).style.width='0'})}
  function playRow(i,chain){
    clear();var r=rows[i];if(!r)return;r.classList.add('on');
    P.play(clipUrl(L.key,i),function(){r.classList.remove('on');if(chain&&seq&&i+1<rows.length)setTimeout(function(){if(seq)playRow(i+1,true)},700);else{seq=false;$('#all').textContent='Ouvir todas em sequência'}});
  }
  rows.forEach(function(r,i){$('.pl',r).addEventListener('click',function(){
    if(r.classList.contains('on')){P.stop();clear();seq=false;return}
    seq=false;$('#all').textContent='Ouvir todas em sequência';playRow(i,false)})});
  P.au.addEventListener('timeupdate',function(){var r=$('.row.on');if(r&&P.au.duration)$('.pg i',r).style.width=(P.au.currentTime/P.au.duration*100)+'%'});
  $('#all').addEventListener('click',function(){
    if(seq){seq=false;P.stop();clear();this.textContent='Ouvir todas em sequência';return}
    seq=true;this.textContent='Parar';playRow(0,true)});
  $('#slow').addEventListener('click',function(){P.slow=!P.slow;this.setAttribute('aria-pressed',P.slow);P.au.playbackRate=P.slow?.7:1});
  $('#tpt').addEventListener('click',function(){var on=this.getAttribute('aria-pressed')!=='true';this.setAttribute('aria-pressed',on);root.classList.toggle('hide-pt',!on)});
  $('#tpr').addEventListener('click',function(){var on=this.getAttribute('aria-pressed')!=='true';this.setAttribute('aria-pressed',on);root.classList.toggle('hide-pr',!on)});
}

/* ---------- flashcards ---------- */
function mountFlash(root,cards,opts){
  opts=opts||{};var mode='en',queue,idx,known,miss,total;
  function build(only){
    var src=only||cards;queue=shuffle(src);idx=0;known=0;miss=[];total=queue.length;render()}
  function boxes(b){var s='';for(var i=1;i<=5;i++)s+='<i class="'+(b>=i?'on':'')+'"></i>';return '<div class="boxes">'+s+'</div>'}
  function render(){
    if(!queue.length){root.innerHTML='<div class="fc-done"><h2>Nada para revisar agora</h2><p class="lead">Todos os cartões deste baralho estão em dia. Volte amanhã ou escolha outro baralho.</p>'+(opts.again?'<button class="btn" id="again">Revisar tudo mesmo assim</button>':'')+'</div>';var a=$('#again');if(a)a.onclick=function(){build(cards)};return}
    if(idx>=queue.length){
      root.innerHTML='<div class="fc-done"><h2>Rodada concluída</h2><div class="stat"><div><b>'+known+'</b>já sei</div><div><b>'+miss.length+'</b>ainda não</div></div><p class="lead">'+(miss.length?'Os que você errou voltam antes dos outros na próxima revisão.':'Você acertou todos. Volte amanhã para fixar de vez.')+'</p><div class="bar-actions" style="justify-content:center">'+(miss.length?'<button class="btn" id="redo">Repetir só os que errei</button>':'')+'<button class="btn ghost" id="restart">Recomeçar</button></div></div>';
      var r=$('#redo');if(r)r.onclick=function(){build(miss)};$('#restart').onclick=function(){build(cards)};return}
    var c=queue[idx],st=getCard(c.id);
    var frontMain=mode==='en'?esc(c.en):esc(c.pt),frontSub=mode==='en'?(c.pr?'<div class="small">'+esc(c.pr)+'</div>':''):'';
    var backMain=mode==='en'?esc(c.pt):esc(c.en),backSub=mode==='en'?'':(c.pr?'<div class="small">'+esc(c.pr)+'</div>':'');
    root.innerHTML='<div class="fc-head"><span>'+(idx+1)+' de '+total+(c.deck?' · '+esc(c.deck):'')+'</span><span><button class="btn ghost sm" id="mode">'+(mode==='en'?'Inglês → Português':'Português → Inglês')+'</button></span></div><div class="fc-bar"><i style="width:'+(idx/total*100)+'%"></i></div>'+
    '<div class="scene"><div class="card" id="card" tabindex="0" role="button" aria-label="Virar cartão"><div class="face front"><button class="spk" id="spk1" aria-label="Ouvir">'+ICON_SPK+'</button><div class="big">'+frontMain+'</div>'+frontSub+'<div class="hint">toque para virar</div></div><div class="face back"><button class="spk" id="spk2" aria-label="Ouvir">'+ICON_SPK+'</button><div class="big">'+backMain+'</div>'+backSub+boxes(st.b)+'<div class="hint">e agora?</div></div></div></div>'+
    '<div class="fc-actions"><button class="btn no" id="no">Ainda não</button><button class="btn yes" id="yes">Já sei</button></div><p class="foot">Espaço vira o cartão · ← ainda não · → já sei</p>';
    var card=$('#card');
    function flip(){card.classList.toggle('flip')}
    card.addEventListener('click',function(e){if(e.target.closest('.spk'))return;flip()});
    var say=function(e){e.stopPropagation();P.play(c.src)};
    $('#spk1').addEventListener('click',say);$('#spk2').addEventListener('click',say);
    $('#mode').addEventListener('click',function(){mode=mode==='en'?'pt':'en';render()});
    function answer(ok){setCard(c.id,ok);if(ok)known++;else miss.push(c);idx++;render()}
    $('#yes').addEventListener('click',function(){answer(true)});$('#no').addEventListener('click',function(){answer(false)});
    if(mode==='en')setTimeout(function(){P.play(c.src)},250);
  }
  document.onkeydown=function(e){
    var card=$('#card');if(!card||!card.offsetParent)return;
    if(e.key===' '){e.preventDefault();card.classList.toggle('flip')}
    else if(e.key==='ArrowRight'&&$('#yes'))$('#yes').click();
    else if(e.key==='ArrowLeft'&&$('#no'))$('#no').click();
  };
  var due=cards.filter(function(c){return isDue(c.id)});
  if(opts.dueOnly){queue=shuffle(due);idx=0;known=0;miss=[];total=queue.length;render()}
  else build(due.length&&due.length<cards.length?due:cards);
}

/* ---------- quiz ---------- */
function mountQuiz(root,L){
  var score=0,done=0,h='';
  L.quiz.forEach(function(q,qi){
    h+='<div class="q" data-q="'+qi+'"><h3>'+(qi+1)+'. '+esc(q[0])+'</h3>';
    q[1].forEach(function(o,oi){h+='<button class="opt" data-o="'+oi+'">'+esc(o)+'</button>'});
    h+='<div class="why">'+esc(q[3]||'')+'</div></div>';
  });
  h+='<div class="score" id="sc" hidden></div>';
  root.innerHTML=h;
  $$('.q',root).forEach(function(qe){var qi=+qe.getAttribute('data-q'),q=L.quiz[qi],locked=false;
    $$('.opt',qe).forEach(function(b){b.addEventListener('click',function(){
      if(locked)return;locked=true;var oi=+b.getAttribute('data-o'),ok=oi===q[2];
      b.classList.add(ok?'ok':'no');if(!ok)$$('.opt',qe)[q[2]].classList.add('ok');
      $('.why',qe).classList.add('on');if(ok)score++;done++;
      if(done===L.quiz.length){var n=L.quiz.length,sc=$('#sc');sc.hidden=false;
        sc.innerHTML='<div class="n">'+score+'/'+n+'</div><p class="lead">'+(score===n?'Perfeito! Você domina esta aula.':score>=n-1?'Muito bom. Revise o que errou na aba Ouvir.':'Vale ouvir de novo e refazer os flashcards.')+'</p><button class="btn" id="qr">Refazer o quiz</button>';
        store('ese-quiz-'+L.key,{s:score,n:n,t:Date.now()});
        $('#qr').onclick=function(){mountQuiz(root,L);window.scrollTo({top:root.offsetTop-80,behavior:'smooth'})}}
    })})});
}

/* ---------- página de aula ---------- */
function lessonPage(L){
  var cards=L.items.map(function(it,i){return {id:L.key+':'+i,en:it[0],pr:it[1],pt:it[2],src:clipUrl(L.key,i)}});
  var pl=$('#pane-listen'),pf=$('#pane-flash'),pq=$('#pane-quiz');
  mountListen(pl,L);
  var flashMounted=false,quizMounted=false;
  function show(name){
    $$('.tabs button').forEach(function(b){b.setAttribute('aria-selected',b.getAttribute('data-t')===name)});
    $$('.pane').forEach(function(p){p.classList.toggle('on',p.id==='pane-'+name)});
    if(name!=='listen')P.stop();
    if(name==='flash'&&!flashMounted){flashMounted=true;mountFlash(pf,cards,{again:true})}
    if(name==='quiz'&&!quizMounted){quizMounted=true;mountQuiz(pq,L)}
    try{history.replaceState(null,'','#'+name)}catch(e){}
  }
  $$('.tabs button').forEach(function(b){b.addEventListener('click',function(){show(b.getAttribute('data-t'))})});
  var h=(location.hash||'').slice(1);show(['listen','flash','quiz'].indexOf(h)>=0?h:'listen');
}

/* ---------- baralhos (página de flashcards global) ---------- */
function decksPage(){
  var base=document.currentScript?'':'';
  fetch('decks.json').then(function(r){return r.json()}).then(function(D){
    var mods={basico:'Do Básico ao Intermediário',maritimo:'Inglês Marítimo',real:'Real Life English'};
    var root=$('#decks'),box=$('#fc-box'),title=$('#fc-title');
    var all=[];D.forEach(function(d){d.items.forEach(function(it,i){all.push({id:d.key+':'+i,en:it[0],pr:it[1],pt:it[2],src:'../audio/ese/'+d.key+'-'+('0'+(i+1)).slice(-2)+'.mp3',deck:d.title})})});
    function stats(){var s=allState(),learned=0,due=0;all.forEach(function(c){var x=s[c.id];if(x&&x.b>=4)learned++;if(isDue(c.id)&&x)due++});return {learned:learned,due:due,total:all.length,seen:Object.keys(s).length}}
    function home(){
      P.stop();box.innerHTML='';title.textContent='Escolha o que revisar';
      var st=stats(),h='<div class="stat"><div><b>'+st.due+'</b>para revisar hoje</div><div><b>'+st.learned+'</b>já dominados</div><div><b>'+st.total+'</b>cartões</div></div>';
      h+='<div class="bar-actions" style="justify-content:center;margin-bottom:6px"><button class="btn" id="daily">Revisão do dia</button><button class="btn ghost" id="mix">Misturar 20 cartões</button></div>';
      Object.keys(mods).forEach(function(m){h+='<h2 class="sec">'+mods[m]+'</h2><div class="grid">';
        D.filter(function(d){return d.mod===m}).forEach(function(d){var n=d.items.length;h+='<a class="deck" href="#'+d.key+'" data-k="'+d.key+'"><div><b>'+esc(d.title)+'</b><span>'+n+' cartões</span></div><span class="go">Estudar →</span></a>'});h+='</div>'});
      root.innerHTML=h;
      $('#daily').onclick=function(){var dueCards=all.filter(function(c){var x=allState()[c.id];return x&&isDue(c.id)});if(!dueCards.length){dueCards=shuffle(all).slice(0,20)}open('Revisão do dia',dueCards)};
      $('#mix').onclick=function(){open('Mistura',shuffle(all).slice(0,20))};
      $$('.deck',root).forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();var d=D.filter(function(x){return x.key===a.getAttribute('data-k')})[0];open(d.title,all.filter(function(c){return c.id.split(':')[0]===d.key}))})});
    }
    function open(name,cards){root.innerHTML='<button class="btn ghost sm" id="back">← Todos os baralhos</button>';title.textContent=name;$('#back').onclick=home;mountFlash(box,cards,{again:true,global:true})}
    home();
    var k=(location.hash||'').slice(1);var dd=D.filter(function(x){return x.key===k})[0];if(dd)open(dd.title,all.filter(function(c){return c.id.split(':')[0]===dd.key}));
  });
}

window.ESE={lessonPage:lessonPage,decksPage:decksPage};
})();
