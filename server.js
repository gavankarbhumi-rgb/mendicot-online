const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const crypto = require('crypto');
const path = require('path');
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true } });
app.use(express.static(path.join(__dirname, 'public')));
app.get('/ice-config',(req,res)=>{const iceServers=[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}];if(process.env.TURN_URL&&process.env.TURN_USERNAME&&process.env.TURN_CREDENTIAL)iceServers.push({urls:process.env.TURN_URL,username:process.env.TURN_USERNAME,credential:process.env.TURN_CREDENTIAL});res.json({iceServers,turnConfigured:iceServers.length>2});});
const rooms = new Map();
const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const rankValue = r => RANKS.indexOf(r);
const shuffle = a => { for (let i=a.length-1;i>0;i--) { const j=crypto.randomInt(i+1); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const safeName = n => String(n || '').trim().slice(0,18);
function maxSuitChoices(hand) {
  const counts = new Map(SUITS.map(s => [s, hand.filter(c => c.suit === s).length]));
  const max = Math.max(0, ...counts.values());
  return max ? SUITS.filter(s => counts.get(s) === max) : [];
}
function publicState(r, viewer) {
  const me = r.players.find(p => p.id === viewer);
  const viewerSeat = r.players.findIndex(p => p.id === viewer);
  const viewerTurn = viewerSeat === r.turn;
  const lead = r.trick[0]?.card.suit || null;
  const canChooseHukum = !!(r.hukumMode === 'banana' && !r.trump && viewerTurn && lead && me && !me.hand.some(c => c.suit === lead));
  return { code:r.code, maxPlayers:r.maxPlayers, playMode:r.playMode, hukumMode:r.hukumMode,
    hostId:r.hostId, players:r.players.map((p,i)=>({id:p.id,name:p.name,seat:i,team:i%2,connected:p.connected,bot:!!p.bot,handCount:p.hand.length})),
    status:r.status, phase:r.phase, turn:r.turn, trick:r.trick, scores:r.scores, tricks:r.tricks,
    trump:r.trump, hand:me?.hand || [], currentViewer:viewer, lastTrick:r.lastTrick, message:r.message,
    chat:r.chat.slice(-40), leadSuit:lead, canChooseHukum, eligibleHukumSuits:canChooseHukum ? maxSuitChoices(me.hand) : [], revealUsed:r.revealUsed, canReveal:!!(r.hukumMode==='chupana' && !r.revealUsed && r.trick.length && r.turn===r.players.findIndex(p=>p.id===viewer) && !me?.hand.some(c=>c.suit===r.trick[0].card.suit)),
    hiddenRevealed:r.hiddenRevealed, hiddenCard:r.hiddenRevealed?r.hiddenCard:null };
}
function emitRoom(r) { for (const p of r.players) if (!p.bot) io.to(p.id).emit('state', publicState(r,p.id)); }
function makeRoom(code,n,host,playMode,hukumMode) { return {code,maxPlayers:n,playMode,hukumMode,hostId:host.id,players:[{...host,hand:[],connected:true,bot:false}],status:'lobby',phase:'lobby',turn:0,trick:[],scores:[0,0],tricks:[0,0],trump:null,round:1,lastTrick:null,message:'Waiting for players',chat:[],revealUsed:false,hiddenOwner:null,hiddenCard:null,hiddenRevealed:false}; }
function finishTrick(r) {
  const leadSuit=r.trick[0].card.suit;
  let winner=r.trick[0];
  for (const x of r.trick.slice(1)) {
    const a=x.card,b=winner.card;
    const aTrump=!!r.trump && a.suit===r.trump, bTrump=!!r.trump && b.suit===r.trump;
    const beats = (aTrump && !bTrump) ||
      (aTrump && bTrump && rankValue(a.rank)>rankValue(b.rank)) ||
      (!aTrump && !bTrump && a.suit===leadSuit && b.suit!==leadSuit) ||
      (!aTrump && !bTrump && a.suit===leadSuit && b.suit===leadSuit && rankValue(a.rank)>rankValue(b.rank));
    if(beats) winner=x;
  }
  const team=winner.seat%2, tens=r.trick.filter(x=>x.card.rank==='10').length;
  r.scores[team]+=tens; r.tricks[team]++;
  r.lastTrick={winner:r.players[winner.seat].name,team,tens,cards:r.trick.map(x=>({name:r.players[x.seat].name,card:x.card}))};
  r.turn=winner.seat;
  // Keep all four played cards visible so every player can see the completed trick.
  r.phase='trick-won';
  const gameFinished=r.players.every(p=>p.hand.length===0);
  if (gameFinished) {
    r.status='finished'; r.phase='finished';
    const w=r.scores[0]===r.scores[1]?'Draw':r.scores[0]>r.scores[1]?'Team A':'Team B';
    r.message=`${w} wins! Team A: ${r.scores[0]} · Team B: ${r.scores[1]}`;
    emitRoom(r);
  } else {
    r.message=`${r.players[winner.seat].name} won the trick.`;
    emitRoom(r);
    const completedTrick=r.trick;
    setTimeout(()=>{
      if (r.trick!==completedTrick || r.status!=='playing' || r.phase!=='trick-won') return;
      r.trick=[];
      r.phase='playing';
      emitRoom(r);
      botStep(r);
    },2600);
  }
}
function deal(r) {
  if (r.playMode==='computer') while (r.players.length<r.maxPlayers) { const i=r.players.length; r.players.push({id:`bot-${r.code}-${i}`,name:`Computer ${i+1}`,hand:[],connected:true,bot:true}); }
  const deck=shuffle(SUITS.flatMap(s=>RANKS.map(rank=>({suit:s,rank,id:`${rank}${s}`}))));
  const per=Math.floor(52/r.maxPlayers); let cursor=0;
  r.players.forEach(p=>{p.hand=deck.slice(cursor,cursor+per);cursor+=per;});
  r.trick=[]; r.turn=0; r.scores=[0,0]; r.tricks=[0,0]; r.lastTrick=null; r.trump=null; r.revealUsed=false; r.hiddenRevealed=false; r.hiddenOwner=null; r.hiddenCard=null;
  if (r.hukumMode==='chupana') {
    const owner=crypto.randomInt(r.players.length); r.hiddenOwner=owner;
    r.hiddenCard=r.players[owner].hand.splice(crypto.randomInt(r.players[owner].hand.length),1)[0];
    // Keep equal playable hand sizes so every trick has one card from each seat.
    for(let i=0;i<r.players.length;i++) if(i!==owner) r.players[i].hand.pop();
    r.status='playing';r.phase='playing';r.message='Hukum Chupana: hidden card is sealed. Play begins!';
  } else { r.status='playing';r.phase='playing';r.message='Hukum Banana: hukum is not made yet. The first player unable to follow the lead suit will make it.'; }
}
function botStep(r) {
  if(r.status!=='playing'||r.phase!=='playing'||!r.players[r.turn]?.bot) return;
  setTimeout(()=>{
    if(r.status!=='playing'||r.phase!=='playing'||!r.players[r.turn]?.bot)return;
    const p=r.players[r.turn],lead=r.trick[0]?.card.suit;
    const choices=lead&&p.hand.some(c=>c.suit===lead)?p.hand.filter(c=>c.suit===lead):p.hand;
    if(!choices.length)return;
    const leadSuit=r.trick[0]?.card.suit;
    if(r.hukumMode==='banana' && leadSuit && !p.hand.some(c=>c.suit===leadSuit) && !r.trump){
      const options=maxSuitChoices(p.hand); r.trump=options[crypto.randomInt(options.length)];
      r.message=`${p.name} could not follow ${leadSuit} and chose ${r.trump} as HUKUM for this game.`;
    }
    const card=choices[crypto.randomInt(choices.length)],seat=r.turn;
    p.hand=p.hand.filter(c=>c.id!==card.id);r.trick.push({seat,card});
    if(r.trick.length===r.maxPlayers){finishTrick(r);}else{r.turn=(r.turn+1)%r.maxPlayers;emitRoom(r);botStep(r);}
  },650+crypto.randomInt(700));
}
function validMember(r,id){return r?.players.findIndex(p=>p.id===id) ?? -1;}
io.on('connection',socket=>{
  socket.on('createRoom',(data={},cb=()=>{})=>{
    const n=Number(data.maxPlayers),name=safeName(data.name),playMode=data.playMode==='computer'?'computer':'friends',hukumMode=data.hukumMode==='chupana'?'chupana':'banana';
    if(![4,6,8].includes(n))return cb({error:'Choose 4, 6 or 8 players.'}); if(!name)return cb({error:'Enter your name.'});
    let code;do{code=crypto.randomBytes(3).toString('hex').toUpperCase();}while(rooms.has(code));
    const r=makeRoom(code,n,{id:socket.id,name},playMode,hukumMode);rooms.set(code,r);socket.join(code);cb({ok:true,code});emitRoom(r);
  });
  socket.on('joinRoom',(data={},cb=()=>{})=>{
    const r=rooms.get(String(data.code||'').toUpperCase()),name=safeName(data.name);
    if(!r)return cb({error:'Room not found.'}); if(r.playMode==='computer')return cb({error:'This is a computer game, not an online friends room.'});
    if(r.status!=='lobby')return cb({error:'This game has already started.'});if(r.players.length>=r.maxPlayers)return cb({error:'Room is full.'});if(!name)return cb({error:'Enter your name.'});
    r.players.push({id:socket.id,name,hand:[],connected:true,bot:false});socket.join(r.code);cb({ok:true,code:r.code});emitRoom(r);
  });
  socket.on('startGame',({code}={})=>{const r=rooms.get(code);if(!r||r.hostId!==socket.id||r.status!=='lobby')return;if(r.playMode==='friends'&&r.players.length!==r.maxPlayers)return;r.players=r.players.filter(p=>p.connected||p.bot);deal(r);emitRoom(r);botStep(r);});
  socket.on('chooseTrump',({code,suit}={})=>{const r=rooms.get(code);if(!r||r.status!=='playing'||r.hukumMode!=='banana'||r.trump||!SUITS.includes(suit))return;const seat=validMember(r,socket.id),p=r.players[seat],lead=r.trick[0]?.card.suit;if(seat!==r.turn||seat<0||!lead||p.hand.some(c=>c.suit===lead))return;const allowed=maxSuitChoices(p.hand);if(!allowed.includes(suit))return;r.trump=suit;r.message=`${p.name} chose ${suit} as HUKUM for this game.`;emitRoom(r);botStep(r);});
  socket.on('playCard',({code,cardId}={})=>{const r=rooms.get(code);if(!r||r.status!=='playing'||r.phase!=='playing')return;const seat=validMember(r,socket.id);if(seat!==r.turn||r.players[seat]?.bot)return;const p=r.players[seat],idx=p.hand.findIndex(c=>c.id===cardId);if(idx<0)return;const c=p.hand[idx],lead=r.trick[0]?.card.suit;if(lead&&p.hand.some(x=>x.suit===lead)&&c.suit!==lead)return;if(r.hukumMode==='banana'&&lead&&!r.trump&&!p.hand.some(x=>x.suit===lead))return;p.hand.splice(idx,1);r.trick.push({seat,card:c});if(r.trick.length===r.maxPlayers){finishTrick(r);}else{r.turn=(r.turn+1)%r.maxPlayers;emitRoom(r);botStep(r);}});
  socket.on('revealHukum',({code}={})=>{const r=rooms.get(code);if(!r||r.status!=='playing'||r.hukumMode!=='chupana'||r.revealUsed||!r.trick.length)return;const seat=validMember(r,socket.id);if(seat!==r.turn||seat<0)return;const p=r.players[seat],lead=r.trick[0].card.suit;if(p.hand.some(c=>c.suit===lead))return;r.revealUsed=true;r.hiddenRevealed=true;r.trump=r.hiddenCard.suit;r.message=`HUKUM REVEALED: ${r.hiddenCard.rank}${r.hiddenCard.suit} · ${r.trump} is now trump!`;emitRoom(r);});
  socket.on('chatMessage',({code,message}={})=>{const r=rooms.get(code),p=r?.players.find(x=>x.id===socket.id);if(!p)return;const clean=String(message||'').trim().slice(0,180);if(!clean)return;r.chat.push({name:p.name,message:clean});io.to(code).emit('chatUpdate',r.chat.slice(-40));});
  // WebRTC signaling: audio stays peer-to-peer; Socket.IO only exchanges connection setup messages.
  socket.on('voice:join',({code}={})=>{const r=rooms.get(code);if(!r||validMember(r,socket.id)<0)return;socket.join(`voice:${code}`);const peers=r.players.filter(p=>!p.bot&&p.id!==socket.id&&io.sockets.sockets.get(p.id)?.rooms.has(`voice:${code}`)).map(p=>({id:p.id,name:p.name}));socket.emit('voice:peers',peers);socket.to(`voice:${code}`).emit('voice:peer-joined',{id:socket.id,name:r.players.find(p=>p.id===socket.id)?.name});});
  socket.on('voice:signal',({to,signal}={})=>{if(to&&signal)io.to(to).emit('voice:signal',{from:socket.id,signal});});
  socket.on('voice:leave',({code}={})=>{socket.to(`voice:${code}`).emit('voice:peer-left',{id:socket.id});socket.leave(`voice:${code}`);});
  socket.on('disconnect',()=>{for(const r of rooms.values()){const p=r.players.find(x=>x.id===socket.id);if(p){p.connected=false;if(r.status==='lobby')r.players=r.players.filter(x=>x.id!==socket.id);emitRoom(r);}}});
});
server.listen(process.env.PORT||3000,()=>console.log('Mendicot server ready'));
