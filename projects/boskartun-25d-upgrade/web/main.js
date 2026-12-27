import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import { TOTAL, FPS, camAt, emmaAt, blinkAt, shotAt } from './story.js';

const W=1080,H=1920;
const canvas=document.getElementById('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.setSize(W,H,false);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.28;
const scene=new THREE.Scene();
scene.fog=new THREE.Fog(0xd8c2a4,26,85);
const camera=new THREE.PerspectiveCamera(42,W/H,0.08,300);

// ---------- procedural textures (own code) ----------
function cnv(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.minFilter=THREE.LinearMipmapLinearFilter;return t;}
let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
const speckle=(g,w,h,n,cols,aMax=0.25,sMax=3)=>{for(let i=0;i<n;i++){g.globalAlpha=0.05+rnd()*aMax;g.fillStyle=cols[(rnd()*cols.length)|0];
  g.fillRect(rnd()*w,rnd()*h,1+rnd()*sMax,1+rnd()*sMax);}g.globalAlpha=1;};
const texPavement=cnv(512,512,(g,w,h)=>{g.fillStyle='#9a938a';g.fillRect(0,0,w,h);
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){g.fillStyle=['#a39b91','#948c82','#9e968c','#8f877d'][(x+y)%4];g.fillRect(x*128+3,y*128+3,122,122);}
  speckle(g,w,h,4500,['#6e675e','#c4bcb0','#7d766c'],0.16,4);
  g.strokeStyle='#6a645c';g.lineWidth=8;for(let i=0;i<=4;i++){g.beginPath();g.moveTo(i*128,0);g.lineTo(i*128,h);g.stroke();g.beginPath();g.moveTo(0,i*128);g.lineTo(w,i*128);g.stroke();}});
const texAsphalt=cnv(512,512,(g,w,h)=>{g.fillStyle='#625f63';g.fillRect(0,0,w,h);speckle(g,w,h,6000,['#454348','#6a686e','#57555b','#7a787e'],0.16,4);});
const brickTex=base=>cnv(512,512,(g,w,h)=>{g.fillStyle='#b8a894';g.fillRect(0,0,w,h);
  const bh=44,bw=132;for(let y=0;y<h/bh;y++){const off=(y%2)*bw/2;for(let x=-1;x<w/bw+1;x++){
    const v=0.88+rnd()*0.24;g.fillStyle=base;g.globalAlpha=1;g.fillRect(x*bw+off+3,y*bh+3,bw-6,bh-6);
    g.fillStyle=v>1?'#ffffff':'#000000';g.globalAlpha=Math.abs(v-1)*0.55;g.fillRect(x*bw+off+3,y*bh+3,bw-6,bh-6);g.globalAlpha=1;}}
  speckle(g,w,h,2200,['#00000022','#ffffff22'],0.10,5);});
const texBrickRed=brickTex('#9a5a48'),texBrickCream=brickTex('#c2ab8d'),texBrickGrey=brickTex('#8d8578');
const texPlaster=cnv(512,512,(g,w,h)=>{g.fillStyle='#d9c6a8';g.fillRect(0,0,w,h);speckle(g,w,h,3500,['#c4ab88','#eaddc4','#b39a76'],0.13,6);
  for(let i=0;i<26;i++){g.globalAlpha=0.05+rnd()*0.08;g.fillStyle='#8a7558';g.beginPath();g.ellipse(rnd()*w,rnd()*h,20+rnd()*70,10+rnd()*40,rnd()*3,0,7);g.fill();}g.globalAlpha=1;});
const texWood=cnv(512,256,(g,w,h)=>{g.fillStyle='#8a6844';g.fillRect(0,0,w,h);
  for(let y=0;y<4;y++){g.fillStyle=['#94714c','#7e5e3c','#8a6844','#86643f'][y];g.fillRect(0,y*64,w,62);
    for(let i=0;i<40;i++){g.globalAlpha=0.12+rnd()*0.2;g.strokeStyle=rnd()>0.5?'#5e4228':'#b08a5c';g.lineWidth=1+rnd()*2;
      g.beginPath();const yy=y*64+rnd()*62;g.moveTo(0,yy);g.bezierCurveTo(w*0.3,yy+rnd()*6-3,w*0.7,yy+rnd()*6-3,w,yy);g.stroke();}g.globalAlpha=1;}});
