import * as THREE from 'three';
export function canvasTexture(w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d')!);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
/** Emblemas desenhados para esta versão, sem imagens obtidas de terceiros. */
export function drawCrest(c:CanvasRenderingContext2D,team:number,x:number,y:number,size:number){
 c.save();c.translate(x,y);c.scale(size/100,size/100);c.lineWidth=5;
 if(team===0){
  c.fillStyle='#f7f5eb';c.strokeStyle='#c6a24b';c.beginPath();c.arc(0,5,32,0,Math.PI*2);c.fill();c.stroke();
  c.save();c.beginPath();c.arc(0,5,29,0,Math.PI*2);c.clip();c.strokeStyle='#34488d';c.lineWidth=15;c.beginPath();c.moveTo(-27,28);c.lineTo(27,-15);c.stroke();c.restore();
  c.fillStyle='#b3913d';c.font='bold 31px Georgia';c.textAlign='center';c.fillText('M',0,16);
  c.fillStyle='#bb9c4c';c.beginPath();c.moveTo(-24,-29);c.lineTo(-28,-45);c.lineTo(-12,-37);c.lineTo(0,-49);c.lineTo(12,-37);c.lineTo(28,-45);c.lineTo(24,-29);c.closePath();c.fill();c.fillStyle='#a43148';c.fillRect(-19,-31,38,5);
 }else{
  c.beginPath();c.moveTo(-34,-37);c.lineTo(34,-37);c.lineTo(32,18);c.quadraticCurveTo(19,40,0,46);c.quadraticCurveTo(-19,40,-32,18);c.closePath();c.fillStyle='#dfb449';c.fill();c.save();c.clip();
  c.fillStyle='#f1e3bc';c.fillRect(-30,-33,30,26);c.fillStyle='#9e2845';c.fillRect(-20,-33,8,26);c.fillRect(-30,-24,30,8);
  for(let i=0;i<4;i++){c.fillStyle=i%2?'#9e2845':'#dfb449';c.fillRect(i*8,-33,8,26);}
  c.fillStyle='#273c83';c.fillRect(-34,4,68,43);for(let i=0;i<3;i++){c.fillStyle='#a3294c';c.fillRect(-26+i*23,4,11,43);}
  c.fillStyle='#dfb449';c.fillRect(-35,-7,70,13);c.fillStyle='#182734';c.font='bold 10px Arial';c.textAlign='center';c.fillText('FCB',0,3);
  c.fillStyle='#e3ba59';c.beginPath();c.arc(0,24,8,0,Math.PI*2);c.fill();c.restore();c.strokeStyle='#dfb449';c.lineWidth=3;c.stroke();
 }c.restore();
}
export function crestData(team:number){const t=canvasTexture(140,160,c=>drawCrest(c,team,70,80,140));return t.image.toDataURL();}
export function jerseyTexture(team:number,number:number,name:string,keeper:boolean){return canvasTexture(1024,512,c=>{
 c.fillStyle=keeper?(team===0?'#83ceaa':'#32835d'):team===0?'#e7e6e1':'#1e2e6d';c.fillRect(0,0,1024,512);
 if(keeper){c.globalAlpha=.12;c.strokeStyle='#123c2c';c.lineWidth=2;for(let x=0;x<1024;x+=8){c.beginPath();c.moveTo(x,0);c.lineTo(x-60,512);c.stroke();}c.globalAlpha=1;}
 if(team===1&&!keeper){c.fillStyle='#912940';for(let i=0;i<6;i++)c.fillRect(i*171+10,0,77,512);}
 // Tecido: trama local, sem recursos de rede.
 c.globalAlpha=0.05;c.strokeStyle='#151a21';c.lineWidth=1;for(let y=0;y<512;y+=3){c.beginPath();c.moveTo(0,y);c.lineTo(1024,y);c.stroke();}c.globalAlpha=1;
 c.fillStyle=team===0&&!keeper?'#8f8262':'#d8bb6d';c.lineWidth=5;c.beginPath();c.ellipse(512,14,48,25,0,0,Math.PI);c.stroke();
 c.fillStyle=team===0?'#1c263c':'#d8bb6d';for(const s of [-1,1])for(let j=0;j<3;j++)c.fillRect(512+s*(135+j*10),13,3,80);
 drawCrest(c,team,566,119,61);
 c.fillStyle=team===0&&!keeper?'#202b42':'#e8ce83';c.textAlign='center';c.font='bold 170px Arial';c.fillText(String(number),0,311);c.fillText(String(number),1024,311);
 c.font='bold 24px Arial';c.fillText(name,0,128);c.fillText(name,1024,128);
 });}
let fabric:THREE.CanvasTexture|undefined,pores:THREE.CanvasTexture|undefined;
export function fabricBump(){
 if(fabric)return fabric;fabric=canvasTexture(256,256,c=>{c.fillStyle='#808080';c.fillRect(0,0,256,256);for(let y=0;y<256;y+=4)for(let x=0;x<256;x+=4){c.fillStyle=(x+y)%8?'#929292':'#696969';c.fillRect(x,y,2,3);}});fabric.colorSpace=THREE.NoColorSpace;fabric.wrapS=fabric.wrapT=THREE.RepeatWrapping;fabric.repeat.set(15,12);return fabric;
}
export function skinBump(){
 if(pores)return pores;pores=canvasTexture(256,256,c=>{const image=c.createImageData(256,256);let seed=27;for(let i=0;i<image.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const v=115+(seed%28);image.data[i]=image.data[i+1]=image.data[i+2]=v;image.data[i+3]=255;}c.putImageData(image,0,0);});pores.colorSpace=THREE.NoColorSpace;pores.wrapS=pores.wrapT=THREE.RepeatWrapping;pores.repeat.set(5,5);return pores;
}
export function grassTexture(){return canvasTexture(1024,1024,c=>{
 let seed=87;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 c.fillStyle='#3d783e';c.fillRect(0,0,1024,1024);
 for(let i=0;i<220000;i++){const x=rand()*1024,y=rand()*1024,v=rand();c.strokeStyle=v>0.5?'rgba(153,178,91,.19)':'rgba(14,57,26,.22)';c.lineWidth=0.6+rand();c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*2-1,y-2-rand()*6);c.stroke();}
 });}
