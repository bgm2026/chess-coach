//<logic>
var CHESS_URL='https://cdn.jsdelivr.net/npm/chess.js@0.10.3/chess.js';
var SF_URL='https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js';
var V={p:1,n:3,b:3,r:5,q:9,k:0};
var NAME={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
var FILES='abcdefgh';
function xy(s){return [s.charCodeAt(0)-97,+s[1]-1]}
function sqn(x,y){return FILES[x]+(y+1)}
function parseFen(fen){var a=fen.split(' '),B={},y=7,x=0;for(var c of a[0]){if(c=='/'){y--;x=0}else if(/\d/.test(c))x+=+c;else{B[sqn(x,y)]={t:c.toLowerCase(),c:c==c.toUpperCase()?'w':'b'};x++}}return {B:B,turn:a[1],full:+a[5]||1}}
var DIRS={b:[[1,1],[1,-1],[-1,1],[-1,-1]],r:[[1,0],[-1,0],[0,1],[0,-1]]};DIRS.q=DIRS.b.concat(DIRS.r);
var KN=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
function inb(x,y){return x>=0&&x<8&&y>=0&&y<8}
function attacks(B,s){var p=B[s],q=xy(s),x=q[0],y=q[1],out=[];function add(a,b){if(inb(a,b))out.push(sqn(a,b))}
  if(p.t=='p'){var d=p.c=='w'?1:-1;add(x-1,y+d);add(x+1,y+d)}
  else if(p.t=='n')KN.forEach(function(k){add(x+k[0],y+k[1])});
  else if(p.t=='k')DIRS.q.forEach(function(k){add(x+k[0],y+k[1])});
  else DIRS[p.t].forEach(function(k){var i=x+k[0],j=y+k[1];while(inb(i,j)){var t=sqn(i,j);out.push(t);if(B[t])break;i+=k[0];j+=k[1]}});
  return out}
function attackers(B,s,c){return Object.keys(B).filter(function(q){return B[q].c==c&&attacks(B,q).indexOf(s)>=0})}
function other(c){return c=='w'?'b':'w'}
function enPrise(B,s){var p=B[s];if(!p||p.t=='k')return false;var at=attackers(B,s,other(p.c));if(!at.length)return false;var df=attackers(B,s,p.c);if(!df.length)return true;if(at.length>df.length&&V[p.t]<=3)return true;var m=Math.min.apply(null,at.map(function(q){return B[q].t=='k'?100:V[B[q].t]}));return m<V[p.t]}
function kingSq(B,c){for(var s in B)if(B[s].t=='k'&&B[s].c==c)return s}
function material(B,c){var m=0;for(var s in B)if(B[s].c==c)m+=V[B[s].t];return m}
function nonPawn(B){var m=0;for(var s in B)if('nbrq'.indexOf(B[s].t)>=0)m+=V[B[s].t];return m}
function phase(B,full){var np=nonPawn(B);if(np<=26||(!Object.values(B).some(function(p){return p.t=='q'})&&np<=34))return 'end';if(full<=10)return 'open';return 'mid'}
function pinsSk(B,c){var res=[];for(var s in B){var p=B[s];if(p.c!=c||'brq'.indexOf(p.t)<0)continue;var q=xy(s);DIRS[p.t].forEach(function(k){var i=q[0]+k[0],j=q[1]+k[1],first=null;while(inb(i,j)){var t=sqn(i,j);if(B[t]){if(!first){if(B[t].c==c)break;first=t}else{if(B[t].c!=c){var X=B[first],Y=B[t];
    if(Y.t=='k'&&X.t!='k'&&X.t!='p')res.push({k:'pin',abs:1,by:s,a:first,b:t});
    else if(X.t=='k'&&Y.t!='p')res.push({k:'skewer',by:s,a:first,b:t});
    else if(V[Y.t]>V[X.t]&&(V[Y.t]>V[p.t]||!attackers(B,t,other(c)).length)&&X.t!='p')res.push({k:'pin',abs:0,by:s,a:first,b:t});
    else if(X.t=='q'&&V[Y.t]>=3&&p.t!='q')res.push({k:'skewer',by:s,a:first,b:t})}
   break}}i+=k[0];j+=k[1]}})}return res}
function isPassed(B,s){var p=B[s],q=xy(s),d=p.c=='w'?1:-1;for(var y=q[1]+d;y>=0&&y<8;y+=d)for(var x=q[0]-1;x<=q[0]+1;x++){if(!inb(x,y))continue;var t=B[sqn(x,y)];if(t&&t.t=='p'&&t.c!=p.c)return false}return true}
function scoreOf(l){if(!l)return 0;if(l.mate!=null&&l.mate!==undefined)return l.mate>0?10000-l.mate*10:-10000-l.mate*10;return l.cp}
function wp(cp){cp=Math.max(-1500,Math.min(1500,cp));return 1/(1+Math.exp(-0.00368208*cp))}
function fmtEval(l,flipSign){if(!l)return '0.0';var s=flipSign?-1:1;if(l.mate!=null)return (l.mate*s>0?'+M':'-M')+Math.abs(l.mate);var v=l.cp*s/100;return (v>0?'+':'')+v.toFixed(1)}
function mvFromUci(fen,uci){var c=new Chess(fen);return c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]||'q'})}
function uciOf(m){return m.from+m.to+(m.promotion||'')}
function pvSan(fen,pv,n){var c=new Chess(fen),out=[];var parts=fen.split(' ');var num=+parts[5],turn=parts[1];for(var i=0;i<Math.min(n,pv.length);i++){var m=c.move({from:pv[i].slice(0,2),to:pv[i].slice(2,4),promotion:pv[i][4]||'q'});if(!m)break;out.push((turn=='w'?num+'. ':(i==0?num+'... ':''))+m.san);if(turn=='b')num++;turn=other(turn)}return out.join(' ')}
function pvMat(fen,pv,n,c){var g=new Chess(fen),B0=parseFen(fen).B,d0=material(B0,c)-material(B0,other(c)),i=0;function mv(k){return g.move({from:pv[k].slice(0,2),to:pv[k].slice(2,4),promotion:pv[k][4]||'q'})}for(;i<Math.min(n,pv.length);i++){if(!mv(i))break}var ex=0;while(i<pv.length&&ex<4){var nb=parseFen(g.fen()).B;if(!nb[pv[i].slice(2,4)])break;if(!mv(i))break;i++;ex++}var B1=parseFen(g.fen()).B;return material(B1,c)-material(B1,other(c))-d0}

