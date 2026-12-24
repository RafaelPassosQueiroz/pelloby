/** Direção de arte. Estes parâmetros não alteram capacidades técnicas dos atletas. */
export const VISUAL={
 lighting:{sunIntensity:2.55,skyIntensity:1.65,exposure:1,sunPosition:[-22,36,24] as const,shadowExtent:27,sunColor:'#fff3e1',skyColor:'#dce7ef',groundColor:'#969886'},
 contactShadows:{bodyOpacity:.36,footOpacity:.5},
 lod:{highEnterPixels:100,highExitPixels:84,lowEnterPixels:40,lowExitPixels:48,midBodyCell:.045,midHeadCell:.015,lowBodyCell:.09,lowHeadCell:.03},
 pitch:{stripeWidth:4,bladeCount:105000,bladeHeight:.027,bladeWidth:.007,windStrength:.004},
 camera:{height:17.8,distance:26.8,distanceScale:.85,fov:44,follow:.81,lookAhead:.18,smoothing:2.5,zoomOutAtSpeed:.022},
 crowd:{fill:.91,seed:281,countPerLongRow:70,rows:8},
 animation:{walkCycle:1.15,runCycle:2.15,sprintCycle:2.45,walkStance:.64,runStance:.32,sprintStance:.27,footLift:.085,stanceWidth:.62,armSwing:.38,plantBlend:38,bodyBlend:16,turnLean:.009,accelerationLean:.012,passDuration:.28,shotDuration:.4},
} as const;
export interface AthleteLook {ancestry:number;jaw:number;headWidth:number;faceLength:number;noseWidth:number;noseDepth:number;shoulders:number;hair:'cropped'|'coils'|'braids'|'taper'|'quiff'|'parted'|'fringe';hairHeight:number;beard:number;boot:string;tips?:string;tattoos?:boolean;}
export const ATHLETE_LOOKS:AthleteLook[][]=[[
 {ancestry:0,jaw:1.09,headWidth:.96,faceLength:1.08,noseWidth:.92,noseDepth:1.1,shoulders:1.02,hair:'parted',hairHeight:.027,beard:.1,boot:'#ccd0b4'},
 {ancestry:.92,jaw:1.14,headWidth:1.03,faceLength:1.06,noseWidth:1.12,noseDepth:.97,shoulders:1.1,hair:'cropped',hairHeight:.009,beard:.8,boot:'#f4e9dd'},
 {ancestry:.84,jaw:.98,headWidth:1,faceLength:.96,noseWidth:1.04,noseDepth:.96,shoulders:.98,hair:'coils',hairHeight:.03,beard:.1,boot:'#e4c04b'},
 {ancestry:.48,jaw:1.03,headWidth:.97,faceLength:1.05,noseWidth:.98,noseDepth:1.04,shoulders:1.04,hair:'taper',hairHeight:.032,beard:.06,boot:'#e7e8e4'},
 {ancestry:.76,jaw:1.12,headWidth:1.06,faceLength:.98,noseWidth:1.08,noseDepth:.95,shoulders:1.08,hair:'cropped',hairHeight:.013,beard:.05,boot:'#b8dd75'},
],[
 {ancestry:0,jaw:1.02,headWidth:1,faceLength:1.04,noseWidth:.94,noseDepth:1.08,shoulders:1.02,hair:'coils',hairHeight:.018,beard:.65,boot:'#d4e1dd'},
 {ancestry:0,jaw:.99,headWidth:.96,faceLength:1.04,noseWidth:.94,noseDepth:1.02,shoulders:.98,hair:'fringe',hairHeight:.04,beard:0,boot:'#ec9368'},
 {ancestry:.03,jaw:.96,headWidth:.97,faceLength:1.01,noseWidth:.96,noseDepth:1.11,shoulders:.96,hair:'parted',hairHeight:.024,beard:.14,boot:'#d6d6cd'},
 {ancestry:.8,jaw:.96,headWidth:1.01,faceLength:.98,noseWidth:1.08,noseDepth:.98,shoulders:.96,hair:'coils',hairHeight:.049,beard:0,boot:'#d2e0cc',tips:'#85857d'},
 {ancestry:.27,jaw:1.06,headWidth:.98,faceLength:1.02,noseWidth:.98,noseDepth:1.05,shoulders:1.02,hair:'braids',hairHeight:.019,beard:.65,boot:'#dce5e0',tattoos:true},
]];
