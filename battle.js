/* Battle mode: synthesized sound, particles, capture fights, finishers and the checkmate finale.
   Loaded before app.js. Uses globals from coach.js (other). Exposes window.Battle for app.js. */
{
const pcSvg=(c,t)=>'<svg class="pc '+c+'" viewBox="0 0 100 100"><use href="#'+t+'"/></svg>';
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const FX={on:!RM,snd:true,lvl:RM?0:2};
try{const v=localStorage.getItem('cc-battle');if(v==='0'||v==='1'||v==='2')FX.lvl=+v;FX.on=FX.lvl>0;if(localStorage.getItem('cc-sound')==='0')FX.snd=false}catch(e){}
const div=(c,h)=>{const d=document.createElement('div');d.className=c;if(h)d.innerHTML=h;return d};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const SHARD={w:['#ffffff','#e6e9ee','#c3cad4','#a4acb8'],b:['#0d0f12','#2b2f35','#4c535d','#5d6672']};

/* sound: synthesized, no files */
const SND={ctx:null,
  init(){try{if(!this.ctx)this.ctx=new (window.AudioContext||window.webkitAudioContext)();if(this.ctx.state==='suspended')this.ctx.resume()}catch(e){}},
  ok(){return FX.snd&&this.ctx},
  noise(d,f0,f1,type,vol,q){if(!this.ok())return;const c=this.ctx,t=c.currentTime,b=c.createBuffer(1,c.sampleRate*d,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
    const s=c.createBufferSource();s.buffer=b;const f=c.createBiquadFilter();f.type=type;f.Q.value=q||1;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(f1,t+d);
    const g=c.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(f).connect(g).connect(c.destination);s.start(t)},
  tone(f0,f1,d,type,vol,delay){if(!this.ok())return;const c=this.ctx,t=c.currentTime+(delay||0),o=c.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+d);
    const g=c.createGain();g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(c.destination);o.start(t);o.stop(t+d+.05)},
  whoosh(){this.noise(.35,300,2400,'bandpass',.35,2)},
  hit(){this.noise(.16,2500,300,'lowpass',.5);this.tone(170,40,.25,'sine',.8)},
  zap(){this.tone(1400,180,.35,'sawtooth',.12);this.tone(900,120,.35,'square',.06)},
  boom(){this.noise(.7,900,60,'lowpass',.8);this.tone(95,28,.6,'sine',1)},
  clang(){this.tone(1250,1180,.5,'triangle',.18);this.tone(1870,1800,.4,'sine',.1);this.noise(.08,6000,3000,'highpass',.3)},
  shatter(){for(let i=0;i<5;i++)setTimeout(()=>this.noise(.12,5000+Math.random()*3000,1500,'highpass',.25),i*45)},
  fanfare(){[523,659,784,1047].forEach((f,i)=>this.tone(f,f,.22,'triangle',.22,i*.13));[523,659,784,1047].forEach(f=>this.tone(f,f*1.002,1.1,'triangle',.12,.6))},
  doom(){[392,349,311,262].forEach((f,i)=>this.tone(f,f*.98,.5,'sawtooth',.08,i*.32))}
};

/* particles on any canvas */
function particles(cv){
  const P={cv,ctx:cv.getContext('2d'),parts:[],run:false,
    size(){const r=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);cv.width=r.width*d;cv.height=r.height*d;this.ctx.setTransform(d,0,0,d,0,0);this.W=r.width;this.H=r.height},
    add(p){this.parts.push(p);if(!this.run){this.run=true;requestAnimationFrame(t=>this.loop(t))}},
    loop(){const c=this.ctx;c.clearRect(0,0,this.W,this.H);
      this.parts=this.parts.filter(p=>(p.life-=1)>0);
      if(this.D)for(const p of this.parts)if(p.k==='blood'&&p.vy>0&&p.y>(p.fl||(p.fl=this.H*(.86+Math.random()*.07)))){const d=this.D;d.fillStyle=p.col;d.beginPath();d.ellipse(p.x,p.fl,p.s*(1.6+Math.random()*2),p.s*.5,0,0,7);d.fill();p.life=0}
      for(const p of this.parts){p.vy+=p.g;p.vx*=p.drag||.99;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr||0;const a=Math.min(1,p.life/(p.fade||25));c.save();c.globalAlpha=a;c.translate(p.x,p.y);c.rotate(p.r);c.fillStyle=p.col;
        if(p.k==='shard'){c.beginPath();c.moveTo(-p.s,-p.s*.6);c.lineTo(p.s,-p.s*.2);c.lineTo(-p.s*.2,p.s);c.closePath();c.fill()}
        else if(p.k==='conf'){c.fillRect(-p.s,-p.s*.4,p.s*2,p.s*.8)}
        else if(p.k==='blood'){c.beginPath();c.ellipse(0,0,p.s,p.s*1.35,Math.atan2(p.vy,p.vx)+1.57,0,7);c.fill()}
        else if(p.k==='smoke'){p.s*=1.02;c.globalAlpha=a*.35;c.beginPath();c.arc(0,0,p.s,0,7);c.fill()}
        else{c.globalCompositeOperation='lighter';c.beginPath();c.arc(0,0,p.s,0,7);c.fill()}
        c.restore()}
      if(this.parts.length)requestAnimationFrame(t=>this.loop(t));else{this.run=false;c.clearRect(0,0,this.W,this.H)}},
    burst(x,y,n,cols,o){o=o||{};for(let i=0;i<n;i++){const a=(o.a0!=null?o.a0+(Math.random()-.5)*(o.spread||Math.PI*2):Math.random()*Math.PI*2),v=(o.v||5)*(.4+Math.random());
      this.add({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-(o.up||0),g:o.g!=null?o.g:.25,life:(o.life||50)*(.6+Math.random()*.6),fade:o.fade,s:(o.s||4)*(.5+Math.random()),col:cols[i%cols.length],k:o.k||'spark',r:Math.random()*6,vr:(Math.random()-.5)*.4,drag:o.drag})}}};
  P.size();return P;
}

