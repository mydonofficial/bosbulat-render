
import * as THREE from 'three';

// BosKartun FULL 3D test (NOT locked) - procedural 3D characters, ink outline, toon shading.
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true, preserveDrawingBuffer:true});
renderer.setSize(1080,1920,false);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a1e16);
const camera = new THREE.PerspectiveCamera(42, 1080/1920, 0.1, 60);

const grad = new THREE.DataTexture(new Uint8Array([100,165,228,255]),4,1,THREE.RedFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const INK = 0x241a12;
function mat(color){ return new THREE.MeshToonMaterial({color, gradientMap:grad}); }
const outlineMat = new THREE.MeshBasicMaterial({color:INK, side:THREE.BackSide});
function addOutline(mesh, s){
  const o = new THREE.Mesh(mesh.geometry, outlineMat);
  o.scale.setScalar(s||1.04); mesh.add(o); return mesh;
}
function M(geo, color, x,y,z, outline){
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x||0,y||0,z||0); m.castShadow=true; m.receiveShadow=true;
  if(outline) addOutline(m, outline);
  return m;
}
const sph=(r)=>new THREE.SphereGeometry(r,30,24);
const cap=(r,l)=>new THREE.CapsuleGeometry(r,l,6,20);
const box=(a,b,c)=>new THREE.BoxGeometry(a,b,c);
const cyl=(rt,rb,h,s)=>new THREE.CylinderGeometry(rt,rb,h,s||26);

// ---------- lights ----------
scene.add(new THREE.HemisphereLight(0xffe8cc, 0x54402e, 0.95));
const sun = new THREE.DirectionalLight(0xffc98a, 2.6);
sun.position.set(-4.5, 5.2, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left=-5; sun.shadow.camera.right=5; sun.shadow.camera.top=6; sun.shadow.camera.bottom=-2;
sun.shadow.camera.near=0.5; sun.shadow.camera.far=20; sun.shadow.bias=-0.0002; sun.shadow.normalBias=0.035; sun.shadow.radius=4;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xbcd4ff, 0.55);
fill.position.set(4,3,5); scene.add(fill);
const lampLight = new THREE.PointLight(0xffb45e, 14, 9, 1.8);
lampLight.position.set(0.6,3.55,0.6); scene.add(lampLight);

