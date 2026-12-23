import {CONFIG as C} from '../config.ts';
import {dist} from './math.ts';
import type {Ball,Player} from './types.ts';

export function facingOpponent(p:Player,opponent:Player){
 const dx=opponent.x-p.x,dz=opponent.z-p.z,d=Math.hypot(dx,dz);if(d<.001)return -1;
 return (Math.sin(p.angle)*dx+Math.cos(p.angle)*dz)/d;
}
export function isContactProtected(owner:Player){
 return owner.anim==='hold'||owner.possessionGuard>0||owner.controlTime>0||((owner.anim==='kick'||owner.anim==='throw'||owner.anim==='distribute')&&owner.animTime<C.defending.contactProtection);
}
/** Roubar exige alcance e os dois corpos voltados um para o outro. */
export function canTackle(p:Player,owner:Player|undefined,b:Ball,reach:number=C.player.tackleReach){
 if(b.heldBy!==null||!owner||owner.team===p.team||b.owner!==owner.id||b.y>.7||dist(p,b)>reach||isContactProtected(owner))return false;
 const limit=Math.cos(C.defending.frontAngle*Math.PI/180);
 return facingOpponent(p,owner)>=limit&&facingOpponent(owner,p)>=limit;
}
/** A bola precisa sair do pé antes de virar uma interceptação passiva de um jogador de linha. */
export function releaseSource(players:Player[],b:Ball){
 const p=players[b.lastTouch];return b.owner===null&&b.lock>C.defending.releaseLockThreshold&&p&&['kick','throw','jump','distribute'].includes(p.anim)&&['pass','cross','through','shot'].includes(p.action??'')&&dist(p,b)<C.defending.releaseClearance?p:undefined;
}