/* stage + fighters */
function makeStage(host,big){
  const st=div('stage'+(big?' big':'')+(FX.lvl===2?' sp':''),'<div class="st-bg"></div><div class="st-floor"></div><canvas class="decal"></canvas><canvas class="fxc"></canvas><div class="st-cap"></div>');
  host.appendChild(st);const P=particles(st.querySelector('canvas.fxc')),dc=st.querySelector('canvas.decal'),dr=dc.getBoundingClientRect(),dd=Math.min(2,devicePixelRatio||1);dc.width=dr.width*dd;dc.height=dr.height*dd;const D=dc.getContext('2d');D.setTransform(dd,0,0,dd,0,0);P.D=D;
  return {el:st,P,D,cap:st.querySelector('.st-cap'),W:()=>st.clientWidth,H:()=>st.clientHeight};
}
function fighter(S2,t,c,side){
  const f=div('ft '+side,'<div class="fi">'+pcSvg(c,t)+'</div>');if(t==='n'&&side==='L')f.querySelector('.fi').style.transform='scaleX(-1)';
  f.dataset.t=t;S2.el.appendChild(f);return f;
}
function center(S2,f){const a=S2.el.getBoundingClientRect(),b=f.getBoundingClientRect();return [b.left-a.left+b.width/2,b.top-a.top+b.height*.55]}
const an=(el,kf,o)=>{o=Object.assign({duration:500,easing:'cubic-bezier(.3,.7,.2,1)',fill:'forwards'},o);if(FX.lvl===2&&el.closest&&el.closest('.stage')&&!/steps/.test(o.easing))o.easing='steps('+Math.max(3,Math.round(o.duration/65))+',end)';return el.animate(kf,o).finished.catch(()=>{})};
function caption(S2,txt){S2.cap.textContent=txt;an(S2.cap,[{opacity:0,transform:'scale(2.4) skew(-8deg)'},{opacity:1,transform:'scale(1) skew(-8deg)'}],{duration:380,easing:'cubic-bezier(.2,1.6,.4,1)'})}
function shake(el,amp){return an(el,[0,1,2,3,4,5,6].map(i=>({transform:'translate('+(i===6?0:(Math.random()-.5)*amp)+'px,'+(i===6?0:(Math.random()-.5)*amp)+'px)'})),{duration:380,easing:'linear',fill:'none'})}

async function attack(S2,fa,fv,t,big){
  const W=S2.W(),dist=fv.getBoundingClientRect().left-fa.getBoundingClientRect().left,[vx,vy]=center(S2,fv),[ax,ay]=center(S2,fa),k=big?1.3:1;
  const tr=(x,y,r,s)=>'translate('+x+'px,'+y+'%) rotate('+(r||0)+'deg) scale('+(s||1)+')';
  if(t==='p'){SND.whoosh();
    await an(fa,[{transform:tr(0,0)},{transform:tr(dist*.15,-22)},{transform:tr(dist*.3,0)},{transform:tr(dist*.45,-22)},{transform:tr(dist*.58,0,-14)},{transform:tr(dist*.74,-4,18)}],{duration:1000,easing:'ease-in-out'});
  }else if(t==='n'){
    await an(fa,[{transform:tr(0,0)},{transform:tr(-W*.03,-6,-24)}],{duration:350});SND.whoosh();
    await an(fa,[{transform:tr(-W*.03,-6,-24)},{transform:tr(dist*.4,-75,8)},{transform:tr(dist*.72,0,0)}],{duration:620,easing:'cubic-bezier(.4,0,.6,1)'});
    S2.P.burst(vx-W*.12,vy+W*.12,24,['#cbbf9e','#a8987a'],{k:'smoke',s:10*k,v:3,g:-.02,life:60});
  }else if(t==='b'){
    fa.querySelector('.fi').style.filter='drop-shadow(0 0 18px #b57bff)';
    await an(fa,[{transform:tr(0,0)},{transform:tr(0,-18)}],{duration:450});
    const b=div('bolt');b.style.left=ax+'px';b.style.top=(ay-W*.1)+'px';b.style.width=Math.hypot(vx-ax,vy-ay+W*.1)+'px';b.style.transform='rotate('+Math.atan2(vy-ay+W*.1,vx-ax)+'rad)';S2.el.appendChild(b);SND.zap();
    for(let i=0;i<14;i++)S2.P.burst(ax+(vx-ax)*i/14,ay-W*.1+(vy-ay+W*.1)*i/14,2,['#d9b8ff','#ffffff'],{v:1.5,g:0,life:25});
    await an(b,[{opacity:0,transform:b.style.transform+' scaleX(0)'},{opacity:1,transform:b.style.transform+' scaleX(1)'}],{duration:260,easing:'ease-out'});
    an(b,[{opacity:1},{opacity:0}],{duration:300,delay:150});
  }else if(t==='r'){
    await an(fa,[{transform:tr(0,0)},{transform:tr(-W*.04,0,-6)}],{duration:300});SND.boom();
    an(fa,[{transform:tr(-W*.04,0,-6)},{transform:tr(0,0)}],{duration:300});
    const b=div('ball');b.style.left=ax+'px';b.style.top=(ay-W*.14)+'px';S2.el.appendChild(b);
    S2.P.burst(ax,ay-W*.14,18,['#ffcf5a','#ff7a1a','#fff'],{v:4,g:.05,life:20});
    const dx=vx-ax,dy=vy-(ay-W*.14);
    await an(b,[0,.25,.5,.75,1].map(u=>({transform:'translate('+dx*u+'px,'+(dy*u-W*.35*4*u*(1-u))+'px)'})),{duration:560,easing:'linear'});
    b.remove();S2.P.burst(vx,vy,40,['#ffcf5a','#ff7a1a','#ff3b1f','#fff'],{v:8*k,g:.1,life:40});S2.P.burst(vx,vy,16,['#555','#777'],{k:'smoke',s:14*k,v:2,g:-.03,life:70});
  }else if(t==='q'){
    fa.querySelector('.fi').style.filter='drop-shadow(0 0 22px #ffd84a)';SND.whoosh();
    await an(fa,[{transform:tr(0,0)},{transform:tr(0,-20,360,1.12)}],{duration:700,easing:'cubic-bezier(.5,0,.3,1)'});
    const orbs=[];for(let i=0;i<5;i++){const o=div('orb'),a=i/5*Math.PI*2;o.style.left=(ax+Math.cos(a)*W*.12)+'px';o.style.top=(ay-W*.12+Math.sin(a)*W*.12)+'px';S2.el.appendChild(o);orbs.push(o)}
    await wait(220);SND.zap();
    await Promise.all(orbs.map((o,i)=>an(o,[{transform:'translate(0,0) scale(.6)'},{transform:'translate('+(vx-parseFloat(o.style.left))+'px,'+(vy-parseFloat(o.style.top))+'px) scale(1.2)'}],{duration:380,delay:i*70,easing:'cubic-bezier(.6,0,.9,.6)'}).then(()=>{o.remove();S2.P.burst(vx,vy,10,['#ffe27a','#fff','#ffb020'],{v:6*k,g:.05,life:30})})));
  }else{
    SND.whoosh();
    await an(fa,[{transform:tr(0,0)},{transform:tr(dist*.3,-8)},{transform:tr(dist*.55,0)}],{duration:600});
    const sw=div('sword');fa.appendChild(sw);SND.clang();
    await an(sw,[{transform:'rotate(-70deg)'},{transform:'rotate(95deg)'}],{duration:260,easing:'cubic-bezier(.6,0,.2,1)'});
    const sl=div('slash');sl.style.left=(vx-W*.12)+'px';sl.style.top=(vy-W*.12)+'px';S2.el.appendChild(sl);an(sl,[{opacity:1,transform:'rotate(-30deg) scale(.4)'},{opacity:0,transform:'rotate(10deg) scale(1.3)'}],{duration:420});
  }
}
async function defeat(S2,fv,c,big){
  const [vx,vy]=center(S2,fv),k=big?1.4:1;SND.hit();
  S2.P.burst(vx,vy,26,['#fff6c2','#ffd84a','#ffffff'],{v:7*k,g:.15,life:28});
  fv.querySelector('.fi').style.filter='brightness(3)';shake(S2.el,big?26:14);
  await an(fv,[0,1,2,3,4,5].map(i=>({transform:'translateX('+(i%2?10:-10)*(5-i)/5+'px)'})),{duration:300,fill:'none'});
  fv.querySelector('.fi').style.filter='';
  await wait(120);SND.shatter();fv.style.visibility='hidden';
  S2.P.burst(vx,vy,big?90:55,SHARD[c],{k:'shard',v:7*k,g:.32,s:7*k,life:80,up:3});
  S2.P.burst(vx,vy,12,['#9aa3ad','#c9ced4'],{k:'smoke',s:16*k,v:2,g:-.02,life:60});
}
const PN={p:'PAWN',n:'KNIGHT',b:'BISHOP',r:'ROOK',q:'QUEEN',k:'KING'};
/* faces, taunts and cartoon finishers */
const HEAD={p:32,b:35,r:27,q:47,k:30};
function face(f,t,mood){
  if(t==='n'){const br=div('brow1 '+mood);f.querySelector('.fi').appendChild(br);return}
  const e=div('eyes '+mood,'<i><b></b></i><i><b></b></i><em></em><em></em>'+(mood==='scared'?'<s></s>':''));e.style.top=HEAD[t]+'%';f.appendChild(e);
}
function setFace(f,mood){const e=f.querySelector('.eyes,.brow1');if(e)e.className=(e.classList.contains('brow1')?'brow1 ':'eyes ')+mood}
const TAUNT={p:['pawn era activated','small but i ate fr','its giving main character','no cap im built different','about to be so annoying rn'],n:['L-shaped and unbothered','horse girl summer','neigh bestie','im him. literally the horse.','hold my oat milk'],b:['diagonal and delulu','bestie said amen','this is my roman empire','slay. as in. literally.','manifesting ur downfall'],r:['castle core activated','rook said bet','respectfully? sit down','sending u to the shadow realm','its rook o clock'],q:['mother is mothering','the girlies are fighting','ate and left no crumbs','periodt.','be humble. ok not really.'],k:['royal decree: ur cooked','its giving final boss','be so fr rn','the audacity is mine now','lowkey about to end ur whole career']};
const FEAR=['bro what','this is so not slay','im literally shaking rn','no bc why me','ok but hear me out','can we vibe check first','i did not consent to this lore','pls im a cinnamon roll','this is giving trauma','not the jumpscare','delete this rn'];
const pick=a=>a[Math.floor(Math.random()*a.length)];
function bubble(S2,f,txt,right){const b=div('bub'+(right?' r':''));b.textContent=txt;const r=f.getBoundingClientRect(),s=S2.el.getBoundingClientRect();b.style.left=(r.left-s.left+r.width*(right?.05:.45))+'px';b.style.top=(r.top-s.top-8)+'px';S2.el.appendChild(b);
  an(b,[{opacity:0,transform:'translateY(-100%) scale(.4)'},{opacity:1,transform:'translateY(-100%) scale(1)'}],{duration:260,easing:'cubic-bezier(.2,1.6,.4,1)'});setTimeout(()=>an(b,[{opacity:1},{opacity:0}],{duration:250}).then(()=>b.remove()),1100)}
