import {CONFIG as C, type TeamId} from '../config.ts';
import {angleDelta,clamp,dist,length,norm} from './math.ts';
import {aiIntent,bestOutlet,FORMATION,passTarget} from './ai.ts';
import {attackDirection,positionSlot} from './orientation.ts';
import {TacticalPlanner,constrainRestartPosition} from './tactics.ts';
import {cancelReception,clearPass,updateBallControl} from './ball-control.ts';
import {assistedTeammate,brakeThroughBall,presetPassPower,receivingMovement,targetedDelivery} from './passing.ts';
import {shotDelivery} from './shooting.ts';
import {canTackle,facingOpponent,releaseSource} from './defending.ts';
import {collidePlayers,integrateBall} from './physics.ts';
import {assistedKeeperIntent,dampKeeperRebound,keeperCatchPoint,keeperSaveSide,prepareShot,type ShotFlight} from './goalkeeping.ts';
import {MatchReport} from './report.ts';
import {anchorKeeperBall} from './keeper-possession.ts';
import {newEndurance,staminaSpeed,updateStamina} from './stamina.ts';
import {shootingChance} from './attacking.ts';
import {slideContact,type SlideContact} from './slide-interception.ts';
import {profileFor,executionQuality} from '../ratings.ts';
import {beginDribble,bodyContact,cancelDribble,clearDuel,duelMovement,isCut,newDuelState,shieldOffset,tickDuel} from './duels.ts';
import type {Action,Ball,InputFrame,MatchEvent,Phase,Player,Restart,RestartKind,Snapshot} from './types.ts';

