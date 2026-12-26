const socket=io();
let mode='create',size=4,playMode='friends',hukumMode='banana',roomCode=null,myId=null,state=null,revealChoiceOpen=false;
const $=id=>document.getElementById(id);
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{mode=b.dataset.tab;document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));$('createFields').classList.toggle('hidden',mode!=='create');$('joinFields').classList.toggle('hidden',mode!=='join');$('enterBtn').innerHTML=(mode==='create'?'CREATE PRIVATE TABLE':'JOIN TABLE')+' <span>→</span>';$('error').textContent='';});
document.querySelectorAll('.size[data-size]').forEach(b=>b.onclick=()=>{size=+b.dataset.size;document.querySelectorAll('.size[data-size]').forEach(x=>x.classList.toggle('selected',x===b));});
document.querySelectorAll('.size[data-mode]').forEach(b=>b.onclick=()=>{playMode=b.dataset.mode;document.querySelectorAll('.size[data-mode]').forEach(x=>x.classList.toggle('selected',x===b));});
document.querySelectorAll('.size[data-hukum]').forEach(b=>b.onclick=()=>{hukumMode=b.dataset.hukum;document.querySelectorAll('.size[data-hukum]').forEach(x=>x.classList.toggle('selected',x===b));});
$('enterBtn').onclick=()=>{const name=$('playerName').value.trim();$('error').textContent='';if(!name){$('error').textContent='Please enter your name.';return;}const event=mode==='create'?'createRoom':'joinRoom';const data=mode==='create'?{name,maxPlayers:size,playMode,hukumMode}:{name,code:$('roomCode').value.trim().toUpperCase()};socket.emit(event,data,res=>{if(res.error){$('error').textContent=res.error;return;}roomCode=res.code;myId=socket.id;show('lobby');$('codeDisplay').textContent=roomCode;});};
function show(id){['home','lobby','game'].forEach(x=>$(x).classList.toggle('hidden',x!==id));}
$('copyCode').onclick=()=>navigator.clipboard.writeText(roomCode).then(()=>$('copyCode').textContent='COPIED').catch(()=>$('copyCode').textContent=roomCode);
$('startBtn').onclick=()=>{socket.emit('startGame',{code:roomCode});$('lobbyError').textContent='';};
socket.on('state',s=>{state=s;roomCode=s.code;if(s.status==='lobby'){show('lobby');$('codeDisplay').textContent=s.code;$('playerCount').textContent=`${s.players.length} / ${s.maxPlayers}`;$('players').innerHTML=Array.from({length:s.maxPlayers},(_,i)=>{const p=s.players[i],waiting=s.playMode==='computer'&&!p;return `<div class="player"><div class="avatar">${p?(p.bot?'🤖':'♟'):'＋'}</div><strong>${p?esc(p.name):(waiting?'Computer player':'Waiting for player')}</strong><small>${p?(i%2===0?'TEAM A':'TEAM B'):(waiting?'AUTO-FILL':'OPEN SEAT')}</small></div>`}).join('');$('startBtn').disabled=!(s.hostId===socket.id&&(s.playMode==='computer'||s.players.length===s.maxPlayers));$('startBtn').textContent=s.hostId===socket.id?'START GAME →':'WAITING FOR HOST';$('lobbyError').textContent=s.playMode==='computer'?'Computer players will fill the remaining seats when you start.':'';}else{show('game');renderGame(s);}});
function faceCard(card, compact=false){
 const red=['♥','♦'].includes(card.suit);
 return `<div class="card-face ${red?'red-suit':''} ${compact?'compact':''}"><div class="corner top"><b>${esc(card.rank)}</b><span>${card.suit}</span></div><div class="pip">${card.suit}</div><div class="corner bottom"><b>${esc(card.rank)}</b><span>${card.suit}</span></div></div>`;
}
function renderGame(s){
 $('gameCode').textContent=s.code;
 $('trump').textContent=s.trump||'—';
 $('hukumModeLabel').textContent=s.trump?`${s.trump} IS HUKUM`:'NOT MADE · FIRST VOID PLAYER REVEALS';
 $('scoreA').textContent=s.scores[0];$('scoreB').textContent=s.scores[1];
 const me=s.players.findIndex(p=>p.id===socket.id),my=s.players[me];
 $('myName').textContent=my?`${my.name} · YOU`:'YOUR HAND';$('myTeam').textContent=my?`TEAM ${me%2===0?'A':'B'}`:'';$('handCount').textContent=`${s.hand.length} cards left`;
 const ring=$('seatRing');
 ring.innerHTML=s.players.map((p,i)=>{const rel=(i-me+s.players.length)%s.players.length;const angle=(rel/s.players.length)*Math.PI*2+Math.PI/2;const x=50+41*Math.cos(angle),y=50+41*Math.sin(angle);return `<div class="seat ${i===s.turn?'active':''} ${i===me?'mine':''}" style="left:${x}%;top:${y}%"><span class="seat-dot"></span><strong>${p.bot?'🤖 ':''}${esc(p.name)}${i===me?' · YOU':''}</strong><small>TEAM ${i%2===0?'A':'B'} · ${p.handCount} LEFT${i===s.turn?' · TURN':''}</small></div>`}).join('');
 const played=new Map(s.trick.map(x=>[x.seat,x]));
 $('trickCards').className=`trick-cards seats-${s.players.length}`;
 $('trickCards').innerHTML=Array.from({length:s.players.length},(_,rel)=>{const seat=(me+rel)%s.players.length,play=played.get(seat),p=s.players[seat];return `<div class="trick-slot ${play?'has-card':''}">${play?faceCard(play.card,true):'<div class="card-back"><span>♠</span></div>'}<small>${esc(p.name)}</small></div>`}).join('');
 const isMyTurn=s.players[s.turn]?.id===socket.id;
 $('turnMessage').textContent=s.canChooseHukum?'YOUR TURN · REVEAL HUKUM OR PLAY ANY CARD':isMyTurn?'YOUR TURN · PLAY A CARD':`${s.players[s.turn]?.name||'Player'} is playing…`;
 $('hand').innerHTML=s.hand.map(c=>`<button class="hand-card" data-card="${esc(c.id)}" ${!isMyTurn||s.phase!=='playing'?'disabled':''} aria-label="${esc(c.rank)} ${c.suit}">${faceCard(c)}</button>`).join('');
 document.querySelectorAll('.hand-card').forEach(b=>b.onclick=()=>socket.emit('playCard',{code:s.code,cardId:b.dataset.card}));
 $('revealWrap').classList.toggle('hidden',!!s.trump||!s.trick.length);
 $('revealBtn').disabled=!s.canReveal;
 $('revealBtn').textContent=(s.eligibleHukumSuits||[]).length===1?'✦ REVEAL HUKUM':'✦ REVEAL HUKUM';
 $('revealHint').textContent=s.canReveal?'You have no card of the lead suit — choose Hukum, or play any card':'Reveal Hukum is optional and available when you cannot follow the lead suit';
 $('revealBtn').onclick=()=>{const choices=s.eligibleHukumSuits||[];if(choices.length===1)socket.emit('revealHukum',{code:s.code,suit:choices[0]});else if(choices.length>1){revealChoiceOpen=true;$('trumpPicker').classList.remove('hidden');}};
 const picker=$('trumpPicker');picker.classList.toggle('hidden',!(s.canChooseHukum&&revealChoiceOpen));
 $('suitChoices').innerHTML=(s.eligibleHukumSuits||[]).map(suit=>`<button class="suit-choice ${['♥','♦'].includes(suit)?'red':''}" data-suit="${suit}" aria-label="Reveal ${suit} as Hukum">REVEAL ${suit}</button>`).join('');
 document.querySelectorAll('.suit-choice').forEach(b=>b.onclick=()=>{revealChoiceOpen=false;socket.emit('revealHukum',{code:s.code,suit:b.dataset.suit});});
 if(!s.canChooseHukum)revealChoiceOpen=false;
 $('lastTrick').textContent=s.lastTrick?`Last trick · ${s.lastTrick.winner} won · ${s.lastTrick.tens} ten(s) captured`:s.message||'';
 $('gameOver').classList.toggle('hidden',s.status!=='finished');if(s.status==='finished')$('gameOver').textContent=s.message;
 renderChat(s.chat||[]);
}
function esc(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
socket.on('connect',()=>{if(!myId)myId=socket.id;});socket.on('disconnect',()=>{$('error').textContent='Connection lost. Refresh and rejoin the room.';});
function renderChat(items){$('chatMessages').innerHTML=items.map(m=>`<div class="chat-line"><b>${esc(m.name)}</b>${esc(m.message)}</div>`).join('');$('chatMessages').scrollTop=$('chatMessages').scrollHeight;}
socket.on('chatUpdate',renderChat);$('chatForm').onsubmit=e=>{e.preventDefault();const message=$('chatInput').value.trim();if(!message||!roomCode)return;socket.emit('chatMessage',{code:roomCode,message});$('chatInput').value='';};

// WebRTC voice chat. A TURN server is recommended for reliable connections across restrictive mobile networks.
let localStream=null,voiceJoined=false,micOn=false,speakerOn=true;const peers=new Map();
const rtcConfig={iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}]};
async function joinVoice(){if(voiceJoined)return;try{const ice=await fetch('/ice-config').then(r=>r.json());rtcConfig.iceServers=ice.iceServers;localStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});localStream.getAudioTracks().forEach(t=>t.enabled=false);voiceJoined=true;$('voiceJoin').textContent='LEAVE VOICE';$('voiceStatus').textContent='Connected · mic muted';$('micToggle').disabled=false;$('ptt').disabled=false;$('speakerToggle').disabled=false;socket.emit('voice:join',{code:roomCode});}catch(e){$('voiceStatus').textContent='Mic permission denied';$('voiceJoin').textContent='TRY AGAIN';}}
function setMic(on){micOn=!!on;if(localStream)localStream.getAudioTracks().forEach(t=>t.enabled=micOn);$('micToggle').textContent=micOn?'🎙 MIC ON':'🎙 MIC OFF';$('voiceStatus').textContent=micOn?'Live microphone':'Connected · mic muted';}
function createPeer(id,initiate=false){if(peers.has(id))return peers.get(id);const pc=new RTCPeerConnection(rtcConfig);peers.set(id,pc);if(localStream)localStream.getTracks().forEach(t=>pc.addTrack(t,localStream));pc.onicecandidate=e=>{if(e.candidate)socket.emit('voice:signal',{to:id,signal:{candidate:e.candidate}});};pc.ontrack=e=>{let audio=document.getElementById(`audio-${id}`);if(!audio){audio=document.createElement('audio');audio.id=`audio-${id}`;audio.autoplay=true;audio.playsInline=true;document.body.appendChild(audio);}audio.srcObject=e.streams[0];audio.muted=!speakerOn;audio.play().catch(()=>{});};pc.onconnectionstatechange=()=>{if(['failed','closed','disconnected'].includes(pc.connectionState))removePeer(id);};if(initiate)pc.createOffer().then(o=>pc.setLocalDescription(o)).then(()=>socket.emit('voice:signal',{to:id,signal:{description:pc.localDescription}})).catch(()=>{});return pc;}
function removePeer(id){const pc=peers.get(id);if(pc)pc.close();peers.delete(id);document.getElementById(`audio-${id}`)?.remove();renderVoicePeers();}
function renderVoicePeers(){const names=[...peers.keys()].map(id=>state?.players.find(p=>p.id===id)?.name||'Player');$('voicePeers').textContent=names.length?`In voice: ${names.join(', ')}`:'';}
socket.on('voice:peers',list=>{list.forEach(p=>createPeer(p.id,true));renderVoicePeers();});socket.on('voice:peer-joined',p=>{createPeer(p.id,false);renderVoicePeers();});socket.on('voice:peer-left',p=>removePeer(p.id));
socket.on('voice:signal',async({from,signal})=>{try{const pc=createPeer(from,false);if(signal.description){await pc.setRemoteDescription(signal.description);if(signal.description.type==='offer'){const answer=await pc.createAnswer();await pc.setLocalDescription(answer);socket.emit('voice:signal',{to:from,signal:{description:pc.localDescription}});}}else if(signal.candidate)await pc.addIceCandidate(signal.candidate);}catch(e){console.warn('Voice signaling error',e);}});
$('voiceJoin').onclick=async()=>{if(voiceJoined){socket.emit('voice:leave',{code:roomCode});peers.forEach((_,id)=>removePeer(id));localStream?.getTracks().forEach(t=>t.stop());localStream=null;voiceJoined=false;setMic(false);$('voiceJoin').textContent='JOIN VOICE';$('micToggle').disabled=$('ptt').disabled=$('speakerToggle').disabled=true;$('voiceStatus').textContent='Not connected';}else await joinVoice();};
$('micToggle').onclick=()=>setMic(!micOn);$('ptt').addEventListener('pointerdown',e=>{e.preventDefault();if(voiceJoined)setMic(true);});['pointerup','pointerleave','pointercancel'].forEach(ev=>$('ptt').addEventListener(ev,()=>{if(voiceJoined)setMic(false);}));$('speakerToggle').onclick=()=>{speakerOn=!speakerOn;document.querySelectorAll('audio[id^="audio-"]').forEach(a=>a.muted=!speakerOn);$('speakerToggle').textContent=speakerOn?'🔊 SPEAKER ON':'🔇 SPEAKER OFF';};
window.addEventListener('beforeunload',()=>{if(voiceJoined)socket.emit('voice:leave',{code:roomCode});localStream?.getTracks().forEach(t=>t.stop());});
