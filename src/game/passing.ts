import {CONFIG as C} from '../config.ts';
import {attackDirection} from './orientation.ts';
import {clamp,dist,norm} from './math.ts';
import type {Action,Ball,Player} from './types.ts';
import {profileFor,executionQuality} from '../ratings.ts';

/** Os três passes têm potência pronta; duração do botão é usada somente no chute. */
export function presetPassPower(action:Action){
 return action==='cross'?C.passing.userCrossPower:action==='pass'||action==='through'?C.passing.userGroundPower:null;
}

/** Seleção geométrica: um marcador nunca troca o destinatário apontado pelo usuário. */
export function pointedTeammate(p:Player,players:Player[],aim:{x:number;z:number},kind:'pass'|'cross'|'through'='pass'){
 if(kind==='through')return throughTeammate(p,players,aim);
 const direction=norm(aim.x,aim.z),limit=Math.cos(C.passing.aimAngle*Math.PI/180);let best:Player|undefined,bestScore=Infinity;
 for(const q of players){
  if(q.team!==p.team||q.id===p.id)continue;const d=dist(p,q);if(d<C.passing.minDistance||d>C.passing.maxDistance)continue;
  const alignment=((q.x-p.x)*direction.x+(q.z-p.z)*direction.z)/d;if(alignment<limit)continue;
  const score=Math.acos(clamp(alignment,-1,1))*10+d*(kind==='cross'?C.passing.crossDistanceWeight:.015);if(score<bestScore){best=q;bestScore=score;}
 }return best;
}

/** Sem direção, o toque procura o apoio mais próximo; em movimento, favorece a intenção do corpo. */
export function assistedTeammate(p:Player,players:Player[],aim:{x:number;z:number},neutral=false,kind:'pass'|'cross'|'through'='pass'){
 if(kind==='through')return throughTeammate(p,players,neutral?{x:attackDirection(p),z:0}:aim);
 const candidates=players.filter(q=>q.team===p.team&&q.id!==p.id&&dist(p,q)>=C.passing.minDistance&&dist(p,q)<=C.passing.maxDistance);
 const outfield=candidates.filter(q=>q.slot!==0),options=outfield.length?outfield:candidates;
 const nearest=options.reduce<Player|undefined>((best,q)=>!best||dist(p,q)<dist(p,best)?q:best,undefined);
 if(neutral)return nearest;
 const direction=norm(aim.x,aim.z),limit=Math.cos(C.passing.userAimAngle*Math.PI/180);let best:Player|undefined,bestScore=Infinity;
 for(const q of candidates){const d=dist(p,q),alignment=((q.x-p.x)*direction.x+(q.z-p.z)*direction.z)/d;
  if(alignment<(q.slot===0?Math.cos(C.passing.keeperAimAngle*Math.PI/180):limit))continue;
  const score=Math.acos(clamp(alignment,-1,1))*(kind==='cross'?C.passing.crossAngleWeight:3)+d*(kind==='cross'?C.passing.crossDistanceWeight:.45);if(score<bestScore){best=q;bestScore=score;}
 }
 return best??nearest;
}

/** Through balls only seek an outfield runner ahead in the team's attacking direction. */
export function throughTeammate(p:Player,players:Player[],aim:{x:number;z:number}){
 const dir=attackDirection(p),u=norm(aim.x,aim.z),forward=u.x*dir>.1?u:norm(dir,u.z*.4);let best:Player|undefined,score=Infinity;
 for(const q of players){
  const progress=(q.x-p.x)*dir,d=dist(p,q);if(q.team!==p.team||q.id===p.id||q.slot===0||progress<C.passing.throughMinProgress||d<C.passing.minDistance||d>C.passing.maxDistance)continue;
  const alignment=clamp(((q.x-p.x)*forward.x+(q.z-p.z)*forward.z)/d,-1,1),value=Math.acos(alignment)*3+d*.18-progress*.025-Math.max(0,q.vx*dir)*.08;
  if(value<score){best=q;score=value;}
 }return best;
}

function throughDelivery(p:Player,target:Player,ball:Ball,runner?:{x:number;z:number}){
 const dir=attackDirection(p),skills=profileFor(p).skills,pace=profileFor(target).physical.sprint;
 const vx=runner?.x??dir*Math.max(0,target.vx*dir),vz=runner?.z??target.vz;
 const speed=clamp(C.passing.throughLaunchMin+dist(ball,target)*.38,C.passing.throughLaunchMin,C.passing.throughLaunchMax)*C.pace.ball;
 let time=dist(ball,target)/speed,x=target.x,z=target.z;
 for(let n=0;n<8;n++){
  const prediction=Math.min(time,2),lead=C.passing.throughLead*(.85+skills.vision*.0015);
  x=clamp(target.x+Math.max(0,vx*dir)*dir*prediction+dir*lead,-C.pitch.length/2+C.passing.throughTargetMargin,C.pitch.length/2-C.passing.throughTargetMargin);
  z=clamp(target.z+clamp(vz,-pace,pace)*prediction,-C.pitch.width/2+C.passing.throughTargetMargin,C.pitch.width/2-C.passing.throughTargetMargin);
  const d=dist(ball,{x,z}),drag=C.ball.rollDrag,c=C.ball.grassFriction/drag;let lo=0,hi=5;
  for(let k=0;k<24;k++){const t=(lo+hi)/2,travel=(speed+c)*(1-Math.exp(-drag*t))/drag-c*t;if(travel<d)lo=t;else hi=t;}
  time=(lo+hi)/2;
 }
 const u=norm(x-ball.x,z-ball.z);return {x,z,time,vx:u.x*speed,vz:u.z*speed,vy:.12};
}