var DEFS={
 'Fork':'One piece attacks two or more targets at once. The opponent can only save one of them.',
 'Pin':'A piece cannot move without exposing a more valuable piece (or the king) behind it.',
 'Skewer':'Like a pin in reverse: a valuable piece is attacked, and when it moves, the piece behind it falls.',
 'Discovered attack':'Moving one piece uncovers an attack from another piece behind it, creating two threats with one move.',
 'Discovered check':'Moving a piece uncovers check from another piece. The moving piece is free to make its own threat.',
 'Double check':'Two pieces give check at once. Only a king move can escape.',
 'Check':'Attacking the king. The opponent must respond, which can win you time (a tempo).',
 'Checkmate':'The king is in check and has no legal way out. Game over.',
 'Removing the defender':'Capturing or chasing away a piece that guards something, leaving that target loose.',
 'Threat':'Attacking a piece that is undefended or worth more than the attacker, forcing a reaction.',
 'Winning material':'Gaining more piece value than you give up. Values: pawn 1, knight 3, bishop 3, rook 5, queen 9.',
 'Trade':'Exchanging pieces of equal value. Good when you are ahead or when it removes a strong enemy piece.',
 'Simplifying':'When ahead in material, trading pieces makes the advantage easier to convert.',
 'Sacrifice':'Giving up material on purpose to gain attack, time or a better position.',
 'Saving a piece':'Moving an attacked piece to safety. Always check what your opponent is attacking.',
 'Defending':'Adding a guard to a piece or square that is under attack.',
 'Escaping check':'Three ways out of check: move the king, block the line, or capture the checking piece.',
 'Castling':'Moves the king to safety behind pawns and brings a rook toward the center in one move.',
 'Development':'Bringing knights and bishops off the back rank so they join the game.',
 'Center control':'Pieces and pawns in the center (d4, e4, d5, e5) control more squares and restrict the opponent.',
 'Open file':'A file with no pawns. Rooks belong there because they can reach deep into the enemy camp.',
 'Seventh rank':'A rook on the opponent\'s second rank attacks pawns and traps the king.',
 'Passed pawn':'A pawn with no enemy pawns in front of it or on neighboring files. It wants to promote.',
 'Promotion':'A pawn reaching the last rank becomes a queen (or other piece).',
 'King activity':'In the endgame the king becomes a strong piece. March it toward the center and the pawns.',
 'Hanging piece':'A piece that can be captured for free or for a cheaper piece. Check for these every move.',
 'Tempo':'Gaining time by making a move that also forces the opponent to react.',
 'Early queen':'Bringing the queen out early lets the opponent develop while chasing it.',
 'Piece activity':'An active piece controls many squares. Improve your worst piece when nothing else is urgent.',
 'Space':'Advancing pawns gains room for your pieces and cramps the opponent.',
 'King safety':'Keeping the king behind pawns and away from open lines so the opponent cannot attack it.',
 'Tactic available':'One move is much stronger than the rest. Look at every check, capture and threat.'
};