const awningTex=(a,b)=>cnv(256,256,(g,w,h)=>{for(let i=0;i<5;i++){g.fillStyle=i%2?a:b;g.fillRect(i*52,0,52,h);}speckle(g,w,h,1200,['#00000018'],0.12,2);});
const texLeaf=cnv(256,256,(g,w,h)=>{g.clearRect(0,0,w,h);for(let i=0;i<170;i++){const x=rnd()*w,y=rnd()*h,a=rnd()*6.3,s=13+rnd()*16;
  g.save();g.translate(x,y);g.rotate(a);g.fillStyle=['#4a7a34','#5d8f3e','#3d6b2c','#6fa04a','#87a83e'][(rnd()*5)|0];
  g.beginPath();g.ellipse(0,0,s,s*0.42,0,0,7);g.fill();g.restore();}});
texLeaf.wrapS=texLeaf.wrapT=THREE.ClampToEdgeWrapping;
const texCloud=cnv(256,128,(g,w,h)=>{g.clearRect(0,0,w,h);for(let i=0;i<34;i++){const x=30+rnd()*(w-60),y=45+rnd()*40,r=14+rnd()*30;
  const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,252,248,0.85)');gr.addColorStop(1,'rgba(255,252,248,0)');
  g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();}});
texCloud.wrapS=texCloud.wrapT=THREE.ClampToEdgeWrapping;
const signTex=(text,bg,fg)=>{const t=cnv(1024,256,(g,w,h)=>{g.fillStyle=bg;g.fillRect(0,0,w,h);speckle(g,w,h,900,['#00000020'],0.15,3);
  g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';let fs=150;g.font=`900 ${fs}px Georgia,serif`;
  while(g.measureText(text).width>w*0.9&&fs>30){fs*=0.94;g.font=`900 ${fs}px Georgia,serif`;}g.fillText(text,w/2,h/2+6);});
  t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;return t;};

// ---------- materials: textured standard, NO ink outlines on world ----------
const std=(map,rx=1,ry=1,opts={})=>{const m=map.clone();m.needsUpdate=true;m.repeat.set(rx,ry);
  return new THREE.MeshPhongMaterial({map:m,bumpMap:m,bumpScale:0.5,shininess:4,specular:0x222222,...opts});};
const flat=(color,opts={})=>new THREE.MeshPhongMaterial({color,shininess:4,specular:0x222222,...opts});
const M={
  pavement:std(texPavement,3,16,{bumpScale:0}), asphalt:std(texAsphalt,2,16,{bumpScale:0}),
  brickRed:std(texBrickRed,3,3), brickCream:std(texBrickCream,3,3), brickGrey:std(texBrickGrey,3,3),
  plaster:std(texPlaster,2,2), wood:std(texWood,1,1,{color:0xe0c09a}),
  curb:flat(0x8a8378), white:flat(0xf2ead9), dark:flat(0x3a3632),
  glass:new THREE.MeshStandardMaterial({color:0x5f8dab,roughness:1,metalness:0,envMapIntensity:0}),
  glassWarm:new THREE.MeshStandardMaterial({color:0xffd9a0,roughness:1,metalness:0,envMapIntensity:0,emissive:0xcc8438,emissiveIntensity:0.34}),
  metal:flat(0x6a6e72,{roughness:0.4,metalness:0.7}),
  leaf:new THREE.MeshStandardMaterial({map:texLeaf,alphaTest:0.28,side:THREE.DoubleSide,roughness:1,emissive:0x2a4418,emissiveIntensity:0.55,emissiveMap:texLeaf}),
  trunk:std(texWood,1,2,{color:0x9a7a5c}),
  carPaint:new THREE.MeshStandardMaterial({color:0x7a8a96,roughness:0.42,metalness:0.35}),
  tyre:flat(0x222226,{roughness:1}),
};
const world=new THREE.Group();scene.add(world);
const add=(geo,mat,x=0,y=0,z=0,parent=world,cast=true)=>{const m=new THREE.Mesh(geo,mat);
  m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=true;parent.add(m);return m;};
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);