function word(S2,x,y,txt,col){const w=div('fxw'),SW=S2.W();x=Math.max(SW*.36,Math.min(SW*.64,x));w.textContent=txt;w.style.left=x+'px';w.style.top=y+'px';if(col)w.style.color=col;S2.el.appendChild(w);
  an(w,[{opacity:0,transform:'translate(-50%,-50%) scale(3) rotate(-18deg)'},{opacity:1,transform:'translate(-50%,-50%) scale(1) rotate(-8deg)',offset:.3},{opacity:1,transform:'translate(-50%,-60%) scale(1.05) rotate(-6deg)',offset:.8},{opacity:0,transform:'translate(-50%,-80%) scale(1.1) rotate(-6deg)'}],{duration:1100,easing:'ease-out'}).then(()=>w.remove())}
const FIN={p:['ko','launch'],n:['squash','launch'],b:['char','zapped'],r:['char','squash'],q:['shrink','zapped'],k:['slice','ko']};
const WORD={ko:'BONKED',launch:'YEET!',squash:'FLAT ERA',char:'COOKED!',zapped:'ZAPPED LOL',shrink:'SMOL!',slice:'SLAYED!'};
Object.assign(SND,{
  squish(){this.tone(260,50,.35,'sine',.6);this.noise(.25,900,200,'lowpass',.4)},
  squeak(){this.tone(900,2200,.18,'square',.08);this.tone(1800,2600,.12,'sine',.08,.15)},
  sizzle(){this.noise(1.2,6000,2500,'highpass',.12)},
  bonk(){this.tone(520,180,.12,'square',.18);this.tone(1200,700,.06,'triangle',.15)},
  whistle(){this.tone(500,2400,.7,'sine',.12)},
  thud(){this.tone(120,40,.3,'sine',.8);this.noise(.15,700,100,'lowpass',.4)}
});
async function attack2(S2,fa,fv,t,fin,big){
  const W=S2.W(),[vx,vy]=center(S2,fv);
  if(t==='r'&&fin==='squash'){const dist=fv.getBoundingClientRect().left-fa.getBoundingClientRect().left;SND.whoosh();
    await an(fa,[{transform:'translate(0,0)'},{transform:'translate(0,8%) scale(1.1,.85)'}],{duration:220});
    await an(fa,[{transform:'translate(0,8%) scale(1.1,.85)'},{transform:'translate('+dist*.5+'px,-150%) rotate(20deg)'},{transform:'translate('+dist+'px,-110%) rotate(0deg)'}],{duration:620,easing:'cubic-bezier(.3,0,.7,1)'});
    fa.dataset.dist=dist;return 'drop'}
  if(t==='b'&&fin==='char'){
    fa.querySelector('.fi').style.filter='drop-shadow(0 0 18px #b57bff)';await an(fa,[{transform:'translate(0,0)'},{transform:'translate(0,-16%)'}],{duration:420});
    const l=div('lightning');l.style.left=(vx-W*.06)+'px';l.style.height=vy+'px';S2.el.appendChild(l);SND.zap();SND.boom();
    S2.el.querySelector('.st-bg').animate([{filter:'brightness(2.6)'},{filter:'brightness(1)'}],{duration:350});
    await an(l,[{opacity:0},{opacity:1},{opacity:.3},{opacity:1},{opacity:0}],{duration:450});l.remove();return}
  return attack(S2,fa,fv,t,big);
}
async function finisher(S2,fa,fv,c,fin,big,how){
  const [vx,vy]=center(S2,fv),W=S2.W(),k=big?1.4:1,fi=fv.querySelector('.fi');
  word(S2,vx,vy-W*.16,WORD[fin]);
  if(fin==='squash'){SND.squish();shake(S2.el,big?28:16);setFace(fv,'dead');
    if(how==='drop')an(fa,[{transform:'translate('+fa.dataset.dist+'px,-110%)'},{transform:'translate('+fa.dataset.dist+'px,-14%)'}],{duration:130,easing:'ease-in'});
    S2.P.burst(vx,vy+W*.12,26,['#cbbf9e','#a8987a'],{k:'smoke',s:12*k,v:4,g:-.02,life:60});
    await an(fv,[{transform:'scale(1,1)'},{transform:'scale(1.7,.12)'}],{duration:160,easing:'ease-in'});fv.style.transformOrigin='50% 95%';
    await wait(700);if(how==='drop')an(fa,[{transform:'translate('+fa.dataset.dist+'px,-14%)'},{transform:'translate('+fa.dataset.dist*.4+'px,-50%)'},{transform:'translate(0,0)'}],{duration:600});
    await an(fv,[{opacity:1},{opacity:0}],{duration:500});return}
  if(fin==='slice'){SND.clang();setFace(fv,'shock');S2.P.burst(vx,vy,24,['#ffffff','#fff6c2'],{v:8*k,g:.1,life:24});
    const r=fv.getBoundingClientRect(),s=S2.el.getBoundingClientRect(),mk=(cp)=>{const h=div('ft half');h.style.cssText='position:absolute;width:'+r.width+'px;height:'+r.height+'px;left:'+(r.left-s.left)+'px;top:'+(r.top-s.top)+'px;clip-path:'+cp+';z-index:3';h.innerHTML='<div class="fi">'+fi.innerHTML+'</div>';S2.el.appendChild(h);return h};
    await wait(420);const top=mk('polygon(0 0,100% 0,100% 38%,0 62%)'),bot=mk('polygon(0 62%,100% 38%,100% 100%,0 100%)');fv.style.visibility='hidden';
    const ln=div('cutline');ln.style.left=(r.left-s.left)+'px';ln.style.top=(r.top-s.top+r.height*.62)+'px';ln.style.width=r.width+'px';S2.el.appendChild(ln);an(ln,[{opacity:1},{opacity:0}],{duration:600});
    await wait(250);SND.thud();
    an(top,[{transform:'translate(0,0) rotate(0)'},{transform:'translate(18%,-4%) rotate(8deg)',offset:.3},{transform:'translate(46%,40%) rotate(68deg)'}],{duration:900,easing:'cubic-bezier(.5,0,.8,.6)'});
    an(bot,[{transform:'rotate(0)'},{transform:'rotate(-5deg)'},{transform:'rotate(0)'}],{duration:500});
    await wait(1100);await Promise.all([an(top,[{opacity:1},{opacity:0}],{duration:400}),an(bot,[{opacity:1},{opacity:0}],{duration:400})]);top.remove();bot.remove();return}
  if(fin==='char'){SND.boom();SND.sizzle();shake(S2.el,big?30:18);setFace(fv,'dead');
    S2.P.burst(vx,vy,40,['#ffcf5a','#ff7a1a','#ff3b1f','#fff'],{v:8*k,g:.1,life:40});
    fi.style.transition='filter .25s';fi.style.filter='brightness(.12) sepia(1) saturate(.4)';
    const sm=setInterval(()=>S2.P.burst(vx+(Math.random()-.5)*W*.1,vy-W*.1,2,['#444','#666'],{k:'smoke',s:8*k,v:1,g:-.06,life:70}),60);
    await wait(900);clearInterval(sm);SND.shatter();
    await an(fv,[{transform:'scale(1,1)',opacity:1},{transform:'scale(1.1,.2) translateY(40%)',opacity:0}],{duration:500,easing:'ease-in'});
    S2.P.burst(vx,vy+W*.08,50,['#1a1a1a','#333','#555'],{k:'shard',v:4*k,g:.2,s:4*k,life:70,up:1});return}
  if(fin==='ko'){SND.bonk();setFace(fv,'ko');shake(S2.el,12);
    const st=div('stars','<i>★</i><i>★</i><i>★</i>');st.style.top=((HEAD[fv.dataset.t]||30)-24)+'%';fv.appendChild(st);
    await an(fv,[{transform:'rotate(0)'},{transform:'rotate(-10deg)'},{transform:'rotate(8deg)'},{transform:'rotate(-6deg)'},{transform:'rotate(4deg)'}],{duration:900,easing:'ease-in-out'});
    fv.style.transformOrigin='85% 92%';SND.thud();
    await an(fv,[{transform:'rotate(4deg)'},{transform:'rotate(92deg)'}],{duration:450,easing:'cubic-bezier(.6,0,1,.6)'});
    S2.P.burst(vx+W*.1,vy+W*.14,16,['#cbbf9e','#a8987a'],{k:'smoke',s:10*k,v:3,g:-.02,life:50});
    await wait(700);await an(fv,[{opacity:1},{opacity:0}],{duration:400});return}
  if(fin==='launch'){SND.hit();SND.whistle();setFace(fv,'shock');
    await an(fv,[{transform:'translate(0,0) rotate(0)'},{transform:'translate('+W*.5+'px,-'+W*.75+'px) rotate(900deg) scale(.4)'}],{duration:900,easing:'cubic-bezier(.2,.6,.4,1)'});
    const tw=div('twinkle');tw.textContent='✦';tw.style.left=(vx+W*.38)+'px';tw.style.top=(vy-W*.62)+'px';S2.el.appendChild(tw);SND.squeak();
    await an(tw,[{opacity:0,transform:'scale(.2) rotate(0)'},{opacity:1,transform:'scale(1.4) rotate(90deg)'},{opacity:0,transform:'scale(.2) rotate(180deg)'}],{duration:600});tw.remove();return}
  if(fin==='shrink'){setFace(fv,'shock');SND.squeak();
    await an(fv,[{transform:'scale(1)'},{transform:'scale(.16) translateY(260%)'}],{duration:650,easing:'cubic-bezier(.6,0,.4,1)'});
    bubble(S2,fv,'eep!',true);await wait(500);SND.boom();
    S2.P.burst(vx,vy+W*.12,30,['#ffffff','#e7defa','#c9b6ff'],{k:'smoke',s:9*k,v:3,g:-.03,life:50});fv.style.visibility='hidden';await wait(300);return}
  /* zapped: classic disintegration */
  setFace(fv,'shock');SND.zap();
  for(let i=0;i<4;i++){fi.style.filter=i%2?'':'invert(1) brightness(2)';await wait(90)}
  fi.style.filter='';await defeat(S2,fv,c,big);
}
/* R-rated layer: blood, pools, lens splats, gibs */
const BLOOD=['#b3001b','#8a0012','#d1102a','#6b000e'];
const R=()=>FX.lvl===2;
function bleed(S2,x,y,n,o){if(!R())return;o=o||{};S2.P.burst(x,y,n,BLOOD,Object.assign({k:'blood',v:6,g:.32,s:3.2,life:90,up:2},o))}
function spurt(S2,x,y,ms,a0){if(!R())return Promise.resolve();ms*=1.5;return new Promise(r=>{const t=setInterval(()=>bleed(S2,x,y,9,{a0:a0==null?-Math.PI/2:a0,spread:.45,v:14,s:3.4}),35);setTimeout(()=>{clearInterval(t);r()},ms)})}
function pool(S2,x,w){if(!R())return;const c=S2.D,y=S2.H()*.875;let r=0;const step=()=>{r+=w/22;c.fillStyle='#7a0010';c.beginPath();c.ellipse(x,y,r,r*.22,0,0,7);c.fill();c.fillStyle='rgba(209,16,42,.5)';c.beginPath();c.ellipse(x-r*.15,y-r*.03,r*.5,r*.08,0,0,7);c.fill();if(r<w)requestAnimationFrame(step)};step()}
function lens(S2,n){if(!R())return;for(let i=0;i<n;i++){const s=div('splat');s.style.left=(10+Math.random()*75)+'%';s.style.top=(8+Math.random()*55)+'%';s.style.setProperty('--z',(.6+Math.random()*.9).toFixed(2));s.style.setProperty('--r',Math.floor(Math.random()*360)+'deg');S2.el.appendChild(s)}}
function chunk(S2,fv,cp,dx,dy,rot,ms){const r=fv.getBoundingClientRect(),s=S2.el.getBoundingClientRect(),h=div('ft half');h.style.cssText='position:absolute;width:'+r.width+'px;height:'+r.height+'px;left:'+(r.left-s.left)+'px;top:'+(r.top-s.top)+'px;clip-path:'+cp+';z-index:4';h.innerHTML='<div class="fi">'+fv.querySelector('.fi').innerHTML+'</div>'+(R()?'<div class="wound" style="clip-path:'+cp+'"></div>':'');S2.el.appendChild(h);
  const fl=S2.H()*.875-(r.top-s.top+r.height*.9);
  an(h,[{transform:'translate(0,0) rotate(0)'},{transform:'translate('+dx*.5+'px,'+(dy)+'px) rotate('+rot*.5+'deg)',offset:.45},{transform:'translate('+dx+'px,'+fl+'px) rotate('+rot+'deg)'}],{duration:ms||900,easing:'cubic-bezier(.3,.1,.7,1)'});
  if(R()){let k=0;const t=setInterval(()=>{const b=h.getBoundingClientRect();bleed(S2,b.left-s.left+b.width/2,b.top-s.top+b.height/2,2,{v:2,up:0});if(++k>14)clearInterval(t)},50)}
  return h}
