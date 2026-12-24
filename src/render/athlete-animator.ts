import * as T from 'three';
import {clamp,angleDelta} from '../game/math.ts';
import type {Action,Animation,SkillState} from '../game/types.ts';
import {smooth} from './human-geometry.ts';
import {keeperHoldPose} from './keeper-poses.ts';
import {isStepover} from '../game/duels.ts';
export interface VisualPlayer {x:number;z:number;angle:number;speed:number;anim:Animation;animTime:number;action?:Action;diveHeight?:number;diveSide?:number;vx?:number;vz?:number;controlDuration?:number;skill?:SkillState|null;marking?:boolean;shielding?:boolean;foot?:'left'|'right';}
const mix=T.MathUtils.lerp;
/** Distance-driven gait + two-bone leg IK, eased action poses and torso counter-rotation. */
export class AthleteAnimator {
 phase=0;gait=0;lastAngle=0;lean=0;goals:Record<string,T.Euler>={};private rotation=new T.Quaternion();private lengths:Record<string,{upper:number;lower:number}>={};
 private applyAction=(name:string,x:number,y:number,z:number,w:number)=>this.action(name,x,y,z,w);
 private holdPose:Record<string,T.Euler>|null=null;
 constructor(private rig:Record<string,T.Bone>,private joints:Record<string,T.Vector3>,private keeper=false){
  for(const name in rig)this.goals[name]=new T.Euler();
  for(const side of ['r','l'])this.lengths[side]={upper:joints[side+'-upper-leg'].distanceTo(joints[side+'-knee']),lower:joints[side+'-knee'].distanceTo(joints[side+'-ankle'])};
 }
 target(name:string,x=0,y=0,z=0){this.goals[name].set(x,y,z);}
 action(name:string,x:number,y:number,z:number,w:number){const e=this.goals[name];e.set(mix(e.x,x,w),mix(e.y,y,w),mix(e.z,z,w));}
 update(p:VisualPlayer,dt:number,root:T.Group){
  dt=Math.min(dt,.05);const speed=p.speed,moving=smooth(.08,.6,speed),run=smooth(1.4,4.5,speed),sprint=smooth(4.5,6.9,speed),stride=mix(.86,1.9,run)+.6*sprint,drop=.025+.055*run+.025*sprint;this.gait=mix(this.gait,moving,1-Math.exp(-dt*13));this.phase+=speed*dt/stride*Math.PI*2;
  const turn=dt>0?clamp(angleDelta(this.lastAngle,p.angle)/dt,-7,7):0;this.lastAngle=p.angle;this.lean=mix(this.lean,-turn*speed*.008,1-Math.exp(-dt*8));root.position.set(p.x,0,p.z);root.rotation.set(0,p.angle,0);
  const bob=Math.cos(this.phase*2)*.009*this.gait;this.rig.pelvis.position.y=mix(this.rig.pelvis.position.y,this.joints.pelvis.y-drop+bob,1-Math.exp(-dt*15));
  this.target('pelvis',0,Math.sin(this.phase)*.035*this.gait,this.lean+Math.sin(this.phase)*.018*this.gait);this.target('lumbar',.055*this.gait+sprint*.055,-Math.sin(this.phase)*.045*this.gait,0);this.target('chest',0,-Math.sin(this.phase)*.04*this.gait,-this.lean*.35);this.target('head',-.035*this.gait,Math.sin(this.phase)*.022*this.gait,-this.lean*.5);
  for(let i=0;i<2;i++){
   const side=i===0?'r':'l',sign=i===0?-1:1,phase=(this.phase/(Math.PI*2)+i*.5)%1,stance=mix(.60,.40,run)-.1*sprint,hip=this.joints[side+'-upper-leg'];let forward=0,lift=0;
   if(phase<stance)forward=(stance*.5-phase)*stride;else{const swing=(phase-stance)/(1-stance);forward=mix(-stance*.5*stride,stance*.5*stride,swing*swing*(3-2*swing));lift=Math.sin(swing*Math.PI)*mix(.105,.19,sprint);}forward*=this.gait;lift*=this.gait;
   const directional=p.marking||p.shielding||p.anim==='dribble',forwardRatio=directional&&speed>.1?((p.vx??0)*Math.sin(p.angle)+(p.vz??0)*Math.cos(p.angle))/speed:1,lateral=directional&&speed>.1?((p.vx??0)*Math.cos(p.angle)-(p.vz??0)*Math.sin(p.angle))/speed:0;
   forward*=forwardRatio;
   const L1=this.lengths[side].upper,L2=this.lengths[side].lower,down=hip.y-.078-drop+bob-lift,z=forward+.018,reach=clamp(Math.hypot(down,z),.2,L1+L2-.006),a=Math.acos(clamp((L1*L1+reach*reach-L2*L2)/(2*L1*reach),-1,1)),knee=Math.PI-Math.acos(clamp((L1*L1+L2*L2-reach*reach)/(2*L1*L2),-1,1)),thigh=-Math.atan2(z,down)-a+.081,shin=knee-.108;
   this.target(side+'-thigh',thigh,0,-sign*.1);this.target(side+'-shin',shin);this.target(side+'-foot',-thigh-shin,0,sign*.02);this.target(side+'-arm',Math.sin(this.phase+i*Math.PI)*.46*this.gait-.03,0,-sign*.62+this.lean*.3);this.target(side+'-forearm',-.27-sprint*.5);this.target(side+'-hand',.04);
   this.goals[side+'-thigh'].z+=lateral*Math.sin(this.phase+i*Math.PI)*.28*this.gait;
  }
  const t=p.animTime,A=this.applyAction;const active=p.anim!=='run';
  if(this.keeper&&speed<3){const w=1-smooth(1,3,speed);this.action('lumbar',.13,0,0,w);this.action('r-arm',-.22,0,.84,w);this.action('l-arm',-.22,0,-.84,w);this.action('r-forearm',-.47,0,0,w);this.action('l-forearm',-.47,0,0,w);}
  if(p.anim==='control'){const progress=clamp(t/Math.max(.08,p.controlDuration??.3),0,1),w=Math.sin(Math.PI*progress);A('l-thigh',-.28,0,-.08,w);A('l-shin',.28,0,0,w);A('l-foot',-.08,-.34,.04,w);A('lumbar',.12,0,.035,w);A('r-arm',-.16,0,.3,w);A('l-arm',-.12,0,-.3,w);}
  if(p.anim==='kick'){
   const shot=p.action==='shot',high=p.action==='cross',u=clamp(t/(shot?.48:.34),0,1),w=Math.sin(Math.PI*u),leg=p.foot==='right'?'r':'l',side=leg==='r'?1:-1;
   A(leg+'-thigh',-(shot?1.35:high?1.08:.82),shot?-.1:-.16,side*.12,w);A(leg+'-shin',shot?.18:.06,0,0,w);A(leg+'-foot',-.25,shot?0:side*.35,0,w);A('lumbar',.1,shot?-.25:.12,-.05,w);A('r-arm',-.12,0,-.5,w);A('l-arm',.2,0,.45,w);
   if(p.action==='body'){A('chest',.08,.25,.23,w);A('l-arm',-.2,0,.25,w);}
  }
  if(p.anim==='dribble'&&p.skill){
   const s=p.skill,u=clamp(s.age/s.duration,0,1),w=Math.sin(Math.PI*u),side=s.side,leg=side>0?'r':'l';
   if(isStepover(s.kind)){
    const cycle=u*2,phase=(cycle%1)*Math.PI*2,foot=cycle<1?leg:leg==='r'?'l':'r',sign=foot==='r'?1:-1,wrap=Math.sin(Math.PI*(cycle%1));
    A('pelvis',.02,Math.sin(phase)*.14,-sign*.10,w);A('chest',.12,-Math.sin(phase)*.2,sign*.12,w);A('head',-.06,0,0,w);
    A(foot+'-thigh',-.48-Math.cos(phase)*.16,Math.sin(phase)*.66*sign,sign*(.12+wrap*.25),wrap);A(foot+'-shin',.55+wrap*.3,0,0,wrap);A(foot+'-foot',-.15,sign*.45,0,wrap);
   }else if(s.kind==='touch'){
    A(leg+'-thigh',-.48,0,side*.10,w);A(leg+'-shin',.18,0,0,w);A(leg+'-foot',-.12,-side*.15,0,w);A('lumbar',.10,0,0,w);
   }else{
    A('pelvis',.05,side*.2,-side*.19,w);A('chest',.16,side*.24,-side*.27,w);A('head',-.08,-side*.14,side*.12,w);
    A(leg+'-thigh',-.65,side*.34,side*.22,w);A(leg+'-shin',.65,0,0,w);A(leg+'-foot',-.15,side*.3,0,w);A('lumbar',.19,side*.12,-side*.08,w);
   }
   A('r-arm',-.16,0,.76,w);A('l-arm',-.12,0,-.76,w);
  }
  if(p.anim==='jockey'||p.anim==='shield'){
   const shield=p.anim==='shield',w=smooth(0,.12,t);A('lumbar',shield?.17:.2,shield?.27:0,0,w);A('chest',0,shield?.3:0,0,w);A('head',-.08,shield?-.3:0,0,w);
   A('r-arm',-.2,0,shield?1.05:.75,w);A('l-arm',-.2,0,shield?-1.05:-.75,w);A('r-forearm',-.45,0,0,w);A('l-forearm',-.45,0,0,w);
   A('r-shin',.45+Math.abs(Math.sin(this.phase))*.16*this.gait,0,0,w*.65);A('l-shin',.45+Math.abs(Math.cos(this.phase))*.16*this.gait,0,0,w*.65);
  }
  if(p.anim==='tackle'){
   const w=Math.sin(Math.PI*clamp(t/.42,0,1));A('r-thigh',-.67,0,.14,w);A('r-shin',.12,0,0,w);A('r-foot',-.05,-.28,0,w);A('lumbar',.26,-.14,0,w);A('r-arm',-.35,0,.7,w);A('l-arm',-.05,0,-.65,w);
  }
  if(p.anim==='contact'){
   const w=Math.sin(Math.PI*clamp(t/.45,0,1));A('lumbar',.12,.1,.19,w);A('chest',0,.15,.2,w);A('r-arm',-.18,0,.45,w);A('l-arm',-.1,0,-.7,w);
  }
  if(p.anim==='slide'){const w=Math.sin(Math.PI*clamp(t/.95,0,1));root.position.y=-.62*w;root.rotation.x=-.58*w;root.rotation.z=.25*w;A('r-thigh',-1.15,0,.25,w);A('l-thigh',-.7,0,-.35,w);A('r-shin',.1,0,0,w);A('l-shin',1.65,0,0,w);A('r-arm',-.1,0,-.35,w);A('l-arm',-.4,0,.65,w);}
  if(p.anim==='fall'){const w=Math.sin(Math.PI*clamp(t/.95,0,1));root.position.y=-.72*w;root.rotation.x=-1.3*w;A('r-arm',-1.6,0,.5,w);A('l-arm',-1.6,0,-.5,w);A('r-shin',.9,0,0,w);A('l-shin',1.3,0,0,w);}
  if(p.anim==='jump'){const w=Math.sin(Math.PI*clamp(t/.55,0,1));root.position.y=.43*w;A('lumbar',-.18,0,0,w);A('head',.22,0,0,w);A('r-arm',-.4,0,-.6,w);A('l-arm',-.4,0,.6,w);A('r-shin',.8,0,0,w);A('l-shin',.45,0,0,w);}
  if(p.anim==='save'){const w=Math.sin(Math.PI*clamp(t/.85,0,1)),side=p.diveSide??1;root.position.y=(.15+clamp(p.diveHeight??0,-1,1)*.32)*w;root.rotation.z=1.05*w*side;root.rotation.x=.12*w;A('r-arm',-.65,0,-1.7,w);A('l-arm',-.65,0,1.7,w);A('r-forearm',-.15,0,0,w);A('l-forearm',-.25,0,0,w);A('l-thigh',-.65,0,-.25,w);}
  if(p.anim==='hold'){
   this.holdPose??=keeperHoldPose(this.joints,root.scale.y);A('pelvis',0,0,0,1);A('lumbar',0,0,0,1);A('chest',0,0,0,1);A('head',.05,0,0,1);
   for(const [name,pose] of Object.entries(this.holdPose))A(name,pose.x,pose.y,pose.z,1);
  }
  if(p.anim==='distribute'){const high=p.action==='cross',w=Math.sin(Math.PI*clamp(t/.5,0,1));A('r-arm',high?-1.7:-.6,high?-.3:0,-.3,w);A('r-forearm',high?-.7:-.2,0,0,w);A('l-arm',-.2,0,.45,w);A('lumbar',high?-.1:.18,-.12,0,w);}
  if(p.anim==='celebrate'){const w=smooth(0,.35,t);root.position.y=Math.max(0,Math.sin(t*5.5))*.1;A('r-arm',-.12,0,-2.15,w);A('l-arm',-.12,0,2.15,w);A('r-forearm',-.4,0,0,w);A('l-forearm',-.4,0,0,w);A('chest',-.08,Math.sin(t*2)*.09,0,w);A('head',-.12,0,0,w);}
  if(p.anim==='throw'){const w=Math.sin(Math.PI*clamp(t/.55,0,1));for(const [side,sign] of [['r',1],['l',-1]] as const){A(side+'-arm',-2.65,0,sign*.3,w);A(side+'-forearm',-.9,0,0,w);}A('lumbar',-.18,0,0,w);}
  const blend=1-Math.exp(-dt*(active?23:18));for(const name in this.goals)this.rig[name].quaternion.slerp(this.rotation.setFromEuler(this.goals[name]),blend);
 }
}
