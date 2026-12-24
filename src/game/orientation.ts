import {TEAMS} from '../config.ts';
import type {Player} from './types.ts';

/** Orientação pertence à partida/jogador; partidas e treinos não compartilham estado. */
export function attackDirection(p:Pick<Player,'team'|'attackDirection'>){return p.attackDirection??(p.team===0?1:-1);}

/** A identidade e os assets continuam no mesmo slot; a função tática segue a escalação. */
export function positionSlot(p:Pick<Player,'team'|'slot'>){
 if(p.slot!==2&&p.slot!==3)return p.slot;
 return TEAMS[p.team].players[p.slot].role==='Ala direita'?2:3;
}