// ---------- set: coffee shop golden hour ----------
const setG = new THREE.Group(); scene.add(setG);
// floor planks
for(let i=0;i<9;i++){
  const p = M(box(9,0.12,0.92), i%2?0x9a6a42:0xa9764b, 0,-0.06,-3.4+i*0.94);
  p.castShadow=false; setG.add(p);
}
// rug
const rug = M(cyl(1.75,1.75,0.035,40), 0x8e4a3a, 0,0.02,0.55); rug.castShadow=false; setG.add(rug);
const rug2 = M(cyl(1.42,1.42,0.04,40), 0xc98a5a, 0,0.025,0.55); rug2.castShadow=false; setG.add(rug2);
// back wall + wainscot
const wall = M(box(9,6.4,0.2), 0xe8d3ae, 0,3.2,-3.1); wall.castShadow=false; setG.add(wall);
const wains = M(box(9,1.25,0.1), 0x7d9b76, 0,0.62,-2.96); wains.castShadow=false; setG.add(wains);
const trim = M(box(9,0.09,0.14), 0x5d4630, 0,1.29,-2.94); setG.add(trim);
// window left, warm panes, uniform frame bars
(function(){
  const g=new THREE.Group(); g.position.set(-2.15,3.05,-2.95);
  const pane=new THREE.Mesh(box(1.9,2.7,0.06), new THREE.MeshBasicMaterial({color:0xffd9a0}));
  g.add(pane);
  const fc=0x4c3826, t=0.13;
  [[0,1.42,2.16,t],[0,-1.42,2.16,t],[-1.02,0,t,2.97],[1.02,0,t,2.97],[0,0,t,2.7],[0,0.45,1.9,t]].forEach(a=>{
    g.add(M(box(a[2],a[3],0.14),fc,a[0],a[1],0.05));
  });
  g.add(M(box(2.35,0.14,0.3),fc,0,-1.56,0.12));
  setG.add(g);
})();
// sign with canvas texture
(function(){
  const cv=document.createElement('canvas'); cv.width=1024; cv.height=256;
  const x=cv.getContext('2d');
  x.fillStyle='#3d5a44'; x.fillRect(0,0,1024,256);
  x.strokeStyle='#e8d3ae'; x.lineWidth=10; x.strokeRect(18,18,988,220);
  x.fillStyle='#ffe9c4'; x.font='bold 92px Georgia,serif'; x.textAlign='center'; x.textBaseline='middle';
  x.fillText('MAPLE & MOON',512,132);
  const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace;
  const backing=M(box(2.85,0.78,0.09),0x2c2016,0.85,4.62,-2.93); setG.add(backing);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.7,0.675), new THREE.MeshBasicMaterial({map:tex}));
  sign.position.set(0.85,4.62,-2.87); setG.add(sign);
})();
// shelves with cups/jars right back
[3.55,2.85].forEach((y,si)=>{
  setG.add(M(box(2.5,0.09,0.42),0x6e4c30,1.95,y,-2.78));
  for(let i=0;i<5;i++){
    const cx=0.95+i*0.5;
    if((i+si)%2===0){ setG.add(M(cyl(0.13,0.11,0.3),[0xc65b4a,0x4a7d8c,0xe0a83c,0x7d9b76,0xd97b8c][i],cx,y+0.2,-2.78,1.05)); }
    else { setG.add(M(cyl(0.15,0.15,0.42),0xd9c9a8,cx,y+0.26,-2.78,1.04)); setG.add(M(cyl(0.16,0.16,0.07),0x6e4c30,cx,y+0.5,-2.78)); }
  }
});
// counter right
(function(){
  const g=new THREE.Group(); g.position.set(2.55,0,-1.55); g.rotation.y=-0.16;
  g.add(M(box(2.3,1.12,0.85),0x5d7d63,0,0.56,0,1.015));
  g.add(M(box(2.45,0.1,0.98),0x8a5f3c,0,1.17,0,1.015));
  // pastry case
  const glass=new THREE.Mesh(box(1.15,0.5,0.6), new THREE.MeshToonMaterial({color:0xbfe0e8,transparent:true,opacity:0.35,gradientMap:grad}));
  glass.position.set(-0.4,1.48,0.05); g.add(glass);
  g.add(M(box(1.2,0.06,0.65),0x4c3826,-0.4,1.74,0.05));
  for(let i=0;i<3;i++){ const cr=M(sph(0.13),0xe0a83c,-0.78+i*0.38,1.32,0.05,1.06); cr.scale.y=0.62; g.add(cr); }
  // espresso machine
  g.add(M(box(0.62,0.55,0.55),0x9aa4ac,0.72,1.5,-0.05,1.03));
  g.add(M(cyl(0.07,0.07,0.22),0x4c3826,0.72,1.32,0.28));
  setG.add(g);
})();
// pendant lamps + string lights
[[-1.7,0.2],[-0.15,1.15],[2.3,-0.5]].forEach(p=>{
  const g=new THREE.Group(); g.position.set(p[0],0,p[1]);
  g.add(M(cyl(0.025,0.025,1.5),0x2c2016,0,4.85,0));
  const shade=M(cyl(0.1,0.34,0.34,26),0xc65b4a,0,4.0,0,1.04); g.add(shade);
  const bulb=new THREE.Mesh(sph(0.11), new THREE.MeshBasicMaterial({color:0xffe2a8}));
  bulb.position.set(0,3.82,0); g.add(bulb);
  setG.add(g);
});
for(let i=0;i<11;i++){
  const x=-2.9+i*0.58, y=5.15-Math.sin(i/10*Math.PI)*0.32;
  const b=new THREE.Mesh(sph(0.055), new THREE.MeshBasicMaterial({color:i%2?0xffd9a0:0xffb45e}));
  b.position.set(x,y,-2.6); setG.add(b);
}
// table + chairs (open legs)
function makeTable(x,z){
  const g=new THREE.Group(); g.position.set(x,0,z);
  const top=M(cyl(0.78,0.78,0.09,36),0x8a5f3c,0,1.24,0,1.02); g.add(top);
  const edge=M(cyl(0.8,0.8,0.045,36),0x4c3826,0,1.19,0); g.add(edge);
  [[-0.58,-0.42],[0.58,-0.42],[-0.58,0.42],[0.58,0.42]].forEach(p=>{
    g.add(M(cyl(0.05,0.045,1.2),0x4c3826,p[0],0.6,p[1],1.06));
  });
  // cups
  [[-0.34,0.12,0xc65b4a],[0.36,0.1,0x4a7d8c]].forEach(c=>{
    g.add(M(cyl(0.11,0.085,0.16),c[2],c[0],1.37,c[1],1.06));
    g.add(M(cyl(0.17,0.17,0.025,26),0xf2e6cf,c[0],1.3,c[1]));
  });
  setG.add(g); return g;
}
function makeChair(x,z,ry){
  const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry;
  g.add(M(box(0.72,0.09,0.66),0x7d9b76,0,0.78,0,1.03));
  [[-0.3,-0.26],[0.3,-0.26],[-0.3,0.26],[0.3,0.26]].forEach(p=>{
    g.add(M(cyl(0.045,0.04,0.78),0x4c3826,p[0],0.39,p[1],1.06));
  });
  g.add(M(box(0.72,0.62,0.08),0x7d9b76,0,1.32,-0.3,1.03));
  g.add(M(box(0.6,0.1,0.05),0x5d7d63,0,1.32,-0.25));
  setG.add(g); return g;
}
makeTable(0,0.78);
makeChair(-0.62,-0.42,0.22);
makeChair(0.62,-0.42,-0.22);
// foreground plant left + stool right
(function(){
  const g=new THREE.Group(); g.position.set(-2.35,0,1.55);
  g.add(M(cyl(0.34,0.26,0.55),0xc65b4a,0,0.28,0,1.04));
  for(let i=0;i<7;i++){
    const a=i/7*Math.PI*2;
    const leaf=M(cap(0.09,0.55), i%2?0x4e7d4a:0x63955c, Math.cos(a)*0.2,0.95,Math.sin(a)*0.2,1.05);
    leaf.rotation.set(Math.sin(a)*0.55,0,Math.cos(a)*0.55); g.add(leaf);
  }
  setG.add(g);
  const st=new THREE.Group(); st.position.set(2.3,0,1.35);
  st.add(M(cyl(0.42,0.42,0.1,30),0xe0a83c,0,0.92,0,1.03));
  [[-0.28,-0.28],[0.28,-0.28],[-0.28,0.28],[0.28,0.28]].forEach(p=>st.add(M(cyl(0.045,0.04,0.92),0x4c3826,p[0],0.46,p[1],1.06)));
  setG.add(st);
})();

