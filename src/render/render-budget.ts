/** Limita pixels internos sem alterar HUD, campo, regras ou passo da física. */
export class RenderBudget {
 scale=1;private total=0;private samples=0;private elapsed=0;private recovery=0;
 constructor(private pixelLimit:number,private minimumScale:number){}
 dimensions(width:number,height:number){const base=Math.min(1,Math.sqrt(this.pixelLimit/(width*height))),scale=base*this.scale;return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};}
 observe(dt:number,active:boolean){
  if(!active||dt<=0||dt>.25){this.total=0;this.samples=0;this.elapsed=0;this.recovery=0;return false;}
  this.total+=dt;this.elapsed+=dt;this.samples++;if(this.elapsed<2)return false;
  const average=this.total/this.samples,elapsed=this.elapsed;this.total=this.samples=this.elapsed=0;
  if(average>1/48&&this.scale>this.minimumScale){this.scale=Math.max(this.minimumScale,Math.round((this.scale-.1)*100)/100);this.recovery=0;return true;}
  if(average<1/58){this.recovery+=elapsed;if(this.recovery>=10&&this.scale<1){this.scale=Math.min(1,Math.round((this.scale+.05)*100)/100);this.recovery=0;return true;}}
  else this.recovery=0;return false;
 }
}
