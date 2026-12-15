{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* battle mode lives in battle.js */
const {FX,SND,battle,mateScene,pcSvg}=window.Battle;


/* ---------- engine ---------- */
const Eng={kind:null,w:null,lw:null,q:[],cur:null,
  init(){
    this.ready=new Promise(res=>{
      let done=false;const fin=k=>{if(done)return;done=true;res(k)};
      try{
        const w=new Worker(URL.createObjectURL(new Blob(["importScripts('"+SF_URL+"');"],{type:'application/javascript'})));
        w.onmessage=e=>{const l=String(e.data);if(l.indexOf('uciok')===0){this.w=w;w.onmessage=ev=>this.line(String(ev.data));fin('sf')}};
        w.onerror=()=>fin(null);w.postMessage('uci');
        setTimeout(()=>{if(!done){try{w.terminate()}catch(e){}fin(null)}},20000);
      }catch(e){fin(null)}
    }).then(k=>{
      if(k==='sf'){this.kind='sf';this.send('isready');$('engSt').textContent='Engine ready: Stockfish 10'}
      else{this.startLite();$('engSt').textContent='Stockfish could not load. Using a lighter built-in engine.'}
      return this.kind});
    return this.ready},
  startLite(){
    this.kind='lite';
    const src="importScripts('"+CHESS_URL+"');"+LITE_SRC+"onmessage=function(e){var d=e.data;postMessage(liteAnalyze(d.fen,d.mpv,d.depth))}";
    try{this.lw=new Worker(URL.createObjectURL(new Blob([src],{type:'application/javascript'})));this.lw.onmessage=e=>this.done(e.data)}
    catch(e){this.lw=null;try{(0,eval)(LITE_SRC)}catch(_){}}
  },
  send(c){this.w.postMessage(c)},
  analyze(fen,mpv,depth,ms){return new Promise(res=>{this.q.push({fen,mpv,depth,ms,res,lines:{}});this.pump()})},
  pump(){
    if(this.cur||!this.q.length)return;const j=this.cur=this.q.shift();
    if(this.kind==='sf'){this.send('setoption name MultiPV value '+j.mpv);this.send('position fen '+j.fen);this.send('go depth '+j.depth+' movetime '+j.ms)}
    else if(this.lw)this.lw.postMessage({fen:j.fen,mpv:j.mpv,depth:2});
    else setTimeout(()=>this.done(window.liteAnalyze(j.fen,j.mpv,2)),10);
  },
  line(l){
    const j=this.cur;if(!j)return;
    if(l.indexOf('info')===0&&l.indexOf(' pv ')>0){
      if(/ (upperbound|lowerbound)/.test(l))return;
      const sc=/ score (cp|mate) (-?\d+)/.exec(l);if(!sc)return;
      const k=+((/ multipv (\d+)/.exec(l)||[0,1])[1]),pv=l.split(' pv ')[1].trim().split(' ');
      j.lines[k]={uci:pv[0],pv,cp:sc[1]==='cp'?+sc[2]:null,mate:sc[1]==='mate'?+sc[2]:null};
    }else if(l.indexOf('bestmove')===0){
      const arr=Object.keys(j.lines).map(k=>j.lines[k]);arr.sort((a,b)=>scoreOf(b)-scoreOf(a));this.done(arr);
    }
  },
  done(arr){const j=this.cur;this.cur=null;if(j)j.res(arr||[]);this.pump()}
};

/* ---------- state ---------- */
const S={elo:1200,me:'w',game:null,U:[],T:null,busy:false,flip:false,sel:null,legal:[],hist:[],arrows:[],hang:[],over:true,gen:0,last:null,opMove:null,evl:null,losses:[],bad:0,pend:null,phase:null,phaseLog:[],shift:null,swing:0,anim:null,their:null,oppTags:[],reveal:true,N:null,cands:[]};
S.coach=true;S.peek=false;
try{const e=+localStorage.getItem('cc-elo');if(e>=400&&e<=2400)S.elo=e;if(localStorage.getItem('cc-reveal')==='0')S.reveal=false;if(localStorage.getItem('cc-coach')==='0')S.coach=false}catch(e){}
const LEVELS=[[799,'Beginner','Still learning. Often leaves pieces hanging and misses simple threats, but grabs anything you leave loose.'],[1199,'Casual player','Knows the basics and sees one-move threats. Misses forks, pins and two-move ideas.'],[1599,'Club player','Solid opening knowledge and spots short tactics. Still makes positional errors and the occasional blunder.'],[1999,'Strong club player','Calculates well and punishes loose pieces. Mistakes are rare and subtle.'],[2400,'Expert','Near master strength. Expect to be outplayed and learn from it.']];
const lvl=e=>LEVELS.find(l=>e<=l[0]);

/* ---------- board ---------- */
function render(){
  const g=S.game,B=parseFen(g.fen()).B,chk=g.in_check()?kingSq(B,g.turn()):null;
  const tgt={};S.legal.forEach(m=>tgt[m.to]=m.captured?'ring':'dot');
  let h='';
  for(let r=0;r<8;r++)for(let f=0;f<8;f++){
    const x=S.flip?7-f:f,y=S.flip?r:7-r,s=sqn(x,y),p=B[s];
    let c='sq '+((x+y)%2?'l':'d');
    if(S.opMove&&(S.opMove.from===s||S.opMove.to===s))c+=' om';else if(S.last&&(S.last.from===s||S.last.to===s))c+=' lm';
    if(S.sel===s)c+=' sel';if(chk===s)c+=' chk';if(S.hang.includes(s))c+=' hang';
    h+='<div class="'+c+'" data-s="'+s+'" role="gridcell" aria-label="'+s+(p?' '+(p.c==='w'?'white ':'black ')+NAME[p.t]:'')+'">';
    if(f===0)h+='<span class="co r">'+(y+1)+'</span>';if(r===7)h+='<span class="co f">'+FILES[x]+'</span>';
    if(p)h+=pcSvg(p.c,p.t);
    if(tgt[s])h+='<span class="'+tgt[s]+'"></span>';
    h+='</div>';
  }
  $('board').innerHTML=h;
  if(S.anim){const a=S.anim;S.anim=null;const el=$('board').querySelector('[data-s="'+a.to+'"] .pc');
    if(el){const p=xy(a.from),q=xy(a.to),sx=S.flip?-1:1,dx=(p[0]-q[0])*sx*100/0.92,dy=-(p[1]-q[1])*sx*100/0.92;el.style.transition='none';el.style.transform='translate('+dx+'%,'+dy+'%)';el.style.zIndex=5;el.getBoundingClientRect();requestAnimationFrame(()=>{el.style.transition='';el.style.transform=''})}}
  drawArrows();
  const d=material(B,S.me)-material(B,other(S.me));$('myMat').textContent=d>0?'+'+d:'';$('oppMat').textContent=d<0?'+'+(-d):'';
  $('evline').firstElementChild.style.width=(S.evl==null?50:wp(S.evl)*100)+'%';
  $('evTxt').textContent='Eval '+(S.evl==null?'0.0':fmtEval(S.U[0]||{cp:S.evl,mate:null}));
  renderMoves();
}
function cxy(s){const q=xy(s),x=S.flip?7-q[0]:q[0],y=S.flip?q[1]:7-q[1];return [x*100+50,y*100+50]}
function drawArrows(){
  const col={o:'#f2a516',r:'#e5484d',g:'#2f9e5b',b:'#3b82f6'};
  $('ag').innerHTML=S.arrows.map(a=>{const p=cxy(a.from),q=cxy(a.to),dx=q[0]-p[0],dy=q[1]-p[1],L=Math.hypot(dx,dy)||1,k=(L-32)/L;
    return '<line class="a-'+a.c+'" x1="'+p[0]+'" y1="'+p[1]+'" x2="'+(p[0]+dx*k)+'" y2="'+(p[1]+dy*k)+'" stroke="'+col[a.c]+'" stroke-width="17" stroke-linecap="round" opacity=".85" marker-end="url(#m-'+a.c+')"/>'}).join('');
}
function renderMoves(){
  let h='';S.hist.forEach((m,i)=>{if(m.color==='w'||i===0)h+='<span class="n">'+m.num+'.</span>'+(m.color==='b'?'<span>…</span>':'');
    h+='<span>'+esc(m.san)+(m.grade?'<i class="g-'+m.grade+'" title="'+m.grade+'"></i>':'')+'</span>'});
  $('moves').innerHTML=h;$('moves').scrollTop=1e5;
  const op=openingName(S.hist.map(m=>m.san));$('opening').textContent='Moves'+(op?' · '+op:'');
}
function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>e.classList.remove('on'),2600)}
function setSt(id,txt,cls){const e=$(id);e.textContent=txt;e.className='st '+(cls||'')}