// ---------- character builder ----------
function makeCharacter(cfg){
  const root=new THREE.Group();          // at floor, facing +z
  const body=new THREE.Group(); root.add(body);   // bob / lean
  const skin=cfg.skin;
  // torso: soft chubby capsule, waist taper via scale
  const torso=M(cap(0.44,0.52),cfg.top,0,1.62,0,1.035);
  torso.scale.set(1.02,1,0.82); body.add(torso);
  const hips=M(sph(0.42),cfg.bottom,0,1.2,0,1.04); hips.scale.set(1.0,0.72,0.8); body.add(hips);
  if(cfg.shirt){
    const sh=M(box(0.26,0.62,0.1),cfg.shirt,0,1.72,0.33); sh.rotation.x=0.1; body.add(sh);
    const tie=M(box(0.09,0.52,0.05),cfg.tie,0,1.66,0.4); tie.rotation.x=0.1; body.add(tie);
    [-1,1].forEach(s=>{ const lap=M(box(0.2,0.6,0.06),cfg.top,s*0.26,1.74,0.35); lap.rotation.z=s*0.35; lap.rotation.x=0.1; body.add(lap); });
  }
  if(cfg.buttons){ for(let i=0;i<3;i++) body.add(M(sph(0.034),0xfff6e0,0,1.78-i*0.24,0.39)); }
  let skirtStand=null, skirtSit=null;
  if(cfg.skirt){
    skirtStand=new THREE.Group(); body.add(skirtStand);
    const sk=M(cyl(0.4,0.66,0.72,30),cfg.skirt,0,1.02,0,1.03); sk.scale.z=0.85; skirtStand.add(sk);
    const hem=M(cyl(0.67,0.68,0.07,30),cfg.skirtHem||cfg.skirt,0,0.68,0); hem.scale.z=0.85; skirtStand.add(hem);
    // Seated drape (v2 fix): pose-specific lofted skirt. Front panel lies OVER the
    // horizontal thighs and falls in front of the knees; sides hang beside the chair
    // seat (outside its width); back panel drops BEHIND the seat edge, below the
    // backrest, so she never sits on the skirt. Body-local coords (sit offset -0.42).
    skirtSit=new THREE.Group(); skirtSit.visible=false; body.add(skirtSit);
    const rings=[ // rx, frontZ, frontY, sideY, backZ, backY
      [0.40, 0.34,1.40, 1.38, -0.32,1.39],
      [0.48, 0.52,1.42, 1.24, -0.40,1.26],
      [0.54, 0.70,1.30, 1.02, -0.44,1.08],
      [0.56, 0.74,0.98, 0.80, -0.45,0.94],
      [0.57, 0.75,0.92, 0.74, -0.46,0.88],
    ];
    const SEG=48, pos=[], idx=[];
    rings.forEach((r,ri)=>{
      const [rx,fz,fy,sy,bz,by]=r, cz=(fz+bz)/2, rz=(fz-bz)/2;
      for(let i=0;i<=SEG;i++){
        const a=i/SEG*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a);
        const pleat=1+0.018*Math.sin(a*9)*(ri/(rings.length-1));
        const y=sy+(ca>0?(fy-sy)*Math.pow(ca,0.8):(by-sy)*Math.pow(-ca,0.8));
        pos.push(rx*sa*pleat, y-1.2, (cz+rz*ca)*pleat);
      }
    });
    for(let ri=0;ri<rings.length-1;ri++) for(let i=0;i<SEG;i++){
      const a=ri*(SEG+1)+i, b=a+SEG+1;
      idx.push(a,b,a+1, b,b+1,a+1);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const sitMat=mat(cfg.skirt); sitMat.side=THREE.DoubleSide;
    const sitMesh=new THREE.Mesh(geo,sitMat);
    sitMesh.position.y=1.2; sitMesh.castShadow=true; sitMesh.receiveShadow=true;
    addOutline(sitMesh,1.03);
    skirtSit.add(sitMesh);
    // hem band: darker strip lofted over the last two rings, slightly proud
    const hemMat=mat(cfg.skirtHem||cfg.skirt); hemMat.side=THREE.DoubleSide;
    const hpos=[], hidx=[];
    rings.slice(3).forEach((r,ri)=>{
      const [rx,fz,fy,sy,bz,by]=r, cz=(fz+bz)/2, rz=(fz-bz)/2;
      for(let i=0;i<=SEG;i++){
        const a=i/SEG*Math.PI*2, ca=Math.cos(a), sa=Math.sin(a);
        const pleat=1+0.018*Math.sin(a*9);
        const y=sy+(ca>0?(fy-sy)*Math.pow(ca,0.8):(by-sy)*Math.pow(-ca,0.8));
        hpos.push(rx*1.015*sa*pleat, y-1.2-0.012, (cz+rz*ca)*1.015*pleat);
      }
    });
    for(let i=0;i<SEG;i++){ const a=i,b=a+SEG+1; hidx.push(a,b,a+1,b,b+1,a+1); }
    const hgeo=new THREE.BufferGeometry();
    hgeo.setAttribute('position',new THREE.Float32BufferAttribute(hpos,3));
    hgeo.setIndex(hidx); hgeo.computeVertexNormals();
    const hemMesh=new THREE.Mesh(hgeo,hemMat);
    hemMesh.position.y=1.2; hemMesh.castShadow=true; hemMesh.receiveShadow=true;
    skirtSit.add(hemMesh);
  }
  // head group
  const headG=new THREE.Group(); headG.position.set(0,2.18,0); body.add(headG);
  const neck=M(cyl(0.15,0.17,0.24),skin,0,-0.02,0,1.05); headG.add(neck);
  const head=M(sph(0.53),skin,0,0.42,0,1.032); head.scale.set(0.96,1.0,0.92); headG.add(head);
  // ears
  [-1,1].forEach(s=>{ const e=M(sph(0.11),skin,s*0.5,0.4,0,1.06); e.scale.set(0.55,1,0.8); headG.add(e); });
  // face: dot eyes, brows, nose, smile (no blush)
  [-1,1].forEach(s=>{
    const eye=new THREE.Mesh(sph(0.055), new THREE.MeshBasicMaterial({color:0x241a12}));
    eye.position.set(s*0.19,0.46,0.53); eye.scale.z=0.5; headG.add(eye);
    const glint=new THREE.Mesh(sph(0.018), new THREE.MeshBasicMaterial({color:0xffffff}));
    glint.position.set(s*0.19+0.02,0.49,0.565); headG.add(glint);
    const brow=M(box(0.15,0.035,0.03),cfg.hair,s*0.19,0.62,0.52); brow.rotation.z=-s*0.12; headG.add(brow);
  });
  const nose=M(sph(0.05),cfg.nose||0xe8a87c,0,0.34,0.55); nose.scale.set(0.8,1.1,0.7); headG.add(nose);
  const smile=new THREE.Mesh(new THREE.TorusGeometry(0.13,0.018,10,24,Math.PI*0.85),
    new THREE.MeshBasicMaterial({color:0x8a4a3a}));
  smile.position.set(0,0.3,0.482); smile.scale.set(1,1,0.28); smile.rotation.z=Math.PI+Math.PI*0.075; smile.rotation.x=-0.2; headG.add(smile);
  // hair
  const hairG=new THREE.Group(); headG.add(hairG);
  const capTop=M(sph(0.56),cfg.hair,0,0.52,-0.05,1.03); capTop.scale.set(0.99,0.92,0.96); hairG.add(capTop);
  // face opening illusion: skin disc slightly forward lower (keeps clean hairline)
  const facePlate=M(sph(0.505),skin,0,0.34,0.09); facePlate.scale.set(0.88,0.92,0.86); hairG.add(facePlate);
  // re-add face features in front of plate
  headG.children.slice().forEach(()=>{});
  if(cfg.hairStyle==='long'){
    [-1,1].forEach(s=>{
      const lock=M(cap(0.17,0.62),cfg.hair,s*0.5,0.02,-0.08,1.04); lock.scale.z=0.8; hairG.add(lock);
    });
    const back=M(cap(0.42,0.55),cfg.hair,0,0.05,-0.34,1.03); back.scale.set(1.05,1,0.55); hairG.add(back);
    const fringe=M(sph(0.5),cfg.hair,0.1,0.72,0.22,1.03); fringe.scale.set(0.95,0.5,0.8); fringe.rotation.z=-0.18; hairG.add(fringe);
  } else {
    const swoop=M(sph(0.5),cfg.hair,0.14,0.74,0.2,1.03); swoop.scale.set(0.98,0.48,0.82); swoop.rotation.z=-0.22; hairG.add(swoop);
    [-1,1].forEach(s=>{ const side=M(cap(0.13,0.22),cfg.hair,s*0.5,0.42,-0.04,1.05); hairG.add(side); });
  }
  // arms: shoulder pivot -> upper (sleeve) -> elbow -> forearm (sleeve+cuff) -> hand
  function makeArm(side){
    const sh=new THREE.Group(); sh.position.set(side*0.44,1.94,0); body.add(sh);
    const pad=M(sph(0.2),cfg.sleeve,side*0.05,0.02,0,1.05); sh.add(pad);
    const upper=M(cap(0.155,0.3),cfg.sleeve,side*0.07,-0.26,0,1.045); upper.rotation.z=side*0.1; sh.add(upper);
    const el=new THREE.Group(); el.position.set(side*0.11,-0.5,0); sh.add(el);
    const fore=M(cap(0.13,0.26),cfg.sleeve,0,-0.2,0,1.045); el.add(fore);
    const cuff=M(cyl(0.145,0.15,0.13),0xfff6e0,0,-0.4,0,1.05); el.add(cuff);
    const hand=new THREE.Group(); hand.position.set(0,-0.55,0); el.add(hand);
    const palm=M(sph(0.14),skin,0,-0.05,0,1.05); palm.scale.set(0.9,1.15,0.62); hand.add(palm);
    const thumb=M(cap(0.04,0.09),skin,-side*0.12,-0.04,0.05,1.06); thumb.rotation.z=side*0.7; hand.add(thumb);
    for(let i=0;i<3;i++){
      const f=M(cap(0.035,0.1),skin,(i-1)*0.075,-0.22,0.01,1.06); hand.add(f);
    }
    return {sh,el,hand,side};
  }
  const armL=makeArm(-1), armR=makeArm(1);
  // legs: hip pivot -> thigh -> knee -> shin -> shoe
  function makeLeg(side){
    const hip=new THREE.Group(); hip.position.set(side*0.2,1.22,0); body.add(hip);
    const thighCol = cfg.skirt ? skin : cfg.bottom;
    const thigh=M(cap(0.185,0.34),thighCol,0,-0.28,0,1.045); hip.add(thigh);
    const knee=new THREE.Group(); knee.position.set(0,-0.56,0); hip.add(knee);
    const shinCol = cfg.skirt ? skin : cfg.bottom;
    const shin=M(cap(0.15,0.32),shinCol,0,-0.27,0,1.045); knee.add(shin);
    if(!cfg.skirt){ const cuff=M(cyl(0.165,0.17,0.1),cfg.bottom,0,-0.5,0,1.05); knee.add(cuff); }
    const shoeG=new THREE.Group(); shoeG.position.set(0,-0.58,0.02); knee.add(shoeG);
    if(cfg.boot){
      const shaft=M(cyl(0.145,0.155,0.24),cfg.shoes,0,0.07,0,1.05); shoeG.add(shaft);
    }
    const shoe=M(sph(0.17),cfg.shoes,0,-0.05,0.09,1.04); shoe.scale.set(0.92,0.55,1.55); shoeG.add(shoe);
    const sole=M(box(0.27,0.045,0.48),0x2c2016,0,-0.125,0.09); shoeG.add(sole);
    return {hip,knee,shoeG,side};
  }
  const legL=makeLeg(-1), legR=makeLeg(1);
  scene.add(root);
  return {root,body,headG,armL,armR,legL,legR,cfg,skirtStand,skirtSit};
}

