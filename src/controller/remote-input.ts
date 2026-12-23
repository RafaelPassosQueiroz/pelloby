import {CONFIG} from '../config.ts';
import type {Action} from '../game/types.ts';
import {presetPassPower} from '../game/passing.ts';
import {ATTACK_ACTIONS,BUTTON,DEFENCE_ACTIONS,type RemoteFrame} from './protocol.ts';

export interface RemoteCharge {code:string;start:number;action:Action;}
/** Entrada analógica independente do DOM; perda do canal cancela ações, nunca solta um passe. */
export class RemoteInput {
 x=0;z=0;buttons=0;connected=false;charge:RemoteCharge|null=null;pending:{action:Action;power:number}|null=null;switchPending=false;
 onSwitchPlayer:(()=>void)|null=null;
 private sequence=-1;
 accept(frame:RemoteFrame,enabled:boolean,attacking:boolean,now:number,hasPossession=attacking,canSwitch=true){
  if(!Number.isSafeInteger(frame.seq)||frame.seq<=this.sequence||!Number.isFinite(frame.x)||!Number.isFinite(frame.z)||!Number.isInteger(frame.buttons)||frame.buttons<0||frame.buttons>63)return;
  this.sequence=frame.seq;this.connected=true;const previous=this.buttons;this.buttons=frame.buttons;
  if(frame.cancelled){this.clear();return;}
  if(frame.cancelledButtons&&this.charge){const bit=Number(this.charge.code.slice(7));if(frame.cancelledButtons&bit)this.charge=null;}
  if(!enabled){this.x=this.z=0;this.charge=null;this.pending=null;this.switchPending=false;return;}
  if(!hasPossession)this.charge=null;
  const magnitude=Math.hypot(frame.x,frame.z),scale=magnitude>1?1/magnitude:1;this.x=frame.x*scale;this.z=frame.z*scale;
  if(!hasPossession&&canSwitch&&(this.buttons&BUTTON.a)&&!(previous&BUTTON.a)){if(this.onSwitchPlayer)this.onSwitchPlayer();else this.switchPending=true;}
  for(const [button,action] of ATTACK_ACTIONS){
   if((this.buttons&button)&&!(previous&button)){
    if(attacking){const power=presetPassPower(action);if(power!==null){this.charge=null;if(hasPossession)this.pending={action,power};}else if(hasPossession)this.charge={code:'remote-'+button,start:now,action};}
    else{const defensive=DEFENCE_ACTIONS.find(([mask])=>mask===button);if(defensive)this.pending={action:defensive[1],power:0};}
   }
   if(!(this.buttons&button)&&(previous&button)&&this.charge?.code==='remote-'+button){
    const supplied=frame.released?.button===button?frame.released.duration:now-this.charge.start;
    const duration=Number.isFinite(supplied)?Math.max(0,Math.min(supplied,5000)):0;
    this.pending={action:this.charge.action,power:Math.min(1,duration/(CONFIG.action.maxCharge*1000))};this.charge=null;
   }
  }
 }
 get sprint(){return !!(this.buttons&BUTTON.run);}
 clear(){this.x=this.z=0;this.buttons=0;this.charge=null;this.pending=null;this.switchPending=false;}
 disconnect(){this.clear();this.connected=false;this.sequence=-1;}
}
