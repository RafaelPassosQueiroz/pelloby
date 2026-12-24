import * as T from 'three';
import {TEAMS} from '../config.ts';
import {ATHLETE_LOOKS} from './visual-config.ts';
import {canvasTexture,drawJersey} from './textures.ts';

// One shared image, one material per athlete. All details are baked once at loading.
let maps:T.Texture[][]|undefined;
let skinAlbedo:CanvasImageSource|undefined;
/** Offline authoring hook; the game consumes the resulting atlas from disk. */
export function setSkinAlbedo(image:CanvasImageSource){skinAlbedo=image;maps=undefined;}
function cloth(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,color:string){
 c.fillStyle=color;c.fillRect(x,y,w,h);c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
 for(let n=0;n<9;n++){
  const px=x+(n+.5)*w/9,g=c.createLinearGradient(px-7,y,px+10,y);
  g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.45,'rgba(0,0,0,.15)');g.addColorStop(.65,'rgba(255,255,255,.06)');g.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=g;c.beginPath();c.moveTo(px-8,y);c.lineTo(px+8,y);c.lineTo(px+18,y+h);c.lineTo(px-3,y+h);c.fill();
 }
 c.strokeStyle='rgba(0,0,0,.12)';c.lineWidth=1;for(let i=y;i<y+h;i+=3){c.beginPath();c.moveTo(x,i);c.lineTo(x+w,i);c.stroke();}c.restore();
}
function cell(c:CanvasRenderingContext2D,team:number,slot:number){
 const a=TEAMS[team].players[slot],look=ATHLETE_LOOKS[team][slot],keeper=slot===0;
 drawJersey(c,team,a.number,a.short,keeper);
 // Subtle broad folds remain visible without a normal-map texture sample.
 c.save();c.globalCompositeOperation='multiply';const g=c.createLinearGradient(0,0,512,0);g.addColorStop(0,'#b6b6b6');g.addColorStop(.3,'#fff');g.addColorStop(.5,'#ddd');g.addColorStop(.7,'#fff');g.addColorStop(1,'#b6b6b6');c.fillStyle=g;c.fillRect(0,0,512,256);c.restore();
 c.fillStyle=a.skin;c.fillRect(0,256,384,160);
 if(skinAlbedo){c.save();c.globalCompositeOperation='luminosity';c.globalAlpha=.62;c.drawImage(skinAlbedo,6,258,244,148);c.restore();}
 // Warm cheek planes and softly darkened temples, with no painted directional light.
 for(const x of [106,150]){const g=c.createRadialGradient(x,334,1,x,334,20);g.addColorStop(0,'rgba(150,68,46,.13)');g.addColorStop(1,'rgba(150,68,46,0)');c.fillStyle=g;c.fillRect(x-20,314,40,40);}
 c.strokeStyle=a.hair;c.lineWidth=2;c.lineCap='round';for(const sign of [-1,1]){c.beginPath();c.moveTo(128+sign*7,319);c.quadraticCurveTo(128+sign*13,316,128+sign*20,320);c.stroke();}
 c.strokeStyle=`rgba(35,24,20,${.13+look.beard*.45})`;c.lineWidth=.7;
 for(let y=343;y<378;y+=2)for(let x=98;x<158;x+=2){if(((x*13+y*7)%17)<7&&((y>355)||Math.abs(x-128)>13)){c.beginPath();c.moveTo(x,y);c.lineTo(x+.5,y+1);c.stroke();}}
 c.save();c.globalAlpha=look.beard*.3;c.fillStyle=a.hair;c.beginPath();c.moveTo(101,352);c.quadraticCurveTo(106,365,111,367);c.quadraticCurveTo(128,385,145,367);c.quadraticCurveTo(150,364,155,352);c.lineTo(152,382);c.quadraticCurveTo(128,403,104,382);c.closePath();c.fill();c.globalAlpha=look.beard*.45;c.beginPath();c.ellipse(128,359,12,2.2,0,0,Math.PI*2);c.fill();c.restore();
 cloth(c,384,256,128,160,keeper?TEAMS[team].keeper:team===0?'#e4e2dc':'#182955');
 c.fillStyle=team===0?'#a1946a':'#bda158';c.fillRect(390,258,3,151);c.fillRect(384,402,128,3);c.font='bold 25px Arial';c.fillText(String(a.number),432,393);
 cloth(c,256,320,128,192,keeper?TEAMS[team].keeper:team===0?'#e5e3db':'#1c315b');
 c.fillStyle=team===0?'#8b826c':'#aa364c';c.fillRect(256,327,128,5);c.fillRect(256,337,128,3);
 cloth(c,0,416,256,96,look.boot);c.fillStyle='#303736';c.fillRect(0,495,256,17);
 c.strokeStyle='#e8e4d9';c.lineWidth=2;for(let i=0;i<5;i++){c.beginPath();c.moveTo(110,437+i*7);c.lineTo(145,441+i*7);c.stroke();}
 // Sleeve island and solid trim swatch occupy previously unused atlas space.
 const shirt=keeper?TEAMS[team].keeper:team===0?'#e7e6e1':'#20336e',trim=team===0?'#9f936e':'#b79c59';
 cloth(c,384,416,128,64,shirt);c.fillStyle=trim;c.fillRect(384,469,128,5);c.fillStyle='rgba(0,0,0,.22)';c.fillRect(384,475,128,2);
 c.fillStyle=trim;c.fillRect(384,480,128,32);
}
export function playerSurface(team:number,slot:number){
 if(!maps){
  const stride=520,atlas=canvasTexture(stride*5,stride*2,c=>{
   for(let t=0;t<2;t++)for(let s=0;s<5;s++){
    const tile=document.createElement('canvas');tile.width=tile.height=512;cell(tile.getContext('2d')!,t,s);
    const x=s*stride+4,y=t*stride+4;c.drawImage(tile,x,y);
    c.drawImage(tile,0,0,512,1,x,y-4,512,4);c.drawImage(tile,0,511,512,1,x,y+512,512,4);
    c.drawImage(tile,0,0,1,512,x-4,y,4,512);c.drawImage(tile,511,0,1,512,x+512,y,4,512);
   }
  });atlas.anisotropy=4;
  maps=TEAMS.map((t,ti)=>t.players.map((_,si)=>{const m=atlas.clone();m.repeat.set(512/(stride*5),512/(stride*2));m.offset.set((si*stride+4)/(stride*5),(stride*2-ti*stride-516)/(stride*2));m.needsUpdate=true;return m;}));
 }
 return maps[team][slot];
}

/** UV islands for skin, shirt, shorts, socks and boots in the same cell. */
export function surfaceUV(region:number,x:number,y:number,z:number,oldU:number,oldV:number):[number,number]{
 if(region===1)return [(2+oldU*508)/512,(258+oldV*252)/512];
 const u=.5+Math.atan2(x,z-.035)/(Math.PI*2),v=T.MathUtils.clamp;
 let px=0,py=0;
 if(region===0){if(y>1.54){px=6+u*244;py=406-v((y-1.54)/.27,0,1)*148;}else{px=260+v(u,0,1)*116;py=262+v(y/1.5,0,1)*48;}}
 else if(region===2){px=388+u*120;py=412-v((y-.73)/.29,0,1)*152;}
 else if(region===3){px=260+u*120;py=508-v((y-.108)/.34,0,1)*184;}
 else{px=4+u*248;py=508-v(z/.25,0,1)*88;}
 return [px/512,1-py/512];
}
