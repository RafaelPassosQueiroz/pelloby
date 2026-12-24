import {CONFIG as C} from '../config.ts';
import {attackDirection} from './orientation.ts';
import {dist,segmentDistance} from './math.ts';
import type {Player} from './types.ts';

/** Compara os cantos pelo espaço até o goleiro e pelos defensores na linha do chute. */
export function shootingChance(p:Player,players:Player[]){
 const dir=attackDirection(p),goalX=C.pitch.length/2*dir,forward=(goalX-p.x)*dir,distance=Math.hypot(goalX-p.x,p.z),half=C.pitch.goalWidth/2;
 const opening=forward>.1?Math.abs(Math.atan2(half-p.z,forward)-Math.atan2(-half-p.z,forward)):0;
 const corner=half-C.ball.radius-C.ai.attack.postMargin,keeper=players.find(q=>q.team!==p.team&&q.slot===0);let targetZ=0,blockers=Infinity,best=-Infinity;
 for(const z of [-corner,0,corner]){
  const target={x:goalX,z},dx=target.x-p.x,dz=z-p.z,l=dx*dx+dz*dz||1;let blocked=0;
  for(const q of players){if(q.team===p.team||q.slot===0)continue;const t=((q.x-p.x)*dx+(q.z-p.z)*dz)/l;if(t>.08&&t<.97&&segmentDistance(q,p,target)<C.ai.attack.shotLaneClearance)blocked++;}
  const clearance=keeper?segmentDistance(keeper,p,target):dist(p,target),score=clearance-blocked*5-Math.abs(z)*.01;
  if(score>best){best=score;targetZ=z;blockers=blocked;}
 }
 return {distance,opening,targetZ,blockers,good:forward>.4&&distance<C.ai.shootDistance&&opening>=C.ai.attack.minOpening&&blockers===0};
}