function explainMove(fen0,m,pv,user,good){if(good===undefined)good=true;
  var S=m.color,O=other(S),own=function(c){return c==user?'your':'their'};
  var P0=parseFen(fen0),B0=P0.B,ch=new Chess(fen0),inChk0=ch.in_check();
  var mv=ch.move({from:m.from,to:m.to,promotion:m.promotion||'q'});if(!mv)return {lines:[],tags:[],leaves:[]};
  var B1=parseFen(ch.fen()).B,L=[],T=[],leaves=[],P=NAME[m.piece];
  function tag(n,cat){if(!T.some(function(t){return t.n==n}))T.push({n:n,cat:cat})}
  function d(B,s){return own(B[s].c)+' '+NAME[B[s].t]+' on '+s}
  if(ch.in_checkmate()){L.push('Checkmate. The king is in check with no escape.');tag('Checkmate','attack');return {lines:L,tags:T,leaves:leaves,mate:1}}
  if(inChk0){if(m.piece=='k')L.push('Steps the king out of check.');else if(m.captured)L.push('Escapes check by capturing the checking piece.');else L.push('Blocks the check by putting a piece in the way.');tag('Escaping check','defense')}
  if(m.flags.indexOf('k')>=0||m.flags.indexOf('q')>=0){L.push('Castles: the king gets pawn cover and a rook comes toward the center.');tag('Castling','defense')}
  if(ch.in_check()){var ks=kingSq(B1,O),chk=attackers(B1,ks,S);
    if(chk.length>1){L.push('Double check. Two pieces check at once, so the king must move.');tag('Double check','attack')}
    else if(chk[0]&&chk[0]!=m.to){L.push('Discovered check: moving the '+P+' uncovers check from the '+NAME[B1[chk[0]].t]+' on '+chk[0]+'.');tag('Discovered check','attack')}
    else{L.push('Check with the '+P+', forcing a reply.');tag('Check','attack')}}
  var diff0=material(B0,S)-material(B0,O);
  if(m.captured){var cv=V[m.captured],recap=attackers(B1,m.to,O).length>0;
    if(!recap){L.push('Captures '+own(O)+' '+NAME[m.captured]+' for free: nothing can take back.');tag('Winning material','attack')}
    else if(cv>V[m.piece]){L.push('Takes a '+NAME[m.captured]+' ('+cv+') with a '+P+' ('+V[m.piece]+'), so even a recapture leaves '+(S==user?'you':'them')+' ahead.');tag('Winning material','attack')}
    else if(cv==V[m.piece]&&m.piece!='k'){L.push('Trades '+P+' for '+NAME[m.captured]+'.');tag('Trade','strategy');if(diff0>=2){L.push('Trading while ahead in material makes the extra material count for more.');tag('Simplifying','strategy')}}
    else{L.push('Takes a '+NAME[m.captured]+' with the '+P+', which can be recaptured.')}
    Object.keys(B1).forEach(function(q){if(B1[q].c==O&&B1[q].t!='p'&&enPrise(B1,q)&&!enPrise(B0,q)&&q!=m.to){L.push('Removes a defender: '+d(B1,q)+' is now loose.');tag('Removing the defender','attack')}})}
  if(m.promotion){L.push('Promotes the pawn to a '+NAME[m.promotion]+'.');tag('Promotion','attack')}
  // fork / threats by moved piece
  var tg=attacks(B1,m.to).filter(function(q){var p=B1[q];return p&&p.c==O&&p.t!='p'&&(p.t=='k'||(V[p.t]>V[m.piece]&&m.piece!='k')||!attackers(B1,q,O).length)});
  var moverSafe=!enPrise(B1,m.to)||tg.some(function(q){return B1[q].t=='k'});
  if(tg.length>=2&&moverSafe){L.push('Fork: the '+P+' on '+m.to+' attacks '+tg.map(function(q){return own(O)+' '+NAME[B1[q].t]}).join(' and ')+' at the same time.');tag('Fork','attack')}
  else if(tg.length==1&&B1[tg[0]].t!='k'&&(m.piece!='k'||!attackers(B1,tg[0],O).length)){var tq=tg[0],why=!attackers(B1,tq,O).length?'it is undefended':'it is worth more than the attacking '+P;L.push('Attacks '+d(B1,tq)+', and '+why+'.');tag('Threat','attack');if(m.piece=='p'){tag('Tempo','attack')}}
  // pins and skewers (new ones)
  var key=function(r){return r.k+r.a+r.b},old=pinsSk(B0,S).map(key);
  pinsSk(B1,S).forEach(function(r){if(old.indexOf(key(r))>=0)return;
    if(r.k=='pin'){L.push('Pins '+d(B1,r.a)+' to the '+NAME[B1[r.b].t]+' behind it'+(r.abs?': it is not allowed to move.':', so moving it would lose the '+NAME[B1[r.b].t]+'.'));tag('Pin','attack')}
    else{L.push('Skewer: '+d(B1,r.a)+' is attacked and must move, exposing the '+NAME[B1[r.b].t]+' on '+r.b+'.');tag('Skewer','attack')}});
  // discovered attacks (non-check)
  if(!ch.in_check())Object.keys(B1).forEach(function(s){if(s==m.to||B1[s].c!=S||'brq'.indexOf(B1[s].t)<0||!B0[s])return;var a0=attacks(B0,s);attacks(B1,s).forEach(function(q){var p=B1[q];if(a0.indexOf(q)<0&&p&&p.c==O&&p.t!='p'&&p.t!='k'&&(V[p.t]>V[B1[s].t]||!attackers(B1,q,O).length)){L.push('Discovered attack: moving the '+P+' opens the '+NAME[B1[s].t]+' on '+s+' onto '+d(B1,q)+'.');tag('Discovered attack','attack')}})});
  // defense
  if(!m.captured&&enPrise(B0,m.from)&&!enPrise(B1,m.to)){L.push('Moves the '+P+' out of danger.');tag('Saving a piece','defense')}
  Object.keys(B0).forEach(function(s){if(s==m.from||B0[s].c!=S)return;if(enPrise(B0,s)&&B1[s]&&B1[s].c==S&&!enPrise(B1,s)){L.push('Protects '+d(B1,s)+', which was under attack.');tag('Defending','defense')}});
  Object.keys(B1).forEach(function(s){if(B1[s].c!=S||!enPrise(B1,s))return;var was=s==m.to?false:enPrise(B0,s);if(!was&&!(s==m.to&&tg.length>=2&&moverSafe))leaves.push(d(B1,s))});
  // strategy
  var ph=phase(B0,P0.full),fy=xy(m.from)[1],ty=xy(m.to)[1],back=S=='w'?0:7;
  if((m.piece=='n'||m.piece=='b')&&fy==back&&ph!='end'){L.push('Develops the '+P+' off the back rank.');tag('Development','strategy')}
  if(['d4','e4','d5','e5'].indexOf(m.to)>=0&&ph!='end'){L.push(m.piece=='p'?'Grabs space in the center with a pawn.':'Puts the '+P+' on a strong central square.');tag('Center control','strategy')}
  else if(m.piece=='p'&&['c4','c5','f4','f5'].indexOf(m.to)>=0&&ph=='open'){L.push('Pressures the center from the side.');tag('Center control','strategy')}
  if(m.piece=='r'){var f=m.to[0],pawns=Object.keys(B1).filter(function(s){return s[0]==f&&B1[s].t=='p'});if(!pawns.length){L.push('Puts the rook on the open '+f+'-file.');tag('Open file','strategy')}else if(!pawns.some(function(s){return B1[s].c==S})){L.push('Puts the rook on the half-open '+f+'-file, pressing on the pawn there.');tag('Open file','strategy')}
    if(ty==(S=='w'?6:1)){L.push('The rook reaches the seventh rank.');tag('Seventh rank','attack')}}
  if(m.piece=='p'&&!m.promotion&&isPassed(B1,m.to)&&(S=='w'?ty>=4:ty<=3)){L.push('Pushes a passed pawn closer to promotion.');tag('Passed pawn','attack')}
  if(m.piece=='k'&&ph!='end'&&!inChk0&&!m.captured&&m.flags.indexOf('k')<0&&m.flags.indexOf('q')<0&&'abgh'.indexOf(m.to[0])>=0){L.push('Tucks the king further into the corner, away from open lines.');tag('King safety','defense')}
  if(m.piece=='k'&&ph=='end'&&!inChk0){L.push('Activates the king, which is a fighting piece in the endgame.');tag('King activity','strategy')}
  if(m.piece=='q'&&P0.full<=6&&!m.captured&&!ch.in_check()){L.push('Brings the queen out early, which can let the other side develop while chasing it.');tag('Early queen','strategy')}
  // material outcome along the main line
  if(pv&&pv.length>=2){var md=pvMat(fen0,pv,6,S);var hasWin=T.some(function(t){return t.n=='Winning material'});
    if(md>=2&&!hasWin&&good){L.push('The follow-up wins material: about '+md+' point'+(md>1?'s':'')+' after '+pvSan(fen0,pv,Math.min(pv.length,6))+'.');tag('Winning material','attack')}
    else if(md<=-2&&good){L.push('This gives up about '+(-md)+' points of material on purpose: the payoff comes from the attack or position that follows.');tag('Sacrifice','attack')}
    else if(md<=-2){L.push('It loses about '+(-md)+' points of material after '+pvSan(fen0,pv,Math.min(pv.length,6))+'.');tag('Hanging piece','defense')}}
  if(!L.length){var a0=B0[m.from]?attacks(B0,m.from).length:0,a1=attacks(B1,m.to).length;
    if(m.piece!='p'&&m.piece!='k'&&a1>a0){L.push('A quiet improving move: the '+P+' now controls '+a1+' squares instead of '+a0+'.');tag('Piece activity','strategy')}
    else if(m.piece=='p'){L.push('A pawn move that gains space and prepares the pieces behind it.');tag('Space','strategy')}
    else{L.push('A quiet move that keeps everything protected and waits for a better moment.')}}
  return {lines:L,tags:T,leaves:leaves}}

