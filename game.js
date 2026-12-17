(() => {
'use strict';
const canvas=document.getElementById('scene'),ctx=canvas.getContext('2d');
const $=id=>document.getElementById(id);
const screens=['homeScreen','briefingScreen','pauseScreen','resultScreen'];
let W=0,H=0,dpr=1,mode='home',missionIndex=0,zoom=4,aim={x:0,y:0},dragging=false,last={x:0,y:0};
let breathHeld=false,shotCount=0,hits=0,startedAt=0,elapsed=0,toastTimer=null,animation=0;
let wind={speed:2.4,dir:1},target={x:.63,y:.52,alive:true,identified:false},shots=[];
const missions=[
 {name:'OPERATION: BLACK ECHO',area:'NORTH RIDGE',weather:'CROSSWIND / LIGHT FOG',objective:'IDENTIFY THE COURIER',brief:'A surveillance team has gone dark near the old relay station. Locate the courier carrying a sealed intel case. Identify the correct figure before taking the shot.',range:420},
 {name:'OPERATION: DUST VEIL',area:'DRY RIVER BASIN',weather:'GUSTING WIND / CLEAR',objective:'SECURE THE SIGNAL',brief:'A hostile signal operator is moving between abandoned structures. Observe the area, identify the marked operator, and complete the training objective.',range:610},
 {name:'OPERATION: NIGHT GLASS',area:'COASTAL OUTPOST',weather:'LOW LIGHT / SEA BREEZE',objective:'CONFIRM THE TARGET',brief:'A final field exercise tests patience and observation. Find the correct silhouette among decoys and make one controlled shot.',range:535}
];
function resize(){dpr=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=Math.floor(W*dpr);canvas.height=Math.floor(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
addEventListener('resize',resize);resize();
function showScreen(id){screens.forEach(s=>$(s).classList.add('hidden'));if(id)$(id).classList.remove('hidden');$('gameHud').classList.toggle('hidden',id!=='game');}
function setMission(i){missionIndex=i%missions.length;const m=missions[missionIndex];$('briefTitle').textContent=m.name;$('briefText').textContent=m.brief;$('briefArea').textContent=m.area;$('briefWeather').textContent=m.weather;$('briefObjective').textContent='OBSERVE / IDENTIFY';$('missionName').textContent=m.name;$('objectiveText').textContent=m.objective;$('rangeReadout').textContent=m.range+' m';$('windReadout').textContent=wind.speed.toFixed(1)+' m/s '+(wind.dir>0?'↗':'↖');target={x:.58+Math.random()*.12,y:.49+Math.random()*.08,alive:true,identified:false};zoom=4;aim={x:0,y:0};shots=[];shotCount=0;hits=0;}
function startBrief(i){mode=i===-1?'free':'campaign';setMission(i<0?Math.floor(Math.random()*missions.length):i);showScreen('briefingScreen');}
function deploy(){showScreen('game');startedAt=performance.now();elapsed=0;toast('SCAN THE AREA. FIND THE COURIER.');}
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),1800)}
function pause(){if(!$('gameHud').classList.contains('hidden'))showScreen('pauseScreen')}
function resume(){showScreen('game')}
function finish(success,msg){elapsed=(performance.now()-startedAt)/1000;const acc=shotCount?Math.round(hits/shotCount*100):100;$('resultEyebrow').textContent=success?'MISSION COMPLETE':'MISSION FAILED';$('resultTitle').textContent=success?'TARGET CONFIRMED':'TARGET NOT CONFIRMED';$('resultText').textContent=msg;$('accuracyStat').textContent=acc+'%';$('timeStat').textContent=Math.floor(elapsed/60)+'m '+Math.floor(elapsed%60)+'s';$('ratingStat').textContent=success?(acc>=100?'S':'A'):'RETRY';$('nextBtn').textContent=mode==='campaign'?'NEXT OPERATION →':'RUN AGAIN →';showScreen('resultScreen')}
function worldPoint(){const scale=zoom/4;return {x:W/2+aim.x*W*.32,y:H*.51+aim.y*H*.3}}
function drawScene(t){
 const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#101b1c');sky.addColorStop(.48,'#34433d');sky.addColorStop(1,'#111a16');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 // atmospheric moon / haze
 let glow=ctx.createRadialGradient(W*.73,H*.27,2,W*.73,H*.27,W*.42);glow.addColorStop(0,'rgba(190,195,157,.16)');glow.addColorStop(1,'rgba(190,195,157,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
 // distant ridge layers
 const ridge=(base,amp,color,phase)=>{ctx.beginPath();ctx.moveTo(0,H*base);for(let x=0;x<=W+10;x+=10){let y=H*base-Math.sin(x/W*8+phase)*H*amp-Math.sin(x/W*17+phase*2)*H*amp*.25;ctx.lineTo(x,y)}ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();ctx.fillStyle=color;ctx.fill()};
 ridge(.56,.12,'#26352f',.5);ridge(.65,.10,'#1c2b25',2.2);ridge(.78,.08,'#14211b',.3);
 // valley and terrain texture
 ctx.fillStyle='#101a15';ctx.fillRect(0,H*.73,W,H*.27);
 for(let i=0;i<85;i++){let x=(i*137)%W,y=H*(.72+((i*43)%27)/100);ctx.strokeStyle=i%3?'#34423855':'#66715a33';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+8+(i%8),y-2-(i%5));ctx.stroke()}
 // distant station
 const sx=W*.72,sy=H*.55;ctx.fillStyle='#18231e';ctx.fillRect(sx-28,sy-42,58,45);ctx.fillRect(sx-17,sy-58,36,18);ctx.fillStyle='#82907855';ctx.fillRect(sx-10,sy-33,7,8);ctx.fillRect(sx+8,sy-33,7,8);ctx.strokeStyle='#0b110e';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(sx+4,sy-58);ctx.lineTo(sx+14,sy-102);ctx.lineTo(sx+22,sy-58);ctx.stroke();
 // target figures, zoom magnification centered with camera
 const p=worldPoint(),z=zoom/4;
 const tx=p.x+(target.x-.5)*W*.72*z,ty=p.y+(target.y-.5)*H*.56*z;
 drawFigure(tx,ty,z*.95,true);
 // decoys
 drawFigure(W*.37+(p.x-W/2)*.12,H*.59+(p.y-H/2)*.12,.65,false);
 drawFigure(W*.82+(p.x-W/2)*.08,H*.62+(p.y-H/2)*.08,.55,false);
 // vignette outside scope
 ctx.save();ctx.fillStyle='rgba(0,0,0,.92)';ctx.beginPath();ctx.rect(0,0,W,H);let r=Math.min(W,H)*(.39+(zoom-4)*.012);ctx.arc(W/2,H*.51,r,0,Math.PI*2,true);ctx.fill('evenodd');ctx.restore();
 // scope rim
 let r=Math.min(W,H)*(.39+(zoom-4)*.012);ctx.strokeStyle='#050807';ctx.lineWidth=12;ctx.beginPath();ctx.arc(W/2,H*.51,r,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#80908755';ctx.lineWidth=1;ctx.beginPath();ctx.arc(W/2,H*.51,r-7,0,Math.PI*2);ctx.stroke();
 // reticle and drift
 let sway=breathHeld?Math.sin(t*.001)*.7:Math.sin(t*.0024)*2.8;let cx=W/2+aim.x*W*.08+sway,cy=H*.51+aim.y*H*.08+Math.cos(t*.002)* (breathHeld?1:3);
 ctx.strokeStyle='#d6e4d1';ctx.globalAlpha=.82;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(cx-36,cy);ctx.lineTo(cx-7,cy);ctx.moveTo(cx+7,cy);ctx.lineTo(cx+36,cy);ctx.moveTo(cx,cy-36);ctx.lineTo(cx,cy-7);ctx.moveTo(cx,cy+7);ctx.lineTo(cx,cy+36);ctx.stroke();ctx.globalAlpha=1;
 ctx.fillStyle='#d6e4d1';ctx.beginPath();ctx.arc(cx,cy,1.5,0,Math.PI*2);ctx.fill();
 // lens information marks
 ctx.fillStyle='#d3ded2aa';ctx.font='9px monospace';ctx.fillText('VERTEX // OPTIC SYSTEM',W/2-r+20,H*.51-r+25);ctx.fillText('MIL-DOT  /  '+zoom+'X',W/2+r-104,H*.51+r-18);
 // shot marks
 shots.forEach(s=>{ctx.strokeStyle='#e4d6b3';ctx.lineWidth=1;ctx.beginPath();ctx.arc(s.x,s.y,5,0,Math.PI*2);ctx.moveTo(s.x-8,s.y);ctx.lineTo(s.x+8,s.y);ctx.moveTo(s.x,s.y-8);ctx.lineTo(s.x,s.y+8);ctx.stroke()});
}
function drawFigure(x,y,s,isMain){
 const h=30*s,w=12*s;ctx.save();ctx.translate(x,y);ctx.fillStyle=isMain?'#111a16':'#18231c';ctx.strokeStyle='#0b100d';ctx.lineWidth=2*s;
 // head, torso, legs
 ctx.beginPath();ctx.arc(0,-h*.92,4*s,0,Math.PI*2);ctx.fill();ctx.fillRect(-w/2,-h*.8,w,h*.48);
 ctx.beginPath();ctx.moveTo(-w*.3,-h*.32);ctx.lineTo(-w*.45,0);ctx.lineTo(-w*.08,0);ctx.lineTo(0,-h*.3);ctx.lineTo(w*.12,0);ctx.lineTo(w*.45,0);ctx.lineTo(w*.3,-h*.32);ctx.closePath();ctx.fill();
 ctx.beginPath();ctx.moveTo(-w*.45,-h*.72);ctx.lineTo(-w*.9,-h*.38);ctx.moveTo(w*.45,-h*.72);ctx.lineTo(w*.85,-h*.43);ctx.stroke();
 if(isMain){ctx.fillStyle='#c7df75';ctx.fillRect(-w*.65,-h*1.18,w*1.3,2*s)}
 ctx.restore();
}
function loop(t){animation=requestAnimationFrame(loop);if(mode==='game'&&!$('gameHud').classList.contains('hidden')){let elapsedBreath=breathHeld?92:58+Math.sin(t*.002)*24;$('breathMeter').style.width=elapsedBreath+'%';$('breathText').textContent=breathHeld?'BREATH HELD':'STEADY';}drawScene(t)}
function fire(){
 if(mode!=='game'||$('gameHud').classList.contains('hidden'))return;
 shotCount++;
 const p=worldPoint(),sway=breathHeld?0:Math.sin(performance.now()*.0024)*3.2;
 const cx=W/2+aim.x*W*.08+sway,cy=H*.51+aim.y*H*.08;
 const scale=zoom/4,tx=cx+(target.x-.5)*W*.72*scale,ty=cy+(target.y-.5)*H*.56*scale;
 const dx=cx-tx,dy=cy-ty,dist=Math.hypot(dx,dy);
 // The target is a visible training silhouette; wind and breath influence the simulated shot.
 const drift=wind.speed*(breathHeld?.35:1.1);
 const tolerance=Math.max(12,34/scale);
 const hit=target.alive&&dist<tolerance;
 shots.push({x:cx,y:cy});
 if(hit){hits++;target.alive=false;toast('TARGET CONFIRMED // SHOT LOGGED');setTimeout(()=>finish(true,'The courier was correctly identified. Field report secured.'),1100)}
 else{toast('MISS // REASSESS YOUR AIM');if(shotCount>=3)setTimeout(()=>finish(false,'Too many shots fired. The operation was compromised.'),900)}
}
function updateZoom(n){zoom=Math.max(4,Math.min(10,zoom+n));$('zoomReadout').textContent=zoom+'×'}
function pointerDown(e){if(mode!=='game')return;dragging=true;last={x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId)}
function pointerMove(e){if(!dragging||mode!=='game')return;let dx=e.clientX-last.x,dy=e.clientY-last.y;last={x:e.clientX,y:e.clientY};aim.x=Math.max(-1.5,Math.min(1.5,aim.x-dx/W*2.2));aim.y=Math.max(-1.5,Math.min(1.5,aim.y-dy/H*2.2))}
function pointerUp(){dragging=false}
canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointercancel',pointerUp);
let pinch=0;canvas.addEventListener('touchstart',e=>{if(e.touches.length===2)pinch=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY)},{passive:true});canvas.addEventListener('touchmove',e=>{if(e.touches.length===2){let d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);if(Math.abs(d-pinch)>18){updateZoom(d>pinch?1:-1);pinch=d}}},{passive:true});
$('campaignBtn').onclick=()=>startBrief(0);$('freeBtn').onclick=()=>startBrief(-1);$('deployBtn').onclick=deploy;$('backHomeBtn').onclick=()=>showScreen('homeScreen');
$('pauseBtn').onclick=pause;$('resumeBtn').onclick=resume;$('restartBtn').onclick=()=>{setMission(missionIndex);deploy()};$('quitBtn').onclick=()=>{mode='home';showScreen('homeScreen')};
$('fireBtn').onclick=fire;$('zoomInBtn').onclick=()=>updateZoom(1);$('zoomOutBtn').onclick=()=>updateZoom(-1);
$('steadyBtn').addEventListener('pointerdown',()=>{breathHeld=true});['pointerup','pointerleave','pointercancel'].forEach(ev=>$('steadyBtn').addEventListener(ev,()=>{breathHeld=false}));
$('nextBtn').onclick=()=>{if(mode==='campaign'){startBrief((missionIndex+1)%missions.length)}else{startBrief(-1)}};$('resultMenuBtn').onclick=()=>{mode='home';showScreen('homeScreen')};
addEventListener('keydown',e=>{if(e.key==='Escape')pause();if(e.key===' '){breathHeld=true;e.preventDefault()}if(e.key==='Enter')fire();if(e.key==='+'||e.key==='=')updateZoom(1);if(e.key==='-')updateZoom(-1);if(e.key===' ')setTimeout(()=>breathHeld=false,250)});
$('modeLabel').textContent='FIELD OPERATIONS';
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
showScreen('homeScreen');requestAnimationFrame(loop);
})();