const FIN_R={p:['impale','ko'],n:['squash','behead'],b:['impale','char'],r:['explode','squash'],q:['explode','behead'],k:['behead','slice']};
const WORD_R={impale:'SKEWERED!',behead:'DECAPPED',explode:'NO CRUMBS',squash:'PANCAKED',slice:'SLAYED!',char:'COOKED!',ko:'CRACKED!'};
async function attackR(S2,fa,fv,t,fin){
  if(fin==='impale'&&(t==='p'||t==='b')){const dist=fv.getBoundingClientRect().left-fa.getBoundingClientRect().left,sp=div('spear'+(t==='b'?' gold':''));fa.appendChild(sp);
    await an(fa,[{transform:'translate(0,0)'},{transform:'translate(-6%,0) rotate(-6deg)'}],{duration:300});SND.whoosh();
    an(sp,[{transform:'scaleX(.4)'},{transform:'scaleX(1)'}],{duration:180,easing:'ease-out'});
    await an(fa,[{transform:'translate(-6%,0)'},{transform:'translate('+dist*.42+'px,0)'}],{duration:180,easing:'cubic-bezier(.6,0,1,.6)'});return 'stab'}
  if(fin==='behead'&&t==='n'){const dist=fv.getBoundingClientRect().left-fa.getBoundingClientRect().left;SND.whoosh();
    await an(fa,[{transform:'translate(0,0)'},{transform:'translate('+dist*.45+'px,-50%) rotate(-30deg)'},{transform:'translate('+dist*.62+'px,0) rotate(10deg)'}],{duration:650});return}
  return attack2(S2,fa,fv,t,fin,false);
}
async function finisherR(S2,fa,fv,c,fin,big,how){
  const [vx,vy]=center(S2,fv),W=S2.W(),k=big?1.4:1,r=fv.getBoundingClientRect(),s=S2.el.getBoundingClientRect(),top=r.top-s.top;
  word(S2,vx,vy-W*.16,WORD_R[fin]||WORD[fin],'#ffdddd');
  if(fin==='behead'){SND.clang();setFace(fv,'shock');S2.P.burst(vx,top+r.height*.4,16,['#fff'],{v:7,g:.1,life:20});
    const ln=div('cutline');ln.style.cssText+=';left:'+(r.left-s.left)+'px;top:'+(top+r.height*.42)+'px;width:'+r.width+'px;transform:rotate(-4deg)';S2.el.appendChild(ln);an(ln,[{opacity:1},{opacity:0}],{duration:500});
    await wait(200);const head=chunk(S2,fv,'polygon(0 0,100% 0,100% 40%,0 44%)',W*.18,-W*.35,540,1100);
    const e=fv.querySelector('.eyes,.brow1');if(e)e.remove();fv.style.clipPath='polygon(0 44%,100% 40%,100% 100%,0 100%)';SND.thud();
    lens(S2,3);await spurt(S2,vx,top+r.height*.43,900);
    fv.style.transformOrigin='85% 92%';SND.thud();
    await an(fv,[{transform:'rotate(0)'},{transform:'rotate(88deg)'}],{duration:500,easing:'cubic-bezier(.6,0,1,.6)'});
    pool(S2,vx+W*.08,W*.16*k);bleed(S2,vx+W*.1,vy+W*.12,14,{v:4});
    await wait(800);await Promise.all([an(fv,[{opacity:1},{opacity:0}],{duration:500}),an(head,[{opacity:1},{opacity:0}],{duration:500})]);head.remove();return}
  if(fin==='impale'){SND.hit();SND.squish();setFace(fv,'dead');lens(S2,2);
    bleed(S2,vx,vy,30,{a0:0,spread:1.2,v:8});
    await an(fv,[{transform:'translate(0,0)'},{transform:'translate(4%,-10%) rotate(6deg)'}],{duration:220});
    const d=setInterval(()=>bleed(S2,vx+(Math.random()-.5)*W*.06,vy,3,{v:1.5,up:0}),60);
    await wait(900);clearInterval(d);SND.whoosh();
    if(how==='stab'){const sp=fa.querySelector('.spear');an(fa,[{transform:getComputedStyle(fa).transform},{transform:'translate(0,0)'}],{duration:400});if(sp)setTimeout(()=>sp.remove(),400)}
    fv.style.transformOrigin='85% 92%';SND.thud();
    await an(fv,[{transform:'translate(4%,-10%) rotate(6deg)'},{transform:'translate(4%,0) rotate(90deg)'}],{duration:450,easing:'cubic-bezier(.6,0,1,.6)'});
    pool(S2,vx+W*.1,W*.15*k);await wait(900);await an(fv,[{opacity:1},{opacity:0}],{duration:500});return}
  if(fin==='explode'){SND.boom();shake(S2.el,big?34:22);setFace(fv,'dead');lens(S2,4);
    S2.P.burst(vx,vy,40,['#ffcf5a','#ff7a1a','#fff'],{v:9*k,g:.1,life:30});bleed(S2,vx,vy,70,{v:11*k,s:3.6});
    S2.el.querySelector('.st-bg').animate([{filter:'brightness(2.4)'},{filter:'brightness(1)'}],{duration:300});
    const ch=[chunk(S2,fv,'polygon(0 0,100% 0,100% 36%,0 40%)',W*.3,-W*.42,720,1000),chunk(S2,fv,'polygon(0 40%,100% 36%,100% 70%,0 74%)',-W*.22,-W*.25,-400,900),chunk(S2,fv,'polygon(0 74%,100% 70%,100% 100%,0 100%)',W*.12,-W*.08,120,700)];
    fv.style.visibility='hidden';S2.P.burst(vx,vy,40,SHARD[c],{k:'shard',v:8*k,g:.3,s:5*k,life:70});
    await wait(800);pool(S2,vx,W*.2*k);await wait(900);await Promise.all(ch.map(h=>an(h,[{opacity:1},{opacity:0}],{duration:500})));ch.forEach(h=>h.remove());return}
  if(fin==='squash'){if(how==='drop')an(fa,[{transform:'translate('+fa.dataset.dist+'px,-110%)'},{transform:'translate('+fa.dataset.dist+'px,-14%)'}],{duration:130,easing:'ease-in'});
    SND.squish();SND.thud();shake(S2.el,big?30:18);setFace(fv,'dead');lens(S2,3);
    an(fv,[{transform:'scale(1,1)'},{transform:'scale(1.8,.1)'}],{duration:150,easing:'ease-in'});fv.style.transformOrigin='50% 95%';
    bleed(S2,vx,vy+W*.12,60,{a0:-Math.PI/2,spread:2.6,v:10*k});pool(S2,vx,W*.24*k);
    S2.P.burst(vx,vy+W*.12,30,SHARD[c],{k:'shard',v:7,g:.3,s:4,life:60});
    await wait(1000);if(how==='drop')an(fa,[{transform:'translate('+fa.dataset.dist+'px,-14%)'},{transform:'translate('+fa.dataset.dist*.4+'px,-50%)'},{transform:'translate(0,0)'}],{duration:600});
    await an(fv,[{opacity:1},{opacity:0}],{duration:500});return}
  if(fin==='slice'){SND.clang();setFace(fv,'shock');await wait(380);
    const t=chunk(S2,fv,'polygon(0 0,100% 0,100% 38%,0 62%)',W*.16,-W*.05,70,900);fv.style.clipPath='polygon(0 62%,100% 38%,100% 100%,0 100%)';const e=fv.querySelector('.eyes,.brow1');if(e)e.remove();
    lens(S2,3);SND.thud();await spurt(S2,vx,top+r.height*.5,800,-Math.PI/2-.4);pool(S2,vx+W*.05,W*.2*k);
    await wait(700);await Promise.all([an(fv,[{opacity:1},{opacity:0}],{duration:500}),an(t,[{opacity:1},{opacity:0}],{duration:500})]);t.remove();return}
  if(fin==='ko'){SND.bonk();SND.hit();setFace(fv,'ko');shake(S2.el,16);bleed(S2,vx-W*.04,top+r.height*.3,24,{a0:-Math.PI/2-.6,spread:.9,v:7});lens(S2,1);
    fv.style.transformOrigin='85% 92%';await wait(500);SND.thud();
    await an(fv,[{transform:'rotate(0)'},{transform:'rotate(92deg)'}],{duration:450,easing:'cubic-bezier(.6,0,1,.6)'});pool(S2,vx+W*.12,W*.12*k);
    await wait(900);await an(fv,[{opacity:1},{opacity:0}],{duration:400});return}
  return finisher(S2,fa,fv,c,fin,big,how);
}

