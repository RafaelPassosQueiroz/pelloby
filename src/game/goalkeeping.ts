import {CONFIG as C,type TeamId} from '../config.ts';
import {clamp,dist,norm} from './math.ts';
import {integrateBall} from './physics.ts';
import type {Ball,InputFrame,Player} from './types.ts';
import {attackDirection} from './orientation.ts';
import {profileFor,type KeeperRatings} from '../ratings.ts';

interface Point {x:number;y:number;z:number;}
export interface ShotFlight {player:number;team:TeamId;distance:number;speed:number;mandatory:boolean;boost:number;plane:number;plan:Point|null;onTargetCounted:boolean;age:number;penalty?:boolean;keeperOffsetZ?:number;attackDirection?:number;}
const side=(team:TeamId)=>team===0?1:-1;
/** Sinal no eixo lateral local do corpo, independente do lado do campo. */
export function keeperSaveSide(keeper:Pick<Player,'angle'>,dx:number,dz:number){
 const lateral=Math.cos(keeper.angle)*dx-Math.sin(keeper.angle)*dz;
 return Math.abs(lateral)<.08?0:Math.sign(lateral);
}
/** Retain a fraction of the speed at impact, preserving the outgoing direction. */
export function dampKeeperRebound(ball:Ball,impactSpeed:number){
 const outgoing=Math.hypot(ball.vx,ball.vy,ball.vz),scale=outgoing>0?impactSpeed*C.goalkeeping.reboundRetain/outgoing:0;
 ball.vx*=scale;ball.vy*=scale;ball.vz*=scale;
}

function predictAtPlane(ball:Ball,x:number,direction:number):Point|null{
 const b={...ball};for(let i=0;i<720;i++){
  const before={x:b.x,y:b.y,z:b.z};integrateBall(b,C.match.step,[]);
  if((b.x-x)*direction>=0){const t=clamp((x-before.x)/(b.x-before.x||1),0,1);return {x,y:before.y+(b.y-before.y)*t,z:before.z+(b.z-before.z)*t};}
  if(Math.hypot(b.vx,b.vz)<.1||(b.vx*direction<0&&i>10))return null;
 }return null;
}

/** Ajuda apenas o goleiro adversário nos chutes longos do time escolhido pelo usuário. */
export function prepareShot(shooter:Player,b:Ball,keeper:Player,human:TeamId):ShotFlight{
 const direction=attackDirection(shooter),goalX=C.pitch.length/2*direction,distance=Math.hypot(goalX-shooter.x,shooter.z);
 const insideArea=shooter.x*direction>C.pitch.length/2-C.pitch.areaDepth&&Math.abs(shooter.z)<C.pitch.areaWidth/2;
 const mandatory=shooter.team===human&&shooter.x*direction<=0;
 const boost=shooter.team===human&&!insideArea?mandatory?1:clamp((distance-C.goalkeeping.longShotDistance)/(C.goalkeeping.fullAssistDistance-C.goalkeeping.longShotDistance),0,1):0;
 const plane=direction*(C.pitch.length/2-(mandatory?C.goalkeeping.catchDepth:.8));
 if(mandatory){
  const target={x:plane,z:clamp(keeper.z,-1.5,1.5)},d=dist(b,target);
  const time=Math.max(d/C.goalkeeping.halfShotSpeed,dist(keeper,target)/(C.ai.keeperSpeed+C.goalkeeping.extraSpeed)+.3,keeper.cooldown+.3,.65);
  const speed=d*C.ball.airDrag/(1-Math.exp(-C.ball.airDrag*time)),u=norm(target.x-b.x,target.z-b.z);
  b.vx=u.x*speed;b.vz=u.z*speed;b.vy=(C.goalkeeping.catchHeight-b.y+.5*C.ball.gravity*time*time)/time+C.ball.gravity*C.match.step*.5;b.spin=0;
 }
 const plan=predictAtPlane(b,plane,direction);
 return {player:shooter.id,team:shooter.team,attackDirection:direction,distance,speed:Math.hypot(b.vx,b.vz),mandatory,boost,plane,plan,keeperOffsetZ:(plan?.z??b.z)-keeper.z,onTargetCounted:false,age:0};
}

export function assistedKeeperIntent(shot:ShotFlight|null,keeper:Player,b:Ball):InputFrame|undefined{
 if(!shot||keeper.team===shot.team||keeper.slot!==0||b.owner!==null||!shot.plan)return;
 if(!shot.mandatory&&b.lastTouch!==shot.player)return;
 const profile=profileFor(keeper);if(!shot.mandatory&&shot.age<profile.physical.reflexDelay)return;
 const x=shot.plane-keeper.x,z=clamp(shot.plan.z,-C.pitch.goalWidth/2+.08,C.pitch.goalWidth/2-.08)-keeper.z,d=Math.hypot(x,z),u=norm(x,z);
 return {x:u.x*Math.min(1,d/.45),z:u.z*Math.min(1,d/.45),sprint:false,faceX:b.x-keeper.x,faceZ:b.z-keeper.z,keeperPace:1+shot.boost*C.goalkeeping.extraSpeed/profile.physical.keeperSpeed};
}

/** Contato varrido: a bola para no ponto da defesa, antes de cruzar a linha. */
export function keeperCatchPoint(shot:ShotFlight|null,keeper:Player,before:Ball,b:Ball,diving?:{reach:number;height:number}):Point|null{
 if(!shot||keeper.team===shot.team||b.owner!==null)return null;
 const direction=shot.attackDirection??side(shot.team);if(b.vx*direction<=0)return null;
 if(shot.mandatory&&(before.x-shot.plane)*direction<=0&&(b.x-shot.plane)*direction>=0){
  const t=clamp((shot.plane-before.x)/(b.x-before.x||1),0,1);return {x:shot.plane,y:before.y+(b.y-before.y)*t,z:before.z+(b.z-before.z)*t};
 }
 if(keeper.cooldown>.1||(!shot.mandatory&&b.lastTouch!==shot.player)||b.x*direction<C.pitch.length/2-C.pitch.areaDepth)return null;
 const dx=b.x-before.x,dz=b.z-before.z,t=clamp(((keeper.x-before.x)*dx+(keeper.z-before.z)*dz)/(dx*dx+dz*dz||1),0,1);
 const profile=profileFor(keeper),ratings=profile.ratings as KeeperRatings,capture=clamp(1-Math.max(0,Math.hypot(b.vx,b.vz)-18)*(99-ratings.CAP)*.001,.7,1);
 const point={x:before.x+dx*t,z:before.z+dz*t,y:before.y+(b.y-before.y)*t},reach=profile.physical.catchReach*capture+shot.boost*C.goalkeeping.extraReach+(diving?.reach??0);
 if(dist(point,keeper)>reach||point.y>profile.physical.catchHeight+shot.boost*C.goalkeeping.extraHeight+(diving?.height??0))return null;
 return point;
}