function nullFen(fen){var a=fen.split(' ');a[1]=other(a[1]);a[3]='-';a[4]='0';return a.join(' ')}

var ELO_T=[[400,230],[800,140],[1200,80],[1600,40],[2000,18],[2400,7]];
var ELO_B=[[400,.2],[800,.09],[1200,.04],[1600,.015],[2000,.005],[2400,.001]];
function interp(t,e){if(e<=t[0][0])return t[0][1];for(var i=1;i<t.length;i++)if(e<=t[i][0]){var a=t[i-1],b=t[i];return a[1]+(b[1]-a[1])*(e-a[0])/(b[0]-a[0])}return t[t.length-1][1]}
function pickMove(lines,elo,fen,rnd){rnd=rnd||Math.random;var g=new Chess(fen),legal=g.moves({verbose:true});if(!legal.length)return null;
  if(!lines.length)return uciOf(legal[Math.floor(rnd()*legal.length)]);
  if(lines[0].mate!=null&&lines[0].mate>0&&lines[0].mate<=(elo>=1600?3:1)&&elo>=900)return lines[0].uci;
  if(rnd()<interp(ELO_B,elo)){var w=legal.map(function(m){return (m.captured?3:1)*(m.san.indexOf('+')>=0?2:1)});var tot=w.reduce(function(a,b){return a+b},0),r=rnd()*tot;for(var i=0;i<legal.length;i++){r-=w[i];if(r<=0)return uciOf(legal[i])}}
  var T=interp(ELO_T,elo);var ply=(+fen.split(' ')[5]-1)*2;if(ply<14)T+=25;var best=scoreOf(lines[0]);
  var ws=lines.map(function(l){return Math.exp(-Math.min(2000,best-scoreOf(l))/T)});var tt=ws.reduce(function(a,b){return a+b},0),rr=rnd()*tt;for(var j=0;j<lines.length;j++){rr-=ws[j];if(rr<=0)return lines[j].uci}return lines[0].uci}

function gradeOf(loss){if(loss<=2)return 'excellent';if(loss<=5)return 'good';if(loss<=10)return 'inaccuracy';if(loss<=20)return 'mistake';return 'blunder'}
function accOf(loss){return Math.max(0,Math.min(100,103.1668*Math.exp(-0.04354*loss)-3.1669))}

var BOOK=[['e4','King\'s Pawn Opening'],['d4','Queen\'s Pawn Opening'],['c4','English Opening'],['Nf3','Reti Opening'],
['e4 e5','Open Game'],['e4 e5 Nf3','King\'s Knight Opening'],['e4 e5 Nf3 Nc6 Bb5','Ruy Lopez'],['e4 e5 Nf3 Nc6 Bb5 a6','Ruy Lopez, Morphy Defense'],['e4 e5 Nf3 Nc6 Bc4','Italian Game'],['e4 e5 Nf3 Nc6 Bc4 Bc5','Italian Game, Giuoco Piano'],['e4 e5 Nf3 Nc6 Bc4 Nf6','Two Knights Defense'],['e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5','Two Knights, Knight Attack'],['e4 e5 Nf3 Nc6 d4','Scotch Game'],['e4 e5 Nf3 Nc6 Nc3 Nf6','Four Knights Game'],['e4 e5 Nf3 Nf6','Petrov Defense'],['e4 e5 Nf3 d6','Philidor Defense'],['e4 e5 f4','King\'s Gambit'],['e4 e5 Nc3','Vienna Game'],['e4 e5 Bc4','Bishop\'s Opening'],['e4 e5 d4 exd4','Center Game'],['e4 e5 Qh5','Wayward Queen Attack'],
['e4 c5','Sicilian Defense'],['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6','Sicilian, Najdorf'],['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6','Sicilian, Dragon'],['e4 c5 Nc3','Closed Sicilian'],['e4 c5 c3','Sicilian, Alapin'],
['e4 e6','French Defense'],['e4 c6','Caro-Kann Defense'],['e4 d5','Scandinavian Defense'],['e4 Nf6','Alekhine\'s Defense'],['e4 d6','Pirc Defense'],['e4 g6','Modern Defense'],
['d4 d5','Queen\'s Pawn Game'],['d4 d5 c4','Queen\'s Gambit'],['d4 d5 c4 e6','Queen\'s Gambit Declined'],['d4 d5 c4 dxc4','Queen\'s Gambit Accepted'],['d4 d5 c4 c6','Slav Defense'],['d4 d5 Bf4','London System'],['d4 Nf6 Bf4','London System'],['d4 d5 Nf3 Nf6 Bf4','London System'],
['d4 Nf6','Indian Defense'],['d4 Nf6 c4 g6 Nc3 d5','Grunfeld Defense'],['d4 Nf6 c4 g6 Nc3 Bg7','King\'s Indian Defense'],['d4 Nf6 c4 e6 Nc3 Bb4','Nimzo-Indian Defense'],['d4 Nf6 c4 e6 Nf3 b6','Queen\'s Indian Defense'],['d4 f5','Dutch Defense']];
function openingName(sans){var s=sans.join(' '),best='';BOOK.forEach(function(b){if((s==b[0]||s.indexOf(b[0]+' ')==0)&&b[0].length>=best.length)best=b[0]});var f=BOOK.filter(function(b){return b[0]==best})[0];return f?f[1]:''}

