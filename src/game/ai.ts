import {CONFIG as C} from '../config.ts';
import {clamp,dist,norm,segmentDistance} from './math.ts';
import type {Player,Ball,InputFrame} from './types.ts';
import type {TacticalPlanner} from './tactics.ts';
import {pointedTeammate,receivingMovement} from './passing.ts';
import {canTackle,goalMouthThreat} from './defending.ts';
import {shootingChance} from './attacking.ts';
import {attackDirection} from './orientation.ts';
import {profileFor} from '../ratings.ts';
export const FORMATION=[[-18,0],[-10,0],[-4,7],[-4,-7],[2,0]];

function laneRisk(p:Player,q:Player,players:Player[]){
 const dx=q.x-p.x,dz=q.z-p.z,l=dx*dx+dz*dz||1;let blocked=0,nearest=Infinity;
 for(const opponent of players){if(opponent.team===p.team)continue;nearest=Math.min(nearest,dist(opponent,q));const t=((opponent.x-p.x)*dx+(opponent.z-p.z)*dz)/l;if(t>.08&&t<.94&&segmentDistance(opponent,p,q)<1.2)blocked++;}
 return {blocked,nearest};
}
export function passTarget(p:Player,players:Player[],aim:{x:number;z:number},kind:'pass'|'cross'|'through'='pass'){
 return pointedTeammate(p,players,aim,kind);
}