// ---------- sky, sun, hemisphere ----------
const sky=new THREE.Mesh(new THREE.SphereGeometry(160,24,14),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  vertexShader:`varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 vP;void main(){float h=clamp(vP.y,0.,1.);
    vec3 c=mix(vec3(1.0,0.80,0.58),vec3(0.42,0.60,0.82),pow(h,0.5));
    vec3 sd=normalize(vec3(-0.45,0.55,0.55));float s=max(dot(normalize(vP),sd),0.);
    c+=vec3(1.0,0.72,0.42)*(pow(s,180.)*1.6+pow(s,10.)*0.30);
    gl_FragColor=vec4(c,1.);}`}));
scene.add(sky);
for(let i=0;i<9;i++){const cl=new THREE.Mesh(new THREE.PlaneGeometry(16+rnd()*16,5+rnd()*4),
  new THREE.MeshBasicMaterial({map:texCloud,transparent:true,depthWrite:false,fog:false,opacity:0.9}));
  cl.position.set(-38+rnd()*76,17+rnd()*15,-62-rnd()*30);scene.add(cl);}
const hemi=new THREE.HemisphereLight(0xcfe0f2,0x9a7c5c,1.15);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffd2a0,3.4);
sun.position.set(-7,18,14);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-0.0003;sun.shadow.normalBias=0.05;sun.shadow.radius=2.5;
Object.assign(sun.shadow.camera,{left:-12,right:12,top:14,bottom:-8,near:1,far:55});
scene.add(sun);scene.add(sun.target);sun.target.position.set(0,0,-4);
const fill=new THREE.DirectionalLight(0xaac4e8,0.35);fill.position.set(-10,8,10);scene.add(fill);

// ---------- street: road centre, pavements, buildings in depth ----------
add(box(4.6,0.06,64),M.asphalt,-0.9,-0.03,-16,world,false);                 // road x -3.2..1.4? shifted below
world.children[world.children.length-1].position.x=-1.55;                    // road centre-left
add(box(3.4,0.14,64),M.pavement,2.55,0.07,-16,world,false);                 // right pavement (Emma) top y=0.14
add(box(2.6,0.14,64),M.pavement,-4.35,0.07,-16,world,false);                // left pavement
add(box(0.28,0.16,64),M.curb,0.72,0.08,-16,world,false);
add(box(0.28,0.16,64),M.curb,-2.92,0.08,-16,world,false);
// centre dashes + crosswalk (thick, raised, no flicker)
for(let i=0;i<14;i++)add(box(0.16,0.02,1.5),M.white,-1.1,0.012,6-i*4.2,world,false);
for(let i=0;i<6;i++)add(box(0.62,0.02,2.6),M.white,-2.6+i*0.78,0.012,-2.4,world,false);

function building(x,z,w,h,d,mat,face){ // face=+1 front toward +x (left side), -1 toward -x (right side)
  const g=new THREE.Group();g.position.set(x,0,z);world.add(g);
  add(box(d,h,w),mat,0,h/2,0,g,false);
  add(box(d+0.35,0.32,w+0.35),M.dark,0,h+0.1,0,g,false);                            // cornice
  const fx=face*(d/2+0.03);
  const cols=Math.max(2,Math.round(w/1.7)),rows=Math.max(2,Math.round(h/2.6));
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const wz=-w/2+ (c+0.5)*(w/cols), wy=2.3+r*((h-3)/Math.max(1,rows-0.4));
    if(wy>h-1)continue;
    add(box(0.16,1.42,0.98),M.white,fx,wy,wz,g,false);
    add(box(0.12,1.18,0.76),(r+c)%3===0?M.glassWarm:M.glass,fx+face*0.02,wy,wz,g,false);
    add(box(0.22,0.14,1.1),M.white,fx+face*0.03,wy-0.74,wz,g,false);          // sill
  }
  return g;
}
// right side (cafe side), fronts at x=4.3
building(6.1,-1.5,9,8.5,3.6,M.brickCream,-1);
building(6.3,-11,9.5,11,4,M.brickRed,-1);
building(6.1,-20.5,9,9,3.6,M.plaster,-1);
building(6.4,-30,10,13,4.2,M.brickGrey,-1);
// left side fronts at x=-5.7
building(-7.5,-3,10,9.5,3.6,M.brickRed,1);
building(-7.7,-13,10,12,4,M.plaster,1);
building(-7.5,-23,10,10,3.6,M.brickCream,1);
building(-7.8,-33,10,14,4.2,M.brickGrey,1);
// distant end-of-street blocks + sky gap
const eb1=building(3,-46,15,13,4,M.brickGrey,-1);eb1.rotation.y=Math.PI/2;const eb2=building(-8,-48,12,16,4,M.plaster,1);eb2.rotation.y=Math.PI/2;

