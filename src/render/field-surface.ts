import * as T from 'three';

const hash=(x:number,z:number)=>{let n=Math.imul(x,374761393)^Math.imul(z,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
const noise=(x:number,z:number)=>{const ix=Math.floor(x),iz=Math.floor(z);let a=x-ix,b=z-iz;a=a*a*(3-2*a);b=b*b*(3-2*b);const p=hash(ix,iz)*(1-a)+hash(ix+1,iz)*a,q=hash(ix,iz+1)*(1-a)+hash(ix+1,iz+1)*a;return p*(1-b)+q*b;};

/** Reuses the marking texture: R = variation, G = wear, B = paint. Opaque canvas avoids premultiplication loss. */
export function bakeFieldSurface(texture:T.CanvasTexture,length:number,width:number){
 const canvas=texture.image as HTMLCanvasElement,c=canvas.getContext('2d')!,data=c.getImageData(0,0,canvas.width,canvas.height),p=data.data;
 for(let row=0;row<canvas.height;row++)for(let col=0;col<canvas.width;col++){
  const x=(col/canvas.width-.5)*length,z=(row/canvas.height-.5)*width,i=(row*canvas.width+col)*4;
  const macro=(noise(x*.21,z*.21)-.5)*.09+(noise(x*.71+19,z*.71-7)-.5)*.035;
  const mowing=Math.tanh(Math.sin((x+length/2)*Math.PI/4)*5)*.023;
  const goalWear=Math.max(Math.exp(-((x-length/2+1.3)**2/5+z*z/9)),Math.exp(-((x+length/2-1.3)**2/5+z*z/9)))*.12;
  const wear=goalWear*(.5+.5*noise(x*2.5,z*2.5)),value=.95+macro+mowing-wear*.5;
  const paint=p[i+3];p[i]=Math.round(Math.min(1,value)*255);p[i+1]=Math.round(wear*255);p[i+2]=paint;p[i+3]=255;
 }
 c.putImageData(data,0,0);texture.colorSpace=T.NoColorSpace;texture.needsUpdate=true;return texture;
}
