import * as T from 'three';
import {CONFIG as C} from '../config.ts';

/** IK dos braços: as luvas envolvem a bola na mesma altura usada pela simulação. */
export function keeperHoldPose(joints:Record<string,T.Vector3>,scale:number){
 const pose:Record<string,T.Euler>={};
 for(const side of ['r','l']){
  const sign=side==='r'?-1:1,shoulder=joints[side+'-shoulder'],upper=joints[side+'-elbow'].clone().sub(shoulder),fore=joints[side+'-hand'].clone().sub(joints[side+'-elbow']);
  const target=new T.Vector3(sign*.105,1.8*C.goalkeeping.handHeightFactor+.025,C.goalkeeping.handOffset/scale),delta=target.clone().sub(shoulder),d=delta.length(),u=delta.divideScalar(d);
  const pole=new T.Vector3(sign*.45,-.35,-.12),bend=pole.addScaledVector(u,-pole.dot(u)).normalize(),along=(upper.lengthSq()-fore.lengthSq()+d*d)/(2*d),height=Math.sqrt(Math.max(0,upper.lengthSq()-along*along));
  const elbow=shoulder.clone().addScaledVector(u,along).addScaledVector(bend,height),upperRotation=new T.Quaternion().setFromUnitVectors(upper.normalize(),elbow.clone().sub(shoulder).normalize());
  const localFore=target.sub(elbow).applyQuaternion(upperRotation.clone().invert()).normalize(),foreRotation=new T.Quaternion().setFromUnitVectors(fore.normalize(),localFore);
  pose[side+'-arm']=new T.Euler().setFromQuaternion(upperRotation);pose[side+'-forearm']=new T.Euler().setFromQuaternion(foreRotation);pose[side+'-hand']=new T.Euler(.05,0,sign*.12);
 }
 return pose;
}