// cafe front on right building: awning, sign, big windows, door
{const g=new THREE.Group();world.add(g);
  const awn=add(box(1.7,0.09,6.4),std(awningTex('#a8543c','#efe3cc'),2,1),3.55,3.05,-1.8,g);awn.rotation.z=0.32;
  const sign=add(new THREE.PlaneGeometry(4.6,1.05),new THREE.MeshStandardMaterial({map:signTex('MAPLE & MOON','#33404c','#ffd9a0'),roughness:0.8}),4.28,3.85,-1.8,g,false);
  sign.rotation.y=-Math.PI/2;
  for(const wz of[-3.6,-1.8,0]){add(box(0.1,2.1,1.45),M.dark,4.3,1.55,wz,g,false);
    add(box(0.12,1.92,1.28),M.glassWarm,4.27,1.55,wz,g,false);}
  add(box(0.12,2.5,1.05),flat(0x2f5a52),4.3,1.39,1.7,g,false);               // door
  add(new THREE.SphereGeometry(0.05,8,8),M.metal,4.2,1.35,1.35,g,false);
  // neighbouring shop left
  const awn2=add(box(1.5,0.09,4.6),std(awningTex('#2f5a52','#efe3cc'),1.5,1),-4.95,2.95,-4.5,g);awn2.rotation.z=-0.32;
  const s2=add(new THREE.PlaneGeometry(3.4,0.85),new THREE.MeshStandardMaterial({map:signTex('BOOKS','#efe3cc','#33404c'),roughness:0.8}),-5.68,3.7,-4.5,g,false);
  s2.rotation.y=Math.PI/2;
  for(const wz of[-5.6,-4.5,-3.4])add(box(0.12,1.9,0.95),M.glass,-5.68,1.5,wz,g,false);
}
// cafe tables/chairs on right pavement (occlusion + seated shot)
function cafeTable(x,z,skip=-1){
  const g=new THREE.Group();g.position.set(x,0.14,z);world.add(g);
  add(new THREE.CylinderGeometry(0.46,0.46,0.05,20),M.white,0,0.74,0,g);
  add(new THREE.CylinderGeometry(0.055,0.055,0.72,8),M.metal,0,0.37,0,g);
  add(new THREE.CylinderGeometry(0.26,0.28,0.04,16),M.metal,0,0.02,0,g,false);
  add(new THREE.CylinderGeometry(0.055,0.045,0.09,10),M.white,0.18,0.81,0.1,g,false);
  for(const a of[0.5,2.6,4.4]){if(a===skip)continue;const cx=Math.cos(a)*0.78,cz=Math.sin(a)*0.78;
    add(box(0.44,0.05,0.42),flat(0xa0714e),cx,0.46,cz,g);
    const bk=add(box(0.44,0.55,0.05),flat(0xa0714e),cx+Math.cos(a)*0.2,0.78,cz+Math.sin(a)*0.2,g);bk.rotation.y=-a+Math.PI/2;
    for(const dx of[-0.18,0.18])for(const dz of[-0.17,0.17])add(box(0.07,0.46,0.07),M.dark,cx+dx,0.23,cz+dz,g,false);}
  return g;
}
cafeTable(3.35,-0.6);cafeTable(3.35,-2.9,2.6);cafeTable(3.35,-5.2);
// trees with leaf-card canopies, planters, lamps, bike, parked car
function tree(x,z,s=1){
  const g=new THREE.Group();g.position.set(x,0.14,z);g.scale.setScalar(s);world.add(g);
  add(new THREE.CylinderGeometry(0.42,0.46,0.5,12),flat(0x8a5a44),0,0.25,0,g);
  const tr=add(new THREE.CylinderGeometry(0.09,0.15,2.5,8),M.trunk,0,1.65,0,g);tr.rotation.z=0.05;
  for(let i=0;i<5;i++){const p=add(new THREE.PlaneGeometry(2.0,2.0),M.leaf,(rnd()-0.5)*0.9,3.15+rnd()*0.9,(rnd()-0.5)*0.9,g,false);
    p.rotation.set(rnd()*0.9-0.45,rnd()*Math.PI,rnd()*0.6-0.3);}
}
tree(3.7,2.6,1.05);tree(3.7,-7.6,1.15);tree(3.7,-13.5,1);tree(-4.9,-0.5,1.1);tree(-4.9,-9.5,1);tree(-4.9,-17,1.15);
function lamp(x,z){const g=new THREE.Group();g.position.set(x,0.14,z);world.add(g);
  add(new THREE.CylinderGeometry(0.075,0.095,3.6,8),M.dark,0,1.8,0,g);
  add(new THREE.SphereGeometry(0.17,12,10),new THREE.MeshStandardMaterial({color:0xffe2b0,emissive:0xffb46c,emissiveIntensity:0.9,roughness:0.4}),0,3.72,0,g,false);
  add(new THREE.ConeGeometry(0.3,0.24,10),M.dark,0,3.95,0,g);}
