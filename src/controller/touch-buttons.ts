/** Cada dedo mantém seu próprio botão; soltar/cancelar um nunca limpa os demais. */
export class TouchButtons {
 mask=0;readonly pressedAt=new Map<number,number>();private pointers=new Map<number,number>();
 press(pointer:number,button:number,now:number){
  if(this.pointers.has(pointer)||(this.mask&button))return false;
  this.pointers.set(pointer,button);this.pressedAt.set(button,now);this.mask|=button;return true;
 }
 release(pointer:number,now:number,cancelled=false){
  const button=this.pointers.get(pointer);if(button===undefined)return null;
  this.pointers.delete(pointer);this.mask&=~button;const duration=Math.max(0,now-(this.pressedAt.get(button)??now));this.pressedAt.delete(button);
  return {button,duration,cancelled};
 }
 reset(){this.mask=0;this.pointers.clear();this.pressedAt.clear();}
}