$('board').addEventListener('click',e=>{const el=e.target.closest('.sq');if(el)onSq(el.dataset.s)});
function myTurn(){return !S.over&&!S.busy&&S.game.turn()===S.me}
function onSq(s){
  if(!myTurn())return;
  if(S.sel){const ms=S.legal.filter(m=>m.to===s);if(ms.length){if(ms.length>1)return askPromo(ms);return userMove(ms[0])}}
  const p=S.game.get(s);
  if(p&&p.color===S.me&&S.sel!==s){S.sel=s;S.legal=S.game.moves({square:s,verbose:true})}else{S.sel=null;S.legal=[]}
  render();
}
function askPromo(ms){$('promoBtns').innerHTML=['q','r','b','n'].map(t=>'<button data-p="'+t+'" aria-label="'+NAME[t]+'">'+pcSvg(S.me,t)+'</button>').join('');$('promo').classList.add('on');S.pend=ms}
$('promoBtns').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const m=S.pend.find(x=>x.promotion===b.dataset.p);$('promo').classList.remove('on');userMove(m)});

/* ---------- coach sections ---------- */
const GLAB={best:'Best move',excellent:'Excellent',good:'Good',book:'Book move',inaccuracy:'Inaccuracy',mistake:'Mistake',blunder:'Blunder'};
function chips(tags){return tags.length?'<div class="chips">'+tags.slice(0,5).map(t=>'<button class="chip '+t.cat+'" data-def="'+esc(t.n)+'">'+esc(t.n)+'</button>').join('')+'</div><div class="def hide"></div>':''}
document.addEventListener('click',e=>{const c=e.target.closest('.chip');if(!c)return;const box=c.closest('.card,.lastmv').querySelector('.def');if(!box)return;const n=c.dataset.def;
  if(!box.classList.contains('hide')&&box.dataset.n===n){box.classList.add('hide');return}box.dataset.n=n;box.innerHTML='<b>'+esc(n)+':</b> '+esc(DEFS[n]||'');box.classList.remove('hide')});