lamp(0.95,3.6);lamp(0.95,-6.5);lamp(0.95,-14);lamp(-3.15,-4);lamp(-3.15,-11.5);
{ // parked car left kerb, glossy paint catching sky
  const g=new THREE.Group();g.position.set(-2.25,0,-8.6);world.add(g);
  const body=add(box(1.72,0.55,4.3),M.carPaint,0,0.55,0,g);
  add(box(1.56,0.5,2.2),M.glass,0,1.05,-0.15,g);
  add(box(1.62,0.09,2.3),M.carPaint,0,1.33,-0.15,g);
  for(const dx of[-0.8,0.8])for(const dz of[-1.45,1.45]){const w=add(new THREE.CylinderGeometry(0.34,0.34,0.22,16),M.tyre,dx,0.34,dz,g);w.rotation.z=Math.PI/2;
    const hub=add(new THREE.CylinderGeometry(0.15,0.15,0.24,10),M.metal,dx,0.34,dz,g,false);hub.rotation.z=Math.PI/2;}
  add(box(1.5,0.16,0.08),flat(0xffe8b8,{emissive:0xccaa55,emissiveIntensity:0.4}),0,0.62,2.16,g,false);
}
{ // bicycle leaning at lamp
  const g=new THREE.Group();g.position.set(1.25,0.14,-5.6);g.rotation.y=0.25;world.add(g);
  for(const dz of[-0.42,0.42]){const w=add(new THREE.TorusGeometry(0.33,0.042,8,24),M.dark,0,0.33,dz,g,false);}
  const bar=(x1,y1,z1,x2,y2,z2)=>{const d=Math.hypot(x2-x1,y2-y1,z2-z1);
    const m=add(new THREE.CylinderGeometry(0.036,0.036,d,6),flat(0xa83c34,{roughness:0.4,metalness:0.5}),(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,g,false);
    m.lookAt(new THREE.Vector3(x2,y2+0.14,z2).add(g.position));m.rotateX(Math.PI/2);};
  bar(0,0.33,-0.42,0,0.85,0.05);bar(0,0.85,0.05,0,0.33,0.42);bar(0,0.33,-0.42,0,0.42,0.05);bar(0,0.42,0.05,0,0.92,0.38);
  add(box(0.09,0.05,0.3),M.dark,0,0.9,-0.02,g,false);
}
// foreground framing: leaf branches near camera path (blurred layer) + hanging sign edge
const fg=new THREE.Group();scene.add(fg);
for(const [x,y,z,s] of [[-1.9,3.1,5.2,2.6],[-2.5,2.2,4.6,2.0],[2.6,3.4,4.9,2.2],[-1.6,3.3,0.8,2.4],[2.9,3.2,-1.6,2.0]]){
  const p=new THREE.Mesh(new THREE.PlaneGeometry(s,s),M.leaf);p.position.set(x,y,z);
  p.rotation.set(0.3,rnd()*1.2,0.4);p.castShadow=false;fg.add(p);}
{const hs=new THREE.Mesh(box(0.08,1.15,1.5),std(texWood,1,1));hs.position.set(3.15,2.9,3.4);hs.castShadow=true;fg.add(hs);}

// ---------- character cards with volume shading ----------
const EMMA={outfit:'cardigan',top:'#d94f30',shirt:'#fdf6ec',bottom:'skirt',skirt:'#1f6f8b',skirtStyle:'midi',hairStyle:'long',hair:'#4a2c17',shoes:'#3a2415',shoeStyle:'boot'};
const MICHAEL={outfit:'suit',top:'#2e5f8a',shirt:'#fdf6ec',tie:'#d94f30',bottom:'trousers',pants:'#33404c',hairStyle:'hair',hair:'#2a1c10',shoes:'#2a1c10',shoeStyle:'dress'};
const CW=900,CH=1500,CM=1.78; // card height metres (character ~1.62m in frame)
const cardGeo=new THREE.PlaneGeometry(CM*0.6,CM);cardGeo.translate(0,CM/2-0.045,0);
function volumeShade(g){ // sun from frame-right: purple multiply shade side, warm dodge sun edge
  g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-atop';
  let gr=g.createLinearGradient(0,0,CW,0);
  gr.addColorStop(0,'rgba(255,176,92,0.42)');gr.addColorStop(0.38,'rgba(255,190,110,0.05)');
  gr.addColorStop(0.62,'rgba(86,58,138,0.16)');gr.addColorStop(1,'rgba(86,58,138,0.52)');
  g.fillStyle=gr;g.fillRect(0,0,CW,CH);
  gr=g.createLinearGradient(0,CH*0.55,0,CH); // cool ground bounce low
  gr.addColorStop(0,'rgba(70,80,120,0)');gr.addColorStop(1,'rgba(70,80,120,0.20)');
  g.fillStyle=gr;g.fillRect(0,0,CW,CH);
  g.globalCompositeOperation='source-over';
}
class Card{
  constructor(){this.c=document.createElement('canvas');this.c.width=CW;this.c.height=CH;this.g=this.c.getContext('2d');
    this.t=new THREE.CanvasTexture(this.c);this.t.colorSpace=THREE.SRGBColorSpace;this.t.anisotropy=8;
    this.mat=new THREE.MeshBasicMaterial({map:this.t,transparent:true,alphaTest:0.12,side:THREE.DoubleSide});
    this.mat.color.set('#ffe9cf');
    this.mesh=new THREE.Mesh(cardGeo,this.mat);this.mesh.castShadow=true;this.mesh.receiveShadow=false;
    this.mesh.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:this.t,alphaTest:0.45});
    scene.add(this.mesh);this.key='';this.mesh.visible=false;}
  draw(key,who,opts){
    if(key===this.key)return;this.key=key;const g=this.g;
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,CW,CH);
    g.setTransform(CW/600,0,0,CH/1000,0,0);
    if(opts.pose==='sit'){g.translate(300,700);g.scale(1.12,1.12);}
    else{g.translate(300,975);g.scale(1.12,1.12);}
    T.rick(g,who,opts);
    volumeShade(g);this.t.needsUpdate=true;}
  place(x,y,z,cam,scale=1,flip=false){
    this.mesh.visible=true;this.mesh.position.set(x,y,z);
    this.mesh.scale.set(scale*(flip?-1:1),scale,scale);
    this.mesh.rotation.set(0,Math.atan2(cam.position.x-x,cam.position.z-z),0);}
}
const emma=new Card(),michael=new Card();

