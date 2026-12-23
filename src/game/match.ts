import {CONFIG as C, type TeamId} from '../config.ts';
import {angleDelta,clamp,dist,length,norm} from './math.ts';
import {aiIntent,bestOutlet,direction,FORMATION,passTarget} from './ai.ts';
import {TacticalPlanner,constrainRestartPosition} from './tactics.ts';
import {cancelReception,clearPass,updateBallControl} from './ball-control.ts';
import {assistedTeammate,brakeThroughBall,presetPassPower,receivingMovement,targetedDelivery} from './passing.ts';
import {shotDelivery} from './shooting.ts';
import {canTackle,facingOpponent,releaseSource} from './defending.ts';
import {collidePlayers,integrateBall} from './physics.ts';
import {assistedKeeperIntent,keeperCatchPoint,prepareShot,type ShotFlight} from './goalkeeping.ts';
import {MatchReport} from './report.ts';
import {anchorKeeperBall} from './keeper-possession.ts';
import {shootingChance} from './attacking.ts';
import {slideContact,type SlideContact} from './slide-interception.ts';
import {profileFor,executionQuality} from '../ratings.ts';
import {beginDribble,bodyContact,cancelDribble,clearDuel,duelMovement,isCut,newDuelState,shieldOffset,tickDuel} from './duels.ts';
import type {Action,Ball,InputFrame,MatchEvent,Phase,Player,Restart,RestartKind,Snapshot} from './types.ts';

