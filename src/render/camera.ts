import * as T from 'three';
import {clamp,norm} from '../game/math.ts';
import {VISUAL as V} from './visual-config.ts';
export class BroadcastCamera {
 camera=new T.PerspectiveCamera(V.camera.fov,1,.12,360);target=new T.Vector3();position=new T.Vector3();look=new T.Vector3(0,.6,0);private velocity=new T.Vector2();private lastBall=new T.Vector2();private instantaneous=new T.Vector2();private initialized=false;
 private inputScreen=new T.Vector3();private inputRay=new T.Vector3();
 constructor(){this.camera.position.set(0,V.camera.height,V.camera.distance);this.camera.lookAt(this.look);}
 resize(w:number,h:number){this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 screenToPitch(horizontal:number,vertical:number,at:{x:number;z:number}=this.look){
  // Projeta o gesto a partir da posição do atleta, respeitando a câmera e a perspectiva.
  const camera=this.camera;camera.updateMatrixWorld();this.inputScreen.set(at.x,0,at.z).project(camera);
  this.inputScreen.x+=horizontal*.08/camera.aspect;this.inputScreen.y-=vertical*.08;
  this.inputRay.set(this.inputScreen.x,this.inputScreen.y,.5).unproject(camera).sub(camera.position);
  if(this.inputRay.y>=-.00001)return norm(horizontal,vertical);
  const distance=-camera.position.y/this.inputRay.y;
  return norm(camera.position.x+this.inputRay.x*distance-at.x,camera.position.z+this.inputRay.z*distance-at.z);
 }
 update(ball:{x:number;y:number;z:number},dt:number,mode:'broadcast'|'menu'|'replay'='broadcast',time=0){
  if(!this.initialized){this.lastBall.set(ball.x,ball.z);this.initialized=true;}
  this.instantaneous.set((ball.x-this.lastBall.x)/Math.max(dt,.005),(ball.z-this.lastBall.y)/Math.max(dt,.005)).clampLength(0,20);this.velocity.lerp(this.instantaneous,1-Math.exp(-dt*2));this.lastBall.set(ball.x,ball.z);
  if(mode==='menu'){this.position.set(20+Math.sin(time*.025)*2,8.5,23);this.target.set(2,1,-1);}
  else if(mode==='replay'){const side=ball.x>0?-1:1;this.target.set(ball.x*.92,.9,ball.z*.85);this.position.set(clamp(ball.x+side*6,-21,21),5.4,ball.z+12.4);}
  else{const x=clamp(ball.x*V.camera.follow+this.velocity.x*V.camera.lookAhead,-15.8,15.8),z=clamp(ball.z*.61+this.velocity.y*.09,-6.7,7.1),speed=this.velocity.length();this.target.set(x,.65+Math.min(ball.y*.09,.3),z);this.position.set(x,this.target.y+(V.camera.height+speed*V.camera.zoomOutAtSpeed-this.target.y)*V.camera.distanceScale,z+V.camera.distance*V.camera.distanceScale);}
  const amount=1-Math.exp(-dt*(mode==='menu'?.85:V.camera.smoothing));this.camera.position.lerp(this.position,amount);this.look.lerp(this.target,amount);this.camera.lookAt(this.look);
 }
 updatePenalty(shooter:{x:number;z:number},keeper:{x:number;z:number},team:number,role:'shooter'|'keeper'|null,aimZ:number,aimY:number,dt:number){
  const dir=team===0?1:-1;
  // Keep the same behind-the-kicker view for both roles so the human keeper
  // can read the whole goal and track the incoming ball.
  this.position.set(shooter.x-dir*5.7,3.35,shooter.z-aimZ*.08);
  this.target.set(dir*19.55,1.05+aimY*.24,aimZ*.28);
  const amount=1-Math.exp(-dt*5.5);this.camera.position.lerp(this.position,amount);this.look.lerp(this.target,amount);this.camera.lookAt(this.look);
 }
}