// ---------- post: DOF (depth-based) + grade ----------
const SS=1.5; // supersample (anti-flicker v2)
const rt=new THREE.WebGLRenderTarget(W*SS,H*SS,{samples:4,type:THREE.HalfFloatType});
rt.depthTexture=new THREE.DepthTexture(W*SS,H*SS);
const fsCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
const postU={src:{value:rt.texture},dep:{value:rt.depthTexture},res:{value:new THREE.Vector2(W,H)},
  focus:{value:6},cinf:{value:7.5},nearK:{value:camera.near},farK:{value:camera.far}};
const postScene=new THREE.Scene();
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:postU,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`uniform sampler2D src,dep;uniform vec2 res;uniform float focus,cinf,nearK,farK;varying vec2 vUv;
  float linD(vec2 uv){float d=texture2D(dep,uv).x;return nearK*farK/(farK-(farK-nearK)*d);}
  float coc(vec2 uv){float d=linD(uv);float k=1.-focus/d;return k>0.?cinf*k:min(-k*cinf*1.6,cinf*1.5);}
  vec3 tap(vec2 uv){ // 3x3 downsample kernel for SS=1.5 render target
    vec2 t=1.0/(res*1.5);vec3 a=vec3(0.);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      float w=(x==0?2.:1.)*(y==0?2.:1.);
      a+=texture2D(src,uv+vec2(float(x),float(y))*t*0.75).rgb*w;}
    return a/16.;}
  void main(){
    float c0=coc(vUv);
    vec3 sharp=tap(vUv);
    float rr=max(c0,0.9);
    vec3 acc=vec3(0.);float ws=0.;
    for(int i=0;i<20;i++){float fi=float(i);float r=sqrt((fi+.5)/20.);float a=fi*2.39996;
      vec2 o=vec2(cos(a),sin(a))*r*rr/res;float cs=coc(vUv+o);
      float w=smoothstep(r*rr-1.5,r*rr+.5,cs+.5);
      acc+=tap(vUv+o).rgb*w;ws+=w;}
    vec3 blurred=acc/max(ws,1e-3);
    vec3 col=mix(sharp,blurred,smoothstep(0.5,1.5,c0)); // DOF only far from focus, smooth blend
    float l=dot(col,vec3(.299,.587,.114));col=mix(vec3(l),col,1.07);      // saturation
    col=(col-0.5)*1.06+0.5;                                                 // gentle contrast
    vec2 q=vUv-.5;col*=1.-0.30*dot(q*vec2(1.,.75),q*vec2(1.,.75))*2.2;      // vignette
    gl_FragColor=linearToOutputTexel(vec4(col,1.));}`})));

