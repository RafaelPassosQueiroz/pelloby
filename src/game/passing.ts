import {CONFIG as C} from '../config.ts';
import {clamp,dist,norm} from './math.ts';
import type {Action,Ball,Player} from './types.ts';
import {profileFor,executionQuality} from '../ratings.ts';

/** Os três passes têm potência pronta; duração do botão é usada somente no chute. */
export function presetPassPower(action:Action){
 return action==='cross'?C.passing.userCrossPower:action==='pass'||action==='through'?C.passing.userGroundPower:null;
}

/** Seleção geométrica: um marcador nunca troca o destinatário apontado pelo usuário. */
export function pointedTeammate(p:Player,players:Player[],aim:{x:number;z:number},kind:'pass'|'cross'|'through'='pass'){
 const direction=norm(aim.x,aim.z),limit=Math.cos(C.passing.aimAngle*Math.PI/180);let best:Player|undefined,bestScore=Infinity;
 for(const q of players){
  if(q.team!==p.team||q.id===p.id)continue;const d=dist(p,q);if(d<C.passing.minDistance||d>C.passing.maxDistance)continue;
  const alignment=((q.x-p.x)*direction.x+(q.z-p.z)*direction.z)/d;if(alignment<limit)continue;
  const score=Math.acos(clamp(alignment,-1,1))*10+d*(kind==='cross'?C.passing.crossDistanceWeight:.015);if(score<bestScore){best=q;bestScore=score;}
 }return best;
}

/** Sem direção, o toque procura o apoio mais próximo; em movimento, favorece a intenção do corpo. */
export function assistedTeammate(p:Player,players:Player[],aim:{x:number;z:number},neutral=false,kind:'pass'|'cross'|'through'='pass'){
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

/** Resolve a distância com o mesmo arrasto/atrito do rolamento, em vez de chutar uma força arbitrária. */
export function groundDelivery(distance:number,arrivalSpeed:number){
 const drag=C.ball.rollDrag,friction=C.ball.grassFriction,c=friction/drag;let lo=arrivalSpeed,hi:number=C.ball.maxSpeed;
 for(let i=0;i<26;i++){const v=(lo+hi)/2,t=Math.log((v+c)/(arrivalSpeed+c))/drag,d=(v-arrivalSpeed)/drag-c*t;if(d<distance)lo=v;else hi=v;}
 const speed=(lo+hi)/2,time=Math.log((speed+c)/(arrivalSpeed+c))/drag;return {speed,time};
}
export function targetedDelivery(p:Player,target:Player,ball:Ball,kind:'pass'|'cross'|'through',power:number,assisted=false){
 const skills=profileFor(p).skills,technical=kind==='cross'?skills.cross:kind==='through'?skills.through:dist(ball,target)>12?skills.longPass:skills.shortPass;
 const dir=p.team===0?1:-1,margin=kind==='through'?C.passing.throughTargetMargin:C.passing.targetMargin,v=norm(target.vx,target.vz),moving=Math.hypot(target.vx,target.vz)>.5;
 const deliveryQuality=executionQuality(p,norm(target.x-ball.x,target.z-ball.z)),technicalScale=1+(technical-82)*.006,endSpeed=(assisted?C.passing.userArrivalMin+(C.passing.userArrivalMax-C.passing.userArrivalMin)*power:kind==='through'?4+power*8:2.8+power*7)*technicalScale*deliveryQuality*C.pace.ball;let time=Math.max(.25,dist(ball,target)/(assisted?20:11)),x=target.x,z=target.z,speed=0,vy=0;
 for(let i=0;i<4;i++){
  const prediction=Math.min(time*(kind==='through'?.85:.7)*(.92+skills.vision*.001),kind==='through'?1.15:.8);
  const lead=kind==='through'?C.passing.throughLead*(.55+power*.45):0;
  x=clamp(target.x+target.vx*prediction+(moving?v.x:dir)*lead,-C.pitch.length/2+margin,C.pitch.length/2-margin);
  z=clamp(target.z+target.vz*prediction+(moving?v.z:0)*lead,-C.pitch.width/2+margin,C.pitch.width/2-margin);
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

/** Suaviza a chegada antes do alvo; depois dele, só o atrito normal continua agindo. */
export function brakeThroughBall(b:Ball,players:Player[],dt:number){
 if(b.owner!==null||b.delivery!=='through'||b.receiver===null||b.y>.3)return;
 const target=players[b.receiver];if(!target)return;
 const dx=b.targetX-b.x,dz=b.targetZ-b.z,d=Math.hypot(dx,dz),gap=dist(b,target),speed=Math.hypot(b.vx,b.vz);
 if(dx*b.vx+dz*b.vz<=0||Math.min(d,gap)>C.passing.throughBrakeRadius||speed<=C.passing.throughArrivalSpeed)return;
 const next=Math.max(C.passing.throughArrivalSpeed,speed-C.passing.throughBrakeAcceleration*dt),scale=next/speed;b.vx*=scale;b.vz*=scale;
}

/** Antecipação do recebedor: só assume o deslocamento humano se ele não estiver comandando WASD. */
export function receivingMovement(p:Player,ball:Ball){
 const close=dist(p,ball)<2.7&&ball.y<C.control.height+.3;
 const x=close?ball.x+ball.vx*.06:ball.targetX,z=close?ball.z+ball.vz*.06:ball.targetZ,dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz),u=norm(dx,dz);
 const speed=Math.min(d/1.1,C.passing.receiveAssistSpeed/C.player.walkSpeed,1);return {x:u.x*speed,z:u.z*speed,sprint:false};
}
