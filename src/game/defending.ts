import {CONFIG as C} from '../config.ts';
import {dist} from './math.ts';
import type {Ball,Player} from './types.ts';
import {attackDirection} from './orientation.ts';
import {profileFor} from '../ratings.ts';

/** Uma condução na boca do gol exige bote, em vez da distância normal de contenção. */
export function goalMouthThreat(defender:Pick<Player,'team'|'attackDirection'>,owner:Player|undefined,b:Ball){
 const team=defender.team,dir=attackDirection(defender);
 return !!owner&&owner.team!==team&&b.owner===owner.id&&b.heldBy===null&&b.y<=.7&&b.x*dir<-C.pitch.length/2+C.defending.goalMouthDepth&&Math.abs(b.z)<C.pitch.goalWidth/2+C.defending.goalMouthWidthMargin;
}

export function facingOpponent(p:Player,opponent:Player){
 const dx=opponent.x-p.x,dz=opponent.z-p.z,d=Math.hypot(dx,dz);if(d<.001)return -1;
 return (Math.sin(p.angle)*dx+Math.cos(p.angle)*dz)/d;
}
export function isContactProtected(owner:Player){
 return owner.anim==='hold'||owner.possessionGuard>0||owner.controlTime>0||((owner.anim==='kick'||owner.anim==='throw'||owner.anim==='distribute')&&owner.animTime<C.defending.contactProtection);
}
/** Habilidade exige contato mais preciso; uma bola esticada continua exposta ao bote. */
export function dribbleTackleReach(p:Player,owner:Player,b:Ball,reach:number){
 const skill=owner.duel.skill;if(!skill&&owner.duel.dribbleGuard<=0)return reach;
 const settings=C.dribbleControl,control=profileFor(owner).skills.control,defence=profileFor(p).skills.tackling;
 const timing=skill?Math.sin(Math.PI*Math.min(1,skill.age/skill.duration)):0,exposure=Math.max(0,dist(owner,b)-settings.exposeDistance)*settings.exposeWeight;
 const factor=Math.max(settings.minReachFactor,Math.min(1,settings.baseReach-(control-60)*settings.skillWeight+(defence-75)*settings.defenceWeight-timing*settings.timingWeight+exposure));
 return reach*factor;
}
/** Roubar exige alcance e os dois corpos voltados um para o outro. */
export function canTackle(p:Player,owner:Player|undefined,b:Ball,reach:number=profileFor(p).physical.tackleReach){
 if(b.heldBy!==null||!owner||owner.team===p.team||b.owner!==owner.id||b.y>.7||isContactProtected(owner))return false;
 if(dist(p,b)>dribbleTackleReach(p,owner,b,reach))return false;
 const limit=Math.cos(C.defending.frontAngle*Math.PI/180);
 return facingOpponent(p,owner)>=limit&&facingOpponent(owner,p)>=limit;
}
/** A bola precisa sair do pé antes de virar uma interceptação passiva de um jogador de linha. */
export function releaseSource(players:Player[],b:Ball){
 const p=players[b.lastTouch];return b.owner===null&&b.lock>C.defending.releaseLockThreshold&&p&&['kick','throw','jump','distribute'].includes(p.anim)&&['pass','cross','through','shot'].includes(p.action??'')&&dist(p,b)<C.defending.releaseClearance?p:undefined;
}