function merge(a,b){return a.concat(b.filter(t=>!a.some(x=>x.n===t.n)))}
const hd=(n,t,extra)=>'<h2><span class="num">'+n+'</span>'+t+(extra||'')+'</h2>';
const ARW={};let arwN=0;
function tapLi(text,a,cls,sub){const id='a'+(arwN++);if(a)ARW[id]=a;return '<li class="'+(cls||'')+(a?' tap':'')+'"'+(a?' data-a="'+id+'"':'')+'>'+text+(sub?' <span class="sub">'+sub+'</span>':'')+'</li>'}
document.addEventListener('click',e=>{const l=e.target.closest('li[data-a]');if(!l)return;const a=ARW[l.dataset.a];if(!a)return;
  const i=S.arrows.findIndex(x=>x.from===a.from&&x.to===a.to);if(i>=0)S.arrows.splice(i,1);else S.arrows.push(a);l.classList.toggle('on',i<0);drawArrows()});

function approach(){
  const t=S.oppTags.slice(-3).flat(),n=x=>t.filter(y=>y.n===x).length,atk=t.filter(y=>y.cat==='attack').length,def=t.filter(y=>y.cat==='defense').length;
  if(atk>=3)return 'Playing aggressively: their recent moves create threats. Expect more forcing moves.';
  if(def>=2)return 'On the back foot: their recent moves have been about defending.';
  if(n('Development')+n('Center control')+n('Castling')>=2)return 'Following opening principles: developing pieces and fighting for the center.';
  if(n('Space')>=2)return 'Pushing pawns to gain space. Watch for loosened squares behind them.';
  return 'Maneuvering quietly and improving piece placement.';
}
function renderTheirs(){
  const c=$('theirs'),N=S.N||{thr:[]};
  if(!S.their){c.innerHTML=hd(1,'Their move')+'<p class="sub">'+(S.me==='w'?'You move first. Their moves and plans will be broken down here.':'Waiting for their first move.')+'</p>';return}
  const t=S.their;
  let h=hd(1,'Their move',t.pill?' <span class="gr '+t.pill[0]+'">'+t.pill[1]+'</span>':'')+'<h3>'+esc(t.san)+'</h3><p><b>Why:</b> '+esc(t.why)+'</p>';
  if(t.note)h+='<p class="note">'+t.note+'</p>';
  h+='<p><b>Their approach:</b> '+esc(approach())+'</p>';
  h+='<h4 class="red">What they are planning</h4><ul class="red">';
  if(N.thr.length)h+=N.thr.map(x=>tapLi(esc(x.t),x.a,'',x.a?'(arrow)':'')).join('');
  else h+='<li class="none">No direct threat to your pieces right now.</li>';
  if(t.likely)h+='<li>Longer term they want '+esc(t.likely)+' if you allow it.</li>';
  h+='</ul>'+chips(t.tags);
  c.innerHTML=h;
}
function candLabel(i,d){return i===0?'Best':d<=30?'Also good':d<=90?'Playable':'Weaker'}
function renderOptions(){
  const N=S.N,fen=S.game.fen(),U=S.U;
  const focus=N.thr.length?'Defend first, then improve.':N.opp.length?'You have attacking chances.':'No tactics either way. Improve your position.';
  let h=hd(2,'Your options')+'<h3>'+esc(focus)+'</h3>';
  if(N.thr.length)h+='<p>'+esc(N.thr.length===1?'One threat needs an answer (see section 1). Every good option below deals with it.':N.thr.length+' threats need answers (see section 1).')+'</p>';
  h+='<h4 class="grn">Opportunities</h4><ul class="grn">'+(N.opp.length?N.opp.map(x=>tapLi(esc(x.t),S.reveal?x.a:null)).join(''):'<li class="none">Nothing to grab or attack yet. Follow the game plan.</li>')+'</ul>';
  S.cands=[];
  if(U.length){
    const best=scoreOf(U[0]);
    h+='<h4>Candidate moves</h4>';
    if(!S.reveal)h+='<p class="sub">Hidden while answers are off. Find the best move yourself, then tap Show answers.</p>';
    else h+='<ul class="cands">'+U.slice(0,3).map((l,i)=>{const m=mvFromUci(fen,l.uci);if(!m)return '';const ex=explainMove(fen,m,l.pv,S.me,scoreOf(l)>-200),d=best-scoreOf(l);
      return tapLi('<b>'+esc(m.san)+'</b> <span class="ev">'+esc(fmtEval(l))+'</span> <span class="tagl l'+Math.min(i,2)+'">'+candLabel(i,d)+'</span><br>'+esc(ex.lines[0]||''),{from:m.from,to:m.to,c:'b'})}).join('')+'</ul>';
  }
  $('opts').innerHTML=h;
}
function renderBest(){
  const fen=S.game.fen(),b=S.U[0];let h=hd(3,'Your best move now');
  if(!b){$('best').innerHTML=h+'<p class="sub">Analyzing…</p>';return}
  if(!S.reveal){$('best').innerHTML=h+'<p class="sub">Answers are hidden. Make your move, and you will see how it compares.</p>';return}
  const m=mvFromUci(fen,b.uci),ex=explainMove(fen,m,b.pv,S.me,scoreOf(b)>-200),pl=planFor(fen,S.me);
  h+='<h3>'+esc(m.san)+' <span class="ev">'+esc(fmtEval(b))+'</span></h3><p>'+esc(ex.lines.slice(0,3).join(' '))+'</p>';
  const cur=pl.tiers[pl.cur],fit=cur&&cur.items.find(i=>i.st!=='done'&&ex.tags.some(t=>(t.n==='Development'&&/Develop/.test(i.t))||(t.n==='Castling'&&/Castle|king/.test(i.t))||(t.n==='Center control'&&/center/.test(i.t))||(t.n==='Open file'&&/rook/i.test(i.t))||(t.n==='Defending'&&/loose|Protect/.test(i.t))||(t.n==='Passed pawn'&&/pass/i.test(i.t))||(t.n==='King activity'&&/king/i.test(i.t))));
  if(fit)h+='<p class="fit">Also moves your game plan forward: '+esc(fit.t.replace(/\.$/,'').toLowerCase())+'.</p>';
  h+='<p class="sub">Expected line: '+esc(pvSan(fen,b.pv,6))+'</p>'+chips(ex.tags);
  $('best').innerHTML=h;
  S.arrows=S.arrows.filter(a=>a.c!=='b');S.arrows.push({from:m.from,to:m.to,c:'b'});
}
function renderPlan(){
  const fen=S.game.fen(),pl=planFor(fen,S.me),full=+fen.split(' ')[5],pi=phaseInfo(parseFen(fen).B,full);
  if(S.phase&&S.phase!==pl.ph)S.shift={from:S.phase,to:pl.ph,move:full};
  if(S.phase!==pl.ph)S.phaseLog.push({ph:pl.ph,move:full});
  S.phase=pl.ph;
  const order=['open','mid','end'],ci=order.indexOf(pl.ph);
  let h=hd(4,'Game plan')+'<div class="phases">'+order.map((p,i)=>{const lg=S.phaseLog.find(x=>x.ph===p);return '<span class="'+(i===ci?'on':lg?'past':'')+'">'+PH_NAME[p]+(lg&&lg.move>1?' · '+lg.move:'')+'</span>'}).join('')+'</div>';
  if(S.shift&&S.shift.move>=full-1&&PH_SHIFT[S.shift.from+'>'+S.shift.to])h+='<div class="shift"><b>Phase change: '+PH_NAME[S.shift.to]+'.</b> '+esc(pi.why+' '+PH_SHIFT[S.shift.from+'>'+S.shift.to])+'</div>';
  const tot=pl.tiers.reduce((a,t)=>a+t.items.length,0),dn=pl.tiers.reduce((a,t)=>a+t.items.filter(i=>i.st==='done').length,0);
  h+='<div class="prog"><i style="width:'+(tot?dn/tot*100:0)+'%"></i></div><p class="sub">'+dn+' of '+tot+' '+PH_NAME[pl.ph].toLowerCase()+' milestones</p>';
  pl.tiers.forEach((t,i)=>{
    const st=i<pl.cur?'done':i===pl.cur?'cur':'next';
    h+='<div class="tier '+st+'"><div class="tn"><span>'+(i+1)+'</span>'+esc(t.name)+(st==='done'?' <em>Complete</em>':st==='next'?' <em>Unlocks next</em>':'')+'</div>';
    if(st!=='next')h+='<ul>'+t.items.map(x=>'<li class="'+x.st+'">'+esc(x.t)+'</li>').join('')+'</ul>';
    h+='</div>';
  });
  if(pl.cur>=pl.tiers.length){const nx=order[ci+1];h+='<div class="shift"><b>All '+PH_NAME[pl.ph].toLowerCase()+' milestones done.</b> '+(nx?'Start thinking like a '+PH_NAME[nx].toLowerCase()+' player: '+(nx==='mid'?'find targets, open files and improve your worst piece.':'trade toward a winning ending and activate your king.'):'Convert: keep pushing until promotion or mate.')+'</div>'}
  pl.warns.forEach(w=>{h+='<p class="warn">'+esc(w)+'</p>'});
  $('plan').innerHTML=h;
}
function showTurn(){
  if(S.U.length)S.evl=scoreOf(S.U[0]);
  const fen=S.game.fen(),B=parseFen(fen).B;
  S.N=nowItems(fen,S.me,S.U,S.T,S.swing);
  S.hang=Object.keys(B).filter(s=>B[s].c===S.me&&enPrise(B,s));
  S.arrows=S.arrows.filter(a=>a.c==='o');S.N.thr.forEach(t=>{if(t.a)S.arrows.push(t.a)});
  ['opts','best'].forEach(id=>$(id).classList.remove('dim'));
  renderTheirs();renderOptions();renderBest();renderPlan();
  document.querySelectorAll('li[data-a]').forEach(l=>{const a=ARW[l.dataset.a];if(a&&S.arrows.some(x=>x.from===a.from&&x.to===a.to&&x.c===a.c))l.classList.add('on')});
  setSt('meSt','Your move','mine');updBtns();render();
}
function updBtns(){$('reveal').textContent=S.reveal?'Hide answers':'Show answers';$('undo').disabled=S.busy||!S.hist.some(m=>m.color===S.me)}
$('reveal').addEventListener('click',()=>{S.reveal=!S.reveal;try{localStorage.setItem('cc-reveal',S.reveal?'1':'0')}catch(e){}updBtns();if(myTurn()&&S.N){S.arrows=S.arrows.filter(a=>a.c!=='b'&&a.c!=='g');renderOptions();renderBest();render()}});