var LITE_SRC="var LV={p:100,n:310,b:325,r:500,q:900,k:0};function ev(ch){var b=ch.board(),s=0;for(var r=0;r<8;r++)for(var f=0;f<8;f++){var p=b[r][f];if(!p)continue;var y=7-r,c=(3.5-Math.abs(f-3.5))+(3.5-Math.abs(y-3.5)),pos=0;if(p.type=='n'||p.type=='b')pos=c*7;else if(p.type=='p'){var adv=p.color=='w'?y-1:6-y;pos=adv*5+((f>=2&&f<=5)?c*3:0)}else if(p.type=='q')pos=c*2;else if(p.type=='k')pos=-c*3;s+=(p.color=='w'?1:-1)*(LV[p.type]+pos)}return ch.turn()=='w'?s:-s}function osc(m){return m.captured?10*LV[m.captured]-LV[m.piece]/10+1000:(m.promotion?900:0)}function ord(ms){return ms.sort(function(a,b){return osc(b)-osc(a)})}function qs(ch,a,b,d){var st=ev(ch);if(st>=b)return b;if(st>a)a=st;if(d>2)return a;var ms=ord(ch.moves({verbose:true}).filter(function(m){return m.captured||m.promotion}));for(var i=0;i<ms.length;i++){ch.move(ms[i]);var s=-qs(ch,-b,-a,d+1);ch.undo();if(s>=b)return b;if(s>a)a=s}return a}function ab(ch,d,a,b,ply){var ms=ch.moves({verbose:true});if(!ms.length)return ch.in_check()?-30000+ply:0;if(d<=0)return qs(ch,a,b,0);ord(ms);for(var i=0;i<ms.length;i++){ch.move(ms[i]);var s=-ab(ch,d-1,-b,-a,ply+1);ch.undo();if(s>=b)return b;if(s>a)a=s}return a}function liteAnalyze(fen,mpv,depth){var ch=new Chess(fen),ms=ord(ch.moves({verbose:true})),res=[];for(var i=0;i<ms.length;i++){var m=ms[i];ch.move(m);var s=ch.in_checkmate()?29999:-qs(ch,-99999,99999,0);ch.undo();res.push({m:m,s:s})}res.sort(function(a,b){return b.s-a.s});var top=res.slice(0,Math.max(mpv,6));for(var t=0;t<top.length;t++){var r=top[t];ch.move(r.m);if(!ch.in_checkmate()){var rs=ord(ch.moves({verbose:true})),bs=-1e9,rep=null;for(var k=0;k<rs.length;k++){ch.move(rs[k]);var v=ch.in_checkmate()?29998:-qs(ch,-99999,99999,0);ch.undo();if(v>bs){bs=v;rep=rs[k]}}r.s=rs.length?-bs:(ch.in_check()?29999:0);r.rep=rep}ch.undo()}top.sort(function(a,b){return b.s-a.s});return top.slice(0,mpv).map(function(r){var u=r.m.from+r.m.to+(r.m.promotion||''),line={uci:u,cp:r.s,mate:null,pv:[u]};if(r.rep)line.pv.push(r.rep.from+r.rep.to+(r.rep.promotion||''));if(Math.abs(r.s)>29000){var n=r.s>0?1:1;line.mate=r.s>0?1:-1;line.cp=null}return line})}function scoreOf(l){if(l.mate!=null)return l.mate>0?10000-l.mate*10:-10000-l.mate*10;return l.cp}";