export const EMPTY_INPUT:InputFrame={x:0,z:0,sprint:false};
export class Match {
 players:Player[]=[];
 ball:Ball={x:0,y:C.ball.radius,z:0,vx:0,vy:0,vz:0,spin:0,lastTouch:4,owner:4,heldBy:null,lock:0,receiver:null,targetX:0,targetZ:0,passTime:0,delivery:null};
 human:TeamId;selected:number;score=[0,0];remaining:number=C.match.duration;
 phase:Phase='kickoff';phaseTime:number=C.match.kickoffDelay;paused=false;time=0;tick=0;
 restart:Restart|null=null;events:MatchEvent[]=[];history:Snapshot[]=[];replayFrames:Snapshot[]=[];
 lastScorer:TeamId=0;lastScorerId=4;lastGoalTime=0;idleTime=0;possession=[0,0];shots=[0,0];passes=[0,0];
 report=new MatchReport();private shot:ShotFlight|null=null;
 keeperHoldRemaining=0;
 private tactics=new TacticalPlanner();
 private quickControlPlayer:number|null=null;private manualX=0;private manualZ=0;
 private manualSelection=false;private switchOrder:number[]=[];private switchIndex=-1;private switchPlay='';
 private slides=new Map<number,{age:number;x:number;z:number}>();
 private tackles=new Map<number,{age:number;victim:number}>();
 private queuedKick:{player:number;action:Action;power:number;aim:{x:number;z:number};expires:number}|null=null;
 private cornerKick:InputFrame|null=null;
 constructor(human:TeamId){this.human=human;this.selected=human*5+4;
  for(let team=0;team<2;team++)for(let slot=0;slot<5;slot++)this.players.push({id:team*5+slot,team:team as TeamId,slot,x:0,z:0,vx:0,vz:0,angle:team===0?Math.PI/2:-Math.PI/2,stamina:1,cooldown:0,anim:'run',animTime:0,possessionTime:0,possessionGuard:0,intentX:0,intentZ:0,controlTime:0,controlDuration:0,duel:newDuelState()});
  this.setupKickoff(human);
 }
 get controlled(){return this.players[this.selected];}
 get attacking(){return this.ball.owner!==null&&this.players[this.ball.owner].team===this.human;}
 get attackingPlay(){return this.attacking||(this.ball.owner===null&&((this.ball.receiver!==null&&this.players[this.ball.receiver].team===this.human)||this.shot?.team===this.human))||this.restart?.team===this.human;}
 get canSwitch(){return !this.paused&&this.phase==='live'&&!this.attacking;}
 get keeperHolding(){return this.ball.heldBy===null?null:this.players[this.ball.heldBy];}
 get elapsed(){return Math.max(0,C.match.duration-this.remaining);}
 get pointedReceiver(){const owner=this.ball.owner===null?undefined:this.players[this.ball.owner];return owner?.team===this.human?assistedTeammate(owner,this.players,{x:Math.sin(owner.angle),z:Math.cos(owner.angle)},length(this.manualX,this.manualZ)<.1):undefined;}
 cancelQueuedKick(){this.queuedKick=null;this.cornerKick=null;}
 skipReplay(){if(this.paused||this.phase!=='replay')return false;this.setupKickoff((1-this.lastScorer) as TeamId);return true;}
 snapshot():Snapshot{return {players:this.players.map(p=>({x:p.x,z:p.z,angle:p.angle,anim:p.anim,animTime:p.animTime,speed:length(p.vx,p.vz),action:p.action,vx:p.vx,vz:p.vz,controlDuration:p.controlDuration,skill:p.duel.skill?{...p.duel.skill}:null,marking:p.duel.marking,shielding:p.duel.shielding})),ball:{x:this.ball.x,y:this.ball.y,z:this.ball.z}};}
 get replaySnapshot():Snapshot{
  if(!this.replayFrames.length)return this.snapshot();
  const f=clamp(1-this.phaseTime/C.match.replay,0,1)*(this.replayFrames.length-1),index=Math.floor(f),a=this.replayFrames[index],b=this.replayFrames[Math.min(index+1,this.replayFrames.length-1)],t=f-index,lerp=(x:number,y:number)=>x+(y-x)*t;
  return {players:a.players.map((p,i)=>{const q=b.players[i],same=p.anim===q.anim;return {...(t<.5?p:q),x:lerp(p.x,q.x),z:lerp(p.z,q.z),angle:p.angle+angleDelta(p.angle,q.angle)*t,speed:lerp(p.speed,q.speed),vx:lerp(p.vx,q.vx),vz:lerp(p.vz,q.vz),animTime:same?lerp(p.animTime,q.animTime):t<.5?p.animTime:q.animTime};}),ball:{x:lerp(a.ball.x,b.ball.x),y:lerp(a.ball.y,b.ball.y),z:lerp(a.ball.z,b.ball.z)}};
 }
 drainEvents(){return this.events.splice(0);}
 setupKickoff(team:TeamId){
  this.cornerKick=null;
  this.ball.heldBy=null;this.keeperHoldRemaining=0;
  this.resetSelectionCycle();
  this.queuedKick=null;this.quickControlPlayer=null;this.slides.clear();this.tackles.clear();this.shot=null;
  for(const p of this.players){clearDuel(p);const f=FORMATION[p.slot],d=direction(p.team);p.x=f[0]*d;p.z=f[1]*d;if(p.slot===4)p.x=-d*3;p.vx=p.vz=0;p.angle=d*Math.PI/2;p.anim='run';p.animTime=0;p.cooldown=0.25;p.possessionTime=0;p.possessionGuard=0;cancelReception(p);}
  const taker=this.players[team*5+4];taker.x=-direction(team)*0.65;taker.z=0;
  Object.assign(this.ball,{x:0,y:C.ball.radius,z:0,vx:0,vy:0,vz:0,spin:0,lastTouch:taker.id,owner:taker.id,lock:0});clearPass(this.ball);
  this.phase='kickoff';this.phaseTime=C.match.kickoffDelay;this.restart={kind:'SAÍDA DE BOLA',team,x:0,z:0,taker:taker.id,wait:0};this.history=[];
  if(team===this.human)this.selected=taker.id;else this.selected=this.human*5+4;
 }
 step(dt:number,input:InputFrame=EMPTY_INPUT){
  if(this.paused||this.phase==='ended')return;
  this.manualX=input.x;this.manualZ=input.z;
  this.tick++;this.time+=dt;
  if(this.restart?.team===this.human)this.selected=this.restart.taker;
  else if(this.attacking){this.selected=this.ball.owner!;this.resetSelectionCycle();}
  else if(!this.manualSelection&&this.ball.owner===null&&this.ball.receiver!==null&&this.players[this.ball.receiver].team===this.human)this.selected=this.ball.receiver;
  if(input.switchPlayer)this.switchPlayer(input);
  if(this.phase==='kickoff'){this.phaseTime-=dt;this.moveRestartPlayers(dt,input);if(this.phaseTime<=0){this.phase='restart';this.phaseTime=0;this.events.push({type:'whistle'});}return;}
  if(this.phase==='celebration'){
   this.phaseTime-=dt;this.ball.vx*=Math.exp(-dt*5);this.ball.vz*=Math.exp(-dt*5);
   this.ball.x=clamp(this.ball.x+this.ball.vx*dt,-21.3,21.3);this.ball.y=Math.max(C.ball.radius,this.ball.y-dt*2);
   for(const p of this.players){p.animTime+=dt;if(p.team===this.lastScorer){p.anim='celebrate';p.vx=p.vz=0;}}
   if(this.phaseTime<=0){this.phase='replay';this.phaseTime=C.match.replay;}return;
  }
  if(this.phase==='replay'){this.phaseTime-=dt;if(this.phaseTime<=0)this.setupKickoff((1-this.lastScorer) as TeamId);return;}
  if(this.phase==='restart'){
   if(this.restart?.kind==='ESCANTEIO'&&this.restart.team===this.human&&input.action&&['pass','cross','through','shot'].includes(input.action))this.cornerKick={...input};
   this.phaseTime-=dt;this.moveRestartPlayers(dt,input);
   if(this.phaseTime<=0){const command=this.cornerKick??input;this.cornerKick=null;this.updateRestart(dt,command);}return;
  }
  this.remaining=Math.max(0,this.remaining-dt);
  if(this.remaining===0){this.phase='ended';this.events.push({type:'end'});return;}
  this.keeperHoldRemaining=this.ball.heldBy===null?0:Math.max(0,this.keeperHoldRemaining-dt);
  if(this.shot)this.shot.age+=dt;
  this.idleTime=length(input.x,input.z)>0.01?0:this.idleTime+dt;
  if(this.ball.receiver!==null){this.ball.passTime-=dt;if(this.ball.passTime< -1.5)clearPass(this.ball);}
  if(this.ball.owner!==null)this.possession[this.players[this.ball.owner].team]+=dt;
  this.tactics.update(this.players,this.ball,this.time);
  const controlledId=this.selected;
  const instructions=this.players.map(p=>{
   const human=p.id===controlledId&&(p.slot!==0||this.ball.owner===p.id);
   const assist=human&&this.ball.owner===null&&this.ball.receiver===p.id&&length(input.x,input.z)<.05&&!input.action;
   const command=human?(assist?{...input,...receivingMovement(p,this.ball)}:input):assistedKeeperIntent(this.shot,p,this.ball)??aiIntent(p,this.players,this.ball,this.time,this.tactics);
   this.movePlayer(p,dt,command,human,false);return {p,command,human};
  });
  // O comando manual já foi dado; uma decisão nova da IA não o antecipa retroativamente.
  const manual=instructions.find(({human})=>human);let acted=-1,manualActed=-1;
  if(manual&&(manual.command.action==='tackle'||manual.command.action==='slide')&&!this.actionLocked(manual.p)){
   manualActed=manual.p.id;this.perform(manual.p,manual.command.action,0,manual.command,true);
  }
  // Passe/chute que está sendo iniciado não é cancelado por desarmes posteriores da IA.
  const ownerAction=instructions.find(({p})=>p.id===this.ball.owner);
  if(ownerAction&&ownerAction.command.action&&['pass','cross','through','shot'].includes(ownerAction.command.action)&&!this.actionLocked(ownerAction.p)){
   const {p,command,human}=ownerAction;acted=p.id;this.perform(p,command.action!,command.power??.45,command,human);
  }
  this.flushQueuedKick();
  for(const {p,command,human} of instructions){if(p.id===acted||p.id===manualActed||!command.action||this.actionLocked(p))continue;this.perform(p,command.action,command.power??.45,command,human);if(this.phase!=='live')return;}
  if(this.ball.heldBy!==null&&this.keeperHoldRemaining<=0)this.autoKeeperRelease();
  this.updateTackles(dt);this.updateBodyContacts();if(this.phase!=='live')return;
  this.updateSlides(dt);if(this.phase!=='live')return;
  // Uma falta encerra este passo: preserva a posição da bola na reposição.
  if(this.phase!=='live')return;
  collidePlayers(this.players,this.events);
  this.controlBall(dt);
  brakeThroughBall(this.ball,this.players,dt);const previous={...this.ball};integrateBall(this.ball,dt,this.events);
  this.interceptSlides(previous);
  if(this.shot){const keeper=this.players[(1-this.shot.team)*5],point=keeperCatchPoint(this.shot,keeper,previous,this.ball);if(point)this.catchShot(keeper,point);}
  // Domina quem entrou no alcance neste passo antes de calcular um eventual rebote.
  this.controlBall(0);
  this.ballPlayerCollisions();
  this.flushQueuedKick();
  this.checkRules(previous);
  if(this.tick%4===0){this.history.push(this.snapshot());if(this.history.length>165)this.history.shift();}
  if(!this.manualSelection&&this.idleTime>1.5&&this.canSwitch&&dist(this.controlled,this.ball)>9){const p=this.nearest(this.human);if(dist(p,this.ball)+5<dist(this.controlled,this.ball))this.selected=p.id;}
 }
 private movePlayer(p:Player,dt:number,command:InputFrame,human=false,actions=true){
  const profile=profileFor(p),physical=profile.physical;tickDuel(p,this.ball,dt);
  p.cooldown=Math.max(0,p.cooldown-dt);p.possessionGuard=Math.max(0,p.possessionGuard-dt);p.animTime+=dt;
  if(this.ball.owner!==p.id){cancelReception(p);p.possessionGuard=0;}
  if(p.anim==='control'&&p.controlTime<=0){p.anim='run';p.animTime=0;}
  if(p.anim!=='run'&&p.anim!=='control'&&p.anim!=='hold'&&p.anim!=='dribble'&&p.anim!=='shield'&&p.anim!=='jockey'&&p.animTime>(p.anim==='slide'?physical.slideRecovery:p.anim==='fall'?.95:p.anim==='save'?.85:p.anim==='tackle'?.42:.55)){p.anim='run';p.animTime=0;}
  const hands=this.ball.heldBy===p.id,owned=this.ball.owner===p.id,duel=p.duel,live=this.phase==='live';
  duel.marking=live&&!hands&&!owned&&!!command.marking;duel.shielding=live&&owned&&!hands&&!!command.body&&!duel.skill;duel.bracing=false;
  const skillDirection=command.skillX!==undefined&&command.skillZ!==undefined?{x:command.skillX,z:command.skillZ}:undefined;
  if(live&&command.skill&&!command.action&&beginDribble(p,this.ball,command.skill,skillDirection)){this.shot=null;duel.nextSkillTime=this.time+C.duels.aiSkillInterval;}
  command=duelMovement(p,command);
  // O contato corporal acontece pelo movimento normal ao disputar espaço, sem botão dedicado.
  duel.bracing=live&&!hands&&!owned&&Math.hypot(command.x,command.z)>.32;
  if(duel.marking){const focus=this.ball.owner===null?this.ball:this.players[this.ball.owner];command={...command,faceX:focus.x-p.x,faceZ:focus.z-p.z};}
  const shield=shieldOffset(p,this.players);if(shield)command={...command,faceX:shield.x,faceZ:shield.z};
  if(!['fall','slide','save','hold','control','dribble','kick','throw','distribute','tackle','contact'].includes(p.anim)){
   const pose=duel.shielding?'shield':duel.marking?'jockey':'run';if(p.anim!==pose)this.animate(p,pose);
  }
  const moving=length(command.x,command.z),u=norm(command.x,command.z),quickControl=this.quickControlPlayer===p.id&&owned&&this.ball.y<=C.control.quickPlayHeight,sprint=!hands&&!duel.marking&&!duel.shielding&&command.sprint&&p.stamina>.06&&moving>.1&&(p.controlTime<=0||quickControl);
  p.stamina=clamp(p.stamina+(sprint?-physical.drain:duel.shielding||duel.bracing?-C.duels.holdDrain:physical.recovery)*dt,0,1);
  const keeperPace=p.slot===0&&!human?command.keeperPace??1:1;
  const fatigue=.73+p.stamina*.27,burst=isCut(duel.skill?.kind),base=duel.marking?physical.markingSpeed:duel.shielding?physical.shieldSpeed:burst?physical.sprint*C.duels.cutSpeedBoost*fatigue:p.slot===0&&!human?physical.keeperSpeed*keeperPace:sprint?physical.sprint*fatigue:physical.walk;
  const speed=hands?0:base*Math.min(moving,1)*(owned&&(sprint||burst)?physical.ballPace:1)*(p.controlTime>0?(quickControl?.94:.65):1)*(duel.tackleRecovery>0?.5:1);
  p.intentX=u.x;p.intentZ=u.z;const locked=p.anim==='slide'||p.anim==='fall'||p.anim==='save';
  if(locked){const drag=p.anim==='slide'?C.defending.slideDrag:4.5;p.vx*=Math.exp(-dt*drag);p.vz*=Math.exp(-dt*drag);}else{
   const braking=burst?1+Math.max(0,-(p.vx*u.x+p.vz*u.z)/(length(p.vx,p.vz)||1))*C.duels.cutBrakingBoost*profile.skills.agility/99:1;
   const acc=(moving>.01?physical.acceleration*(burst?C.duels.cutAccelerationBoost*braking:1):physical.deceleration)*keeperPace,dx=u.x*speed-p.vx,dz=u.z*speed-p.vz,d=length(dx,dz),amount=Math.min(d,acc*dt);p.vx+=dx/(d||1)*amount;p.vz+=dz/(d||1)*amount;
   const facing=command.faceX!==undefined&&command.faceZ!==undefined?{x:command.faceX,z:command.faceZ}:u;
   if(length(facing.x,facing.z)>.01){const turn=physical.turn*(burst?1.65:1)*dt;p.angle+=clamp(angleDelta(p.angle,Math.atan2(facing.x,facing.z)),-turn,turn);}
  }
  p.x+=p.vx*dt;p.z+=p.vz*dt;p.possessionTime=this.ball.owner===p.id?p.possessionTime+dt:0;
  if(actions&&command.action&&!locked)this.perform(p,command.action,command.power??.45,{x:command.x,z:command.z},human);
 }
 private actionLocked(p:Player){return p.anim==='slide'||p.anim==='fall'||p.anim==='save';}
 private moveRestartPlayers(dt:number,input:InputFrame){
  const r=this.restart!;this.tactics.update(this.players,this.ball,this.time,r);
  for(const p of this.players){
   if(p.id===r.taker){p.vx=p.vz=0;p.cooldown=Math.max(0,p.cooldown-dt);p.animTime+=dt;if((p.anim==='fall'&&p.animTime>.95)||(p.anim==='slide'&&p.animTime>C.defending.slideRecovery)){p.anim='run';p.animTime=0;}continue;}
   const human=p.id===this.selected&&r.team!==this.human&&p.slot!==0;
   const command=human?{x:input.x,z:input.z,sprint:false}:this.tactics.movement(p,this.players);
   this.movePlayer(p,dt,{...command,sprint:false},human,false);constrainRestartPosition(p,r);
   if(!human&&length(p.vx,p.vz)<.5){const face=Math.atan2(r.x-p.x,r.z-p.z);p.angle+=clamp(angleDelta(p.angle,face),-4*dt,4*dt);}
  }
  collidePlayers(this.players,this.events);for(const p of this.players)constrainRestartPosition(p,r);
  const taker=this.players[r.taker];taker.x=r.x-direction(r.team)*.55;taker.z=r.z;taker.vx=taker.vz=0;
  Object.assign(this.ball,{x:r.x,y:C.ball.radius,z:r.z,vx:0,vy:0,vz:0,owner:r.taker,lock:0});
 }
 nearest(team:TeamId,point:{x:number;z:number}=this.ball,includeKeeper=false){return this.players.filter(p=>p.team===team&&(includeKeeper||p.slot!==0)).reduce((a,b)=>dist(a,point)<dist(b,point)?a:b);}
 private resetSelectionCycle(){this.manualSelection=false;this.switchOrder.length=0;this.switchIndex=-1;this.switchPlay='';}
 switchPlayer(_input:InputFrame=EMPTY_INPUT){
  if(!this.canSwitch){if(this.restart?.team===this.human)this.selected=this.restart.taker;else if(this.attacking)this.selected=this.ball.owner!;return;}
  // Toques em sequência percorrem uma ordem estável, sem voltar sempre aos dois mais próximos.
  const play=`${this.ball.owner}:${this.ball.lastTouch}:${this.ball.receiver}`;
  if(!this.switchOrder.length||this.switchIndex>=this.switchOrder.length-1||this.switchPlay!==play){
   this.switchOrder=this.players.filter(p=>p.team===this.human&&p.slot!==0).sort((a,b)=>dist(a,this.ball)-dist(b,this.ball)||a.id-b.id).map(p=>p.id);this.switchIndex=-1;this.switchPlay=play;
  }
  if(!this.switchOrder.length)return;
  this.switchIndex=(this.switchIndex+1)%this.switchOrder.length;
  if(this.switchOrder[this.switchIndex]===this.selected&&this.switchOrder.length>1)this.switchIndex=(this.switchIndex+1)%this.switchOrder.length;
  this.selected=this.switchOrder[this.switchIndex];this.manualSelection=true;this.idleTime=0;
 }
 animate(p:Player,anim:Player['anim']){p.anim=anim;p.animTime=0;}
 controlBall(dt:number){
  const b=this.ball,previous=b.owner,intended=b.receiver,source=this.players[b.lastTouch],ground=b.y<=C.control.quickPlayHeight,wasPass=b.delivery!==null;updateBallControl(this.players,b,dt,this.human,this.selected);
  if(b.owner!==null&&b.owner!==previous){const p=this.players[b.owner];
   if(wasPass&&source?.team===p.team&&source.id!==p.id)this.report.completedPasses[p.team]++;
   else if(source&&source.team!==p.team&&p.slot!==0)this.report.interceptions[p.team]++;
   if(p.slot===0&&this.shot&&this.shot.team!==p.team){this.catchShot(p,{x:b.x,y:b.y,z:b.z});return;}
   this.shot=null;this.quickControlPlayer=p.id===intended&&p.team===this.human&&source?.team===p.team&&ground?p.id:null;if(p.team===this.human){this.selected=p.id;this.resetSelectionCycle();}
  }
 }
 private countShotOnTarget(){if(this.shot&&!this.shot.onTargetCounted){this.report.shotsOnTarget[this.shot.team]++;this.shot.onTargetCounted=true;}}
 private recordSave(keeper:Player){
  if(this.shot&&this.shot.team!==keeper.team){
   this.countShotOnTarget();this.report.saves[keeper.team]++;
   const important=(!this.shot.mandatory&&(this.shot.speed>16||this.shot.distance<12))||this.ball.y>1.3||dist(keeper,this.ball)>1;
   if(important)this.report.add({kind:'save',elapsed:this.elapsed,team:keeper.team,player:keeper.id,other:this.shot.player});this.shot=null;
  }
 }
 private catchShot(keeper:Player,point:{x:number;y:number;z:number}){
  const b=this.ball;Object.assign(b,point);this.recordSave(keeper);clearPass(b);cancelReception(keeper);clearDuel(keeper);
  keeper.vx=keeper.vz=0;keeper.possessionTime=0;keeper.possessionGuard=0;keeper.cooldown=0;this.animate(keeper,'hold');anchorKeeperBall(b,keeper);this.keeperHoldRemaining=C.goalkeeping.handSeconds;this.quickControlPlayer=null;this.queuedKick=null;
  this.events.push({type:'save',team:keeper.team});if(keeper.team===this.human){this.selected=keeper.id;this.resetSelectionCycle();}
 }
 private releaseKeeperToFeet(keeper:Player){
  const b=this.ball;this.ball.heldBy=null;this.keeperHoldRemaining=0;this.queuedKick=null;cancelReception(keeper);keeper.possessionGuard=0;keeper.cooldown=0;keeper.possessionTime=0;this.animate(keeper,'run');
  Object.assign(b,{x:keeper.x+Math.sin(keeper.angle)*.51,z:keeper.z+Math.cos(keeper.angle)*.51,y:C.ball.radius,vx:0,vy:0,vz:0,spin:0,owner:keeper.id,lastTouch:keeper.id,lock:0});clearPass(b);
 }
 private autoKeeperRelease(){
  const keeper=this.keeperHolding;if(!keeper)return;
  const outlet=bestOutlet(keeper,this.players)?.player??this.nearest(keeper.team,keeper),aim={x:outlet.x-keeper.x,z:outlet.z-keeper.z};keeper.angle=Math.atan2(aim.x,aim.z);
  this.perform(keeper,'pass',.65,aim,keeper.team===this.human);
 }
 private quickTouchReady(p:Player){return this.quickControlPlayer===p.id&&this.ball.y<=C.control.quickPlayHeight&&p.controlDuration-p.controlTime>=C.control.quickPlayDelay;}
 private flushQueuedKick(){
  const queued=this.queuedKick;if(!queued)return;const b=this.ball,p=this.players[queued.player];
  if(this.time>queued.expires||b.owner!==p.id){this.queuedKick=null;return;}
  if(b.owner===p.id&&!this.actionLocked(p)&&(p.controlTime<=0||this.quickTouchReady(p))&&p.cooldown<=0){this.queuedKick=null;if(p.controlTime>0)cancelReception(p);this.perform(p,queued.action,queued.power,queued.aim,true);}
 }
 ballPlayerCollisions(){const b=this.ball;
  if(b.owner!==null)return;const released=releaseSource(this.players,b);
  for(const p of this.players){if(b.owner===p.id||(p.id===b.lastTouch&&b.lock>0))continue;
   if(p.slot!==0&&released&&p.team!==released.team)continue;
   const d=dist(p,b),speed=length(b.vx,b.vz),keeper=p.slot===0,inArea=p.x*direction(p.team)<-13.5&&Math.abs(p.z)<6;
   if(keeper&&inArea&&d<profileFor(p).physical.catchReach&&b.y<profileFor(p).physical.catchHeight&&b.y>=C.ball.radius-.001&&speed>5&&p.cooldown<=0&&this.players[b.lastTouch]?.team!==p.team){
    if(this.shot&&this.shot.team!==p.team){this.catchShot(p,{x:b.x,y:b.y,z:b.z});return;}
    this.recordSave(p);
    this.animate(p,'save');p.cooldown=1.1;b.lastTouch=p.id;b.owner=null;b.lock=0.28;clearPass(b);
    if(b.y<1.45&&speed<17){b.vx=-b.vx*0.25+direction(p.team)*3;b.vz=(b.z-p.z)*4;b.vy=1.7;}
    else{b.vx=direction(p.team)*(3+speed*0.3);b.vz=(b.z-p.z>=0?1:-1)*(4+speed*0.18);b.vy=2.3;}
    this.events.push({type:'save'});continue;
   }
   if(!keeper&&b.delivery!=='cross'&&b.receiver!==p.id&&b.y>2.05&&b.y<2.55&&d<0.48&&p.cooldown<=0&&Math.abs(b.vy)<8){
    this.animate(p,'jump');p.cooldown=0.8;b.vx=direction(p.team)*9;b.vz=-p.z*0.35;b.vy=2;b.lock=0.3;b.owner=null;b.lastTouch=p.id;clearPass(b);this.events.push({type:'kick',power:0.35});continue;
   }
   if(d<0.39&&b.y<(b.delivery==='cross'&&!keeper?C.passing.crossControlHeight:1.3)&&speed>3){const nx=(b.x-p.x)/(d||1),nz=(b.z-p.z)/(d||1),dot=(b.vx-p.vx)*nx+(b.vz-p.vz)*nz;
    if(dot<0){b.vx-=1.4*dot*nx;b.vz-=1.4*dot*nz;b.vx+=p.vx*0.15;b.vz+=p.vz*0.15;b.x=p.x+nx*0.4;b.z=p.z+nz*0.4;b.lastTouch=p.id;b.owner=null;b.lock=0.12;clearPass(b);this.events.push({type:'kick',power:0.2});}}
  }
 }
 perform(p:Player,action:Action,power:number,aim:{x:number;z:number},human=false){
  const b=this.ball,passing=action==='pass'||action==='cross'||action==='through';
  if(this.phase==='kickoff'||(this.restart?.kind==='SAÍDA DE BOLA'&&action!=='pass'))return;
  const fromHands=b.heldBy===p.id;
  if(fromHands){
   if(action==='through'){this.releaseKeeperToFeet(p);return;}
   if(action!=='pass'&&action!=='cross'&&action!=='shot')return;
   const height=b.y;this.releaseKeeperToFeet(p);if(action==='cross')b.y=height;
  }
  // Comandos de ataque anteriores à posse nunca ficam armados para a recepção.
  if((passing||action==='shot')&&b.owner!==p.id)return;
  if(passing||action==='shot')cancelDribble(p);
  if(human&&(passing||action==='shot')){
   const waiting=b.owner===p.id&&((p.controlTime>0&&!this.quickTouchReady(p))||p.cooldown>0);
   if(waiting){this.queuedKick={player:p.id,action,power,aim:{...aim},expires:this.time+C.control.maxTime+.6};return;}
   if(b.owner===p.id&&p.controlTime>0)cancelReception(p);
  }
  if(p.cooldown>0)return;p.action=action;
  if(action==='tackle'||action==='slide'||action==='body'){this.tackle(p,action,aim);return;}
  if(dist(p,b)>1.32||b.y>2.35||(b.owner!==null&&b.owner!==p.id))return;
  let u=human&&passing?{x:Math.sin(p.angle),z:Math.cos(p.angle)}:length(aim.x,aim.z)>0.1?norm(aim.x,aim.z):{x:Math.sin(p.angle),z:Math.cos(p.angle)};
  power=clamp(power,0.08,1);let speed=0,vertical=0;
  // Toque ou pressão longa produzem o mesmo passe; o adversário mantém sua curva original.
  if(p.team===this.human&&passing)power=presetPassPower(action)!;
  if(action==='shot'){
   this.shots[p.team]++;const dir=direction(p.team),goal={x:C.pitch.length/2*dir,z:0},gdist=dist(p,goal),toward=u.x*dir;
   if(human||toward>0.35||length(aim.x,aim.z)<0.1){
    const keeper=this.players[(1-p.team)*5],corner=keeper.z>=0?-1.25:1.25;
    const insideArea=p.x*dir>C.pitch.length/2-C.pitch.areaDepth&&Math.abs(p.z)<C.pitch.areaWidth/2;
    const bias=human?u.z*(insideArea?C.shooting.nearAimBias:C.shooting.farAimBias):Math.sin(this.time*2.1)*.55;
    const margin=human?C.pitch.goalWidth/2-C.ball.radius-C.shooting.postMargin:1.8;
    const accuracy=.45+profileFor(p).skills.finishing*.0055,targetZ=human?clamp((corner+bias)*accuracy,-margin,margin):shootingChance(p,this.players).targetZ*accuracy;u=norm(goal.x-b.x,targetZ-b.z);
   }
   const shot=shotDelivery(power,gdist,p.team===this.human,p);speed=shot.speed;vertical=shot.vertical;
   const quality=executionQuality(p,u);speed*=quality;
  }else{
   const options=this.restart?.kind==='SAÍDA DE BOLA'?this.players.filter(q=>q.team===p.team&&q.slot>=1&&q.slot<=3):this.players;
   const kind=action as 'pass'|'cross'|'through',target=human?assistedTeammate(p,options,u,length(aim.x,aim.z)<.1,kind):passTarget(p,options,u,kind);
   if(this.restart?.kind==='SAÍDA DE BOLA'&&!target)return;this.passes[p.team]++;this.shot=null;
   if(target){
    const delivery=targetedDelivery(p,target,b,action as 'pass'|'cross'|'through',power,p.team===this.human);b.owner=null;b.lock=.22;b.lastTouch=p.id;b.vx=delivery.vx;b.vz=delivery.vz;b.vy=delivery.vy;b.spin=0;
    b.receiver=target.id;b.targetX=delivery.x;b.targetZ=delivery.z;b.passTime=delivery.time;b.delivery=action as 'pass'|'cross'|'through';cancelReception(p);p.angle=Math.atan2(delivery.vx,delivery.vz);p.cooldown=p.team===this.human?C.action.userCooldown:C.action.cooldown;
    this.animate(p,fromHands?'distribute':this.restart?.kind==='LATERAL'?'throw':'kick');this.events.push({type:'kick',power});if(human&&target.slot!==0)this.selected=target.id;return;
   }
   if(action==='cross'){speed=C.action.crossMin+(C.action.crossMax-C.action.crossMin)*power;vertical=5.5+power*3.8;}
   else if(action==='through'){speed=C.action.throughMin+(C.action.throughMax-C.action.throughMin)*power;vertical=0.3;}
   else{speed=C.action.passMin+(C.action.passMax-C.action.passMin)*power;vertical=0.12;}
  }
  b.owner=null;b.lock=0.22;b.lastTouch=p.id;b.vx=u.x*speed;b.vz=u.z*speed;b.vy=vertical;b.spin=passing?0:aim.z*power*1.2;clearPass(b);cancelReception(p);
  if(action==='shot')this.shot=prepareShot(p,b,this.players[(1-p.team)*5],this.human);else b.delivery=action as 'pass'|'cross'|'through';
  p.angle=Math.atan2(u.x,u.z);p.cooldown=p.team===this.human?C.action.userCooldown:C.action.cooldown;this.animate(p,fromHands&&action!=='shot'?'distribute':b.y>0.7?'jump':this.restart?.kind==='LATERAL'?'throw':'kick');
  this.events.push({type:'kick',power});
 }
 tackle(p:Player,action:Action,aim:{x:number;z:number}){
  if(action!=='tackle'&&action!=='slide'||this.ball.heldBy!==null)return;const b=this.ball,victim=b.owner===null?undefined:this.players[b.owner];
  if(victim?.team===p.team)return;
  const physical=profileFor(p).physical;
  if(action==='slide'){
   p.cooldown=C.defending.slideCooldown;this.animate(p,'slide');const speed=Math.max(C.defending.slideSpeed,length(p.vx,p.vz));p.vx=Math.sin(p.angle)*speed;p.vz=Math.cos(p.angle)*speed;this.slides.set(p.id,{age:0,x:p.x,z:p.z});return;
  }
  if(!victim)return;p.cooldown=physical.tackleCooldown;p.duel.tackleRecovery=physical.tackleRecovery;this.animate(p,'tackle');
  if(canTackle(p,victim,b))this.winTackle(p,victim);else this.tackles.set(p.id,{age:0,victim:victim.id});
 }
 private updateTackles(dt:number){
  for(const [id,tackle] of this.tackles){const p=this.players[id];tackle.age+=dt;
   if(tackle.age>C.duels.tackleWindow||this.ball.owner!==tackle.victim||p.anim==='fall'||p.anim==='slide'||this.ball.heldBy!==null){this.tackles.delete(id);continue;}
   if(tackle.age>C.duels.tackleContactDelay&&canTackle(p,this.players[tackle.victim],this.ball)){this.winTackle(p,this.players[tackle.victim]);this.tackles.delete(id);}
  }
 }
 private updateBodyContacts(){
  const victim=this.ball.owner===null?undefined:this.players[this.ball.owner];if(!victim||this.ball.heldBy!==null)return;
  for(const p of this.players){const result=bodyContact(p,victim,this.ball);
   if(result==='contact'){this.animate(p,'contact');this.events.push({type:'collision',power:.15});}
  }
 }
 private winTackle(p:Player,victim:Player){
  this.report.tackles[p.team]++;this.shot=null;
  const b=this.ball;cancelReception(victim);cancelDribble(victim);victim.possessionGuard=0;victim.cooldown=Math.max(victim.cooldown,C.defending.winProtection);p.duel.tackleRecovery=0;this.tackles.delete(p.id);
  b.owner=p.id;b.lastTouch=p.id;b.lock=0;b.spin*=.15;b.vx=b.vx*.15+p.vx*.65;b.vz=b.vz*.15+p.vz*.65;b.vy=Math.min(0,b.vy)*.1;clearPass(b);
  p.controlTime=p.controlDuration=C.control.minTime;p.possessionTime=0;p.possessionGuard=C.defending.winProtection;this.quickControlPlayer=null;this.queuedKick=null;
  if(p.team===this.human){this.selected=p.id;this.resetSelectionCycle();}this.events.push({type:'collision',power:.25});
 }
 private updateSlides(dt:number){
  for(const [id,slide] of this.slides){const p=this.players[id];slide.age+=dt;
   const windup=profileFor(p).physical.slideWindup;
   if(p.anim!=='slide'||slide.age>windup+C.defending.slideWindow){this.slides.delete(id);continue;}
   if(slide.age<windup||this.ball.heldBy!==null)continue;const victim=this.ball.owner===null?undefined:this.players[this.ball.owner];if(!victim||victim.team===p.team)continue;
   if(facingOpponent(victim,p)<-.2&&dist(p,victim)<C.defending.slideFoulReach){this.awardFoul(victim.team,victim.x,victim.z,p.id);this.animate(p,'slide');p.cooldown=C.defending.slideCooldown;this.animate(victim,'fall');return;}
   if(canTackle(p,victim,this.ball,C.player.slideReach)){this.winTackle(p,victim);this.animate(victim,'fall');this.slides.delete(id);}
  }
 }
 private interceptSlides(before:Ball){
  const b=this.ball;let first:{p:Player;point:SlideContact}|null=null;
  if(b.owner===null&&b.heldBy===null){
   const released=releaseSource(this.players,b);
   for(const [id,slide] of this.slides){
    const p=this.players[id],windup=profileFor(p).physical.slideWindup;
    if(p.anim!=='slide'||slide.age<windup||slide.age>windup+C.defending.slideWindow)continue;
    const point=slideContact(p,slide,before,b);if(!point||(released&&released.team!==p.team&&dist(point,released)<C.defending.releaseClearance))continue;
    if(!first||point.t<first.point.t)first={p,point};
   }
  }
  for(const [id,slide] of this.slides){slide.x=this.players[id].x;slide.z=this.players[id].z;}
  if(!first)return;
  const {p,point}=first,source=this.players[b.lastTouch],relative=Math.hypot(b.vx-p.vx,b.vz-p.vz),limit=C.control.maxRelativeSpeed+(profileFor(p).skills.tackling-70)*C.slide.controlBonus;
  Object.assign(b,{x:point.x,y:point.y,z:point.z,lastTouch:p.id,spin:b.spin*.15});clearPass(b);this.shot=null;this.slides.delete(p.id);this.quickControlPlayer=null;this.queuedKick=null;
  if(relative<=limit){
   if(source?.team!==p.team)this.report.interceptions[p.team]++;
   b.owner=p.id;b.lock=0;b.vx=b.vx*.12+p.vx*.65;b.vz=b.vz*.12+p.vz*.65;b.vy=Math.min(0,b.vy)*.1;
   p.controlTime=p.controlDuration=C.control.minTime;p.possessionTime=0;p.possessionGuard=C.defending.winProtection;
   if(p.team===this.human){this.selected=p.id;this.resetSelectionCycle();}
  }else{
   const dot=Math.min(0,(b.vx-p.vx)*point.nx+(b.vz-p.vz)*point.nz);
   b.owner=null;b.lock=.12;b.vx=(b.vx-1.5*dot*point.nx)*C.slide.deflectRetention+p.vx*.3;b.vz=(b.vz-1.5*dot*point.nz)*C.slide.deflectRetention+p.vz*.3;b.vy=Math.min(.6,Math.abs(b.vy)*.15);
  }
  this.events.push({type:'kick',power:.2});
 }
 awardFoul(team:TeamId,x:number,z:number,offender?:number){
  const dir=direction(team),penalty=x*dir>14&&Math.abs(z)<6,against=(1-team) as TeamId,victim=this.ball.owner??this.nearest(team,{x,z}).id,fouler=offender??this.nearest(against,{x,z}).id;
  this.report.fouls[against]++;if(penalty)this.report.penalties[team]++;
  this.report.add({kind:penalty?'penalty':'foul',elapsed:this.elapsed,team:penalty?team:against,player:penalty?victim:fouler,other:penalty?fouler:victim});this.setRestart(penalty?'PÊNALTI':'FALTA',team,penalty?dir*14:x,penalty?0:z);
 }
 checkRules(previous:Ball){
  const b=this.ball,r=C.ball.radius,half=C.pitch.length/2,width=C.pitch.width/2;
  if(Math.abs(b.x)>half+r){const side=Math.sign(b.x),line=side*(half+r),t=clamp((line-previous.x)/(b.x-previous.x||1),0,1),z=previous.z+(b.z-previous.z)*t,y=previous.y+(b.y-previous.y)*t;
   if(Math.abs(z)<C.pitch.goalWidth/2-r&&y<C.pitch.goalHeight-r&&y>=r-0.001){this.goal(side>0?0:1);return;}
   const defending:TeamId=side>0?1:0,lastTeam=this.players[b.lastTouch]?.team??0;
   if(lastTeam===defending)this.setRestart('ESCANTEIO',(1-defending) as TeamId,side*19.65,Math.sign(b.z||1)*12.2);
   else this.setRestart('TIRO DE META',defending,side*17.7,0);
  }else if(Math.abs(b.z)>width+r){const lastTeam=this.players[b.lastTouch]?.team??0;this.setRestart('LATERAL',(1-lastTeam) as TeamId,clamp(b.x,-19,19),Math.sign(b.z)*12.3);}
 }
 goal(team:TeamId){
  if(this.phase!=='live')return;
  this.cornerKick=null;
  this.ball.heldBy=null;this.keeperHoldRemaining=0;
  this.resetSelectionCycle();
  this.score[team]++;this.lastScorer=team;this.lastScorerId=this.ball.lastTouch;this.lastGoalTime=this.time;
  if(this.shot?.team===team)this.countShotOnTarget();this.report.add({kind:'goal',elapsed:this.elapsed,team,player:this.lastScorerId,score:[this.score[0],this.score[1]]});this.shot=null;
  this.replayFrames=[...this.history.slice(-90),this.snapshot()];this.phase='celebration';this.phaseTime=C.match.celebration;this.ball.owner=null;clearPass(this.ball);this.queuedKick=null;this.slides.clear();this.tackles.clear();for(const p of this.players)clearDuel(p);
  this.events.push({type:'goal',team});
 }
 setRestart(kind:RestartKind,team:TeamId,x:number,z:number){
  this.cornerKick=null;
  this.ball.heldBy=null;this.keeperHoldRemaining=0;
  this.resetSelectionCycle();
  const taker=kind==='TIRO DE META'?this.players[team*5]:this.nearest(team,{x,z});
  this.restart={kind,team,x,z,taker:taker.id,wait:0};this.phase='restart';this.phaseTime=C.match.restartDelay;this.queuedKick=null;this.slides.clear();this.tackles.clear();this.shot=null;clearPass(this.ball);
  Object.assign(this.ball,{x,y:C.ball.radius,z,vx:0,vy:0,vz:0,spin:0,owner:taker.id,lastTouch:taker.id,lock:0});
  for(const p of this.players){clearDuel(p);p.vx=p.vz=0;p.anim='run';p.cooldown=0;p.possessionTime=0;p.possessionGuard=0;cancelReception(p);
   if(p.id===taker.id){p.x=x-direction(team)*0.55;p.z=z;p.angle=Math.atan2(direction(team),-z*0.12);}
   else constrainRestartPosition(p,this.restart);
  }
  if(team===this.human)this.selected=taker.id;
  this.history=[];this.events.push({type:'whistle'},{type:'restart',text:kind,team});
 }
 updateRestart(dt:number,input:InputFrame){
  const r=this.restart!;r.wait+=dt;const p=this.players[r.taker],human=r.team===this.human;
  if(human&&length(input.x,input.z)>0.1)p.angle=Math.atan2(input.x,input.z);
  const manual=human&&input.action&&['pass','through','cross','shot'].includes(input.action);
  if(r.kind==='SAÍDA DE BOLA'&&manual&&input.action!=='pass')return;
  if(manual){this.perform(p,input.action!,input.power??.6,{x:input.x,z:input.z},true);}
  else{
   if(human&&r.kind==='ESCANTEIO')return;
   const outlet=bestOutlet(p,this.players),ready=r.wait>=C.ai.positioning.restartMinWait&&(r.kind==='PÊNALTI'||outlet?.clear),expired=r.wait>(human?9:C.ai.positioning.restartMaxWait);
   if(!expired&&(human||!ready))return;
   const action=r.kind==='PÊNALTI'?'shot':r.kind==='ESCANTEIO'&&(!outlet||outlet.distance>10.5)?'cross':'pass';
   const aim=outlet&&action!=='shot'?{x:outlet.player.x-p.x,z:outlet.player.z-p.z}:{x:direction(r.team),z:-r.z*.5};
   this.perform(p,action,action==='shot'?.7:clamp((outlet?.distance??9)/18,.3,.85),aim,human);
  }
  if(this.ball.owner!==p.id){this.phase='live';this.restart=null;}
 }
}