/* South Park-style aftermath: deadpan, absurd, cutout */
const LOOK=['bro got cooked','its giving crime scene','not him getting unalived','the way i gasped','im deceased','thats lowkey sus','the aura loss is crazy','bestie never recovered','no thoughts just gore','this is canon now','skill issue tbh','he was literally an NPC','touch grass? he cant now','ok thats wild','screenshotting this'];
const QUIP=['skill issue','ratio','stay mad','cry about it','built different','W','gg ez','and i oop','understood the assignment','its the aura for me','go touch grass. oh wait'];
async function aftermath(S2,fa,x,t,c){
  const W=S2.W(),H=S2.H();x=Math.max(W*.58,Math.min(W*.76,x));
  const tb=div('tomb','<b>RIP</b><span>'+PN[t].toLowerCase()+'<br>'+pick(['bozo','he tried','L','gone fr'])+'</span>');tb.style.left=x+'px';S2.el.appendChild(tb);SND.thud();
  an(tb,[{transform:'translate(-50%,100%)'},{transform:'translate(-50%,0)'}],{duration:400});
  const g=div('ghost','<div class="halo"></div><div class="fi">'+pcSvg(c,t)+'</div>');g.style.left=x+'px';S2.el.appendChild(g);
  an(g,[{transform:'translate(-50%,0) rotate(-6deg)',opacity:.7},{transform:'translate(-40%,-'+H*.25+'px) rotate(6deg)',opacity:.7},{transform:'translate(-60%,-'+H*.5+'px) rotate(-6deg)',opacity:.5},{transform:'translate(-50%,-'+H*.8+'px) rotate(4deg)',opacity:0}],{duration:2600,easing:'steps(14)'});
  SND.tone(880,1320,.9,'sine',.06,.1);
  await wait(700);
  setFace(fa,'smug');bubble(S2,fa,pick(QUIP),false);await wait(900);
}

