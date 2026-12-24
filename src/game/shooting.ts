import {CONFIG as C} from '../config.ts';
import {clamp} from './math.ts';
import {profileFor} from '../ratings.ts';
import type {Player} from './types.ts';

/** Potência dá velocidade e elevação: carregar demais também pode mandar por cima. */
export function shotDelivery(power:number,distance:number,userTeam=false,p?:Pick<Player,'team'|'slot'>){
 const charge=clamp(power,.08,1);
 const skills=p?profileFor(p).skills:null,multiplier=skills?.43+skills.shotPower*.007:1,extra=skills?(99-skills.finishing)*.025*charge**2:0;
 if(!userTeam)return {speed:Math.min(C.ball.maxSpeed,(C.action.shotMin+(C.action.shotMax-C.action.shotMin)*charge)*multiplier)*C.pace.ball,vertical:.8+charge*1.7+clamp(distance-9,0,10)*.16+extra};
 return {speed:Math.min(C.ball.maxSpeed,(C.shooting.userMinSpeed+(C.shooting.userMaxSpeed-C.shooting.userMinSpeed)*charge)*multiplier)*C.pace.ball,vertical:C.shooting.userMinLift+(C.shooting.userMaxLift-C.shooting.userMinLift)*charge**C.shooting.liftCurve+extra};
}
