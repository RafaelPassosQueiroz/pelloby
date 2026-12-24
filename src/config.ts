/** Metros, segundos e radianos. Ajustes de jogo vivem aqui. */
export const CONFIG = {
 pitch:{length:40,width:25,goalWidth:4.5,goalHeight:2.2,goalDepth:1.5,areaDepth:6,areaWidth:12,penaltyDistance:6},
 match:{duration:240,halfDuration:120,halftime:3,step:1/120,kickoffDelay:1.3,restartDelay:1.5,celebration:2.6,replay:4,seed:127},
 pace:{movement:.924,sprint:1,sprintAdvantage:1.35,ball:.94},
 stamina:{drainScale:.24,recoveryScale:.28,offBallDrain:.82,offBallRecovery:1.35,idleRecovery:1.15,recoveryDelay:.6,capacityFloor:.6,capacityGrace:.2,capacityLossPerEffort:.14,maxSpeedLoss:.14,capacitySpeedLoss:.06,shieldDrainScale:.18},
 player:{radius:0.32,walkSpeed:4.5,sprintSpeed:6.9,acceleration:15,deceleration:12,turnRate:10,staminaDrain:0.15,staminaRecovery:0.11,tackleReach:1.2,slideReach:2.05},
 ball:{radius:0.11,gravity:9.81,restitution:0.54,grassFriction:0.85,airDrag:0.045,rollDrag:0.24,maxSpeed:40},
 control:{reach:1.25,height:1.75,maxRelativeSpeed:24,softSpeed:8,strongSpeed:16,minTime:.075,mediumTime:.32,maxTime:.82,retentionReach:1.9,spring:72,damping:16,quickPlayDelay:.06,quickPlayHeight:.38},
 passing:{aimAngle:30,userAimAngle:65,keeperAimAngle:30,maxDistance:50,minDistance:1.4,targetMargin:.8,throughLead:.75,receiveAssistSpeed:4.5,userGroundPower:.75,userCrossPower:.5,userArrivalMin:10,userArrivalMax:19,userReceiveReach:1.55,userCrossHeightMin:1.1,userCrossHeightRange:2,crossControlHeight:.65,crossAngleWeight:10,crossDistanceWeight:-.025,throughTargetMargin:.8,throughBrakeRadius:6,throughBrakeAcceleration:20,throughArrivalSpeed:8.5,throughRollSpeed:3,throughRelativeSpeed:2,throughClosingTime:.35,throughReceiveGrace:3,throughMinProgress:.8,throughLaunchMin:18,throughLaunchMax:29},
 action:{maxCharge:0.85,passMin:7,passMax:15,shotMin:13,shotMax:27,crossMin:8,crossMax:16,throughMin:10,throughMax:19,cooldown:0.28,userCooldown:.12},
 shooting:{userMinSpeed:19,userMaxSpeed:37,userMinLift:.9,userMaxLift:9.6,liftCurve:2.5,nearAimBias:.35,farAimBias:.8,postMargin:.35},
 penalty:{aiKickDelay:1.85,keeperDiveError:.16},
 goalkeeping:{longShotDistance:11,fullAssistDistance:18,extraSpeed:2.5,extraReach:1.1,extraHeight:.35,halfShotSpeed:20,catchHeight:.9,catchDepth:1.3,holdSpeed:22.5,reboundRetain:.30,handSeconds:5,aiHandRelease:1.1,handOffset:.34,handHeightFactor:.64},
 defending:{frontAngle:60,tackleCooldown:.62,winProtection:.4,contactProtection:.18,interceptReach:.48,userInterceptReach:1,interceptHeight:.85,releaseLockThreshold:.14,releaseClearance:1.6,pressStandOff:1.05,goalMouthDepth:4.5,goalMouthWidthMargin:1.2,goalMouthStandOff:.65,beatenDefenderPenalty:3,slideWindup:.16,slideWindow:.24,slideRecovery:1.1,slideCooldown:1.3,slideSpeed:6.5,slideDrag:2.6,slideFoulReach:1.1},
 duels:{tackleWindow:.15,tackleContactDelay:.025,bodyReach:.95,bodyInterval:.45,bodyForce:1.7,holdDrain:.035,bodyCost:.018,skillCost:.045,touchCost:.018,touchSpeed:7.2,touchExtraSpeed:2.8,touchReach:1.5,touchDuration:.27,stepoverDuration:.38,comboGrace:.3,cutSpeedBoost:1.08,cutAccelerationBoost:1.9,cutBrakingBoost:1,aiSkillInterval:1.6},
 dribbleControl:{baseReach:.91,skillWeight:.014,defenceWeight:.003,minReachFactor:.3,timingWeight:.1,exposeDistance:1.05,exposeWeight:1.55,exitGuard:.1},
 slide:{footReach:.95,footBack:.12,contactRadius:.38,height:.58,controlBonus:.1,deflectRetention:.35},
 ai:{reaction:0.1,pressDistance:8,shootDistance:16.5,passInterval:1,keeperSpeed:4.7,
  attack:{decisionDelay:.13,minOpening:.22,shotLaneClearance:.65,postMargin:.3,finishDistanceGain:1.25,finishOpeningGain:.075,progressBonus:.2,supportSprintGap:2.6,supportSprintDistance:3.5,supportSprintStamina:.27},
  defence:{carrierLookAhead:.4,markLookAhead:.35,recoveryDistance:1.7,recoverySprintGap:.6,recoveryStamina:.12,markRoam:1,opponentSpacing:.85},
  positioning:{width:8.5,defensiveWidth:6.8,spacing:3.8,steeringSpacing:2.6,supportBehind:6.5,pivotAhead:6.8,goalSideGap:1.6,defensiveBallGap:2.2,pressureHold:.2,pressureSwitchAdvantage:.3,restartDistance:3.2,restartMinWait:1,restartMaxWait:3.8}},
  render:{maxPixelRatio:1,maxPixels:1280*720,minRenderScale:.65,shadowSize:1024,meshCell:.03,headMeshCell:.012},
} as const;
export type TeamId=0|1;
export interface Athlete {name:string;short:string;number:number;role:string;height:number;build:number;skin:string;hair:string;style:'crop'|'curls'|'fade'|'short';}
export const TEAMS:{name:string;short:string;primary:string;secondary:string;keeper:string;players:Athlete[]}[]=[
 {name:'Real Madrid',short:'RMA',primary:'#eeeef0',secondary:'#bbb19a',keeper:'#83ceaa',players:[
 {name:'Thibaut Courtois',short:'COURTOIS',number:1,role:'Goleiro',height:2,build:1,skin:'#d7ab8c',hair:'#342a24',style:'short'},
 {name:'Antonio Rüdiger',short:'RÜDIGER',number:22,role:'Fixo',height:1.9,build:1.09,skin:'#613e2d',hair:'#161414',style:'crop'},
 {name:'Vinícius Júnior',short:'VINI JR.',number:7,role:'Ala esquerda',height:1.76,build:0.94,skin:'#805438',hair:'#1b1512',style:'curls'},
 {name:'Jude Bellingham',short:'BELLINGHAM',number:5,role:'Ala direita',height:1.86,build:1.02,skin:'#ab7953',hair:'#211a16',style:'fade'},
 {name:'Kylian Mbappé',short:'MBAPPÉ',number:9,role:'Pivô',height:1.78,build:1.04,skin:'#96704f',hair:'#211b19',style:'crop'}]},
 {name:'Barcelona',short:'BAR',primary:'#273c83',secondary:'#a3294c',keeper:'#32835d',players:[
 {name:'Joan García',short:'JOAN GARCÍA',number:13,role:'Goleiro',height:1.91,build:1,skin:'#d8ad8d',hair:'#3e2d21',style:'short'},
 {name:'Pau Cubarsí',short:'CUBARSÍ',number:5,role:'Fixo',height:1.84,build:1,skin:'#dab18c',hair:'#37271e',style:'short'},
 {name:'Pedri',short:'PEDRI',number:8,role:'Ala esquerda',height:1.74,build:0.92,skin:'#c49873',hair:'#2d2018',style:'short'},
 {name:'Lamine Yamal',short:'LAMINE YAMAL',number:19,role:'Ala direita',height:1.8,build:0.93,skin:'#a67b51',hair:'#2c2018',style:'curls'},
 {name:'Raphinha',short:'RAPHINHA',number:11,role:'Pivô',height:1.76,build:0.96,skin:'#be926d',hair:'#33291f',style:'fade'}]}
];