/* fight rounds before the finisher */
const PV={p:1,n:3,b:3,r:5,q:9,k:10};
const CTR={p:'JAB',n:'BUCK',b:'SMITE',r:'SHOVE',q:'SLAP',k:'SWIPE'};
const OW=['ok ow rude','that was not it','bro tried it','ok i felt that','not the face'];
const BLK=['blocked lol','nice try','not today','denied'];
function hpBars(S2,A,D){
  const h=div('hp','<div><span>'+PN[A.t]+'</span><i><b></b></i></div><div class="rt"><span>'+PN[D.t]+'</span><i><b></b></i></div>');S2.el.appendChild(h);
  const [a,d]=h.querySelectorAll('b');
  return {set(x,y){a.style.width=x+'%';d.style.width=y+'%';[a,d].forEach((e,i)=>{const v=i?y:x;e.style.background=v>55?'#3bd16f':v>25?'#ffd84a':'#e5484d'})},el:h};
}
function dmgNum(S2,x,y,n){const d=div('dmg');d.textContent='-'+n;d.style.left=x+'px';d.style.top=y+'px';S2.el.appendChild(d);an(d,[{opacity:1,transform:'translate(-50%,0) scale(1.4)'},{opacity:0,transform:'translate(-50%,-160%) scale(1)'}],{duration:800}).then(()=>d.remove())}
async function brawl(S2,fa,fv,A,D){
  const W=S2.W(),dist=fv.getBoundingClientRect().left-fa.getBoundingClientRect().left,upset=PV[D.t]>PV[A.t],hp=hpBars(S2,A,D);
  let hA=100,hD=100;hp.set(100,100);
  const T=(x,y,r)=>'translate('+x+'px,'+(y||0)+'%) rotate('+(r||0)+'deg)';
  const hit=(who,dmg)=>{const f=who==='A'?fa:fv,[x,y]=center(S2,f);if(who==='A')hA=Math.max(18,hA-dmg);else hD=Math.max(10,hD-dmg);hp.set(hA,hD);
    SND.hit();S2.P.burst(x,y,14,['#fff6c2','#ffd84a','#fff'],{v:6,g:.12,life:22});bleed(S2,x,y,10,{v:5});dmgNum(S2,x,y-W*.14,dmg);
    const fi=f.querySelector('.fi');fi.style.filter='brightness(2.6)';setTimeout(()=>fi.style.filter='',110)};
  /* round 1: clash in the middle */
  SND.whoosh();
  await Promise.all([an(fa,[{transform:T(0)},{transform:T(dist*.3)}],{duration:280,easing:'ease-in'}),an(fv,[{transform:T(0)},{transform:T(-dist*.3)}],{duration:280,easing:'ease-in'})]);
  SND.clang();shake(S2.el,14);S2.P.burst(fa.getBoundingClientRect().right-S2.el.getBoundingClientRect().left,center(S2,fa)[1],26,['#fff','#ffd84a','#9fd0ff'],{v:8,g:.1,life:26});
  word(S2,W*.5,S2.H()*.32,'CLASH');hit('A',6);hit('D',8);
  await Promise.all([an(fa,[{transform:T(dist*.3)},{transform:T(-W*.05,-12,-8)},{transform:T(0)}],{duration:420}),an(fv,[{transform:T(-dist*.3)},{transform:T(W*.05,-12,8)},{transform:T(0)}],{duration:420})]);
  /* round 2: defender counterattacks */
  await wait(150);word(S2,W*.6,S2.H()*.3,CTR[D.t]);SND.whoosh();
  await an(fv,[{transform:T(0)},{transform:T(W*.03,0,8)},{transform:T(-dist*.62,-4,-10)}],{duration:330});
  const lands=upset||Math.random()<.35;
  if(lands){hit('A',upset?24:14);setFace(fa,'shock');an(fa,[{transform:T(0)},{transform:T(-W*.06,0,-12)},{transform:T(0)}],{duration:380});bubble(S2,fa,pick(OW),false)}
  else{SND.whoosh();await an(fa,[{transform:T(0)},{transform:T(-W*.07,-55,-20)},{transform:T(0)}],{duration:420,easing:'ease-out'});word(S2,W*.36,S2.H()*.3,'DODGED')}
  await an(fv,[{transform:T(-dist*.62,-4,-10)},{transform:T(0)}],{duration:300});setFace(fa,'mad');
  /* underdog: defender blocks one */
  if(upset){caption(S2,'UNDERDOG ARC');await an(fa,[{transform:T(0)},{transform:T(dist*.55)}],{duration:200,easing:'ease-in'});
    const sh=div('shield');fv.appendChild(sh);SND.clang();word(S2,W*.62,S2.H()*.34,'BLOCKED');bubble(S2,fv,pick(BLK),true);
    await Promise.all([an(sh,[{opacity:1,transform:'scale(.6)'},{opacity:0,transform:'scale(1.3)'}],{duration:500}),an(fa,[{transform:T(dist*.55)},{transform:T(-W*.04,-8,-10)},{transform:T(0)}],{duration:420})]);sh.remove();
    hit('A',12);await wait(150)}
  /* round 3: attacker combo */
  let n=0;for(const d of [14,16,22+(upset?6:0)]){n++;SND.whoosh();
    await an(fa,[{transform:T(0)},{transform:T(dist*.6,n===3?-18:0,n%2?10:-10)}],{duration:n===3?200:130,easing:'ease-in'});
    hit('D',d);an(fv,[{transform:T(0)},{transform:T(W*.04*n,0,10)},{transform:T(0)}],{duration:240,fill:'none'});
    if(n===3)shake(S2.el,16);
    await an(fa,[{transform:T(dist*.6)},{transform:T(0)}],{duration:140})}
  word(S2,W*.5,S2.H()*.42,n+' HIT COMBO');
  /* stagger */
  setFace(fv,'scared');await an(fv,[{transform:T(0,0,-8)},{transform:T(0,0,8)},{transform:T(0,0,-5)},{transform:T(0,0,0)}],{duration:520});
  caption(S2,pick(['END IT','LOCK IN','NO MERCY RN','DO IT']));await wait(350);
  return {done(){hp.set(hA,0)},hp};
}