const emma = makeCharacter({
  skin:0xffd9b8, nose:0xe8a87c, hair:0x6e3b22, hairStyle:'long',
  top:0xd97b8c, sleeve:0xc9687c, bottom:0xd97b8c, skirt:0x4a7d8c, skirtHem:0x3d6a78,
  shoes:0x5d3a26, boot:true, buttons:true
});
const michael = makeCharacter({
  skin:0xf2c49b, nose:0xdd9a6e, hair:0x2e2118, hairStyle:'short',
  top:0x33455e, sleeve:0x2c3d54, bottom:0x3a4c66, shirt:0xf6f1e4, tie:0xc65b4a,
  shoes:0x2c2016, boot:false
});

// ---------- pose helpers ----------
const clamp01=v=>Math.max(0,Math.min(1,v));
const smooth=v=>{v=clamp01(v);return v*v*(3-2*v);};
const easeIO=v=>smooth(v);
const lerp=(a,b,t)=>a+(b-a)*t;
function resetPose(c){
  if(c.skirtStand){ c.skirtStand.visible=true; c.skirtSit.visible=false; }
  c.body.position.y=0; c.body.rotation.set(0,0,0);
  c.headG.rotation.set(0,0,0);
  [c.armL,c.armR].forEach(a=>{ a.sh.rotation.set(0,0,a.side*0.14); a.el.rotation.set(-0.18,0,0); a.hand.rotation.set(0,0,0); });
  [c.legL,c.legR].forEach(l=>{ l.hip.rotation.set(0,0,l.side*0.03); l.knee.rotation.set(0,0,0); l.shoeG.rotation.set(0,0,0); });
}
function idle(c,t,ph){
  c.body.position.y += Math.sin(t*2.1+ph)*0.015;
  c.armL.sh.rotation.x += Math.sin(t*2.1+ph)*0.05;
  c.armR.sh.rotation.x -= Math.sin(t*2.1+ph)*0.05;
  c.headG.rotation.z += Math.sin(t*1.4+ph)*0.03;
}
function wave(c,t,arm){
  const a=arm||c.armR;
  a.sh.rotation.z = a.side*2.55;
  a.sh.rotation.x = -0.15;
  a.el.rotation.z = Math.sin(t*7)*0.45*a.side;
  a.el.rotation.x = -0.1;
}
function walkPose(c,phase,amp){
  const A=amp||0.42;
  const sL=Math.sin(phase), sR=Math.sin(phase+Math.PI);
  c.legL.hip.rotation.x = -A*sL;
  c.legR.hip.rotation.x = -A*sR;
  // knee bends while leg swings forward (passing), straight at plant
  c.legL.knee.rotation.x = 0.65*Math.max(0,-Math.cos(phase))*Math.min(1,Math.abs(sL)+0.35);
  c.legR.knee.rotation.x = 0.65*Math.max(0,Math.cos(phase))*Math.min(1,Math.abs(sR)+0.35);
  c.legL.shoeG.rotation.x = -(c.legL.hip.rotation.x+c.legL.knee.rotation.x)*0.72;
  c.legR.shoeG.rotation.x = -(c.legR.hip.rotation.x+c.legR.knee.rotation.x)*0.72;
  c.armL.sh.rotation.x = 0.5*sL;   // opposite arm swing
  c.armR.sh.rotation.x = 0.5*sR;
  c.armL.el.rotation.x = -0.35-0.2*Math.max(0,sL);
  c.armR.el.rotation.x = -0.35-0.2*Math.max(0,sR);
  c.body.position.y += Math.abs(Math.cos(phase))*0.055;
  c.body.rotation.z = Math.sin(phase)*0.035;
  c.body.rotation.x = 0.05;
}
function sitPose(c,t,gesture){
  if(c.skirtStand){ c.skirtStand.visible=false; c.skirtSit.visible=true; }
  c.body.position.y = -0.42;
  [c.legL,c.legR].forEach(l=>{
    l.hip.rotation.x = -1.42;          // thigh forward horizontal
    l.knee.rotation.x = 1.38;          // shin down
    l.shoeG.rotation.x = 0.04;
  });
  c.armL.sh.rotation.x=-0.55; c.armL.el.rotation.x=-0.75;
  c.armR.sh.rotation.x=-0.55; c.armR.el.rotation.x=-0.75;
  if(gesture){
    c.armR.sh.rotation.x=-0.95+Math.sin(t*2.6)*0.14;
    c.armR.el.rotation.x=-0.5+Math.cos(t*2.6)*0.3;
    c.headG.rotation.y=Math.sin(t*1.3)*0.16;
  }
}

