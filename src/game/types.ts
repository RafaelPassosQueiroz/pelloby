import type {TeamId} from '../config.ts';
export type Action='pass'|'cross'|'shot'|'through'|'tackle'|'slide'|'body';
export type Animation='run'|'kick'|'slide'|'fall'|'jump'|'save'|'celebrate'|'throw'|'control'|'hold'|'distribute';
export interface Player {id:number;team:TeamId;slot:number;x:number;z:number;vx:number;vz:number;angle:number;stamina:number;cooldown:number;anim:Animation;animTime:number;action?:Action;possessionTime:number;possessionGuard:number;intentX:number;intentZ:number;controlTime:number;controlDuration:number;}
export interface Ball {x:number;y:number;z:number;vx:number;vy:number;vz:number;spin:number;lastTouch:number;owner:number|null;heldBy:number|null;lock:number;receiver:number|null;targetX:number;targetZ:number;passTime:number;delivery:'pass'|'cross'|'through'|null;}
export type Phase='kickoff'|'live'|'restart'|'celebration'|'replay'|'ended';
export type RestartKind='LATERAL'|'ESCANTEIO'|'TIRO DE META'|'FALTA'|'PÊNALTI'|'SAÍDA DE BOLA';
export interface Restart {kind:RestartKind;team:TeamId;x:number;z:number;taker:number;wait:number;}
export interface InputFrame {x:number;z:number;sprint:boolean;action?:Action;power?:number;switchPlayer?:boolean;charging?:boolean;faceX?:number;faceZ?:number;keeperPace?:number;}
export interface MatchEvent {type:'kick'|'whistle'|'goal'|'post'|'collision'|'save'|'restart'|'end';power?:number;team?:TeamId;text?:string;}
export interface Snapshot {players:{x:number;z:number;angle:number;anim:Animation;animTime:number;speed:number;action?:Action;vx:number;vz:number;controlDuration:number}[];ball:{x:number;y:number;z:number};}