function battle(A,D,F){
  if(!FX.on)return Promise.resolve();
  const host=document.querySelector('.bx'),S2=makeStage(host,false);
  const fa=fighter(S2,A.t,A.c,'L'),fv=fighter(S2,D.t,D.c,'R');face(fa,A.t,'mad');face(fv,D.t,'scared');
  const fin=F||pick((FX.lvl===2?FIN_R:FIN)[A.t]);
  let done;const p=new Promise(r=>done=r);
  const close=()=>{if(!S2.el.isConnected)return;an(S2.el,[{opacity:1},{opacity:0}],{duration:250}).then(()=>{S2.el.remove();done()})};
  S2.el.addEventListener('click',close);
  (async()=>{
    an(fa,[{transform:'translateX(-120%)'},{transform:'translateX(0)'}],{duration:420});an(fv,[{transform:'translateX(120%)'},{transform:'translateX(0)'}],{duration:420});
    caption(S2,PN[A.t]+' VS '+PN[D.t]+pick(['',' (FIGHT)',' FR']));await wait(450);
    bubble(S2,fa,pick(TAUNT[A.t]),false);await wait(600);
    bubble(S2,fv,pick(FEAR),true);fv.animate([{transform:'translateX(-2px)'},{transform:'translateX(2px)'}],{duration:70,iterations:10,direction:'alternate'});await wait(600);
    const br=await brawl(S2,fa,fv,A,D);
    const how=R()?await attackR(S2,fa,fv,A.t,fin):await attack2(S2,fa,fv,A.t,fin,false);br.done();if(R())await finisherR(S2,fa,fv,D.c,fin,false,how);else await finisher(S2,fa,fv,D.c,fin,false,how);
    if(R()){caption(S2,pick(['ABSOLUTELY COOKED','DIFFED','UNALIVED','NO CRUMBS LEFT','SHEESH']));await aftermath(S2,fa,center(S2,fv)[0],D.t,D.c)}else{setFace(fa,'smug');caption(S2,PN[A.t]+' ATE')}
    an(fa,[{transform:getComputedStyle(fa).transform},{transform:getComputedStyle(fa).transform+' translateY(-22%)'},{transform:getComputedStyle(fa).transform}],{duration:500,easing:'cubic-bezier(.3,1.6,.5,1)'});
    await wait(1000);close();
  })();
  return p;
}