/* ---- human-like opponent ---- */
ELO_T=[[400,150],[800,100],[1200,60],[1600,32],[2000,14],[2400,6]];
ELO_B=[[400,.09],[800,.045],[1200,.018],[1600,.006],[2000,.002],[2400,0]];
var ELO_D=[[400,1],[700,2],[1000,3],[1200,4],[1400,6],[1600,7],[1800,9]];
function depthFor(e){return Math.round(interp(ELO_D,e))}
var BOOKT={'':[['e4',45],['d4',35],['Nf3',8],['c4',10]],
'e4':[['e5',40],['c5',30],['e6',10],['c6',10],['d5',5],['d6',5]],
'd4':[['d5',45],['Nf6',45],['f5',4],['e6',6]],
'c4':[['e5',40],['Nf6',40],['c5',20]],
'Nf3':[['d5',50],['Nf6',50]],
'e4 e5':[['Nf3',75],['Bc4',10],['Nc3',10],['f4',5]],
'e4 e5 Nf3':[['Nc6',80],['Nf6',10],['d6',10]],
'e4 e5 Nf3 Nc6':[['Bb5',40],['Bc4',45],['d4',15]],
'e4 e5 Nf3 Nc6 Bc4':[['Bc5',50],['Nf6',50]],
'e4 e5 Nf3 Nc6 Bb5':[['a6',60],['Nf6',40]],
'e4 e5 Nf3 Nc6 d4':[['exd4',100]],
'e4 e5 Nf3 Nc6 Bc4 Bc5':[['c3',45],['O-O',30],['d3',25]],
'e4 e5 Nf3 Nc6 Bc4 Nf6':[['d3',60],['Ng5',25],['Nc3',15]],
'e4 e5 Nf3 Nc6 Bb5 a6':[['Ba4',85],['Bxc6',15]],
'e4 e5 Nf3 Nf6':[['Nxe5',70],['Nc3',30]],
'e4 e5 Nf3 d6':[['d4',100]],
'e4 e5 Bc4':[['Nf6',60],['Nc6',40]],
'e4 e5 Nc3':[['Nf6',60],['Nc6',40]],
'e4 c5':[['Nf3',70],['Nc3',20],['c3',10]],
'e4 c5 Nf3':[['d6',45],['Nc6',35],['e6',20]],
'e4 c5 Nf3 d6':[['d4',90],['Bb5+',10]],
'e4 c5 Nf3 Nc6':[['d4',80],['Bb5',20]],
'e4 c5 Nf3 e6':[['d4',100]],
'e4 c5 Nf3 d6 d4':[['cxd4',100]],
'e4 c5 Nf3 Nc6 d4':[['cxd4',100]],
'e4 c5 Nf3 e6 d4':[['cxd4',100]],
'e4 e6':[['d4',100]],'e4 e6 d4':[['d5',100]],'e4 e6 d4 d5':[['Nc3',45],['e5',30],['Nd2',25]],
'e4 c6':[['d4',100]],'e4 c6 d4':[['d5',100]],'e4 c6 d4 d5':[['Nc3',50],['e5',35],['exd5',15]],
'e4 d5':[['exd5',100]],'e4 d5 exd5':[['Qxd5',60],['Nf6',40]],
'e4 d6':[['d4',100]],'e4 d6 d4':[['Nf6',100]],
'd4 d5':[['c4',55],['Nf3',25],['Bf4',20]],
'd4 d5 c4':[['e6',45],['c6',40],['dxc4',15]],
'd4 d5 c4 e6':[['Nc3',60],['Nf3',40]],
'd4 d5 c4 c6':[['Nf3',60],['Nc3',40]],
'd4 d5 Nf3':[['Nf6',70],['c6',30]],
'd4 d5 Bf4':[['Nf6',60],['c5',40]],
'd4 Nf6':[['c4',70],['Nf3',20],['Bf4',10]],
'd4 Nf6 c4':[['e6',50],['g6',50]],
'd4 Nf6 c4 e6':[['Nc3',50],['Nf3',50]],
'd4 Nf6 c4 g6':[['Nc3',100]],
'd4 Nf6 c4 g6 Nc3':[['Bg7',60],['d5',40]],
'Nf3 d5':[['d4',60],['g3',40]],'Nf3 Nf6':[['c4',50],['d4',50]],
'c4 e5':[['Nc3',100]],'c4 Nf6':[['Nc3',60],['Nf3',40]],'c4 c5':[['Nc3',60],['Nf3',40]]};
function bookMoves(sans){return BOOKT[sans.join(' ')]||null}
function pickBook(sans,elo,rnd){rnd=rnd||Math.random;var b=bookMoves(sans);if(!b)return null;var p=elo<700?.35:elo<1000?.7:.92;if(rnd()>p)return null;var tot=b.reduce(function(a,x){return a+x[1]},0),r=rnd()*tot;for(var i=0;i<b.length;i++){r-=b[i][1];if(r<=0)return b[i][0]}return b[0][0]}
function isBook(sans,san){var b=bookMoves(sans);return !!b&&b.some(function(x){return x[0]==san})}

/* ---- game phase and plans ---- */
var HOME={w:{b1:'n',g1:'n',c1:'b',f1:'b'},b:{b8:'n',g8:'n',c8:'b',f8:'b'}};
function undeveloped(B,c){var h=HOME[c],n=0;for(var s in h)if(B[s]&&B[s].c==c&&B[s].t==h[s])n++;return n}
function countT(B,t){var n=0;for(var s in B)if(B[s].t==t)n++;return n}
function phaseInfo(B,full){var np=nonPawn(B),q=countT(B,'q'),und=undeveloped(B,'w')+undeveloped(B,'b');
  if(np<=20||(q==0&&np<=30))return {ph:'end',why:q==0?'The queens are off and only a few pieces remain.':'Most of the pieces have been traded.'};
  if(full<=5||(full<=14&&und>=3))return {ph:'open',why:'Both sides are still bringing pieces out.'};
  return {ph:'mid',why:'Most pieces are developed, so the real fight starts.'}}