/* ---------- game flow ---------- */
function userMove(m){
  const fen0=S.game.fen(),Ub=S.U,full=+fen0.split(' ')[5],sans=S.hist.map(x=>x.san),rev=S.reveal;
  S.game.move({from:m.from,to:m.to,promotion:m.promotion});SND.init();setPeek(false);
  if(m.captured)S.battleP=battle({t:m.piece,c:m.color},{t:m.captured,c:other(m.color)});
  S.hist.push({san:m.san,color:m.color,num:full});S.last={from:m.from,to:m.to};S.opMove=null;S.anim=null;
  S.sel=null;S.legal=[];S.arrows=[];S.hang=[];
  render();oppTurn({fen0,m,Ub,sans,rev});
}
function gradeUser(ctx,A){
  const {fen0,m,Ub}=ctx,u=uciOf(m),entry=S.hist[S.hist.length-1];
  if(!Ub.length)return;
  const best=Ub[0],inList=Ub.find(l=>l.uci===u);
  let us=inList?scoreOf(inList):(A.length?-scoreOf(A[0]):0);if(S.game.in_checkmate())us=10000;
  const loss=u===best.uci?0:Math.max(0,(wp(scoreOf(best))-wp(us))*100);
  let g=u===best.uci?'best':gradeOf(loss);if(loss<=4&&ctx.sans.length<12&&isBook(ctx.sans,m.san))g='book';
  entry.grade=g;S.losses.push({loss,san:m.san,num:entry.num});
  const pv=inList?inList.pv:[u].concat(A[0]?A[0].pv:[]),ex=explainMove(fen0,m,pv,S.me,loss<=5&&us>-200);
  let h='<div class="lh"><span class="lbl">Your last move</span><b>'+esc(m.san)+'</b><span class="gr g-'+g+'">'+GLAB[g]+'</span></div><p>'+esc(ex.lines[0]||'')+'</p>';
  let tags=ex.tags;
  if(g!=='best'&&g!=='book'&&loss>2){
    const bm=mvFromUci(fen0,best.uci),bx=explainMove(fen0,bm,best.pv,S.me,scoreOf(best)>-200);
    h+='<p><b>Better was '+esc(bm.san)+':</b> '+esc((bx.lines[0]||'').replace(/^./,c=>c.toLowerCase()))+'</p>';tags=merge(tags,bx.tags);
    if(loss>10&&A.length){const fen1=ctxFen(fen0,m),rm=mvFromUci(fen1,A[0].uci);
      if(rm){const rx=explainMove(fen1,rm,A[0].pv,S.me);h+='<p><b>The problem:</b> they can answer '+esc(rm.san)+'. '+esc(rx.lines[0]||'')+'</p>';tags=merge(tags,rx.tags)}}
  }
  if(ex.leaves.length&&loss>5)h+='<p><b>Watch out:</b> this leaves '+esc(ex.leaves.slice(0,2).join(' and '))+' exposed.</p>';
  $('last').innerHTML=h+chips(tags);$('last').classList.remove('hide');
}
function ctxFen(fen0,m){const c=new Chess(fen0);c.move({from:m.from,to:m.to,promotion:m.promotion});return c.fen()}
async function threatOf(fen,U){
  if(new Chess(fen).in_check())return null;
  const nf=nullFen(fen);if(!new Chess(nf).moves().length)return null;
  const L=await Eng.analyze(nf,1,9,700);if(!L.length)return null;
  const cur=U&&U.length?-scoreOf(U[0]):0;return {fen:nf,line:L[0],gain:scoreOf(L[0])-cur};
}
function thinking(){
  setSt('oppSt','Thinking…','think');setSt('meSt','Waiting');
  $('theirs').classList.remove('fresh');
  $('theirs').innerHTML=hd(1,'Their move')+'<h3>Thinking…</h3><p class="sub">While you wait: what would you play in their position? What does your last move allow?</p>';
  ['opts','best'].forEach(id=>$(id).classList.add('dim'));
}
async function oppTurn(ctx){
  const gen=++S.gen,t0=Date.now();S.busy=true;updBtns();thinking();
  const fen=S.game.fen();
  if(S.game.game_over()){if(ctx)gradeUser(ctx,[]);if(S.battleP){await S.battleP;S.battleP=null}S.busy=false;return finish()}
  const A=await Eng.analyze(fen,4,10,1500);if(gen!==S.gen)return;
  if(ctx)gradeUser(ctx,A);
  if(A.length&&S.elo>=1000&&S.hist.length>30&&scoreOf(A[0])<=-900){S.bad++;if(S.bad>=2){S.busy=false;return finish('resign')}}else S.bad=0;
  const sans=S.hist.map(x=>x.san);let uci=null,fromBook=false;
  const bk=S.hist.length<10?pickBook(sans,S.elo):null;
  if(bk){const t=new Chess(fen),bm=t.move(bk);if(bm){uci=uciOf(bm);fromBook=true}}
  if(!uci){const C=S.elo>=1800?A:await Eng.analyze(fen,6,depthFor(S.elo),600);if(gen!==S.gen)return;uci=pickMove(C.length?C:A,S.elo,fen)}
  const tmp=new Chess(fen),mv=tmp.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]||'q'}),fen2=tmp.fen();
  let U=[],T=null;
  if(!tmp.game_over()){U=await Eng.analyze(fen2,3,11,2000);if(gen!==S.gen)return;T=await threatOf(fen2,U);if(gen!==S.gen)return}
  const easy=mv.captured&&S.last&&mv.to===S.last.to;
  let think=fromBook?350+Math.random()*700:easy?500+Math.random()*700:(900+Math.random()*1800+(new Chess(fen).moves().length>35?500:0)+(S.elo>=1800?600:0));
  await sleep(Math.max(0,think-(Date.now()-t0)));if(gen!==S.gen)return;
  const full=+fen.split(' ')[5];
  if(S.battleP){await S.battleP;S.battleP=null;if(gen!==S.gen)return}
  if(mv.captured){await battle({t:mv.piece,c:mv.color},{t:mv.captured,c:other(mv.color)});if(gen!==S.gen)return}
  S.game.move(mv.san);S.hist.push({san:mv.san,color:mv.color,num:full});
  S.opMove={from:mv.from,to:mv.to};S.anim={from:mv.from,to:mv.to};S.arrows=[{from:mv.from,to:mv.to,c:'o'}];
  S.swing=(A.length&&U.length)?scoreOf(A[0])+scoreOf(U[0]):0;
  const la=A.find(l=>l.uci===uci),ex=explainMove(fen,mv,la?la.pv:[uci],S.me,S.swing<100&&!!la&&scoreOf(la)>-200);
  S.oppTags.push(ex.tags);
  const ph=phaseInfo(parseFen(fen2).B,full).ph,on=openingName(S.hist.map(x=>x.san));
  let pill=null,note='';
  if(fromBook){pill=['g-book','Book move'];note='A standard opening move players at this level know'+(on?' ('+esc(on)+')':'')+'.'}
  else if(S.swing>=150){pill=['g-mistake','Mistake'];note='<b>They slipped.</b> '+(S.elo<1400?'Typical at this level: they missed something.':'Even strong players slip.')+' Your options below show how to punish it.'}
  else if(la&&scoreOf(A[0])-scoreOf(la)<=30){pill=['g-best','Strong move']}
  let likely=null;
  if(!fromBook&&la&&la.pv.length>=3&&S.swing<150){const ps=pvSan(fen,la.pv.slice(0,3),3).split(' ').filter(x=>!/^\d/.test(x));if(ps[2])likely=ps[2]}
  S.their={san:mv.san,why:ex.lines.slice(0,3).join(' '),note,pill,likely,tags:ex.tags,ph};
  $('theirs').classList.add('fresh');
  setSt('oppSt','Played '+mv.san,'moved');toast('Opponent played '+mv.san);
  S.U=U;S.T=T;S.busy=false;
  if(S.game.game_over()){S.N={thr:[],opp:[]};renderTheirs();render();return finish()}
  showTurn();
}
async function prepUser(){
  const gen=++S.gen;S.busy=true;updBtns();
  $('opts').innerHTML=hd(2,'Your options')+'<h3>Reading the position…</h3>';$('best').innerHTML=hd(3,'Your best move now')+'<p class="sub">Analyzing…</p>';
  const fen=S.game.fen(),U=await Eng.analyze(fen,3,11,2000);if(gen!==S.gen)return;const T=await threatOf(fen,U);if(gen!==S.gen)return;
  S.U=U;S.T=T;S.busy=false;showTurn();
}
function finish(kind){
  S.over=true;S.busy=false;const g=S.game;let res;
  if(kind==='resign')res='Your opponent resigned. You win!';
  else if(g.in_checkmate())res=g.turn()===S.me?'Checkmate. Your opponent wins this one.':'Checkmate. You win!';
  else if(g.in_stalemate())res='Stalemate. The game is a draw.';
  else if(g.in_threefold_repetition())res='Draw by repetition.';
  else if(g.insufficient_material())res='Draw: not enough material to checkmate.';
  else res='Draw.';
  const L=S.losses,acc=L.length?Math.round(L.reduce((a,x)=>a+accOf(x.loss),0)/L.length):0,cnt={};S.hist.forEach(m=>{if(m.grade)cnt[m.grade]=(cnt[m.grade]||0)+1});
  const worst=L.slice().sort((a,b)=>b.loss-a.loss)[0];
  let h=hd(2,'Game over')+'<h3>'+esc(res)+'</h3><p>Accuracy <b>'+acc+'%</b> · '+Object.keys(GLAB).filter(k=>cnt[k]).map(k=>cnt[k]+' '+GLAB[k].toLowerCase()).join(', ')+'</p>';
  if(worst&&worst.loss>10)h+='<p>Turning point: move '+worst.num+', '+esc(worst.san)+'. Ask what you missed there: a threat, a loose piece, or a forcing move.</p>';
  h+='<p class="sub">'+(acc>=85?'Strong game. Try a higher rating next.':'Keep this rating and check threats before every move.')+'</p><button id="again">Play again</button>';
  $('opts').innerHTML=h;$('opts').classList.remove('dim');$('best').innerHTML='';$('best').classList.add('hide');$('again').onclick=()=>$('setup').classList.remove('off');
  if(g.in_checkmate()){const lm=g.history({verbose:true}).slice(-1)[0];mateScene(lm.color===S.me,{t:lm.piece,c:lm.color},lm.san).then(again=>{if(again)$('setup').classList.remove('off')})}
  setSt('meSt','Game over');setSt('oppSt','Game over');S.arrows=S.arrows.filter(a=>a.c==='o');render();updBtns();
  setPeek(true);/* always show the game summary, even with the coach off */
}
$('undo').addEventListener('click',()=>{
  if(S.busy||!S.hist.some(m=>m.color===S.me))return;S.gen++;
  do{if(!S.game.undo())break;const x=S.hist.pop();if(x&&x.grade)S.losses.pop();if(x&&x.color!==S.me)S.oppTags.pop()}while(S.hist.length&&(S.game.turn()!==S.me||S.hist[S.hist.length-1].color===S.me));
  S.over=false;const h=S.game.history({verbose:true}).slice(-1)[0];S.last=null;S.opMove=h?{from:h.from,to:h.to}:null;S.arrows=[];S.sel=null;S.legal=[];S.swing=0;S.their=null;
  $('best').classList.remove('hide');$('last').classList.add('hide');render();renderTheirs();prepUser();
});
$('flip').addEventListener('click',()=>{S.flip=!S.flip;render()});
function fxBtns(){$('fxb').textContent='Battles: '+['off','PG-13','R'][FX.lvl];$('fxb').setAttribute('aria-pressed',FX.on);$('snd').textContent='Sound '+(FX.snd?'on':'off');$('snd').setAttribute('aria-pressed',FX.snd)}
$('fxb').addEventListener('click',()=>{FX.lvl=(FX.lvl+2)%3;FX.on=FX.lvl>0;try{localStorage.setItem('cc-battle',String(FX.lvl))}catch(e){}fxBtns()});
$('snd').addEventListener('click',()=>{FX.snd=!FX.snd;SND.init();try{localStorage.setItem('cc-sound',FX.snd?'1':'0')}catch(e){}fxBtns()});
fxBtns();
$('newg').addEventListener('click',()=>{S.gen++;S.busy=false;$('setup').classList.remove('off')});
/* coach visibility: on shows the coach all the time; off hides it (cards, last move review, hint arrows,
   hanging-piece rings) until the player asks for help with the current move. CSS does the hiding. */