/* checkmate finale */
function mateScene(win,A,san){
  return new Promise(res=>{
  const loser=other(A.c);
  const ov=div('mate '+(win?'win':'lose'),'<div class="rays"></div><canvas class="full"></canvas><div class="mwrap"><div class="mtitle" aria-live="polite"></div><div class="mhost"></div><div class="msub"></div><div class="mbtns"><button class="mb1">Review the game</button><button class="mb2">Play again</button></div></div>');
  document.body.appendChild(ov);
  const FP=particles(ov.querySelector('canvas.full')),btns=ov.querySelector('.mbtns');btns.style.visibility='hidden';
  const end=again=>{an(ov,[{opacity:1},{opacity:0}],{duration:300}).then(()=>{ov.remove();res(again)})};
  ov.querySelector('.mb1').onclick=()=>end(false);ov.querySelector('.mb2').onclick=()=>end(true);
  const title=ov.querySelector('.mtitle'),sub=ov.querySelector('.msub');
  if(RM){title.textContent='CHECKMATE!';sub.textContent=(win?'You win with ':'Defeated by ')+san;btns.style.visibility='visible';return}
  const S2=makeStage(ov.querySelector('.mhost'),true),fa=fighter(S2,A.t,A.c,'L'),fk=fighter(S2,'k',loser,'R');face(fa,A.t,'mad');face(fk,'k','scared');
  (async()=>{
    await an(fa,[{transform:'translateY(-160%)'},{transform:'translateY(0)'}],{duration:650,easing:'cubic-bezier(.3,1.5,.5,1)'});
    SND.boom();shake(ov,24);const [x0,y0]=center(S2,fa);S2.P.burst(x0,y0+S2.W()*.12,30,['#d6c9a5','#b9a982'],{k:'smoke',s:14,v:4,g:-.02,life:60});
    const tremble=fk.animate([{transform:'rotate(-3deg)'},{transform:'rotate(3deg)'}],{duration:110,iterations:Infinity,direction:'alternate'});
    caption(S2,'CHECK…');await wait(500);bubble(S2,fa,pick(['ur reign is so over','its giving abdication','checkmate bestie','new king just dropped']),false);await wait(900);bubble(S2,fk,pick(['guards?? GUARDS??','i resign no cap','this is literally treason','not me getting ratioed']),true);await wait(800);
    await attack(S2,fa,fk,A.t,true);tremble.cancel();
    if(R()){const kx=center(S2,fk)[0];await finisherR(S2,fa,fk,loser,'behead',true);const g=div('ghost','<div class="halo"></div><div class="fi">'+pcSvg(loser,'k')+'</div>');g.style.left=kx+'px';S2.el.appendChild(g);an(g,[{transform:'translate(-50%,0)',opacity:.7},{transform:'translate(-50%,-'+S2.H()*.9+'px)',opacity:0}],{duration:2600,easing:'steps(14)'})}else{
    SND.hit();fk.querySelector('.fi').style.filter='brightness(3)';shake(ov,30);
    await an(fk,[{transform:'rotate(0)'},{transform:'rotate(-14deg)'},{transform:'rotate(84deg) translate(10%,8%)'}],{duration:800,easing:'cubic-bezier(.5,0,.8,.6)'});
    fk.querySelector('.fi').style.filter='';
    await defeat(S2,fk,loser,true);}
    setFace(fa,win?'smug':'mad');
    S2.cap.textContent='';
    title.innerHTML='CHECKMATE!'.split('').map((ch,i)=>'<span style="animation-delay:'+(i*55)+'ms">'+ch+'</span>').join('');
    shake(ov,40);
    if(win){SND.fanfare();
      const conf=['#ff4d6d','#ffd84a','#3bd16f','#3b82f6','#b57bff','#ff8a3b','#ffffff'],R=()=>FP.W,H=()=>FP.H;
      let n=0;const cannon=setInterval(()=>{FP.burst(0,H(),30,conf,{k:'conf',a0:-Math.PI/3,spread:.8,v:22,g:.35,s:6,life:140,fade:40,drag:.985});FP.burst(R(),H(),30,conf,{k:'conf',a0:-Math.PI*2/3,spread:.8,v:22,g:.35,s:6,life:140,fade:40,drag:.985});
        FP.burst(R()*(.2+Math.random()*.6),H()*(.15+Math.random()*.3),50,[conf[n%6],'#fff'],{v:7,g:.08,s:3,life:60});SND.boom();if(++n>6)clearInterval(cannon)},450);
      const cr=div('crown','<svg viewBox="0 0 100 70"><path d="M8 62L4 14L30 38L50 4L70 38L96 14L92 62Z" fill="#ffd84a" stroke="#b8860b" stroke-width="4" stroke-linejoin="round"/><circle cx="50" cy="40" r="7" fill="#e5484d"/><circle cx="26" cy="50" r="5" fill="#3b82f6"/><circle cx="74" cy="50" r="5" fill="#3bd16f"/></svg>');fa.appendChild(cr);
      an(cr,[{transform:'translate(-50%,-260%) rotate(-30deg)',opacity:0},{transform:'translate(-50%,-40%) rotate(8deg)',opacity:1},{transform:'translate(-50%,-55%) rotate(0deg)',opacity:1}],{duration:900,delay:500,easing:'cubic-bezier(.3,1.5,.5,1)'});
      fa.animate([{transform:'translateY(0) rotate(0)'},{transform:'translateY(-18%) rotate(-6deg)'},{transform:'translateY(0) rotate(0)'},{transform:'translateY(-18%) rotate(6deg)'},{transform:'translateY(0) rotate(0)'}],{duration:1100,iterations:Infinity,delay:400});
      fa.querySelector('.fi').style.filter='drop-shadow(0 0 26px #ffd84a)';
      sub.textContent='W. you ate and left no crumbs. checkmate with '+san+'.';
    }else{SND.doom();
      const ash=setInterval(()=>FP.burst(Math.random()*FP.W,-10,6,['#6b6f76','#3d4148','#9aa0a8'],{k:'shard',a0:Math.PI/2,spread:.5,v:1.5,g:.03,s:3,life:220,fade:60}),120);setTimeout(()=>clearInterval(ash),5000);
      fa.animate([{transform:'scale(1)'},{transform:'scale(1.08)'},{transform:'scale(1)'}],{duration:900,iterations:Infinity});
      fa.querySelector('.fi').style.filter='drop-shadow(0 0 24px #ff3b3b)';
      sub.textContent='L. you got diffed by '+san+'. take back some moves and lock in.';
    }
    await wait(900);btns.style.visibility='visible';btns.querySelector('button').focus();
  })();
  });
}
if(location.hash==='#debug')window.__fx={battle,mateScene,FX,SND};
window.Battle={FX,SND,battle,mateScene,pcSvg};
}