/** Opções seguras incluem o apoio atrás da bola; a IA não precisa forçar sempre à frente. */
export function bestOutlet(p:Player,players:Player[]){
 let best:{player:Player;clear:boolean;distance:number;score:number}|undefined;
 for(const q of players){
  if(q.team!==p.team||q.id===p.id||q.slot===0)continue;const d=dist(p,q);if(d<2.4||d>25)continue;
  const dir=attackDirection(p),risk=laneRisk(p,q,players),clear=risk.blocked===0&&risk.nearest>1.35,progress=(q.x-p.x)*dir;
  const gain=p.slot!==0&&p.x*dir>3?Math.max(0,Math.min(6,Math.hypot(20*dir-p.x,p.z)-Math.hypot(20*dir-q.x,q.z)))*C.ai.attack.progressBonus:0;
  const vision=profileFor(p).skills.vision/99;
  const score=Math.min(progress,10)*(.11+vision*.08)-Math.abs(d-8)*.2+Math.min(risk.nearest,4)*(.4+vision*.4)-risk.blocked*(3+vision*2)-(risk.nearest<1.4?4:0)+gain;
  if(!best||(clear&&!best.clear)||(clear===best.clear&&score>best.score))best={player:q,clear,distance:d,score};
 }return best;
}
export function aiIntent(p:Player,players:Player[],ball:Ball,time:number,tactics:TacticalPlanner):InputFrame{
 const dir=attackDirection(p),owner=ball.owner===null?undefined:players[ball.owner],own=owner?.team===p.team,skills=profileFor(p).skills;
 if(ball.heldBy===p.id){
  const outlet=bestOutlet(p,players),ready=p.possessionTime>=C.goalkeeping.aiHandRelease;
  return {x:ready&&outlet?outlet.player.x-p.x:0,z:ready&&outlet?outlet.player.z-p.z:0,sprint:false,...(outlet?{faceX:outlet.player.x-p.x,faceZ:outlet.player.z-p.z}:{}),...(ready&&outlet?{action:'pass' as const,power:clamp(outlet.distance/18,.3,.85)}:{})};
 }
 if(owner?.id===p.id&&p.controlTime>0)return {x:Math.sin(p.angle)*.2,z:Math.cos(p.angle)*.2,sprint:false};
 if(owner===undefined&&ball.receiver===p.id)return receivingMovement(p,ball);
 if(p.slot===0){
  if(owner?.id===p.id&&p.possessionTime>.9){const outlet=bestOutlet(p,players);if(outlet)return {x:outlet.player.x-p.x,z:outlet.player.z-p.z,sprint:false,action:'pass',power:clamp(outlet.distance/18,.3,.85)};}
  if(owner&&goalMouthThreat(p,owner,ball)&&(owner.x-p.x)*dir<.15){
   // Recupera pela lateral do atacante antes de tentar o bote; não rouba por trás.
   const around=dist(p,owner)<1.4?owner.z+(p.z>=owner.z?1:-1)*.8:ball.z;
   const u=norm(-dir*(C.pitch.length/2-.2)-p.x,around-p.z);
   return {...u,sprint:true,faceX:owner.x-p.x,faceZ:owner.z-p.z};
  }
  if(!own&&ball.x*dir< -13&&dist(p,ball)<4.6&&ball.y<1.7){const u=norm(ball.x-p.x,ball.z-p.z);return {...u,sprint:true,...(p.cooldown<=0&&canTackle(p,owner,ball)?{action:'tackle' as const}:{}),faceX:ball.x-p.x,faceZ:ball.z-p.z};}
  return tactics.movement(p,players);
 }
 if(owner?.id===p.id){
  const chance=shootingChance(p,players),dgoal=chance.distance,attackRhythm=(Math.sin(time*.63+p.id*1.73)+1)*.5;let front=false,nearest:Player|undefined,distance=Infinity;
  for(const q of players){if(q.team===p.team||q.slot===0)continue;const d=dist(q,p);if(d<distance){nearest=q;distance=d;}if(d<2.6&&(q.x-p.x)*dir>0)front=true;}
  const outlet=front||dgoal<C.ai.shootDistance||p.possessionTime>C.ai.passInterval?bestOutlet(p,players):undefined;
  const receiver=outlet?.clear?shootingChance(outlet.player,players):undefined;
  const betterFinish=outlet?.clear&&receiver?.good&&(!chance.good||dgoal-receiver.distance>C.ai.attack.finishDistanceGain||receiver.opening-chance.opening>C.ai.attack.finishOpeningGain);
  const ready=p.possessionTime>=C.ai.attack.decisionDelay*(1.3-skills.vision*.004)&&p.cooldown<=0;
  const wideCross=Math.abs(p.z)>7.3&&p.x*dir>1&&dgoal<18&&outlet?.clear;
  if(ready&&wideCross&&attackRhythm>.34&&skills.cross>68)return {x:outlet!.player.x-p.x,z:outlet!.player.z-p.z,sprint:false,action:'cross',power:clamp(.42+dgoal*.018,.5,.82)};
  if(ready&&chance.good&&!betterFinish)return {x:dir,z:clamp(-p.z*.07,-.65,.65),sprint:false,action:'shot',power:clamp(.45+dgoal*.027,.5,.88)};
  const skillReady=ready&&time>p.duel.nextSkillTime&&p.duel.skillCooldown<=0&&p.stamina>.22&&p.possessionTime>.45;
  if(skillReady&&!betterFinish&&front&&nearest&&distance>1.3&&distance<2.2&&skills.agility-profileFor(nearest).skills.marking>8&&Math.sin(time*.9+p.id)>.25){
   return {x:dir,z:0,sprint:false,skill:(p.z-nearest.z)*dir>=0?'cutLeft':'cutRight'};
  }
  const evade=front&&nearest?(p.z>=nearest.z?1:-1)*2:0,targetZ=p.z*.55+evade+Math.sin(time*.7+p.id)*.45,u=norm(18*dir-p.x,targetZ-p.z);
  const carryRun=ready&&!front&&!betterFinish&&distance>3.25&&dgoal>8&&p.possessionTime<.95&&attackRhythm>.32;
  if(carryRun){
   const burst=skillReady&&skills.sprint>78&&p.possessionTime>.55&&attackRhythm>.68;
   return {...u,sprint:true,...(burst?{skill:'touch' as const}:{})};
  }
  if(outlet&&p.cooldown<=0&&((ready&&betterFinish)||((front||p.possessionTime>C.ai.passInterval)&&(outlet.clear||p.possessionTime>C.ai.passInterval+1.2))))return {x:outlet.player.x-p.x,z:outlet.player.z-p.z,sprint:false,action:(outlet.player.x-p.x)*dir>8&&outlet.clear?'through':'pass',power:clamp(outlet.distance/18,.25,.85)};
  if(nearest&&distance<1.05&&distance>.65&&!canTackle(nearest,p,ball)&&p.possessionTime>.25)return {...u,sprint:false,body:true};
  if(skillReady){
   if(front&&nearest&&distance>1.25&&distance<2.8&&skills.agility>70){
    const side=(p.z-nearest.z)*dir>=0?'cutLeft':'cutRight';
    return {...u,sprint:false,skill:Math.sin(time*1.7+p.id)>.65?'stepoverRight':side};
   }
   if(!front&&distance>3.8&&dgoal>9&&Math.abs(p.z)<9&&skills.sprint>78&&p.possessionTime>.6&&attackRhythm>.52)return {...u,sprint:true,skill:'touch'};
  }
  return {...u,sprint:!front};
 }
 const movement=tactics.movement(p,players);
 if(owner&&!own&&ball.heldBy===null&&p.id===tactics.chaser[p.team]){
  if(p.cooldown<=0&&p.duel.tackleRecovery<=0&&canTackle(p,owner,ball))return {...movement,sprint:false,action:'tackle'};
  if(goalMouthThreat(p,owner,ball))return {...movement,sprint:true};
  if(dist(p,owner)<2.15){const frontal=(Math.sin(owner.angle)*(p.x-owner.x)+Math.cos(owner.angle)*(p.z-owner.z))/(dist(p,owner)||1);if(frontal<-.15&&Math.hypot(owner.vx,owner.vz)>2.2)return {...movement,sprint:true};return {...movement,sprint:false,marking:true,body:p.cooldown<=0&&dist(p,owner)<.94&&p.duel.bodyCooldown<=0&&frontal>=-.35};}
 }
 return movement;
}
