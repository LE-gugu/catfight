(()=>{
'use strict';
const $=id=>document.getElementById(id);
const app=$('app'),arena=$('arena'),bar=document.querySelector('.bar'),rules=$('rules'),menu=$('menu');
const poses=['炸毛','弓背','歪头'],voices=['哈气','老吴','内个内个内个'];
const names=poses.concat(voices), keys='ASDJKL';
const summaries=['持续施压','格挡蓄势','反弹连叫','打断老吴','震慑炸毛','破防夺势'];
const tips=['持续威慑最强，哈气额外增加 4 点威慑','能抵挡哈气和老吴，令下次叫声威力提高 50%','逐段反弹内个，怕对方哈气','趁对手歪头或老吴蓄力时出招','重击炸毛的对手，小心被哈气打断','三连叫击破弓背，夺走对方蓄势'];
const calls=['哈——！','老吴——！','内个内个内个！'];
const callSound=['hiss','woo','nene'];
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
let mode='ready',game=new Duel(),clock=0,lastFrame=0,drawn=-1,dirty=true,paused=false,muted=false,shown=0,finishTime=0,toastTime=0,shake=0;
const stats={parry:0,steal:0,break:0}, particles=[];
const fighters=[0,1].map(i=>{
 const el=$('cat'+i),find=q=>el.querySelector(q);
 $('avatar'+i).append(Sprites.face(i).cloneNode());
 const ctx=$('avatar'+i).firstChild.getContext('2d');ctx.drawImage(Sprites.face(i),0,0);
 return {el,c:find('canvas'),state:find('.state span'),boost:find('.boost'),bubble:find('.bubble'),text:find('.bubble span'),progress:find('.bubble i'),points:find('.points'),talk:0,syllableEnd:0,voice:-1,hurt:0,jump:0,flash:0,tag:0}
});
$('vs').append(Art.vs());
for(let j=0;j<38;j++){
 const i=document.createElement('i');
 i.className=j<9?'glint':j<17?'':'mote';
 i.style.left=((j*37.17+3)%99)+'%';
 i.style.top=((j*23.31+7)%(j<17?45:48)+(j<17?0:52))+'%';
 i.style.animationDelay=(-.79*j)+'s';
 i.style.animationDuration=(j<17?2+(j%4):5+(j%5))+'s';
 $('sky').append(i);
}
const actions=names.map((name,i)=>{
 const el=document.createElement('button');
 el.className='action';el.setAttribute('aria-label',name+' ('+keys[i]+')');el.title=tips[i];
 el.innerHTML='<kbd>'+keys[i]+'</kbd><strong>'+name+'</strong><small>'+summaries[i]+'</small><span class="cool" hidden><i></i><span></span></span>';
 el.insertBefore(Art.icon(i),el.children[1]);$(i<3?'stances':'voices').append(el);
 el.addEventListener('click',()=>input(i));
 const cool=el.querySelector('.cool');
 return {el,cool,wait:cool.lastChild,cover:cool.firstChild,tap:0};
});
const fx=$('effects'),pen=fx.getContext('2d');
let W=0,H=0;
function size(){
 W=fx.width=Math.round(arena.clientWidth/(arena.clientWidth>900?3:2));H=fx.height=Math.round(arena.clientHeight*W/arena.clientWidth);
 dirty=true;
}
new ResizeObserver(size).observe(arena);size();
function groupShift(){return shown*(arena.clientWidth<=660?.018:.048)}
function locate(i) {
 const el=fighters[i].el,k=W/arena.clientWidth;
 return {x:(el.offsetLeft+(i?-.26:.26)*el.offsetWidth)*k+groupShift()*W*.01,y:(el.offsetTop+.52*el.offsetHeight)*k,u:el.offsetWidth*k/116};
}
function spark(side,id,n=10) {
 if(reduced)return;
 const {x,y,u}=locate(side),d=side?1:-1;
 const pal=[['#fff4cf','#ff8a3b','#ffde69'],['#ffa2f2','#fff6ee','#fab5ff'],['#c2fff9','#71dfef','#fffde1']][id];
 for(let j=0;j<n;j++){
  const a=(Math.random()-.5)*3.8,s=(28+Math.random()*52)*u;
  particles.push({x:x-d*3,y,vx:d*Math.cos(a)*s,vy:Math.sin(a)*s-12,t:0,life:.19+Math.random()*.27,col:pal[j%3],u});
 }
}
function waves(i,id){
 if(reduced)return;
 const {x,y,u}=locate(i),d=i?-1:1;
 particles.push({ring:true,x:x+d*6*u,y,vx:d*(id===1?128:97)*u,vy:0,t:0,life:.35,u,col:['#ffefab','#ffabec','#81ffe8'][id]});
}
function effects(dt){
 pen.clearRect(0,0,W,H);
 for(let j=particles.length-1;j>=0;j--){
  const p=particles[j];p.t+=dt;if(p.t>=p.life){particles.splice(j,1);continue}
  p.x+=p.vx*dt;p.y+=p.vy*dt;
  const q=p.t/p.life,s=Math.max(1,Math.round(p.u*2)),x=Math.round(p.x),y=Math.round(p.y);
  pen.globalAlpha=Math.min(1,(1-q)*2.5);
  pen.fillStyle=p.col;
  if(p.ring){
   const r=(q*17+4)*p.u;
   for(let k=-7;k<=7;k++){pen.fillRect(Math.round(x+Math.sign(p.vx)*Math.cos(k*.13)*r),Math.round(y+Math.sin(k*.13)*r),s,s+1)}
  }else{
   p.vy+=112*dt;pen.fillRect(x-s,y,3*s,s);pen.fillRect(x,y-s,s,3*s);
  }
 }
 pen.globalAlpha=1;
}
function announce(msg,seconds=1.2){$('notice').textContent=msg;toastTime=clock+seconds}
function setMode(m){mode=m;app.dataset.mode=m;dirty=true;}
function begin(){
 if(mode!=='ready')return;
 SFX.unlock();SFX.play('start');setMode('live');
 announce('把闪电推到最右端！',1.45);
}
function reset(start=false){
 if(menu.open)menu.close();
 if(rules.open)rules.close();
 paused=false;game=new Duel();clock=shown=finishTime=toastTime=shake=0;
 particles.length=0;stats.parry=stats.steal=stats.break=0;
 for(const f of fighters){f.talk=f.syllableEnd=f.hurt=f.jump=f.tag=f.flash=0;f.voice=-1;f.points.replaceChildren();f.el.style.transform=''}
 actions.forEach(a=>a.tap=0);
 $('notice').textContent='';setMode('ready');
 if(start)begin();
 render(0);
}
function input(i){
 if(paused||mode==='done'||mode==='ending')return;
 SFX.unlock();
 if(mode==='ready'&&i>=3)begin();
 const ok=i<3?game.pose(i):game.voice(i-3);
 if(ok&&mode==='ready'){game.ai.inbox=game.ai.inbox.slice(-1)}
 if(ok){
   actions[i].tap=clock+.13;dirty=true;
   processEvents();render(0);
 }else if(i<3&&game.cats[0].pose===i&&mode==='ready'){
   SFX.play('pose');fighters[0].jump=clock+.25;
 }else if(i>=3&&game.cats[0].cds[i-3]){
   const el=actions[i].wait;
   if(!reduced)el.animate([{color:'#ffb566'},{color:'#fff'}],{duration:180});
 }
}
function score(e){
 const {side,label,power,id}=e,target=1-side;
 const f=fighters[side],other=fighters[target],blocked=label==='格挡';
 other.hurt=clock+(blocked?.08:.21);
 const txt=document.createElement('span'),num=document.createElement('b');
 txt.textContent=label;num.textContent='+'+power;txt.append(num);
 f.points.replaceChildren(txt);f.tag=clock+.84;
 if(!reduced)txt.animate([{transform:'translate(-50%,0) scale(.75)'},{transform:'translate(-50%,-14px) scale(1.1)',offset:.2},{transform:'translate(-50%,-35px)',opacity:1,offset:.72},{transform:'translate(-50%,-45px)',opacity:0}],{duration:830,fill:'forwards'});
 if(label==='打断老吴'){other.talk=0;other.flash=clock+.5}
 if(side===0){
  if(label==='反弹')stats.parry++;if(label==='抢走蓄势')stats.steal++;if(label==='打断老吴')stats.break++;
 }
 if((e.counter&&game.t>1.2&&id!==2)||label==='抢走蓄势')SFX.play('counter',side);
 else if(id!==2)SFX.play('hit',side);
 spark(target,id,blocked?4:power>15?18:10);
 if(!reduced&&power>14)shake=clock+.15;
}
function processEvents(){
 for(const e of game.events.splice(0)){
  const f=fighters[e.side];dirty=true;
  switch(e.type){
   case 'pose':f.jump=clock+.22;if(!e.side)SFX.play('pose');break;
   case 'cast':f.flash=0;SFX.play('ready',e.side);break;
   case 'buff':f.jump=clock+.28;break;
   case 'call':
   case 'repeat': {
    const triple=e.id===2, pulse=e.pulse??0;
    f.voice=e.id;
    f.talk=clock+(triple?1.10-.40*pulse:e.id===1?1.06:.64);
    f.syllableEnd=triple?clock+.30:f.talk;
    SFX.play(callSound[e.id]+(triple?pulse:''),e.side);
    waves(e.side,e.id);
    break;
   }
   case 'hit':score(e);break;
   case 'end':
    setMode('ending');finishTime=clock+.92;
    announce(e.side?'阿墨赢了！':'大橘获胜！',1.25);
    break;
  }
 }
}
function paintFighter(f,i,frame){
 const c=game.cats[i],cast=c.cast,talk=f.talk>clock,hurt=f.hurt>clock,ended=mode==='ending'||mode==='done';
 // The two recorded yowls have a short breath between them.
 const left=f.talk-clock, breath=f.voice===1&&left<=.56&&left>.52;
 const mouth=talk&&!breath&&clock<f.syllableEnd?f.voice:-1;
 const mood=ended?(game.winner===i?1:-1):0;
 if(frame)Sprites.draw(f.c,i,c.pose,clock,mouth,hurt,mood);
 const jump=Math.max(0,(f.jump-clock)/.22),sign=i?-1:1;
 const dy=jump>0?Math.sin(Math.min(1,jump)*Math.PI)*-4:0;
 const dx=sign*((hurt?-1:0)*clamp((f.hurt-clock)*21,0,5)+(talk?Math.max(0,5*(f.talk-clock)):0));
 const lean=cast&&cast.id===1?Math.sin(Math.PI*cast.left/cast.total):0;
 f.c.style.transform=reduced?'':('translate('+dx+'%,'+dy+'%) scale('+(1+lean*.05)+','+(1-lean*.08)+')');
 f.c.style.filter=hurt&&!reduced?'brightness(1.55)':c.buff?'drop-shadow(0 0 7px #ffd452)':'none';
 if(f.state.textContent!==poses[c.pose])f.state.textContent=poses[c.pose];
 f.boost.hidden=!c.buff&&!cast?.boost;
 const boostText=c.buff?'蓄势':'×1.5';if(f.boost.textContent!==boostText)f.boost.textContent=boostText;
 const show=talk||cast||f.flash>clock;
 f.bubble.hidden=!show;
 if(show){
   const msg=talk?calls[f.voice]:cast?['哈气…','老吴…','内个…'][cast.id]:'被打断！';
   f.bubble.classList.toggle('out',talk);
   if(f.text.textContent!==msg)f.text.textContent=msg;
   f.progress.hidden=talk||!cast;
   if(cast)f.progress.style.transform='scaleX('+Math.min(1,(cast.total-cast.left)/(cast.id===2?.7:cast.total))+')';
 }
 if(f.tag&&clock>=f.tag){f.points.replaceChildren();f.tag=0}
}
function paintControls(){
 const p=game.cats[0];
 actions.forEach((a,i)=>{
   let cd=i<3?(p.pose===i?0:p.poseCd):p.cds[i-3];
   if(i<3)a.el.setAttribute('aria-pressed',p.pose===i?'true':'false');
   a.el.classList.toggle('pressed',a.tap>clock);
   a.el.classList.toggle('cooldown',cd>0);
   a.el.classList.toggle('boosted',i>=3&&p.buff);
   a.cool.hidden=cd<=0;
   a.el.setAttribute('aria-disabled',cd>0?'true':'false');
   if(cd>0){
     const cdText=(Math.ceil(cd*10)/10).toFixed(1);
     if(cdText!==a.wait.textContent)a.wait.textContent=cdText;
     a.cover.style.transform='scaleY('+cd/(i<3?Duel.POSE:Duel.CD[i-3])+')';
   }
 });
}
function render(dt){
 shown+=(game.meter-shown)*(1-Math.exp(-17*dt));if(Math.abs(shown-game.meter)<.04)shown=game.meter;
 bar.style.setProperty('--at',(50+shown*.5)+'%');
 bar.setAttribute('aria-valuenow',Math.round(shown));
 const s=shake>clock?4*(Math.random()-.5):0;
 $('fighters').style.transform='translateX('+groupShift()+'%)';
 arena.style.transform=s?'translate('+s+'px,'+-s+'px)':'';
 $('tempo').hidden=game.t<36;
 if(game.t>=36)$('tempo').textContent='白热化 ×'+game.scale.toFixed(1);
 let frame=Math.floor(clock*17);
 fighters.forEach((f,i)=>paintFighter(f,i,dirty||drawn!==frame));
 if(dirty||drawn!==frame)paintControls();
 drawn=frame;dirty=false;
 effects(dt);
 if(toastTime&&clock>toastTime){toastTime=0;$('notice').textContent=''}
}
function tick(now){
 const dt=clamp((now-lastFrame)*.001,0,.12);
 lastFrame=now;
 if(!paused&&mode!=='done'){
   clock+=dt;
   if(mode==='live'){game.step(dt);processEvents()}
   else if(mode==='ready'){game.cats[0].poseCd=Math.max(0,game.cats[0].poseCd-dt)}
   else if(mode==='ending'&&clock>finishTime)finish();
   render(dt);
 }
 requestAnimationFrame(tick);
}
function finish(){
 setMode('done');shown=game.meter;
 const won=game.winner===0;
 SFX.play(won?'win':'lose');
 $('menuTitle').textContent=won?'你赢了！':'阿墨赢了';
 const trophy=Sprites.face(0,false,-1,true,0,won?1:-1);
 $('trophy').replaceChildren(trophy);
 const pick=stats.break?'打断老吴 '+stats.break+' 次':stats.steal?'抢走蓄势 '+stats.steal+' 次':stats.parry?'反弹连叫 '+stats.parry+' 段':'';
 $('message').textContent=(won?'今天的天台归大橘了。':'大橘退了半步，假装在舔毛。')+'\n对峙 '+game.t.toFixed(1)+' 秒'+(pick?'  ·  '+pick:'');
 $('resume').textContent='再来一局';$('again').textContent='回到天台';
 menu.showModal();
}
function pause(){
 if(paused||mode==='done'||mode==='ending')return;
 paused=true;SFX.mute(true);
 $('menuTitle').textContent='已暂停';$('message').textContent=mode==='live'?'两只猫决定先眨一下眼。':'大橘和阿墨正在热身。';
 $('trophy').innerHTML='<svg><use href="#pauseIcon"/></svg>';
 $('resume').textContent=mode==='ready'?'返回天台':'继续对峙';$('again').textContent=mode==='ready'?'开始对峙':'重新开始';
 menu.showModal();
}
function leave(){
 if(rules.open)rules.close();if(menu.open)menu.close();
 paused=false;SFX.unlock();SFX.mute(muted);lastFrame=performance.now();
 if(mode==='done')reset();
}
function about(){
 if(paused||mode==='done'||mode==='ending')return;
 paused=true;SFX.mute(true);rules.showModal();
}
function toggle(){
 SFX.unlock();muted=!muted;SFX.mute(muted||paused);
 $('sound').querySelector('use').setAttribute('href',muted?'#mute':'#sounds');
 $('sound').title=(muted?'开启':'关闭')+'音效 (M)';
 $('sound').setAttribute('aria-label',muted?'开启音效':'关闭音效');
 $('sound').setAttribute('aria-pressed',String(!muted));
 if(!muted)SFX.play('click');
}
$('sound').onclick=toggle;
$('start').onclick=begin;
$('pause').onclick=pause;
$('help').onclick=about;
$('gotit').onclick=rules.querySelector('.close').onclick=leave;
$('resume').onclick=()=>{const replay=mode==='done';leave();if(replay)begin()};
$('again').onclick=()=>{const replay=mode!=='done';leave();if(replay)reset(true)};
for(const dialog of [menu,rules]){
 dialog.oncancel=e=>{e.preventDefault();leave()};
 dialog.addEventListener('click',e=>{if(e.target===dialog)leave()});
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='live')pause()});
document.addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
 if(menu.open||rules.open)return;
 if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();pause();return}
 if(e.code==='KeyM'){toggle();return}
 if(mode==='ready'&&(e.code==='Space'||e.code==='Enter')&&document.activeElement===document.body){e.preventDefault();begin();return}
 const i=e.code.startsWith('Key')?keys.indexOf(e.code.slice(3)):-1;
 if(i!==-1){e.preventDefault();input(i)}
});
render(0);requestAnimationFrame(tick);
})();