var PH_NAME={open:'Opening',mid:'Middlegame',end:'Endgame'};
var PH_SHIFT={'open>mid':'New priorities: king safety, rooks to open files, and finding targets.','mid>end':'New priorities: activate your king and create or stop passed pawns.','open>end':'Heavy trades skipped the middlegame. Activate your king and count pawns.','mid>open':'','end>mid':''};
function castledSq(c,k){return c=='w'?['g1','h1','c1','b1'].indexOf(k)>=0:['g8','h8','c8','b8'].indexOf(k)>=0}
function shield(B,c){var k=kingSq(B,c),q=xy(k),d=c=='w'?1:-1,n=0;for(var x=q[0]-1;x<=q[0]+1;x++)for(var dy=1;dy<=2;dy++){if(!inb(x,q[1]+d*dy))continue;var t=B[sqn(x,q[1]+d*dy)];if(t&&t.t=='p'&&t.c==c){n++;break}}return n}
function openFiles(B){var out=[];for(var x=0;x<8;x++){var f=FILES[x],has=false;for(var s in B)if(s[0]==f&&B[s].t=='p')has=true;if(!has)out.push(f)}return out}
function passers(B,c){return Object.keys(B).filter(function(s){return B[s].c==c&&B[s].t=='p'&&isPassed(B,s)})}
function isolatedP(B,s){var f=s.charCodeAt(0)-97,c=B[s].c;for(var q in B){var p=B[q];if(p.t=='p'&&p.c==c){var g=q.charCodeAt(0)-97;if(Math.abs(g-f)==1)return false}}return true}
function outpost(B,s){var p=B[s],q=xy(s),rel=p.c=='w'?q[1]:7-q[1];if(rel<3||rel>5)return false;for(var t in B){var e=B[t];if(e.t!='p'||e.c==p.c)continue;var r=xy(t);if(Math.abs(r[0]-q[0])==1&&(p.c=='w'?r[1]>q[1]:r[1]<q[1]))return false}return true}
function rooksConnected(B,c){var rk=c=='w'?0:7,rs=Object.keys(B).filter(function(s){return B[s].c==c&&B[s].t=='r'&&xy(s)[1]==rk}).map(function(s){return xy(s)[0]}).sort();if(rs.length<2)return false;for(var x=rs[0]+1;x<rs[1];x++)if(B[sqn(x,rk)])return false;return true}
function planFor(fen,me){
  var P=parseFen(fen),B=P.B,full=P.full,ph=phaseInfo(B,full).ph,op=other(me),cr=fen.split(' ')[2],k=kingSq(B,me),tiers=[],warns=[];
  var d=material(B,me)-material(B,op),mine=function(t){return Object.keys(B).filter(function(s){return B[s].c==me&&B[s].t==t})};
  function I(done,todo,did){return {st:done?'done':'todo',t:done?did:todo}}
  var of=openFiles(B),half=[];for(var x=0;x<8;x++){var f=FILES[x];if(of.indexOf(f)<0&&!Object.keys(B).some(function(s){return s[0]==f&&B[s].t=='p'&&B[s].c==me}))half.push(f)}
  var rookOpen=mine('r').some(function(s){return of.indexOf(s[0])>=0||half.indexOf(s[0])>=0});
  var loose=Object.keys(B).filter(function(s){return B[s].c==me&&'nbrq'.indexOf(B[s].t)>=0&&!attackers(B,s,me).length&&attackers(B,s,op).length});
  if(ph=='open'){
    var h=HOME[me],kn=2-Object.keys(h).filter(function(s){return h[s]=='n'&&B[s]&&B[s].c==me&&B[s].t=='n'}).length,bi=2-Object.keys(h).filter(function(s){return h[s]=='b'&&B[s]&&B[s].c==me&&B[s].t=='b'}).length;
    var ctr=['d4','e4','d5','e5'].some(function(s){return B[s]&&B[s].c==me&&B[s].t=='p'});
    tiers.push({name:'Foundation',items:[I(ctr,'Put a pawn in the center ('+(me=='w'?'d4 or e4':'d5 or e5')+').','Pawn in the center.'),I(kn>=2,'Develop both knights ('+kn+' of 2 out).','Both knights developed.'),I(bi>=2,'Develop both bishops ('+bi+' of 2 out).','Both bishops developed.')]});
    var cas=castledSq(me,k),qh=me=='w'?'d1':'d8',qOff=!(B[qh]&&B[qh].t=='q'&&B[qh].c==me);
    tiers.push({name:'King safety',items:[I(cas,(me=='w'?/[KQ]/:/[kq]/).test(cr)?'Castle your king.':'Tuck your king toward a corner (castling is gone).','King castled.'),I(rooksConnected(B,me)||(qOff&&cas),'Move the queen up one square so your rooks connect.','Rooks connected.')]});
    var rc=mine('r').some(function(s){return 'de'.indexOf(s[0])>=0||of.indexOf(s[0])>=0||half.indexOf(s[0])>=0});
    tiers.push({name:'Coordination',items:[I(rc,'Bring a rook to the d- or e-file, or any open file.','Rook on a central or open file.')]});
    if(qOff&&full<=7&&!cas)warns.push('Your queen came out early. Expect to be chased.');
  }else if(ph=='mid'){
    var safe=castledSq(me,k)&&shield(B,me)>=2;
    tiers.push({name:'Safety',items:[I(safe,'Shelter your king: keep two or three pawns in front of it.','King sheltered.'),I(!loose.length,'Protect your loose '+loose.map(function(s){return NAME[B[s].t]+' on '+s}).join(', ')+'.','No loose pieces.')]});
    var worst=null,wa=99;Object.keys(B).forEach(function(s){if(B[s].c!=me||'nb'.indexOf(B[s].t)<0)return;var a=attacks(B,s).filter(function(q){return !B[q]||B[q].c!=me}).length;if(a<wa){wa=a;worst=s}});
    var kn2=mine('n'),post=kn2.some(function(s){return outpost(B,s)});
    var act=[I(rookOpen,(of.length?'Put a rook on the open '+of[0]+'-file.':'Put a rook on a half-open file.'),'Rook on an open file.'),I(!worst||wa>=4,worst?'Activate your '+NAME[B[worst].t]+' on '+worst+' (it reaches only '+wa+' squares).':'','All minor pieces active.')];
    if(kn2.length)act.push(I(post,'Find an outpost for a knight: a square on their half their pawns cannot attack.','Knight on an outpost.'));
    tiers.push({name:'Activity',items:act});
    var plan=[],iso=Object.keys(B).filter(function(s){return B[s].c==op&&B[s].t=='p'&&isolatedP(B,s)}),ok=kingSq(B,op);
    if(d>=2)plan.push(I(nonPawn(B)<=30,'You are up '+d+'. Trade pieces to cash in.','Pieces traded down while ahead.'));
    if(iso.length){var tgt=iso[0];plan.push(I(attackers(B,tgt,me).length>=2,'Pile up on their isolated pawn on '+tgt+'.','Two attackers on their weak pawn on '+tgt+'.'))}
    if(castledSq(me,k)&&castledSq(op,ok)&&Math.abs(xy(k)[0]-xy(ok)[0])>=4)plan.push({st:'todo',t:'Kings castled on opposite sides: push pawns at their king.'});
    if(!plan.length)plan.push({st:'todo',t:'Prepare a pawn break to open lines for your rooks.'});
    tiers.push({name:'Plan',items:plan});
    if(d<=-2)warns.push('You are down '+(-d)+'. Avoid trades and look for active play.');
  }else{
    var cx=xy(k),dist=Math.max(Math.abs(cx[0]-3.5),Math.abs(cx[1]-3.5))-0.5;
    tiers.push({name:'King',items:[I(dist<=1,'March your king toward the center.','King active in the center.')]});
    var mp=passers(B,me),tp=passers(B,op),pw=[I(mp.length>0,'Create a passed pawn where you have more pawns.','Passed pawn on '+mp.join(', ')+'.')];
    if(tp.length){var blocked=tp.every(function(s){var q=xy(s),f=sqn(q[0],q[1]+(op=='w'?1:-1));return B[f]&&B[f].c==me});pw.push(I(blocked,'Block their passed pawn on '+tp.join(', ')+', ideally with your king.','Their passed pawns are blocked.'))}
    tiers.push({name:'Pawns',items:pw});
    var conv=[];if(mine('r').length&&mp.length){var rb=mp.some(function(s){return mine('r').some(function(r){return r[0]==s[0]&&(me=='w'?+r[1]<+s[1]:+r[1]>+s[1])})});conv.push(I(rb,'Put a rook behind your passed pawn.','Rook behind your passed pawn.'))}
    var adv=mp.some(function(s){var r=+s[1];return me=='w'?r>=6:r<=3});conv.push(I(adv,'Push a passed pawn to the 6th rank.','Passed pawn on the 6th rank.'));
    tiers.push({name:'Conversion',items:conv});
    if(d>=2)warns.push('You are ahead. Trade pieces, not pawns.');else if(d<=-2)warns.push('You are behind. Trade pawns, keep pieces, and fight for a draw.');
  }
  var cur=tiers.findIndex(function(t){return t.items.some(function(i){return i.st!='done'})});
  return {ph:ph,tiers:tiers,cur:cur<0?tiers.length:cur,warns:warns}}