export const EMPTY_INPUT:InputFrame={x:0,z:0,sprint:false};
interface Shootout {attempts:[number,number];goals:[number,number];team:TeamId;status:'ready'|'flight'|'result';elapsed:number;resultTime:number;targetZ:number;targetY:number;power:number;shooter:number;keeper:number;queuedDive:{x:number;y:number}|null;keeperContacted:boolean;keeperContactTime:number;}
export type PenaltyTrainingMode='shoot'|'keep'|'alternate';
export class Match {
 players:Player[]=[];
 ball:Ball={x:0,y:C.ball.radius,z:0,vx:0,vy:0,vz:0,spin:0,lastTouch:4,owner:4,heldBy:null,lock:0,receiver:null,targetX:0,targetZ:0,passTime:0,delivery:null};
 human:TeamId;selected:number;selected2:number;twoPlayer=false;score=[0,0];half:1|2=1;remaining:number=C.match.halfDuration;
 phase:Phase='kickoff';phaseTime:number=C.match.kickoffDelay;paused=false;time=0;tick=0;lastPlay=false;private lastPlayNoticeEndsAt=0;
 restart:Restart|null=null;events:MatchEvent[]=[];history:Snapshot[]=[];replayFrames:Snapshot[]=[];
 lastScorer:TeamId=0;lastScorerId=4;lastGoalTime=0;idleTime=0;possession=[0,0];shots=[0,0];passes=[0,0];
 report=new MatchReport();private shot:ShotFlight|null=null;
 keeperHoldRemaining=0;
 penaltyAimZ=0;penaltyAimY=0;private penaltyShotTeam:TeamId|null=null;private shootout:Shootout|null=null;
 penaltyTraining:PenaltyTrainingMode|null=null;
 private penaltyOutcome:'GOL'|'DEFESA / REBOTE'|'TRAVE'|'PRA FORA'|null=null;
 private manualDive:{player:number;age:number;startZ:number;targetZ:number;height:number}|null=null;
 private tactics=new TacticalPlanner();
 private quickControlPlayer:number|null=null;private manualX=0;private manualZ=0;
 private manualSelection=false;private switchOrder:number[]=[];private switchIndex=-1;private switchPlay='';
 private slides=new Map<number,{age:number;x:number;z:number}>();
 private tackles=new Map<number,{age:number;victim:number}>();
 private queuedKick:{player:number;action:Action;power:number;aim:{x:number;z:number};expires:number}|null=null;
 private cornerKick:InputFrame|null=null;
 private penaltyKick:InputFrame|null=null;
 constructor(human:TeamId,twoPlayer=false){this.human=human;this.twoPlayer=twoPlayer;this.selected=human*5+4;this.selected2=(1-human)*5+4;
  for(let team=0;team<2;team++)for(let slot=0;slot<5;slot++)this.players.push({id:team*5+slot,team:team as TeamId,slot,attackDirection:team===0?1:-1,x:0,z:0,vx:0,vz:0,angle:team===0?Math.PI/2:-Math.PI/2,stamina:1,endurance:newEndurance(),cooldown:0,anim:'run',animTime:0,possessionTime:0,possessionGuard:0,intentX:0,intentZ:0,controlTime:0,controlDuration:0,duel:newDuelState()});
  this.setupKickoff(human);
 }
 direction(team:number){return attackDirection(this.players[team*5]);}
 get controlled(){return this.players[this.selected];}
 controlledFor(team:TeamId){return this.players[team===this.human?this.selected:this.selected2];}
 isHumanTeam(team:TeamId){return team===this.human||this.twoPlayer;}
 attackingFor(team:TeamId){return this.ball.owner!==null&&this.players[this.ball.owner].team===team;}
 canSwitchFor(team:TeamId){return !this.paused&&this.phase==='live'&&!this.attackingFor(team);}
 get attacking(){return this.ball.owner!==null&&this.players[this.ball.owner].team===this.human;}
 get attackingPlay(){return this.attacking||(this.ball.owner===null&&((this.ball.receiver!==null&&this.players[this.ball.receiver].team===this.human)||this.shot?.team===this.human))||this.restart?.team===this.human;}
 get canSwitch(){return !this.paused&&this.phase==='live'&&!this.attacking;}
 get keeperHolding(){return this.ball.heldBy===null?null:this.players[this.ball.heldBy];}
 get elapsed(){return Math.max(0,(this.half-1)*C.match.halfDuration+C.match.halfDuration-this.remaining);}
 get lastPlayNoticeSeconds(){return this.lastPlay?Math.max(0,this.lastPlayNoticeEndsAt-this.time):0;}
 get penaltyRole():'shooter'|'keeper'|null{
  if(this.shootout)return this.shootout.team===this.human?'shooter':'keeper';
  if(this.restart?.kind==='PÊNALTI')return this.restart.team===this.human?'shooter':'keeper';
  if(this.penaltyShotTeam!==null)return this.penaltyShotTeam===this.human?'shooter':'keeper';return null;
 }
 penaltyRoleFor(team:TeamId):'shooter'|'keeper'|null{if(this.shootout)return this.shootout.team===team?'shooter':'keeper';if(this.restart?.kind==='PÊNALTI')return this.restart.team===team?'shooter':'keeper';if(this.penaltyShotTeam!==null)return this.penaltyShotTeam===team?'shooter':'keeper';return null;}
 get penaltyKeeper(){return this.penaltyRole==='keeper';}
 get shootoutScore():readonly [number,number]|null{return this.shootout?this.shootout.goals:null;}
 get shootoutAttempts():readonly [number,number]|null{return this.shootout?this.shootout.attempts:null;}
 get shootoutResult(){return this.penaltyOutcome;}
 get penaltyCamera(){
  if(this.shootout){const s=this.shootout;return {shooter:this.players[s.shooter],keeper:this.players[s.keeper],team:s.team,role:this.penaltyRole,aimZ:s.targetZ,aimY:s.targetY,visible:true};}
  if(this.restart?.kind==='PÊNALTI'){const r=this.restart;return {shooter:this.players[r.taker],keeper:this.players[(1-r.team)*5],team:r.team,role:this.penaltyRole,aimZ:this.penaltyAimZ,aimY:this.penaltyAimY,visible:true};}
  if(this.penaltyShotTeam!==null&&this.shot){const team=this.penaltyShotTeam;return {shooter:this.players[this.shot.player],keeper:this.players[(1-team)*5],team,role:this.penaltyRole,aimZ:this.penaltyAimZ,aimY:this.penaltyAimY,visible:true};}
  return null;
 }
 get pointedReceiver(){const owner=this.ball.owner===null?undefined:this.players[this.ball.owner];return owner?.team===this.human?assistedTeammate(owner,this.players,{x:Math.sin(owner.angle),z:Math.cos(owner.angle)},length(this.manualX,this.manualZ)<.1):undefined;}
 cancelQueuedKick(){this.queuedKick=null;this.cornerKick=null;}
 skipReplay(){if(this.paused||this.phase!=='replay')return false;if(this.lastPlay){this.finishRegulation();return true;}this.setupKickoff((1-this.lastScorer) as TeamId);return true;}
 snapshot():Snapshot{return {players:this.players.map(p=>({x:p.x,z:p.z,angle:p.angle,anim:p.anim,animTime:p.animTime,speed:length(p.vx,p.vz),action:p.action,diveSide:p.diveSide,diveHeight:p.diveHeight,vx:p.vx,vz:p.vz,controlDuration:p.controlDuration,skill:p.duel.skill?{...p.duel.skill}:null,marking:p.duel.marking,shielding:p.duel.shielding})),ball:{x:this.ball.x,y:this.ball.y,z:this.ball.z}};}
 get replaySnapshot():Snapshot{
  if(!this.replayFrames.length)return this.snapshot();
  const f=clamp(1-this.phaseTime/C.match.replay,0,1)*(this.replayFrames.length-1),index=Math.floor(f),a=this.replayFrames[index],b=this.replayFrames[Math.min(index+1,this.replayFrames.length-1)],t=f-index,lerp=(x:number,y:number)=>x+(y-x)*t;
  return {players:a.players.map((p,i)=>{const q=b.players[i],same=p.anim===q.anim;return {...(t<.5?p:q),x:lerp(p.x,q.x),z:lerp(p.z,q.z),angle:p.angle+angleDelta(p.angle,q.angle)*t,speed:lerp(p.speed,q.speed),vx:lerp(p.vx,q.vx),vz:lerp(p.vz,q.vz),animTime:same?lerp(p.animTime,q.animTime):t<.5?p.animTime:q.animTime};}),ball:{x:lerp(a.ball.x,b.ball.x),y:lerp(a.ball.y,b.ball.y),z:lerp(a.ball.z,b.ball.z)}};
 }
 drainEvents(){return this.events.splice(0);}
 setupKickoff(team:TeamId){
  this.cornerKick=null;this.penaltyShotTeam=null;this.manualDive=null;
  this.ball.heldBy=null;this.keeperHoldRemaining=0;
  this.resetSelectionCycle();
  this.queuedKick=null;this.quickControlPlayer=null;this.slides.clear();this.tackles.clear();this.shot=null;
  for(const p of this.players){clearDuel(p);const f=FORMATION[positionSlot(p)],d=this.direction(p.team);p.x=f[0]*d;p.z=f[1]*d;if(p.slot===4)p.x=-d*3;p.vx=p.vz=0;p.angle=d*Math.PI/2;p.anim='run';p.animTime=0;p.cooldown=0.25;p.possessionTime=0;p.possessionGuard=0;cancelReception(p);}
  const taker=this.players[team*5+4];taker.x=-this.direction(team)*0.65;taker.z=0;
  Object.assign(this.ball,{x:0,y:C.ball.radius,z:0,vx:0,vy:0,vz:0,spin:0,lastTouch:taker.id,owner:taker.id,lock:0});clearPass(this.ball);
  this.phase='kickoff';this.phaseTime=C.match.kickoffDelay;this.restart={kind:'SAÍDA DE BOLA',team,x:0,z:0,taker:taker.id,wait:0};this.history=[];
  if(team===this.human)this.selected=taker.id;else this.selected=this.human*5+4;
  this.selected2=team===(1-this.human)?taker.id:(1-this.human)*5+4;
 }
 step(dt:number,input:InputFrame=EMPTY_INPUT,input2:InputFrame=EMPTY_INPUT){
  if(this.paused||this.phase==='ended')return;
  this.manualX=input.x;this.manualZ=input.z;
  const inputFor=(team:TeamId)=>team===this.human?input:input2;
  this.tick++;this.time+=dt;
  if(this.restart?.team===this.human)this.selected=this.restart.taker;
  else if(this.attacking){this.selected=this.ball.owner!;this.resetSelectionCycle();}
  else if(!this.manualSelection&&this.ball.owner===null&&this.ball.receiver!==null&&this.players[this.ball.receiver].team===this.human)this.selected=this.ball.receiver;
  if(this.twoPlayer){const other=(1-this.human) as TeamId;if(this.restart?.team===other)this.selected2=this.restart.taker;else if(this.attackingFor(other))this.selected2=this.ball.owner!;else if(this.ball.owner===null&&this.ball.receiver!==null&&this.players[this.ball.receiver].team===other)this.selected2=this.ball.receiver;}
  if(input.switchPlayer)this.switchPlayer(input,this.human);if(this.twoPlayer&&input2.switchPlayer)this.switchPlayer(input2,(1-this.human) as TeamId);
  if(this.phase==='halftime'){this.phaseTime-=dt;if(this.phaseTime<=0){this.half=2;this.remaining=C.match.halfDuration;for(const p of this.players)p.attackDirection=-attackDirection(p);this.setupKickoff((1-this.human) as TeamId);}return;}
  if(this.phase==='kickoff'){this.phaseTime-=dt;this.moveRestartPlayers(dt,input,input2);if(this.phaseTime<=0){this.phase='restart';this.phaseTime=0;this.events.push({type:'whistle'});}return;}
  if(this.phase==='celebration'){
   this.phaseTime-=dt;this.ball.vx*=Math.exp(-dt*5);this.ball.vz*=Math.exp(-dt*5);
   this.ball.x=clamp(this.ball.x+this.ball.vx*dt,-21.3,21.3);this.ball.y=Math.max(C.ball.radius,this.ball.y-dt*2);
   for(const p of this.players){p.animTime+=dt;if(p.team===this.lastScorer){p.anim='celebrate';p.vx=p.vz=0;}}
   if(this.phaseTime<=0){this.phase='replay';this.phaseTime=C.match.replay;}return;
  }
  if(this.phase==='replay'){this.phaseTime-=dt;if(this.phaseTime<=0){if(this.lastPlay)this.finishRegulation();else this.setupKickoff((1-this.lastScorer) as TeamId);}return;}
  if(this.phase==='shootout'){this.updateShootout(dt,input,input2);return;}
  if(this.phase==='restart'){
   const restartInput=this.restart?inputFor(this.restart.team):input;
   if(this.restart?.kind==='ESCANTEIO'&&this.isHumanTeam(this.restart.team)&&restartInput.action&&['pass','cross','through','shot'].includes(restartInput.action))this.cornerKick={...restartInput};
   if(this.restart?.kind==='PÊNALTI'){
    if(this.isHumanTeam(this.restart.team)){this.penaltyAimZ=clamp(this.penaltyAimZ+this.direction(this.restart.team)*restartInput.x*1.9*dt,-2.75,2.75);this.penaltyAimY=clamp(this.penaltyAimY-restartInput.z*1.45*dt,-.85,.85);if(restartInput.action==='shot')this.penaltyKick={...restartInput};}
   }
   this.phaseTime-=dt;this.moveRestartPlayers(dt,input,input2);
   // O reposicionamento tático da bola parada não pode sobrescrever a posição
   // escolhida pelo goleiro humano durante a cobrança.
   if(this.restart?.kind==='PÊNALTI'&&this.isHumanTeam((1-this.restart.team) as TeamId)){const keeperInput=inputFor((1-this.restart.team) as TeamId);if(keeperInput.action==='keeperDive')this.startKeeperDive(keeperInput);this.positionPenaltyKeeper(dt,keeperInput);}
   if(this.phaseTime<=0){const command=this.cornerKick??this.penaltyKick??restartInput;this.cornerKick=null;this.penaltyKick=null;this.updateRestart(dt,command);}return;
  }
  if(this.remaining>0)this.remaining=Math.max(0,this.remaining-dt);
  if(this.remaining===0&&!this.lastPlay){this.lastPlay=true;this.lastPlayNoticeEndsAt=this.time+1;}
  this.keeperHoldRemaining=this.ball.heldBy===null?0:Math.max(0,this.keeperHoldRemaining-dt);
  if(this.shot)this.shot.age+=dt;
  this.idleTime=length(input.x,input.z)>0.01?0:this.idleTime+dt;
  if(this.ball.receiver!==null){this.ball.passTime-=dt;if(this.ball.passTime< -(this.ball.delivery==='through'?C.passing.throughReceiveGrace:1.5))clearPass(this.ball);}
  if(this.ball.owner!==null)this.possession[this.players[this.ball.owner].team]+=dt;
  const penaltyKeeperTeam=this.penaltyShotTeam===null?null:(1-this.penaltyShotTeam) as TeamId,penaltyKeeperInput=penaltyKeeperTeam===null?input:inputFor(penaltyKeeperTeam);
  if(penaltyKeeperTeam!==null&&this.isHumanTeam(penaltyKeeperTeam)&&penaltyKeeperInput.action==='keeperDive')this.startKeeperDive(penaltyKeeperInput);
  else if(this.shot?.penalty&&this.shot.team===this.human&&!this.twoPlayer)this.startAutomatedPenaltyDive(this.players[(1-this.human)*5],this.shot);
  if(this.manualDive)this.advanceKeeperDive(dt);
  this.tactics.update(this.players,this.ball,this.time);
  const controlledIds=this.twoPlayer?new Set([this.selected,this.selected2]):new Set([this.selected]);
  const instructions=this.players.map(p=>{
   const teamInput=inputFor(p.team),manualKeeper=this.penaltyRoleFor(p.team)==='keeper'&&p.id===p.team*5;
   const human=controlledIds.has(p.id)&&(p.slot!==0||this.ball.owner===p.id||manualKeeper);
   const assist=human&&this.ball.owner===null&&this.ball.receiver===p.id&&length(teamInput.x,teamInput.z)<.05&&!teamInput.action;
   const reception=assist?receivingMovement(p,this.ball):undefined;
   const command=manualKeeper?{x:0,z:0,sprint:false}:human?(reception?{...teamInput,...reception,sprint:teamInput.sprint&&reception.sprint}:teamInput):assistedKeeperIntent(this.shot,p,this.ball)??aiIntent(p,this.players,this.ball,this.time,this.tactics);
   if(!manualKeeper)this.movePlayer(p,dt,command,human,false);else{p.animTime+=dt;p.vx=p.vz=0;}
   return {p,command,human};
  });
  // O comando manual já foi dado; uma decisão nova da IA não o antecipa retroativamente.
  const manual=instructions.find(({human})=>human);let acted=-1,manualActed=-1;
   for(const actor of instructions.filter(({human,command})=>human&&(command.action==='tackle'||command.action==='slide'))){if(!this.actionLocked(actor.p)){manualActed=actor.p.id;this.perform(actor.p,actor.command.action!,0,actor.command,true);}}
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
  if(this.shot){const keeper=this.players[(1-this.shot.team)*5],dive=this.manualDive?.player===keeper.id&&this.manualDive.age<.48?{reach:.82,height:.12+Math.max(0,this.manualDive.height)*.38}:undefined,point=keeperCatchPoint(this.shot,keeper,previous,this.ball,dive);if(point)this.catchShot(keeper,point);}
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
  const moving=length(command.x,command.z),u=norm(command.x,command.z),locked=p.anim==='slide'||p.anim==='fall'||p.anim==='save',burst=isCut(duel.skill?.kind),quickControl=this.quickControlPlayer===p.id&&owned&&this.ball.y<=C.control.quickPlayHeight,sprint=!locked&&!hands&&!duel.marking&&!duel.shielding&&command.sprint&&moving>.1&&(p.controlTime<=0||quickControl);
  updateStamina(p,dt,(sprint||burst)&&!locked,owned,moving,duel.shielding,physical);
  const keeperPace=p.slot===0&&!human?command.keeperPace??1:1;
  const fatigue=staminaSpeed(p),base=duel.marking?physical.markingSpeed:duel.shielding?physical.shieldSpeed:burst?physical.sprint*C.duels.cutSpeedBoost*fatigue:p.slot===0&&!human?physical.keeperSpeed*keeperPace:sprint?physical.sprint*fatigue:physical.walk;
  const speed=hands?0:base*Math.min(moving,1)*(owned&&(sprint||burst)?physical.ballPace:1)*(p.controlTime>0?(quickControl?.94:.65):1)*(duel.tackleRecovery>0?.5:1);
  p.intentX=u.x;p.intentZ=u.z;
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
 private moveRestartPlayers(dt:number,input:InputFrame,input2:InputFrame=EMPTY_INPUT){
  const r=this.restart!;this.tactics.update(this.players,this.ball,this.time,r);
  for(const p of this.players){
   if(p.id===r.taker){p.vx=p.vz=0;p.cooldown=Math.max(0,p.cooldown-dt);p.animTime+=dt;if((p.anim==='fall'&&p.animTime>.95)||(p.anim==='slide'&&p.animTime>C.defending.slideRecovery)){p.anim='run';p.animTime=0;}continue;}
   const human=this.isHumanTeam(p.team)&&p.id===(p.team===this.human?this.selected:this.selected2)&&r.team!==p.team&&p.slot!==0;
   const teamInput=p.team===this.human?input:input2,command=human?{x:teamInput.x,z:teamInput.z,sprint:false}:this.tactics.movement(p,this.players);
   this.movePlayer(p,dt,{...command,sprint:false},human,false);constrainRestartPosition(p,r);
   if(!human&&length(p.vx,p.vz)<.5){const face=Math.atan2(r.x-p.x,r.z-p.z);p.angle+=clamp(angleDelta(p.angle,face),-4*dt,4*dt);}
  }
  collidePlayers(this.players,this.events);for(const p of this.players)constrainRestartPosition(p,r);
  const taker=this.players[r.taker];taker.x=r.x-this.direction(r.team)*.55;taker.z=r.z;taker.vx=taker.vz=0;
  Object.assign(this.ball,{x:r.x,y:C.ball.radius,z:r.z,vx:0,vy:0,vz:0,owner:r.taker,lock:0});
 }
 nearest(team:TeamId,point:{x:number;z:number}=this.ball,includeKeeper=false){return this.players.filter(p=>p.team===team&&(includeKeeper||p.slot!==0)).reduce((a,b)=>dist(a,point)<dist(b,point)?a:b);}
 private resetSelectionCycle(){this.manualSelection=false;this.switchOrder.length=0;this.switchIndex=-1;this.switchPlay='';}
 switchPlayer(_input:InputFrame=EMPTY_INPUT,team:TeamId=this.human){
  const selected=()=>team===this.human?this.selected:this.selected2,setSelected=(id:number)=>{if(team===this.human)this.selected=id;else this.selected2=id;};
  if(!this.canSwitchFor(team)){if(this.restart?.team===team)setSelected(this.restart.taker);else if(this.attackingFor(team))setSelected(this.ball.owner!);return;}
  // Toques em sequência percorrem uma ordem estável, sem voltar sempre aos dois mais próximos.
  const play=`${this.ball.owner}:${this.ball.lastTouch}:${this.ball.receiver}`;
  if(!this.switchOrder.length||this.switchIndex>=this.switchOrder.length-1||this.switchPlay!==play){
   this.switchOrder=this.players.filter(p=>p.team===team&&p.slot!==0).sort((a,b)=>dist(a,this.ball)-dist(b,this.ball)||a.id-b.id).map(p=>p.id);this.switchIndex=-1;this.switchPlay=play;
  }
  if(!this.switchOrder.length)return;
  this.switchIndex=(this.switchIndex+1)%this.switchOrder.length;
  if(this.switchOrder[this.switchIndex]===selected()&&this.switchOrder.length>1)this.switchIndex=(this.switchIndex+1)%this.switchOrder.length;
  setSelected(this.switchOrder[this.switchIndex]);this.manualSelection=true;this.idleTime=0;
 }
 animate(p:Player,anim:Player['anim']){p.anim=anim;p.animTime=0;}
 controlBall(dt:number){
  const b=this.ball,previous=b.owner,intended=b.receiver,source=this.players[b.lastTouch],ground=b.y<=C.control.quickPlayHeight,wasPass=b.delivery!==null;updateBallControl(this.players,b,dt,this.human,this.twoPlayer?new Set([this.selected,this.selected2]):this.selected);
  if(b.owner!==null&&b.owner!==previous){const p=this.players[b.owner];
   if(wasPass&&source?.team===p.team&&source.id!==p.id)this.report.completedPasses[p.team]++;
   else if(source&&source.team!==p.team&&p.slot!==0)this.report.interceptions[p.team]++;
   if(p.slot===0&&this.shot&&this.shot.team!==p.team){this.catchShot(p,{x:b.x,y:b.y,z:b.z});return;}
   this.shot=null;this.quickControlPlayer=p.id===intended&&this.isHumanTeam(p.team)&&source?.team===p.team&&ground?p.id:null;if(p.team===this.human){this.selected=p.id;this.resetSelectionCycle();}else if(this.twoPlayer)this.selected2=p.id;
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
  const b=this.ball,flight=this.shot;if(flight&&flight.speed>C.goalkeeping.holdSpeed){this.parryShot(keeper,point,flight);return;}
  Object.assign(b,point);this.recordSave(keeper);clearPass(b);cancelReception(keeper);clearDuel(keeper);this.penaltyShotTeam=null;this.manualDive=null;
  keeper.vx=keeper.vz=0;keeper.possessionTime=0;keeper.possessionGuard=0;keeper.cooldown=0;this.animate(keeper,'hold');anchorKeeperBall(b,keeper);this.keeperHoldRemaining=C.goalkeeping.handSeconds;this.quickControlPlayer=null;this.queuedKick=null;
  this.events.push({type:'save',team:keeper.team});if(keeper.team===this.human){this.selected=keeper.id;this.resetSelectionCycle();}else if(this.twoPlayer)this.selected2=keeper.id;
 }
 private parryShot(keeper:Player,point:{x:number;y:number;z:number},flight:ShotFlight){
  const b=this.ball,dir=this.direction(flight.team),speed=Math.hypot(b.vx,b.vy,b.vz),side=(point.z-keeper.z)>=0?1:-1;
  if(!flight.penalty||this.manualDive?.player!==keeper.id){keeper.diveSide=keeperSaveSide(keeper,point.x-keeper.x,flight.keeperOffsetZ??point.z-keeper.z);keeper.diveHeight=clamp((point.y-.85)/1.15,-1,1);}
  Object.assign(b,point,{owner:null,heldBy:null,lastTouch:keeper.id,lock:.14,vx:-dir*speed*.82,vz:side*speed*.48,vy:Math.min(4,Math.max(1.4,Math.abs(b.vy)*.22)),spin:0});
  dampKeeperRebound(b,speed);
  this.recordSave(keeper);this.penaltyShotTeam=null;this.manualDive=null;clearPass(b);cancelReception(keeper);clearDuel(keeper);keeper.vx=keeper.vz=0;keeper.cooldown=1.05;this.animate(keeper,'save');this.events.push({type:'save',team:keeper.team});
 }
 private releaseKeeperToFeet(keeper:Player){
  const b=this.ball;this.ball.heldBy=null;this.keeperHoldRemaining=0;this.queuedKick=null;cancelReception(keeper);keeper.possessionGuard=0;keeper.cooldown=0;keeper.possessionTime=0;this.animate(keeper,'run');
  Object.assign(b,{x:keeper.x+Math.sin(keeper.angle)*.51,z:keeper.z+Math.cos(keeper.angle)*.51,y:C.ball.radius,vx:0,vy:0,vz:0,spin:0,owner:keeper.id,lastTouch:keeper.id,lock:0});clearPass(b);
 }
 private autoKeeperRelease(){
  const keeper=this.keeperHolding;if(!keeper)return;
  const outlet=bestOutlet(keeper,this.players)?.player??this.nearest(keeper.team,keeper),aim={x:outlet.x-keeper.x,z:outlet.z-keeper.z};keeper.angle=Math.atan2(aim.x,aim.z);
  this.perform(keeper,'pass',.65,aim,this.isHumanTeam(keeper.team));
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
   const d=dist(p,b),speed=length(b.vx,b.vz),keeper=p.slot===0,inArea=p.x*this.direction(p.team)<-13.5&&Math.abs(p.z)<6;
   if(keeper&&inArea&&d<profileFor(p).physical.catchReach&&b.y<profileFor(p).physical.catchHeight&&b.y>=C.ball.radius-.001&&speed>5&&p.cooldown<=0&&this.players[b.lastTouch]?.team!==p.team){
    if(this.shot&&this.shot.team!==p.team){this.catchShot(p,{x:b.x,y:b.y,z:b.z});return;}
    this.recordSave(p);
    p.diveSide=keeperSaveSide(p,b.x-p.x,b.z-p.z);p.diveHeight=clamp((b.y-.85)/1.15,-1,1);this.animate(p,'save');p.cooldown=1.1;b.lastTouch=p.id;b.owner=null;b.lock=0.28;clearPass(b);
    if(b.y<1.45&&speed<17){b.vx=-b.vx*0.25+this.direction(p.team)*3;b.vz=(b.z-p.z)*4;b.vy=1.7;}
    else{b.vx=this.direction(p.team)*(3+speed*0.3);b.vz=(b.z-p.z>=0?1:-1)*(4+speed*0.18);b.vy=2.3;}
    this.events.push({type:'save'});continue;
   }
   if(!keeper&&b.delivery!=='cross'&&b.receiver!==p.id&&b.y>2.05&&b.y<2.55&&d<0.48&&p.cooldown<=0&&Math.abs(b.vy)<8){
    this.animate(p,'jump');p.cooldown=0.8;b.vx=this.direction(p.team)*9;b.vz=-p.z*0.35;b.vy=2;b.lock=0.3;b.owner=null;b.lastTouch=p.id;clearPass(b);this.events.push({type:'kick',power:0.35});continue;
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
  if(this.isHumanTeam(p.team)&&passing)power=presetPassPower(action)!;
  if(action==='shot'){
   this.shots[p.team]++;const dir=this.direction(p.team),goal={x:C.pitch.length/2*dir,z:0},gdist=dist(p,goal),toward=u.x*dir;
   const penalty=this.restart?.kind==='PÊNALTI';
   if(penalty){u=norm(goal.x-b.x,this.penaltyAimZ-b.z);}
   else if(human||toward>0.35||length(aim.x,aim.z)<0.1){
    const keeper=this.players[(1-p.team)*5],corner=keeper.z>=0?-1.25:1.25;
    const insideArea=p.x*dir>C.pitch.length/2-C.pitch.areaDepth&&Math.abs(p.z)<C.pitch.areaWidth/2;
    const bias=human?u.z*(insideArea?C.shooting.nearAimBias:C.shooting.farAimBias):Math.sin(this.time*2.1)*.55;
    const margin=human?C.pitch.goalWidth/2-C.ball.radius-C.shooting.postMargin:1.8;
    const accuracy=.45+profileFor(p).skills.finishing*.0055,targetZ=human?clamp((corner+bias)*accuracy,-margin,margin):shootingChance(p,this.players).targetZ*accuracy;u=norm(goal.x-b.x,targetZ-b.z);
   }
   const shot=shotDelivery(power,gdist,this.isHumanTeam(p.team),p);speed=shot.speed;vertical=shot.vertical;
   if(penalty){const flight=Math.abs(goal.x-b.x)/Math.max(1,Math.abs(u.x*speed)),height=clamp(.16+(this.penaltyAimY+1)*.94+power*power*.9,.16,2.75);vertical=clamp((height-b.y+.5*C.ball.gravity*flight*flight)/flight+C.ball.gravity*C.match.step*.5,.2,16);}
   const quality=executionQuality(p,u);speed*=quality;
  }else{
   const options=this.restart?.kind==='SAÍDA DE BOLA'?this.players.filter(q=>q.team===p.team&&q.slot>=1&&q.slot<=3):this.players;
   // No escanteio, Y repõe a bola para um apoio; a restrição de enfiada para frente vale em jogo aberto.
   const kind=action==='through'&&this.restart?.kind==='ESCANTEIO'?'pass':action as 'pass'|'cross'|'through',target=human?assistedTeammate(p,options,u,length(aim.x,aim.z)<.1,kind):passTarget(p,options,u,kind);
   if((this.restart?.kind==='SAÍDA DE BOLA'||kind==='through')&&!target)return;
   let runner:{x:number;z:number}|undefined;
   if(kind==='through'&&human&&target&&aim.x*this.direction(p.team)>.05){
    const physical=profileFor(target).physical,u=norm(aim.x,aim.z),speed=((aim as Partial<InputFrame>).sprint?physical.sprint*staminaSpeed(target):physical.walk)*Math.min(1,length(aim.x,aim.z));runner={x:u.x*speed,z:u.z*speed};
   }
   const delivery=target?targetedDelivery(p,target,b,kind,power,this.isHumanTeam(p.team),runner):undefined;
   if(kind==='through'&&delivery&&delivery.vx*this.direction(p.team)<=0)return;
   this.passes[p.team]++;this.shot=null;
   if(target){
    const kick=delivery!;b.owner=null;b.lock=.22;b.lastTouch=p.id;b.vx=kick.vx;b.vz=kick.vz;b.vy=kick.vy;b.spin=0;
    b.receiver=target.id;b.targetX=kick.x;b.targetZ=kick.z;b.passTime=kick.time;b.delivery=kind;cancelReception(p);p.angle=Math.atan2(kick.vx,kick.vz);p.cooldown=this.isHumanTeam(p.team)?C.action.userCooldown:C.action.cooldown;
    this.animate(p,fromHands?'distribute':this.restart?.kind==='LATERAL'?'throw':'kick');this.events.push({type:'kick',power});if(human&&target.slot!==0){if(p.team===this.human)this.selected=target.id;else if(this.twoPlayer)this.selected2=target.id;}return;
   }
   if(action==='cross'){speed=C.action.crossMin+(C.action.crossMax-C.action.crossMin)*power;vertical=5.5+power*3.8;}
   else if(action==='through'){speed=C.action.throughMin+(C.action.throughMax-C.action.throughMin)*power;vertical=0.3;}
   else{speed=C.action.passMin+(C.action.passMax-C.action.passMin)*power;vertical=0.12;}
   speed*=C.pace.ball;
  }
  b.owner=null;b.lock=0.22;b.lastTouch=p.id;b.vx=u.x*speed;b.vz=u.z*speed;b.vy=vertical;b.spin=passing?0:aim.z*power*1.2;clearPass(b);cancelReception(p);
  if(action==='shot'){this.shot=prepareShot(p,b,this.players[(1-p.team)*5],this.isHumanTeam(p.team)?p.team:this.human);if(this.restart?.kind==='PÊNALTI'){this.shot.penalty=true;this.penaltyShotTeam=p.team;}else this.penaltyShotTeam=null;}else b.delivery=action as 'pass'|'cross'|'through';
  p.angle=Math.atan2(u.x,u.z);p.cooldown=this.isHumanTeam(p.team)?C.action.userCooldown:C.action.cooldown;this.animate(p,fromHands&&action!=='shot'?'distribute':b.y>0.7?'jump':this.restart?.kind==='LATERAL'?'throw':'kick');
  this.events.push({type:'kick',power});
 }
 tackle(p:Player,action:Action,aim:{x:number;z:number}){
  if(action!=='tackle'&&action!=='slide'||this.ball.heldBy!==null)return;const b=this.ball,victim=b.owner===null?undefined:this.players[b.owner];
  if(victim?.team===p.team)return;
  const physical=profileFor(p).physical;
  if(action==='slide'){
   p.cooldown=C.defending.slideCooldown;this.animate(p,'slide');const speed=Math.max(C.defending.slideSpeed*C.pace.movement,length(p.vx,p.vz));p.vx=Math.sin(p.angle)*speed;p.vz=Math.cos(p.angle)*speed;this.slides.set(p.id,{age:0,x:p.x,z:p.z});return;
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
  if(p.team===this.human){this.selected=p.id;this.resetSelectionCycle();}else if(this.twoPlayer)this.selected2=p.id;this.events.push({type:'collision',power:.25});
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
   if(p.team===this.human){this.selected=p.id;this.resetSelectionCycle();}else if(this.twoPlayer)this.selected2=p.id;
  }else{
   const dot=Math.min(0,(b.vx-p.vx)*point.nx+(b.vz-p.vz)*point.nz);
   b.owner=null;b.lock=.12;b.vx=(b.vx-1.5*dot*point.nx)*C.slide.deflectRetention+p.vx*.3;b.vz=(b.vz-1.5*dot*point.nz)*C.slide.deflectRetention+p.vz*.3;b.vy=Math.min(.6,Math.abs(b.vy)*.15);
  }
  this.events.push({type:'kick',power:.2});
 }
 awardFoul(team:TeamId,x:number,z:number,offender?:number){
  const dir=this.direction(team),penalty=x*dir>14&&Math.abs(z)<6,against=(1-team) as TeamId,victim=this.ball.owner??this.nearest(team,{x,z}).id,fouler=offender??this.nearest(against,{x,z}).id;
  this.report.fouls[against]++;if(penalty)this.report.penalties[team]++;
  this.report.add({kind:penalty?'penalty':'foul',elapsed:this.elapsed,team:penalty?team:against,player:penalty?victim:fouler,other:penalty?fouler:victim});this.setRestart(penalty?'PÊNALTI':'FALTA',team,penalty?dir*14:x,penalty?0:z);
 }
 checkRules(previous:Ball){
  const b=this.ball,r=C.ball.radius,half=C.pitch.length/2,width=C.pitch.width/2;
  if(Math.abs(b.x)>half+r){const side=Math.sign(b.x),line=side*(half+r),t=clamp((line-previous.x)/(b.x-previous.x||1),0,1),z=previous.z+(b.z-previous.z)*t,y=previous.y+(b.y-previous.y)*t;
   if(Math.abs(z)<C.pitch.goalWidth/2-r&&y<C.pitch.goalHeight-r&&y>=r-0.001){this.goal(this.direction(0)===side?0:1);return;}
   if(this.lastPlay){this.finishRegulation();return;}
   const defending:TeamId=this.direction(0)===side?1:0,lastTeam=this.players[b.lastTouch]?.team??0;
   if(lastTeam===defending)this.setRestart('ESCANTEIO',(1-defending) as TeamId,side*19.65,Math.sign(b.z||1)*12.2);
   else this.setRestart('TIRO DE META',defending,side*17.7,0);
  }else if(Math.abs(b.z)>width+r){if(this.lastPlay){this.finishRegulation();return;}const lastTeam=this.players[b.lastTouch]?.team??0;this.setRestart('LATERAL',(1-lastTeam) as TeamId,clamp(b.x,-19,19),Math.sign(b.z)*12.3);}
 }
 private finishRegulation(){
  this.lastPlay=false;this.lastPlayNoticeEndsAt=0;this.restart=null;this.cornerKick=null;this.penaltyShotTeam=null;this.manualDive=null;
  if(this.half===1){
   this.phase='halftime';this.phaseTime=C.match.halftime;this.shot=null;this.ball.heldBy=null;this.ball.owner=null;this.ball.vx=this.ball.vy=this.ball.vz=0;this.keeperHoldRemaining=0;this.queuedKick=null;this.penaltyKick=null;this.slides.clear();this.tackles.clear();
   for(const p of this.players){p.vx=p.vz=0;p.anim='run';p.animTime=0;cancelReception(p);clearDuel(p);}
   this.events.push({type:'whistle',text:'INTERVALO'});return;
  }
  if(this.score[0]===this.score[1]){this.startShootout();return;}
  this.phase='ended';this.events.push({type:'end'});
 }
 private startShootout(){
  this.penaltyTraining=null;
  this.phase='shootout';this.shot=null;this.penaltyShotTeam=null;this.lastPlay=false;this.restart=null;this.ball.heldBy=null;this.keeperHoldRemaining=0;
  this.shootout={attempts:[0,0],goals:[0,0],team:this.human,status:'ready',elapsed:0,resultTime:0,targetZ:0,targetY:0,power:.62,shooter:-1,keeper:-1,queuedDive:null,keeperContacted:false,keeperContactTime:-1};
  this.setupShootoutAttempt();this.events.push({type:'whistle',text:'DISPUTA DE PÊNALTIS'});
 }
 startPenaltyTraining(mode:PenaltyTrainingMode){
  this.penaltyTraining=mode;this.phase='shootout';this.paused=false;this.half=1;for(const p of this.players)p.attackDirection=p.team===0?1:-1;this.remaining=C.match.halfDuration;this.score=[0,0];this.events=[];this.report=new MatchReport();this.shot=null;this.penaltyShotTeam=null;this.restart=null;
  const team=mode==='keep'?(1-this.human) as TeamId:this.human;
  this.shootout={attempts:[0,0],goals:[0,0],team,status:'ready',elapsed:0,resultTime:0,targetZ:0,targetY:0,power:.62,shooter:-1,keeper:-1,queuedDive:null,keeperContacted:false,keeperContactTime:-1};
  this.setupShootoutAttempt();this.events.push({type:'whistle',text:'TREINO DE PÊNALTIS'});
 }
 private setupShootoutAttempt(){
  const series=this.shootout;if(!series)return;const team=series.team,dir=this.direction(team),order=[4,3,2,1,0],slot=order[series.attempts[team]%order.length],shooter=this.players[team*5+slot],keeper=this.players[(1-team)*5];
  series.status='ready';series.elapsed=0;series.resultTime=0;series.targetZ=0;series.targetY=0;series.power=.62;series.shooter=shooter.id;series.keeper=keeper.id;series.queuedDive=null;series.keeperContacted=false;series.keeperContactTime=-1;this.penaltyOutcome=null;
   this.shot=null;this.penaltyShotTeam=null;this.manualDive=null;this.selected=team===this.human?shooter.id:keeper.id;this.selected2=team===(1-this.human)?shooter.id:keeper.id;
  for(const p of this.players){p.vx=p.vz=0;p.cooldown=0;p.anim='run';p.animTime=0;p.diveHeight=0;p.diveSide=0;clearDuel(p);cancelReception(p);
   if(p.id===shooter.id){p.x=dir*(C.pitch.length/2-6);p.z=0;p.angle=dir*Math.PI/2;}
   else if(p.id===keeper.id){p.x=dir*(C.pitch.length/2-.38);p.z=0;p.angle=-dir*Math.PI/2;}
   else{const n=p.slot+(p.team===team?0:4);p.x=-dir*1.8;p.z=(n-4)*2.35;}
  }
  Object.assign(this.ball,{x:shooter.x+dir*.48,y:C.ball.radius,z:0,vx:0,vy:0,vz:0,owner:shooter.id,heldBy:null,lastTouch:shooter.id,lock:0});clearPass(this.ball);
 }
 private updateShootout(dt:number,input:InputFrame,input2:InputFrame=EMPTY_INPUT){
  const s=this.shootout;if(!s)return;s.elapsed+=dt;const shooter=this.players[s.shooter],keeper=this.players[s.keeper],shooterInput=s.team===this.human?input:input2,keeperInput=s.team===this.human?input2:input,keeperTeam=(1-s.team) as TeamId;
  if(shooter.anim!=='run')shooter.animTime+=dt;if(keeper.anim!=='run')keeper.animTime+=dt;
  if(s.status==='ready'){
   if(this.isHumanTeam(s.team)){const dir=this.direction(s.team);s.targetZ=clamp(s.targetZ+dir*shooterInput.x*1.9*dt,-2.75,2.75);s.targetY=clamp(s.targetY-shooterInput.z*1.45*dt,-.85,.85);
    if(shooterInput.action==='shot'){s.power=shooterInput.power??.62;this.takePenalty(shooter,s.power,s.targetZ,s.targetY);return;}
   }else{
    if(s.elapsed>=C.penalty.aiKickDelay){const skills=profileFor(shooter).skills,sign=Math.sin(this.time*.91+shooter.id*2.17)>=0?1:-1,quality=clamp((skills.finishing-60)/40,0,1),variation=Math.sin(this.time*1.37+shooter.id*2.71);s.targetZ=sign*(1.05+quality*.2+variation*(.2+(1-quality)*1.1));s.targetY=clamp(.1+quality*.3+Math.cos(this.time*.83+shooter.id)*(.16+(1-quality)*1.35),-.85,1.45);s.power=clamp(.48+skills.shotPower/330,.68,.9);this.takePenalty(shooter,s.power,s.targetZ,s.targetY);return;}
   }
   if(this.isHumanTeam(keeperTeam)){const dir=this.direction(s.team),limit=C.pitch.goalWidth/2-C.player.radius;keeper.z=clamp(keeper.z+dir*keeperInput.x*dt*3.1,-limit,limit);if(keeperInput.action==='keeperDive')s.queuedDive={x:keeperInput.x,y:-keeperInput.z};}
   return;
  }
  if(s.status==='flight'){
   if(this.isHumanTeam(keeperTeam)&&keeperInput.action==='keeperDive')this.startKeeperDive(keeperInput);
   if(this.shot)this.shot.age+=dt;
   if(!this.isHumanTeam(keeperTeam))this.startAutomatedPenaltyDive(keeper,this.shot);
   if(this.manualDive)this.advanceKeeperDive(dt);
   if(!this.isHumanTeam(keeperTeam)){const intent=assistedKeeperIntent(this.shot,keeper,this.ball);if(intent)this.movePlayer(keeper,dt,intent,false,false);}
   const before={...this.ball};integrateBall(this.ball,dt,this.events);
   if(s.elapsed-s.keeperContactTime>.075&&this.shootoutKeeperContact(keeper,before,this.ball,this.direction(s.team))){if(!s.keeperContacted)this.events.push({type:'save',team:keeper.team});s.keeperContacted=true;s.keeperContactTime=s.elapsed;}
   const dir=this.direction(s.team),goalX=dir*(C.pitch.length/2+C.ball.radius);
   if((this.ball.x-goalX)*dir>=0){const t=clamp((goalX-before.x)/(this.ball.x-before.x||1),0,1),z=before.z+(this.ball.z-before.z)*t,y=before.y+(this.ball.y-before.y)*t;this.resolveShootout(Math.abs(z)<C.pitch.goalWidth/2-C.ball.radius&&y<C.pitch.goalHeight-C.ball.radius&&y>C.ball.radius);return;}
   if(Math.abs(this.ball.z)>C.pitch.width/2+C.ball.radius||s.elapsed>4.5){this.resolveShootout(false);return;}
   return;
  }
  s.resultTime-=dt;if(s.resultTime>0)return;
  if(this.penaltyTraining){if(this.penaltyTraining==='shoot')s.team=this.human;else if(this.penaltyTraining==='keep')s.team=(1-this.human) as TeamId;else s.team=(1-s.team) as TeamId;this.setupShootoutAttempt();return;}
  const completed=s.attempts[0]===s.attempts[1]&&s.attempts[0]>=5&&s.goals[0]!==s.goals[1];
  if(completed){this.phase='ended';this.events.push({type:'end'});return;}
  s.team=(1-s.team) as TeamId;this.setupShootoutAttempt();
 }
 private takePenalty(shooter:Player,power:number,targetZ:number,targetY:number){
  const s=this.shootout;if(!s)return;const b=this.ball,dir=this.direction(shooter.team),goalX=dir*C.pitch.length/2,distance=Math.abs(goalX-b.x),delivery=shotDelivery(power,distance,shooter.team===this.human,shooter),lateral=clamp(targetZ,-2.75,2.75)-b.z,u=norm(goalX-b.x,lateral),flight=distance/Math.max(1,Math.abs(u.x*delivery.speed)),height=clamp(.16+(targetY+1)*.94+power*power*.9,.16,2.75);
  Object.assign(b,{owner:null,heldBy:null,lastTouch:shooter.id,lock:.12,vx:u.x*delivery.speed,vz:u.z*delivery.speed,vy:clamp((height-b.y+.5*C.ball.gravity*flight*flight)/flight+C.ball.gravity*C.match.step*.5,.2,16),spin:targetZ*.035});clearPass(b);
  shooter.action='shot';shooter.cooldown=C.action.userCooldown;shooter.angle=Math.atan2(u.x,u.z);this.animate(shooter,'kick');this.shots[shooter.team]++;this.shot=prepareShot(shooter,b,this.players[(1-shooter.team)*5],this.human);this.shot.penalty=true;this.penaltyShotTeam=shooter.team;s.status='flight';s.elapsed=0;this.events.push({type:'kick',power});
  if(s.team!==this.human&&s.queuedDive){this.startKeeperDive({x:s.queuedDive.x,z:-s.queuedDive.y,sprint:false});s.queuedDive=null;}
 }
 private shootoutKeeperContact(keeper:Player,before:Ball,ball:Ball,attack:number){
  const dive=this.manualDive?.player===keeper.id&&this.manualDive.age<.5?this.manualDive:null;
  const lift=dive?dive.height*.4:0,span=dive&&dive.age<.32?.78:.05;
  const arm=Math.sign((dive?.targetZ??keeper.z)-(dive?.startZ??keeper.z)||1)*span;
  const centers:[number,number,number,number][]=[
   [keeper.x-attack*.08,1.0+lift,keeper.z,.36],[keeper.x-attack*.08,1.68+lift*.45,keeper.z,.18],
   [keeper.x-attack*.08,.48+lift*.25,keeper.z-.15,.25],[keeper.x-attack*.08,.48+lift*.25,keeper.z+.15,.25],
   [keeper.x-attack*.08,1.12+lift,keeper.z+arm,.22],[keeper.x-attack*.08,1.12+lift,keeper.z-arm,.22],
   ...(dive&&dive.height>.25?[[keeper.x-attack*.08,1.45+dive.height*.58,keeper.z+arm,.23],[keeper.x-attack*.08,1.45+dive.height*.58,keeper.z-arm,.23]] as [number,number,number,number][]:[]),
   ...(dive&&dive.height<-.25?[[keeper.x-attack*.08,.83+dive.height*.32,keeper.z+arm,.23],[keeper.x-attack*.08,.83+dive.height*.32,keeper.z-arm,.23]] as [number,number,number,number][]:[]),
  ];
  const dx=ball.x-before.x,dy=ball.y-before.y,dz=ball.z-before.z,len2=dx*dx+dy*dy+dz*dz;
  for(const [cx,cy,cz,r] of centers){
   const t=clamp(((cx-before.x)*dx+(cy-before.y)*dy+(cz-before.z)*dz)/(len2||1),0,1),px=before.x+dx*t,py=before.y+dy*t,pz=before.z+dz*t;let nx0=px-cx,ny0=py-cy,nz0=pz-cz;const d=Math.hypot(nx0,ny0,nz0),sum=r+C.ball.radius;
   if(d>sum)continue;
   if(d<.08){nx0=before.x-cx;ny0=before.y-cy;nz0=before.z-cz;}
   const normalLength=Math.hypot(nx0,ny0,nz0)||1;let nx=nx0/normalLength,ny=ny0/normalLength,nz=nz0/normalLength,dot=ball.vx*nx+ball.vy*ny+ball.vz*nz;
   if(dot>-.05){nx=-(before.x-cx)/(Math.hypot(before.x-cx,before.y-cy,before.z-cz)||1);ny=-(before.y-cy)/(Math.hypot(before.x-cx,before.y-cy,before.z-cz)||1);nz=-(before.z-cz)/(Math.hypot(before.x-cx,before.y-cy,before.z-cz)||1);dot=ball.vx*nx+ball.vy*ny+ball.vz*nz;}
   if(dot>0){nx=-nx;ny=-ny;nz=-nz;dot=-dot;}
   ball.x=cx+nx*(sum+.015);ball.y=Math.max(C.ball.radius,cy+ny*(sum+.015));ball.z=cz+nz*(sum+.015);
   const impactSpeed=Math.hypot(ball.vx,ball.vy,ball.vz),impulse=dot<0?-(1.58*dot):Math.max(1.6,impactSpeed*.28);
   ball.vx+=nx*impulse;ball.vy+=ny*impulse;ball.vz+=nz*impulse;
   if(dive){ball.vz+=(dive.targetZ-dive.startZ)*1.05;ball.vy+=Math.max(0,dive.height)*1.5;}
   if(impactSpeed>C.goalkeeping.holdSpeed)dampKeeperRebound(ball,impactSpeed);
   ball.lastTouch=keeper.id;ball.owner=null;ball.heldBy=null;clearPass(ball);if(keeper.anim!=='save'){keeper.anim='save';keeper.animTime=0;keeper.diveSide=0;keeper.diveHeight=clamp((py-.85)/1.15,-1,1);}return true;
  }
  return false;
 }
 private resolveShootout(scored:boolean){
  const s=this.shootout;if(!s)return;if(scored){s.goals[s.team]++;this.events.push({type:'goal',team:s.team});this.penaltyOutcome='GOL';}else if(s.keeperContacted){this.penaltyOutcome='DEFESA / REBOTE';}else{this.penaltyOutcome=this.events.some(event=>event.type==='post')?'TRAVE':'PRA FORA';}
  s.attempts[s.team]++;s.status='result';s.resultTime=1.05;this.shot=null;this.penaltyShotTeam=null;this.manualDive=null;this.ball.owner=null;this.ball.heldBy=null;this.ball.vx=this.ball.vy=this.ball.vz=0;this.ball.x=this.players[s.keeper].x;this.ball.z=this.players[s.keeper].z;this.ball.y=C.ball.radius;
 }
 private beginKeeperDive(keeper:Player,targetZ:number,height:number){
  const startZ=keeper.z,limit=C.pitch.goalWidth/2-C.player.radius,endZ=clamp(targetZ,-limit,limit);this.manualDive={player:keeper.id,age:0,startZ,targetZ:endZ,height:clamp(height,-1,1)};keeper.anim='save';keeper.animTime=0;keeper.diveHeight=clamp(height,-1,1);keeper.diveSide=keeperSaveSide(keeper,0,endZ-startZ);
  // A janela de salto não pode bloquear a própria colisão da defesa.
  keeper.cooldown=0;
 }
 private startKeeperDive(input:InputFrame){
  const team=this.penaltyShotTeam??this.shootout?.team??this.restart?.team;if(team===undefined||this.penaltyRoleFor((1-team) as TeamId)!=='keeper')return;const keeper=this.players[(1-team)*5],x=clamp(input.x,-1,1),height=clamp(-input.z,-1,1),dir=this.direction(team);
  this.beginKeeperDive(keeper,keeper.z+dir*x*1.55,height);
 }
 private startAutomatedPenaltyDive(keeper:Player,shot:ShotFlight|null){
  if(!shot?.penalty||!shot.plan||this.manualDive?.player===keeper.id)return;
  const delay=profileFor(keeper).physical.reflexDelay+.1;if(shot.age<delay)return;
  const attack=this.direction(shot.team),remaining=Math.max(0,(keeper.x-this.ball.x)*attack/Math.max(6,Math.abs(this.ball.vx)));
  const error=Math.sin(this.time*2.3+keeper.id*1.71)*C.penalty.keeperDiveError;
  const predictedZ=this.ball.z+this.ball.vz*remaining,predictedY=this.ball.y+this.ball.vy*remaining-.5*C.ball.gravity*remaining*remaining,limit=C.pitch.goalWidth/2-C.player.radius;
  this.beginKeeperDive(keeper,clamp(predictedZ+error,-limit,limit),clamp((predictedY-.85)/1.15,-1,1));
 }
 private advanceKeeperDive(dt:number){
  const dive=this.manualDive;if(!dive)return;const keeper=this.players[dive.player];dive.age+=dt;const t=clamp(dive.age/.31,0,1),ease=1-(1-t)*(1-t);keeper.z=dive.startZ+(dive.targetZ-dive.startZ)*ease;
  const team=this.penaltyShotTeam??this.shootout?.team??this.restart?.team;if(team!==undefined)keeper.x=this.direction(team)*(C.pitch.length/2-.38);
  keeper.vx=keeper.vz=0;if(dive.age>.5)this.manualDive=null;
 }
 private positionPenaltyKeeper(dt:number,input:InputFrame){
  const team=this.restart?.team;if(team===undefined)return;const keeper=this.players[(1-team)*5],dir=this.direction(team),limit=C.pitch.goalWidth/2-C.player.radius;keeper.z=clamp(keeper.z+dir*input.x*dt*3,-limit,limit);keeper.x=dir*(C.pitch.length/2-.38);keeper.angle=-dir*Math.PI/2;
 }
 goal(team:TeamId){
  if(this.phase!=='live')return;
  this.cornerKick=null;this.penaltyShotTeam=null;this.manualDive=null;
  this.ball.heldBy=null;this.keeperHoldRemaining=0;
  this.resetSelectionCycle();
  this.score[team]++;this.lastScorer=team;this.lastScorerId=this.ball.lastTouch;this.lastGoalTime=this.time;
  if(this.shot?.team===team)this.countShotOnTarget();this.report.add({kind:'goal',elapsed:this.elapsed,team,player:this.lastScorerId,score:[this.score[0],this.score[1]]});this.shot=null;
  this.replayFrames=[...this.history.slice(-90),this.snapshot()];this.phase='celebration';this.phaseTime=C.match.celebration;this.ball.owner=null;clearPass(this.ball);this.queuedKick=null;this.slides.clear();this.tackles.clear();for(const p of this.players)clearDuel(p);
  this.events.push({type:'goal',team});
 }
 setRestart(kind:RestartKind,team:TeamId,x:number,z:number){
  this.cornerKick=null;
  this.penaltyKick=null;this.penaltyShotTeam=null;this.manualDive=null;if(kind==='PÊNALTI'){this.penaltyAimZ=0;this.penaltyAimY=0;}
  this.ball.heldBy=null;this.keeperHoldRemaining=0;
  this.resetSelectionCycle();
  const taker=kind==='TIRO DE META'?this.players[team*5]:this.nearest(team,{x,z});
  this.restart={kind,team,x,z,taker:taker.id,wait:0};this.phase='restart';this.phaseTime=C.match.restartDelay;this.queuedKick=null;this.slides.clear();this.tackles.clear();this.shot=null;clearPass(this.ball);
  Object.assign(this.ball,{x,y:C.ball.radius,z,vx:0,vy:0,vz:0,spin:0,owner:taker.id,lastTouch:taker.id,lock:0});
  for(const p of this.players){clearDuel(p);p.vx=p.vz=0;p.anim='run';p.cooldown=0;p.possessionTime=0;p.possessionGuard=0;cancelReception(p);
   if(p.id===taker.id){p.x=x-this.direction(team)*0.55;p.z=z;p.angle=Math.atan2(this.direction(team),-z*0.12);}
   else constrainRestartPosition(p,this.restart);
  }
   if(team===this.human)this.selected=taker.id;else if(this.twoPlayer)this.selected2=taker.id;else if(kind==='PÊNALTI')this.selected=this.human*5;
   if(this.twoPlayer&&kind==='PÊNALTI'&&team===this.human)this.selected2=(1-team)*5;
  this.history=[];this.events.push({type:'whistle'},{type:'restart',text:kind,team});
 }
 updateRestart(dt:number,input:InputFrame){
  const r=this.restart!;r.wait+=dt;const p=this.players[r.taker],human=this.isHumanTeam(r.team);
  if(r.kind!=='PÊNALTI'&&human&&length(input.x,input.z)>0.1)p.angle=Math.atan2(input.x,input.z);
  const manual=human&&input.action&&['pass','through','cross','shot'].includes(input.action);
  if(r.kind==='SAÍDA DE BOLA'&&manual&&input.action!=='pass')return;
  if(manual){this.perform(p,input.action!,input.power??.6,{x:input.x,z:input.z},true);}
  else{
   if(human&&r.kind==='ESCANTEIO')return;
   const outlet=bestOutlet(p,this.players),ready=r.wait>=C.ai.positioning.restartMinWait&&(r.kind==='PÊNALTI'||outlet?.clear),expired=r.wait>(human?9:C.ai.positioning.restartMaxWait);
   if(!expired&&(human||!ready))return;
   if(r.kind==='PÊNALTI'&&!human){const skills=profileFor(p).skills,sign=Math.sin(this.time*.91+p.id*2.17)>=0?1:-1;this.penaltyAimZ=sign*(.62+skills.finishing/200);this.penaltyAimY=clamp((skills.finishing-72)/45,-.35,.48);}
   const action=r.kind==='PÊNALTI'?'shot':r.kind==='ESCANTEIO'&&(!outlet||outlet.distance>10.5)?'cross':'pass';
   const aim=outlet&&action!=='shot'?{x:outlet.player.x-p.x,z:outlet.player.z-p.z}:{x:this.direction(r.team),z:-r.z*.5};
   this.perform(p,action,action==='shot'?.7:clamp((outlet?.distance??9)/18,.3,.85),aim,human);
  }
  if(this.ball.owner!==p.id){this.phase='live';this.restart=null;}
 }
}
