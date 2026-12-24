import * as T from 'three';
import {ATHLETE_LOOKS} from '../src/render/visual-config.ts';
import {TEAMS} from '../src/config.ts';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export function faceSource(team:number,slot:number,origin:T.Vector3){
 const look=ATHLETE_LOOKS[team][slot],parts:T.BufferGeometry[]=[];
 const add=(x:number,y:number,z:number,sx:number,sy:number,sz:number,color:string)=>{
  const g=new T.SphereGeometry(1,10,6);g.scale(sx,sy,sz);g.translate(x-origin.x,y-origin.y,z-origin.z);const c=new T.Color(color),values=[];
  for(let i=0;i<g.getAttribute('position').count;i++)values.push(c.r,c.g,c.b);g.setAttribute('color',new T.Float32BufferAttribute(values,3));parts.push(g);
 };
 for(const sign of [-1,1]){const x=sign*.0315*look.headWidth,y=1.687+.007*(look.faceLength-1),z=.131;add(x,y,z,.018,.013,.020,'#b9afa0');add(x,y,z+.019,.006,.0065,.002,team===0&&slot===0?'#52605a':'#3a2c22');add(x,y,z+.021,.003,.0036,.001,'#161713');}
 const skin=new T.Color(TEAMS[team].players[slot].skin).multiplyScalar(.65);add(0,1.624,.165,.024,.006,.009,'#'+skin.getHexString());add(0,1.624,.174,.018,.0015,.0015,'#'+skin.multiplyScalar(.55).getHexString());
 const result=mergeGeometries(parts)!;for(const g of parts)g.dispose();return result;
}
