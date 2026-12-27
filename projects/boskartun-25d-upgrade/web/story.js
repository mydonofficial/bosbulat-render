// BosKartun 2.5D UPGRADE test: BosKartun card character in a textured, sun-lit 3D street.
// Cuts every ~2-3s, each shot different size+angle, motivated punch-in / pull-back.
export const FPS = 30, TOTAL = 897;
// cam: [posFrom,posTo,lookFrom,lookTo,fov]; emma: [from,to] ground positions; mode walk|idle|wave|sit
export const SHOTS = [
  { id:'hook',   a:0, b:92,  cam:[[0.2,1.55,2.7],[0.7,1.48,1.8],[1.3,1.0,-2.2],[1.35,1.0,-1.3],42], emma:[[1.35,-3.4],[1.35,-1.3]], mode:'walk' },
  { id:'side',   a:93, b:154, cam:[[-1.6,1.55,0.6],[-1.35,1.5,0.2],[1.65,1.0,-1.2],[1.65,1.0,-2.0],42], emma:[[1.65,-0.5],[1.65,-2.3]], mode:'walk', michael:'sit' },
  { id:'low',    a:155, b:216, cam:[[0.15,0.95,2.6],[0.35,1.0,2.1],[1.3,0.95,-1.4],[1.3,0.95,-0.6],42], emma:[[1.3,-2.5],[1.3,-0.5]], mode:'walk' },
  { id:'hold',   a:217, b:278, cam:[[2.75,1.62,1.7],[2.5,1.58,1.05],[1.3,1.05,-1.2],[1.3,1.05,-1.2],42], emma:[[1.3,-1.2],[1.3,-1.2]], mode:'wave' },
  { id:'cafe',   a:279, b:371, cam:[[-0.9,1.8,3.2],[-0.7,1.75,2.7],[1.8,1.0,-1.8],[1.85,1.0,-3.2],42], emma:[[1.85,0.4],[1.85,-3.5]], mode:'walk' },
  { id:'reveal', a:372, b:464, cam:[[0.3,1.9,2.8],[0,2.75,6.9],[1.0,1.0,-2.6],[0.5,1.1,-2.0],42], emma:[[1.1,-3.8],[1.1,-0.7]], mode:'walk' },
  { id:'leaves', a:465, b:557, cam:[[0.55,1.5,2.3],[0.45,1.47,1.9],[1.25,1.02,-1.2],[1.25,1.02,-0.9],42], emma:[[1.25,-1.9],[1.25,-0.85]], mode:'walk' },
  { id:'cross',  a:558, b:650, cam:[[3.3,1.7,0.9],[3.05,1.65,0.5],[0.4,1.0,-2.4],[-0.8,1.0,-2.4],42], emma:[[1.9,-2.4],[-1.7,-2.4]], mode:'walk' },
  { id:'sit',    a:651, b:743, cam:[[1.15,1.55,0.7],[1.35,1.5,0.25],[3.15,0.95,-3.0],[3.15,0.95,-3.0],42], emma:[[3.3,-3.62],[3.3,-3.62]], mode:'sit', michael:'wave' },
  { id:'golden', a:744, b:836, cam:[[0.85,1.48,2.9],[0.8,1.45,2.3],[1.2,1.0,-1.9],[1.2,1.0,-0.7],42], emma:[[1.2,-3.0],[1.2,0.0]], mode:'walk' },
  { id:'closer', a:837, b:896, cam:[[0.1,1.66,2.7],[0,1.9,4.9],[0.8,1.05,-0.8],[0.8,1.05,-0.8],42], emma:[[0.8,-0.8],[0.8,-0.8]], mode:'wave' },
];
export const shotAt = f => SHOTS.find(s=>f>=s.a&&f<=s.b)||SHOTS[SHOTS.length-1];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const easeIO=t=>t<.5?2*t*t:1-((-2*t+2)**2)/2;
const lerp=(a,b,t)=>a+(b-a)*t;
const lerp3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
export const camAt=f=>{const S=shotAt(f),t=0.35+easeIO(clamp((f-S.a)/(S.b-S.a)))*0.30; // v2 anti-flicker: camera travel damped, midpoint framing kept
  return {pos:lerp3(S.cam[0],S.cam[1],t),look:lerp3(S.cam[2],S.cam[3],t),fov:S.cam[4],shot:S};};
export const emmaAt=f=>{const S=shotAt(f),raw=clamp((f-S.a)/(S.b-S.a));
  // walk: near-constant speed with soft ends (foot plants follow distance)
  const t=S.mode==='walk'? raw*0.85+easeIO(raw)*0.15 : raw;
  const x=lerp(S.emma[0][0],S.emma[1][0],t), z=lerp(S.emma[0][1],S.emma[1][1],t);
  const dist=Math.hypot(S.emma[1][0]-S.emma[0][0],S.emma[1][1]-S.emma[0][1])*t;
  return {x,z,dist,mode:S.mode,shot:S,raw};};
export const blinkAt=f=>((f+17)%53)<3?1:0;