/** Resolve a distância com o mesmo arrasto/atrito do rolamento, em vez de chutar uma força arbitrária. */
export function groundDelivery(distance:number,arrivalSpeed:number){
 const drag=C.ball.rollDrag,friction=C.ball.grassFriction,c=friction/drag;let lo=arrivalSpeed,hi:number=C.ball.maxSpeed;
 for(let i=0;i<26;i++){const v=(lo+hi)/2,t=Math.log((v+c)/(arrivalSpeed+c))/drag,d=(v-arrivalSpeed)/drag-c*t;if(d<distance)lo=v;else hi=v;}
 const speed=(lo+hi)/2,time=Math.log((speed+c)/(arrivalSpeed+c))/drag;return {speed,time};
}
export function targetedDelivery(p:Player,target:Player,ball:Ball,kind:'pass'|'cross'|'through',power:number,assisted=false,runner?:{x:number;z:number}){
 if(kind==='through')return throughDelivery(p,target,ball,runner);
 const skills=profileFor(p).skills,technical=kind==='cross'?skills.cross:dist(ball,target)>12?skills.longPass:skills.shortPass,margin=C.passing.targetMargin;
 const deliveryQuality=executionQuality(p,norm(target.x-ball.x,target.z-ball.z)),technicalScale=1+(technical-82)*.006,endSpeed=(assisted?C.passing.userArrivalMin+(C.passing.userArrivalMax-C.passing.userArrivalMin)*power:2.8+power*7)*technicalScale*deliveryQuality*C.pace.ball;let time=Math.max(.25,dist(ball,target)/(assisted?20:11)),x=target.x,z=target.z,speed=0,vy=0;
 for(let i=0;i<4;i++){
  const prediction=Math.min(time*.7*(.92+skills.vision*.001),.8);
  x=clamp(target.x+target.vx*prediction,-C.pitch.length/2+margin,C.pitch.length/2-margin);
  z=clamp(target.z+target.vz*prediction,-C.pitch.width/2+margin,C.pitch.width/2-margin);
  const d=Math.hypot(x-ball.x,z-ball.z);
  if(kind==='cross'){
   const height=(assisted?C.passing.userCrossHeightMin+power*C.passing.userCrossHeightRange+clamp(d*.02,0,.65):1.5+power*2.5+clamp(d*.035,0,1))*(1.14-technical*.0015);time=Math.max(Math.sqrt(8*height/C.ball.gravity),d/((12+power*7)*technicalScale*deliveryQuality))/C.pace.ball;
   speed=d*C.ball.airDrag/(1-Math.exp(-C.ball.airDrag*time));vy=(C.ball.radius-ball.y+.5*C.ball.gravity*time*time)/time;
  }else{
   const toward=norm(x-ball.x,z-ball.z),targetSpeed=target.vx*toward.x+target.vz*toward.z;
   const arrival=assisted?Math.min(endSpeed,C.control.maxRelativeSpeed+targetSpeed-2):endSpeed;
   const delivery=groundDelivery(d,arrival);speed=delivery.speed;time=delivery.time;vy=.12;
  }
 }
 const aim=norm(x-ball.x,z-ball.z);return {x,z,time,vx:aim.x*speed,vz:aim.z*speed,vy};
}

/** Bleeds excess speed near the actual receiver, without steering, accelerating or stopping the ball. */
export function brakeThroughBall(b:Ball,players:Player[],dt:number){
 if(b.owner!==null||b.delivery!=='through'||b.receiver===null||b.y>.3)return;
 const target=players[b.receiver];if(!target)return;
 const dx=target.x-b.x,dz=target.z-b.z,gap=Math.hypot(dx,dz),speed=Math.hypot(b.vx,b.vz);if(speed<=C.passing.throughRollSpeed)return;
 const along=(target.vx*b.vx+target.vz*b.vz)/speed,approaching=dx*b.vx+dz*b.vz>0;
 if(!approaching&&along<=.1)return;
 const controlledSpeed=clamp(Math.max(0,along)+C.passing.throughRelativeSpeed,C.passing.throughRollSpeed,C.passing.throughArrivalSpeed);
 // Keep enough closing speed to reach a sprinting runner; do not brake into a gap behind him.
 const desired=Math.max(controlledSpeed,Math.max(0,along)+Math.max(0,gap-C.passing.userReceiveReach)/C.passing.throughClosingTime);
 if(gap>C.passing.throughBrakeRadius||speed<=desired)return;
 const next=Math.max(desired,speed-C.passing.throughBrakeAcceleration*dt),scale=next/speed;b.vx*=scale;b.vz*=scale;
}

/** Antecipação do recebedor: só assume o deslocamento humano se ele não estiver comandando WASD. */
export function receivingMovement(p:Player,ball:Ball){
 if(ball.delivery==='through'){
  const d=dist(p,ball),past=(ball.targetX-ball.x)*ball.vx+(ball.targetZ-ball.z)*ball.vz<=0,close=d<4||past;
  const x=close?ball.x+ball.vx*.08:ball.targetX,z=close?ball.z+ball.vz*.08:ball.targetZ,dx=x-p.x,dz=z-p.z,gap=Math.hypot(dx,dz),u=norm(dx,dz);
  return {x:u.x*Math.min(1,gap/.6),z:u.z*Math.min(1,gap/.6),sprint:gap>.8};
 }
 const close=dist(p,ball)<2.7&&ball.y<C.control.height+.3;
 const x=close?ball.x+ball.vx*.06:ball.targetX,z=close?ball.z+ball.vz*.06:ball.targetZ,dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz),u=norm(dx,dz);
 const speed=Math.min(d/1.1,C.passing.receiveAssistSpeed/C.player.walkSpeed,1);return {x:u.x*speed,z:u.z*speed,sprint:false};
}
