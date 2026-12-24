import * as T from 'three';
import {CONFIG as C,TEAMS} from '../config.ts';
import {clamp} from '../game/math.ts';
import type {Match} from '../game/match.ts';
import type {VisualPlayer} from './athlete-animator.ts';
import {PlayerModel} from './player-model.ts';
import {createCourtyard} from './courtyard.ts';
import {BroadcastCamera} from './camera.ts';
import {canvasTexture} from './textures.ts';
import {RenderBudget} from './render-budget.ts';
import {PROFILES} from '../ratings.ts';
import {VISUAL as V} from './visual-config.ts';

export class GameRenderer {
 renderer:T.WebGLRenderer;scene=new T.Scene();camera=new BroadcastCamera();players:PlayerModel[]=[];ball:T.Mesh;ring:T.Mesh;pointer:T.Mesh;passMarker:T.Mesh;penaltyArrow:T.ArrowHelper;
 courtyard:ReturnType<typeof createCourtyard>;elapsed=0;private previousBall=new T.Vector3();
 private contactShadows:T.InstancedMesh;private ballShadow:T.Mesh;private shadowTransform=new T.Object3D();
 private budget=new RenderBudget(C.render.maxPixels,C.render.minRenderScale);private dirty=true;
 private idlePlayers:VisualPlayer[]=Array.from({length:10},(_,i)=>({x:(i<5?-1:1)*(i%5===0?18:3+(i%5)*2.5),z:i%5===2?7:i%5===3?-7:0,angle:i<5?Math.PI/2:-Math.PI/2,speed:0,anim:'run',animTime:0}));
 private livePlayers:VisualPlayer[]=this.idlePlayers.map(p=>({...p}));
 constructor(container:HTMLElement){
  // Uma passagem direta: sem mapas de sombra, HDR, reflexos ou pós-processamento.
  this.renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance',alpha:false,stencil:false});this.renderer.setPixelRatio(C.render.maxPixelRatio);this.renderer.shadowMap.enabled=C.render.shadowSize>0;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
  this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=V.lighting.exposure;
  this.renderer.domElement.className='game-canvas';this.renderer.domElement.setAttribute('aria-label','Campinho de futebol em um pátio de concreto');container.append(this.renderer.domElement);
  this.scene.background=new T.Color('#bdc8ce');this.scene.add(new T.HemisphereLight('#d7e2eb','#73775e',V.lighting.skyIntensity));
  const sun=new T.DirectionalLight('#fff1da',V.lighting.sunIntensity);sun.position.set(...V.lighting.sunPosition);sun.castShadow=C.render.shadowSize>0;
  if(sun.castShadow){const extent=V.lighting.shadowExtent;sun.shadow.mapSize.set(C.render.shadowSize,C.render.shadowSize);sun.shadow.camera.left=-extent;sun.shadow.camera.right=extent;sun.shadow.camera.top=extent;sun.shadow.camera.bottom=-extent;sun.shadow.camera.near=.1;sun.shadow.camera.far=90;sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00035;sun.shadow.normalBias=.025;sun.shadow.radius=2;}
  this.scene.add(sun);
  this.courtyard=createCourtyard(this.scene);
  const contact=canvasTexture(64,64,c=>{const g=c.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(10,20,10,.32)');g.addColorStop(.35,'rgba(10,20,10,.14)');g.addColorStop(1,'rgba(10,20,10,0)');c.fillStyle=g;c.fillRect(0,0,64,64);});
  this.contactShadows=new T.InstancedMesh(new T.PlaneGeometry(.82,.74).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false}),10);this.contactShadows.frustumCulled=false;this.scene.add(this.contactShadows);
  for(let team=0;team<2;team++)for(let slot=0;slot<5;slot++){const player=new PlayerModel(team,slot);this.players.push(player);this.scene.add(player.root);}
  const ballMap=canvasTexture(256,128,c=>{c.fillStyle='#eeeadd';c.fillRect(0,0,256,128);c.fillStyle='#293b42';for(let row=0;row<4;row++)for(let col=0;col<8;col++){const x=col*38+(row%2)*19,y=row*37+8;c.beginPath();for(let n=0;n<5;n++){const a=n/5*Math.PI*2;c.lineTo(x+Math.cos(a)*8,y+Math.sin(a)*8);}c.closePath();c.fill();}});
  this.ball=new T.Mesh(new T.SphereGeometry(C.ball.radius,16,10),new T.MeshLambertMaterial({map:ballMap}));this.ball.castShadow=false;this.scene.add(this.ball);
  this.ballShadow=new T.Mesh(new T.PlaneGeometry(.44,.44).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:contact,transparent:true,depthWrite:false}));this.scene.add(this.ballShadow);
  this.ring=new T.Mesh(new T.RingGeometry(.4,.43,24).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#d5ed9b',transparent:true,opacity:.65,depthWrite:false}));this.scene.add(this.ring);
  this.pointer=new T.Mesh(new T.ConeGeometry(.095,.18,3),new T.MeshBasicMaterial({color:'#e0f6b3'}));this.pointer.rotation.z=Math.PI;this.scene.add(this.pointer);
  this.passMarker=new T.Mesh(new T.RingGeometry(.48,.515,24).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#88ddf3',transparent:true,opacity:.85,depthWrite:false}));this.passMarker.visible=false;this.scene.add(this.passMarker);
  this.penaltyArrow=new T.ArrowHelper(new T.Vector3(1,0,0),new T.Vector3(),3.2,'#d8f4a3',.78,.4);this.penaltyArrow.visible=false;this.scene.add(this.penaltyArrow);
  window.addEventListener('resize',()=>this.resize());this.resize();
 }
 resize(){const size=this.budget.dimensions(innerWidth,innerHeight);this.renderer.setSize(size.width,size.height,false);this.camera.resize(innerWidth,innerHeight);this.dirty=true;}
 render(match:Match|null,dt:number,menu=false,pointedPlayer:number|null=null){
  if(match?.paused&&!this.dirty)return;
  if(this.budget.observe(dt,!!match&&!match.paused&&match.phase==='live'&&!menu))this.resize();
  const frameDt=match?.paused?0:dt;this.elapsed+=frameDt;const replay=match?.phase==='replay'?match.replaySnapshot:null;
  const animationDt=replay&&match?frameDt*match.replayFrames.length/(30*C.match.replay):frameDt;
  const ball=replay?.ball??match?.ball??{x:0,y:C.ball.radius,z:0};
  const penalty=match?.penaltyCamera??null;
  if(penalty&&!menu&&!replay)this.camera.updatePenalty(penalty.shooter,penalty.keeper,penalty.team,penalty.role,penalty.aimZ,penalty.aimY,frameDt);
  else this.camera.update(ball,frameDt,menu?'menu':replay?'replay':'broadcast',this.elapsed);
  const pixelsPerUnit=this.renderer.domElement.height/(2*Math.tan(T.MathUtils.degToRad(this.camera.camera.fov/2)));
  for(let i=0;i<this.players.length;i++){
   let visual=this.idlePlayers[i];
   if(replay)visual=replay.players[i];
   else if(match){const p=match.players[i];visual=this.livePlayers[i];visual.x=p.x;visual.z=p.z;visual.angle=p.angle;visual.speed=Math.hypot(p.vx,p.vz);visual.anim=p.anim;visual.animTime=p.animTime;visual.action=p.action;visual.diveHeight=p.diveHeight;visual.diveSide=p.diveSide;visual.controlDuration=p.controlDuration;visual.skill=p.duel.skill;visual.marking=p.duel.marking;visual.shielding=p.duel.shielding;visual.vx=p.vx;visual.vz=p.vz;}
   visual.foot=PROFILES[Math.floor(i/5)][i%5].foot;
   const viewDistance=Math.hypot(this.camera.camera.position.x-visual.x,this.camera.camera.position.y-.9,this.camera.camera.position.z-visual.z);
   const projectedHeight=pixelsPerUnit*(TEAMS[Math.floor(i/5)].players[i%5].height/Math.max(.1,viewDistance));
   this.players[i].update(visual,animationDt,projectedHeight);this.shadowTransform.position.set(visual.x,.012,visual.z);this.shadowTransform.updateMatrix();this.contactShadows.setMatrixAt(i,this.shadowTransform.matrix);
  }this.contactShadows.instanceMatrix.needsUpdate=true;
  this.ball.position.set(ball.x,ball.y,ball.z);
  const dx=ball.x-this.previousBall.x,dz=ball.z-this.previousBall.z;if(Math.hypot(dx,dz)<1&&(replay||!match||match.ball.heldBy===null)){this.ball.rotation.z-=dx/C.ball.radius;this.ball.rotation.x+=dz/C.ball.radius;}this.previousBall.copy(this.ball.position);
  this.ballShadow.position.set(ball.x,.013,ball.z);this.ballShadow.scale.setScalar(1+ball.y*.2);(this.ballShadow.material as T.MeshBasicMaterial).opacity=Math.max(.12,1-ball.y*.23);
  this.ring.visible=this.pointer.visible=!!match&&!menu&&match.phase!=='replay'&&match.phase!=='ended';
  if(match){const p=replay?.players[match.selected]??match.controlled,athlete=TEAMS[match.human].players[match.controlled.slot];this.ring.position.set(p.x,.025,p.z);this.pointer.position.set(p.x,athlete.height+.25,p.z);}
  this.passMarker.visible=!!match&&!menu&&!replay&&pointedPlayer!==null;if(this.passMarker.visible){const p=match!.players[pointedPlayer!];this.passMarker.position.set(p.x,.026,p.z);}
  this.penaltyArrow.visible=!!penalty?.visible&&!menu&&!replay;if(this.penaltyArrow.visible&&penalty){const dir=penalty.team===0?1:-1,startX=penalty.shooter.x+dir*.64,goalX=dir*(C.pitch.length/2-.22),startZ=penalty.shooter.z,targetZ=clamp(penalty.aimZ,-2.75,2.75),dx=goalX-startX,dz=targetZ-startZ,length=Math.hypot(dx,dz),direction=new T.Vector3(dx,0,dz).normalize();this.penaltyArrow.position.set(startX,.045,startZ);this.penaltyArrow.setDirection(direction);this.penaltyArrow.setLength(clamp(length,2.4,5.4),.82,.42);}
  this.renderer.render(this.scene,this.camera.camera);this.dirty=false;
 }
}
