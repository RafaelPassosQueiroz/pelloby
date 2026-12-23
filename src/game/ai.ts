import {CONFIG as C} from '../config.ts';
import {clamp,dist,norm,segmentDistance} from './math.ts';
import type {Player,Ball,InputFrame} from './types.ts';
import type {TacticalPlanner} from './tactics.ts';
import {pointedTeammate,receivingMovement} from './passing.ts';
import {canTackle} from './defending.ts';
import {shootingChance} from './attacking.ts';
export const direction=(team:number)=>team===0?1:-1;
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
  const dir=direction(p.team),risk=laneRisk(p,q,players),clear=risk.blocked===0&&risk.nearest>1.35,progress=(q.x-p.x)*dir;
  const gain=p.slot!==0&&p.x*dir>3?Math.max(0,Math.min(6,Math.hypot(20*dir-p.x,p.z)-Math.hypot(20*dir-q.x,q.z)))*C.ai.attack.progressBonus:0;
  const score=Math.min(progress,10)*.17-Math.abs(d-8)*.2+Math.min(risk.nearest,4)*.7-risk.blocked*5-(risk.nearest<1.4?4:0)+gain;
  if(!best||(clear&&!best.clear)||(clear===best.clear&&score>best.score))best={player:q,clear,distance:d,score};
 }return best;
}
export function aiIntent(p:Player,players:Player[],ball:Ball,time:number,tactics:TacticalPlanner):InputFrame{
 const dir=direction(p.team),owner=ball.owner===null?undefined:players[ball.owner],own=owner?.team===p.team;
 if(ball.heldBy===p.id){
  const outlet=bestOutlet(p,players),ready=p.possessionTime>=C.goalkeeping.aiHandRelease;
  return {x:ready&&outlet?outlet.player.x-p.x:0,z:ready&&outlet?outlet.player.z-p.z:0,sprint:false,...(outlet?{faceX:outlet.player.x-p.x,faceZ:outlet.player.z-p.z}:{}),...(ready&&outlet?{action:'pass' as const,power:clamp(outlet.distance/18,.3,.85)}:{})};
 }
 if(owner?.id===p.id&&p.controlTime>0)return {x:Math.sin(p.angle)*.2,z:Math.cos(p.angle)*.2,sprint:false};
 if(owner===undefined&&ball.receiver===p.id)return receivingMovement(p,ball);
 if(p.slot===0){
  if(owner?.id===p.id&&p.possessionTime>.9){const outlet=bestOutlet(p,players);if(outlet)return {x:outlet.player.x-p.x,z:outlet.player.z-p.z,sprint:false,action:'pass',power:clamp(outlet.distance/18,.3,.85)};}
  if(!own&&ball.x*dir< -13&&dist(p,ball)<4.6&&ball.y<1.7){const u=norm(ball.x-p.x,ball.z-p.z);return {...u,sprint:true,...(p.cooldown<=0&&canTackle(p,owner,ball)?{action:'tackle' as const}:{}),faceX:ball.x-p.x,faceZ:ball.z-p.z};}
  return tactics.movement(p,players);
 }
 if(owner?.id===p.id){
  const chance=shootingChance(p,players),dgoal=chance.distance;let front=false,nearest:Player|undefined,distance=Infinity;
  for(const q of players){if(q.team===p.team||q.slot===0)continue;const d=dist(q,p);if(d<distance){nearest=q;distance=d;}if(d<2.6&&(q.x-p.x)*dir>0)front=true;}
  const outlet=front||dgoal<C.ai.shootDistance||p.possessionTime>C.ai.passInterval?bestOutlet(p,players):undefined;
  const receiver=outlet?.clear?shootingChance(outlet.player,players):undefined;
  const betterFinish=outlet?.clear&&receiver?.good&&(!chance.good||dgoal-receiver.distance>C.ai.attack.finishDistanceGain||receiver.opening-chance.opening>C.ai.attack.finishOpeningGain);
  const ready=p.possessionTime>=C.ai.attack.decisionDelay&&p.cooldown<=0;
  if(ready&&chance.good&&!betterFinish)return {x:dir,z:clamp(-p.z*.07,-.65,.65),sprint:false,action:'shot',power:clamp(.45+dgoal*.027,.5,.88)};
  if(outlet&&p.cooldown<=0&&((ready&&betterFinish)||((front||p.possessionTime>C.ai.passInterval)&&(outlet.clear||p.possessionTime>C.ai.passInterval+1.2))))return {x:outlet.player.x-p.x,z:outlet.player.z-p.z,sprint:false,action:(outlet.player.x-p.x)*dir>8&&outlet.clear?'through':'pass',power:clamp(outlet.distance/18,.25,.85)};
  const evade=front&&nearest?(p.z>=nearest.z?1:-1)*2:0,targetZ=p.z*.55+evade+Math.sin(time*.7+p.id)*.45,u=norm(18*dir-p.x,targetZ-p.z);
  return {...u,sprint:!front};
 }
 const movement=tactics.movement(p,players);
 if(owner&&!own&&p.id===tactics.chaser[p.team]&&p.cooldown<=0&&canTackle(p,owner,ball))return {...movement,sprint:false,action:'tackle'};
 return movement;
}
