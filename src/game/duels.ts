import {CONFIG as C} from '../config.ts';
import {profileFor} from '../ratings.ts';
import {clamp,dist,length,norm} from './math.ts';
import type {Ball,Dribble,DuelState,InputFrame,Player} from './types.ts';

export const newDuelState=():DuelState=>({marking:false,shielding:false,bracing:false,skill:null,skillCooldown:0,comboTime:0,dribbleGuard:0,tackleRecovery:0,bodyCooldown:0,nextSkillTime:0});
export const isStepover=(kind?:Dribble)=>kind==='stepoverLeft'||kind==='stepoverRight';
export const isCut=(kind?:Dribble)=>kind==='cutLeft'||kind==='cutRight'||kind==='cutForward'||kind==='cutBack';
export function clearDuel(p:Player){Object.assign(p.duel,newDuelState());}
export function cancelDribble(p:Player,keepGuard=false){p.duel.skill=null;if(!keepGuard)p.duel.dribbleGuard=0;if(p.anim==='dribble')p.anim='run';}
export function beginDribble(p:Player,b:Ball,kind:Dribble,direction?:{x:number;z:number}){
 const d=p.duel,profile=profileFor(p),previous=d.skill,step=isStepover(kind),combo=(isStepover(previous?.kind)||d.comboTime>0)&&(isCut(kind)||step);
 if(b.owner!==p.id||b.heldBy!==null||b.y>.45||p.controlTime>0||(d.skillCooldown>0&&!combo)||d.tackleRecovery>0||p.stamina<.04||['fall','slide','save','hold'].includes(p.anim))return false;
 const forwardX=previous&&isStepover(previous.kind)?previous.forwardX:Math.sin(p.angle),forwardZ=previous&&isStepover(previous.kind)?previous.forwardZ:Math.cos(p.angle);
 let side=kind==='cutLeft'||kind==='stepoverLeft'?-1:kind==='cutRight'||kind==='stepoverRight'?1:profile.foot==='right'?1:-1;
 const directed=isCut(kind)&&direction&&Number.isFinite(direction.x)&&Number.isFinite(direction.z)&&Math.hypot(direction.x,direction.z)>.01;
 const exit=directed?norm(direction.x,direction.z):kind==='cutBack'?{x:-forwardX,z:-forwardZ}:kind==='cutLeft'||kind==='cutRight'?{x:forwardZ*side,z:-forwardX*side}:{x:forwardX,z:forwardZ};
 if(directed){const lateral=forwardZ*exit.x-forwardX*exit.z;if(Math.abs(lateral)>.1)side=lateral>0?1:-1;}
 const duration=step?C.duels.stepoverDuration*(1.2-profile.skills.control*.0035):kind==='touch'?C.duels.touchDuration:profile.physical.skillDuration;
 d.skill={kind,age:0,duration,forwardX,forwardZ,exitX:exit.x,exitZ:exit.z,side};
 d.dribbleGuard=duration+C.dribbleControl.exitGuard+(profile.skills.control-60)*.002;
 d.comboTime=0;d.skillCooldown=duration+(step?.06:kind==='touch'?.07:profile.physical.skillCooldown);d.shielding=false;p.stamina=Math.max(0,p.stamina-(kind==='touch'?C.duels.touchCost:C.duels.skillCost)*(1.25-profile.skills.balance*.004));p.anim='dribble';p.animTime=0;p.action=undefined;
 b.receiver=null;b.delivery=null;b.passTime=0;
 if(kind==='touch'){const impulse=Math.max(C.duels.touchSpeed,length(p.vx,p.vz)+C.duels.touchExtraSpeed);b.vx=p.vx*.5+forwardX*impulse;b.vz=p.vz*.5+forwardZ*impulse;b.vy=.08;}
 else if(!step){const impulse=3+profile.skills.control*.018;b.vx=b.vx*.25+exit.x*impulse;b.vz=b.vz*.25+exit.z*impulse;}
 return true;
}
export function tickDuel(p:Player,b:Ball,dt:number){
 const d=p.duel;d.skillCooldown=Math.max(0,d.skillCooldown-dt);d.comboTime=Math.max(0,d.comboTime-dt);d.dribbleGuard=Math.max(0,d.dribbleGuard-dt);d.tackleRecovery=Math.max(0,d.tackleRecovery-dt);d.bodyCooldown=Math.max(0,d.bodyCooldown-dt);
 if(b.owner!==p.id)d.dribbleGuard=0;
 if(d.skill){d.skill.age+=dt;if(b.owner!==p.id)cancelDribble(p);else if(d.skill.age>=d.skill.duration){if(isStepover(d.skill.kind))d.comboTime=C.duels.comboGrace;cancelDribble(p,true);}}
}
export function duelMovement(p:Player,command:InputFrame):InputFrame{
 const s=p.duel.skill;if(!s)return command;
 if(isStepover(s.kind)){
  const wave=Math.sin(s.age/s.duration*Math.PI*2)*.3;
  return {...command,x:command.x*.42+s.forwardZ*wave*s.side,z:command.z*.42-s.forwardX*wave*s.side,sprint:false,faceX:s.forwardX,faceZ:s.forwardZ};
 }
 if(s.kind==='touch')return Math.hypot(command.x,command.z)>.15?command:{...command,x:s.forwardX*.35,z:s.forwardZ*.35,faceX:s.forwardX,faceZ:s.forwardZ};
 return {...command,x:s.exitX,z:s.exitZ,faceX:s.exitX,faceZ:s.exitZ};
}
export function dribbleOffset(p:Player){
 const s=p.duel.skill;if(!s)return null;
 const phase=clamp(s.age/s.duration*3,0,1),control=profileFor(p).skills.control,reach=1.12-control*.002;
 if(isStepover(s.kind)){const lateral=Math.sin(s.age/s.duration*Math.PI*2)*.07*s.side;return {x:s.forwardX*.5+s.forwardZ*lateral,z:s.forwardZ*.5-s.forwardX*lateral};}
 if(s.kind==='touch')return {x:s.forwardX*C.duels.touchReach,z:s.forwardZ*C.duels.touchReach};
 return {x:s.forwardX*.48*(1-phase)+s.exitX*reach*phase,z:s.forwardZ*.48*(1-phase)+s.exitZ*reach*phase};
}
export function shieldOffset(p:Player,players:Player[]){
 if(!p.duel.shielding)return null;
 let nearest:Player|undefined,gap=Infinity;for(const q of players){if(q.team===p.team)continue;const d=dist(p,q);if(d<gap){gap=d;nearest=q;}}
 if(!nearest||gap>3)return null;const away=norm(p.x-nearest.x,p.z-nearest.z);return {x:away.x*.5,z:away.z*.5};
}
/** O contato disputa espaço. A posse só muda por desarme ou recepção de bola solta. */
export function bodyContact(p:Player,victim:Player,b:Ball){
 if(b.heldBy!==null||b.owner!==victim.id||p.team===victim.team||!p.duel.bracing||p.duel.bodyCooldown>0||dist(p,victim)>C.duels.bodyReach)return 'none' as const;
 const u=norm(victim.x-p.x,victim.z-p.z);
 p.duel.bodyCooldown=C.duels.bodyInterval;
 const a=profileFor(p).skills,c=profileFor(victim).skills,resistance=c.strength*.65+c.balance*.35+(victim.duel.shielding?22:0),force=clamp((a.strength+10)/(resistance+10),.5,1.6)*C.duels.bodyForce;
 victim.vx+=u.x*force;victim.vz+=u.z*force;p.vx-=u.x*force*.35;p.vz-=u.z*force*.35;p.stamina=Math.max(0,p.stamina-C.duels.bodyCost);victim.stamina=Math.max(0,victim.stamina-C.duels.bodyCost*.45);
 return 'contact' as const;
}