// ---------- per-frame ----------
const q=(x,n=3)=>Math.round(x*10**n)/10**n;
window.renderFrame=f=>{
  const C=camAt(f),E=emmaAt(f),S=C.shot;
  camera.position.set(...C.pos);camera.up.set(0,1,0);camera.lookAt(...C.look);
  camera.fov=C.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  sky.position.copy(camera.position);
  const blink=blinkAt(f);
  let opts,ey=0.14,escale=1;
  if(E.mode==='walk'){const ph=q(E.dist/0.92);
    opts={walk:ph,expr:'smile',L:'hang',R:'hang',blink};
    ey=0.14;}
  else if(E.mode==='wave'){opts={expr:'beam',L:'hang',R:'wave',blink,
    headTilt:q(Math.sin(f*0.06)*2.5,1)};ey=0.14+Math.sin(f*0.09)*0.008;escale=1+Math.sin(f*0.09)*0.006;}
  else{opts={pose:'sit',expr:'grin',L:'hold',R:'hold',blink,headTilt:q(Math.sin(f*0.05)*2,1)};ey=0.10;escale=1.04;}
  if(S.id==='cross'&&E.mode==='walk')ey=0.02; // on road surface during crossing
  emma.draw('e'+JSON.stringify(opts),EMMA,opts);
  emma.place(E.x,ey,E.z,camera,escale,E.x>0&&S.id==='cross'?false:false);
  // Michael supporting actor
  michael.mesh.visible=false;
  if(S.michael==='sit'){
    const mo={pose:'sit',expr:'smile',L:'hold',R:'hold',blink:blinkAt(f+23),headTilt:q(Math.sin(f*0.045)*2,1)};
    michael.draw('m'+JSON.stringify(mo),MICHAEL,mo);
    michael.place(3.35,0.10,-3.62,camera,1.04);
  }else if(S.michael==='wave'){
    const mo={expr:'beam',L:'hang',R:'wave',blink:blinkAt(f+23)};
    michael.draw('m'+JSON.stringify(mo),MICHAEL,mo);
    michael.place(2.0,0.14,-1.15,camera,0.96);
  }
  // focus on Emma
  postU.focus.value=camera.position.distanceTo(new THREE.Vector3(E.x,1.0,E.z));
  renderer.setRenderTarget(rt);renderer.render(scene,camera);
  renderer.setRenderTarget(null);renderer.render(postScene,fsCam);
  return true;
};
window.TOTAL=TOTAL;
window.ready=true;