/* ---- right now: threats and opportunities ---- */
function nowItems(fen,me,U,T,swing){
  var P=parseFen(fen),B=P.B,op=other(me),g=new Chess(fen),thr=[],opp=[];
  function nm(s){return NAME[B[s].t]+' on '+s}
  if(g.in_check())thr.push({t:'You are in check. Move the king, block, or capture the checker.'});
  Object.keys(B).forEach(function(s){if(B[s].c!=me||!enPrise(B,s))return;var at=attackers(B,s,op).sort(function(a,b){return V[B[a].t]-V[B[b].t]})[0];var df=attackers(B,s,me).length;
    thr.push({t:'Your '+nm(s)+' is '+(df?'attacked by a cheaper '+NAME[B[at].t]:'hanging: attacked and undefended')+'.',a:{from:at,to:s,c:'r'}})});
  if(T&&T.line&&T.gain>=120){var tm=mvFromUci(T.fen,T.line.uci);if(tm){var tx=explainMove(T.fen,tm,T.line.pv,me),isMate=T.line.mate!=null&&T.line.mate>0;
    var gainM=pvMat(T.fen,T.line.pv,4,op),atk=tx.lines.find(function(x){return /Fork|Attacks|Captures|Pins|Skewer|Discovered|Check/.test(x)});
    var dup=thr.some(function(o){return o.a&&o.a.to==tm.to});
    if(!dup&&(isMate||atk||gainM>=1))thr.push({t:isMate?'They threaten checkmate with '+tm.san+'.':'They threaten '+tm.san+'. '+(atk||('That would win about '+gainM+' point'+(gainM>1?'s':'')+' of material after '+pvSan(T.fen,T.line.pv,Math.min(4,T.line.pv.length))+'.')),a:{from:tm.from,to:tm.to,c:'r'}})}}
  pinsSk(B,op).forEach(function(r){if(r.k=='pin'&&B[r.a].c==me)thr.push({t:'Your '+nm(r.a)+' is pinned to your '+NAME[B[r.b].t]+'. Moving it would lose material.',a:{from:r.by,to:r.b,c:'r'}})});
  var best=U&&U[0];
  if(best){var bm=mvFromUci(fen,best.uci),bx=bm?explainMove(fen,bm,best.pv,me):{tags:[]};
    if(best.mate!=null&&best.mate>0)opp.push({t:'You have a forced checkmate in '+best.mate+'. Start with checks.',a:{from:bm.from,to:bm.to,c:'g'},hide:1});
    else if(U.length>1&&scoreOf(U[0])-scoreOf(U[1])>=150&&scoreOf(U[0])>-300){var th=bx.tags.filter(function(t){return t.cat=='attack'})[0]||bx.tags[0];opp.push({t:'A tactic is on the board'+(th?': think '+th.n.toLowerCase():'')+'. One move is far stronger than the rest.',a:{from:bm.from,to:bm.to,c:'g'},hide:1})}}
  Object.keys(B).forEach(function(s){if(B[s].c!=op||!enPrise(B,s)||!U)return;var win=U.slice(0,3).filter(function(l){return l.uci.slice(2,4)==s&&scoreOf(l)>=scoreOf(U[0])-60})[0];
    if(win&&!opp.some(function(o){return o.a&&o.a.to==s}))opp.push({t:'Their '+nm(s)+' is loose. You can win it.',a:{from:win.uci.slice(0,2),to:s,c:'g'},hide:1})});
  pinsSk(B,me).forEach(function(r){if(r.k=='pin'&&B[r.a].c==op)opp.push({t:'Their '+nm(r.a)+' is pinned to their '+NAME[B[r.b].t]+'. Pile up pressure on it.',a:{from:r.by,to:r.a,c:'g'}})});
  var ph=phaseInfo(B,P.full).ph,ok=kingSq(B,op);
  if(ph=='mid'&&!castledSq(op,ok)&&'de'.indexOf(ok[0])>=0&&shield(B,op)<2)opp.push({t:'Their king is stuck in the center. Open lines toward it.'});
  if(swing>=150)opp.unshift({t:'Their last move was a mistake. Look for a way to punish it.'});
  return {thr:thr.slice(0,4),opp:opp.slice(0,4)}}

//</logic>