function coachUI(){document.body.classList.toggle('nocoach',!S.coach);document.body.classList.toggle('peek',S.peek);
  $('coachb').textContent='Coach: '+(S.coach?'on':'off');$('coachb').setAttribute('aria-pressed',S.coach);
  $('peek').textContent=S.peek?'Hide help':'Help with this move';$('peek').setAttribute('aria-pressed',S.peek);
  [...$('coachSeg').children].forEach(b=>b.setAttribute('aria-pressed',(b.dataset.v==='1')===S.coach))}
function setPeek(v){if(S.peek===v)return;S.peek=v;coachUI()}
function setCoach(v){S.coach=v;S.peek=false;try{localStorage.setItem('cc-coach',v?'1':'0')}catch(e){}coachUI()}
$('coachb').addEventListener('click',()=>setCoach(!S.coach));
$('coachSeg').addEventListener('click',e=>{const b=e.target.closest('button');if(b)setCoach(b.dataset.v==='1')});
$('peek').addEventListener('click',()=>{setPeek(!S.peek);if(S.peek&&matchMedia('(max-width:939px)').matches)$('theirs').scrollIntoView({behavior:'smooth',block:'start'})});
coachUI();

/* ---------- setup ---------- */
const PRE=[[600,'Beginner'],[1000,'Casual'],[1400,'Club'],[1800,'Strong'],[2200,'Expert']];
$('pre').innerHTML=PRE.map(p=>'<button data-e="'+p[0]+'">'+p[0]+'</button>').join('');
let side='w';
function setElo(e){S.elo=e;$('eloR').value=e;$('eloV').textContent=e;const l=lvl(e);$('eloL').textContent=l[1];$('eloDesc').textContent=l[2];[...$('pre').children].forEach(b=>b.setAttribute('aria-pressed',+b.dataset.e===e))}
$('eloR').addEventListener('input',e=>setElo(+e.target.value));
$('pre').addEventListener('click',e=>{const b=e.target.closest('button');if(b)setElo(+b.dataset.e)});
$('side').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;side=b.dataset.v;[...$('side').children].forEach(x=>x.setAttribute('aria-pressed',x===b))});
$('go').addEventListener('click',async()=>{
  SND.init();
  try{localStorage.setItem('cc-elo',S.elo)}catch(e){}
  $('setup').classList.add('off');setPeek(false);
  S.me=side==='r'?(Math.random()<.5?'w':'b'):side;S.flip=S.me==='b';
  Object.assign(S,{game:new Chess(),hist:[],losses:[],U:[],T:null,over:false,last:null,opMove:null,arrows:[],hang:[],sel:null,legal:[],evl:null,bad:0,phase:null,phaseLog:[],shift:null,swing:0,their:null,oppTags:[],N:null});S.gen++;
  const oc=other(S.me);$('oppIcon').setAttribute('class','pc '+oc);$('oppIcon').parentElement.style.background=oc==='w'?'#fff':'#232c38';
  $('meIcon').setAttribute('class','pc '+S.me);$('meIcon').parentElement.style.background=S.me==='w'?'#fff':'#232c38';
  $('oppName').textContent='Opponent · '+S.elo;$('oppLvl').textContent=lvl(S.elo)[1];
  $('last').classList.add('hide');$('best').classList.remove('hide');
  render();renderTheirs();renderPlan();updBtns();
  $('opts').innerHTML=hd(2,'Your options')+'<h3>Starting engine…</h3><p class="sub">The first load can take a few seconds.</p>';$('best').innerHTML=hd(3,'Your best move now');
  await Eng.ready;
  if(S.me==='w')prepUser();else oppTurn(null);
});
setElo(S.elo);
S.game=new Chess();render();renderTheirs();renderPlan();updBtns();
Eng.init();
if(location.hash==='#debug')window.__cc=S;
}