// ---------- timeline ----------
const SHOTS=[
  {id:'hook',  t0:0,      t1:5.245},
  {id:'walk',  t0:5.245,  t1:10.625},
  {id:'orbit', t0:10.625, t1:16.111},
  {id:'sit',   t0:16.111, t1:20.594},
  {id:'closer',t0:20.594, t1:26.395},
];
function setCam(x,y,z,lx,ly,lz){ camera.position.set(x,y,z); camera.lookAt(lx,ly,lz); }

function poseAt(t){
  resetPose(emma); resetPose(michael);
  const shot=SHOTS.find(s=>t>=s.t0&&t<s.t1)||SHOTS[SHOTS.length-1];
  const lt=t-shot.t0, dur=shot.t1-shot.t0, u=lt/dur;
  if(shot.id==='hook'){
    emma.root.position.set(-0.72,0,1.55); emma.root.rotation.y=0.14;
    michael.root.position.set(0.74,0,1.5); michael.root.rotation.y=-0.14;
    idle(emma,t,0); idle(michael,t,2);
    const w=smooth((lt-0.5)/0.6)*(1-smooth((lt-dur+0.7)/0.6));
    if(w>0){ wave(emma,t); emma.armR.sh.rotation.z*=w; wave(michael,t,michael.armL); michael.armL.sh.rotation.z*=w; }
    emma.headG.rotation.y=0.12; michael.headG.rotation.y=-0.12;
    setCam(0,2.6,10.3, 0,1.55,0.6);
  }
  else if(shot.id==='walk'){
    // Emma left->right front lane, Michael right->left back lane; ground-locked speed
    const A=0.42, legLen=1.14, stepLen=2*legLen*Math.sin(A);
    const dist=3.55, walkT=dur-0.9, speed=dist/walkT;
    const freq=speed/(2*stepLen);           // steps per second /2 = cycles
    const wt=Math.max(0,Math.min(walkT,lt-0.45));
    const ph=2*Math.PI*freq*wt;
    const ex=lerp(-1.78,1.78,wt/walkT);
    const mx=lerp(1.78,-1.78,wt/walkT);
    const ramp=smooth(lt/0.45)*(1-smooth((lt-dur+0.45)/0.45));
    emma.root.position.set(ex,0,1.85); emma.root.rotation.y=Math.PI/2-0.1;
    michael.root.position.set(mx,0,-1.25); michael.root.rotation.y=-Math.PI/2+0.1;
    walkPose(emma,ph,A*ramp); walkPose(michael,ph+0.6,A*ramp);
    emma.headG.rotation.y=-0.25; michael.headG.rotation.y=0.25;
    setCam(0,2.65,10.9, 0,1.5,0.2);
  }
  else if(shot.id==='orbit'){
    emma.root.position.set(-0.68,0,0.35); emma.root.rotation.y=0.1;
    michael.root.position.set(0.7,0,0.3); michael.root.rotation.y=-0.1;
    idle(emma,t,1); idle(michael,t,3);
    // Michael points at camera-side, Emma turns head following orbit
    michael.armR.sh.rotation.x=-1.35; michael.armR.el.rotation.x=-0.12;
    michael.headG.rotation.y=-0.2;
    const ang=lerp(-0.62,0.62,easeIO(u));    // one slow motivated orbit (labelled test move)
    const R=9.7;
    emma.headG.rotation.y=ang*0.55;
    wave(emma,t); emma.armR.sh.rotation.z*=0.92;
    setCam(Math.sin(ang)*R,2.5,Math.cos(ang)*R, 0,1.6,0.25);
  }
  else if(shot.id==='sit'){
    emma.root.position.set(-0.62,0,-0.42); emma.root.rotation.y=0.22;
    michael.root.position.set(0.62,0,-0.42); michael.root.rotation.y=-0.22;
    sitPose(emma,t,true); sitPose(michael,t,false);
    michael.headG.rotation.y=-0.3+Math.sin(t*1.1)*0.06;
    michael.headG.rotation.x=0.1+Math.max(0,Math.sin(t*2.2))*0.07; // nod
    setCam(0,2.35,8.6, 0,1.35,0.2);
  }
  else { // closer
    emma.root.position.set(-0.7,0,1.55); emma.root.rotation.y=0.12;
    michael.root.position.set(0.72,0,1.5); michael.root.rotation.y=-0.12;
    idle(emma,t,0.5); idle(michael,t,2.5);
    const w=smooth(lt/0.6);
    wave(emma,t); emma.armR.sh.rotation.z*=w;
    wave(michael,t,michael.armL); michael.armL.sh.rotation.z*=w;
    emma.body.position.y+=Math.abs(Math.sin(t*3.2))*0.03*w;
    setCam(0,2.6,10.1, 0,1.55,0.6);
  }
}

window.renderFrame=function(x){
  const t=(x>40)?x/30:x; // repo renderer passes frame number, local tools pass seconds
  poseAt(t);
  renderer.render(scene,camera);
  return true;
};
// still-sheet mode: single character on plain backdrop
window.sheetShot=function(who,ry,pose){
  setG.visible=false;
  scene.background=new THREE.Color(0xf3e7d3);
  emma.root.visible=(who==='emma'); michael.root.visible=(who==='michael');
  const c=who==='emma'?emma:michael;
  resetPose(c);
  c.root.position.set(0,0,0); c.root.rotation.y=ry;
  if(pose==='wave') wave(c,1.2);
  if(pose==='walk') walkPose(c,0.9,0.42);
  if(pose==='sit') sitPose(c,1,true);
  idle(c,0.4,0);
  setCam(0,1.85,5.4,0,1.5,0);
  renderer.render(scene,camera);
  return true;
};
window.restoreScene=function(){
  setG.visible=true; scene.background=new THREE.Color(0x2a1e16);
  emma.root.visible=true; michael.root.visible=true; return true;
};
window.ready=true;
