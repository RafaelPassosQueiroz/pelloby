import {CONFIG as C} from '../config.ts';
import {clamp} from './math.ts';

/** Potência dá velocidade e elevação: carregar demais também pode mandar por cima. */
export function shotDelivery(power:number,distance:number,userTeam=false){
 const charge=clamp(power,.08,1);
 if(!userTeam)return {speed:C.action.shotMin+(C.action.shotMax-C.action.shotMin)*charge,vertical:.8+charge*1.7+clamp(distance-9,0,10)*.16};
 return {speed:C.shooting.userMinSpeed+(C.shooting.userMaxSpeed-C.shooting.userMinSpeed)*charge,vertical:C.shooting.userMinLift+(C.shooting.userMaxLift-C.shooting.userMinLift)*charge**C.shooting.liftCurve};
}
