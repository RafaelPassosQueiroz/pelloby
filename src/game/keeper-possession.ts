import {CONFIG as C,TEAMS} from '../config.ts';
import type {Ball,Player} from './types.ts';

/** A posse com as mãos usa um vínculo explícito, independente do domínio com os pés. */
export function anchorKeeperBall(b:Ball,p:Player){
 b.owner=b.heldBy=p.id;b.lastTouch=p.id;
 b.x=p.x+Math.sin(p.angle)*C.goalkeeping.handOffset;b.z=p.z+Math.cos(p.angle)*C.goalkeeping.handOffset;
 b.y=TEAMS[p.team].players[p.slot].height*C.goalkeeping.handHeightFactor;
 b.vx=b.vy=b.vz=b.spin=b.lock=0;
}
