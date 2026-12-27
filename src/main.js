import * as THREE from 'three';
import './style.css';

const $ = (id) => document.getElementById(id);
const game = $('game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x071321);
scene.fog = new THREE.Fog(0x071321, 18, 62);

const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.1, 120);
camera.position.set(0, 2.3, 9);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
game.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0x9bdcff, 0x172033, 1.7));
const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(-5, 12, 8); keyLight.castShadow = true; scene.add(keyLight);
const cyanLight = new THREE.PointLight(0x16bfff, 24, 28); cyanLight.position.set(0, 5, -8); scene.add(cyanLight);

const arena = new THREE.Group(); scene.add(arena);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshStandardMaterial({color:0x0b1a2a, roughness:.86, metalness:.18}));
floor.rotation.x = -Math.PI/2; floor.position.y = -1.2; floor.receiveShadow = true; arena.add(floor);
const grid = new THREE.GridHelper(100, 50, 0x176087, 0x12334b); grid.position.y = -1.18; arena.add(grid);
const wallMat = new THREE.MeshStandardMaterial({color:0x10283b, metalness:.55, roughness:.55});
for(let i=0;i<16;i++){
  const a=i*Math.PI/8, r=25;
  const pillar=new THREE.Mesh(new THREE.BoxGeometry(1.1,8,1.1),wallMat);
  pillar.position.set(Math.cos(a)*r,2.8,Math.sin(a)*r); pillar.castShadow=true; arena.add(pillar);
  const lamp=new THREE.PointLight(0x12bfff,3,8); lamp.position.set(pillar.position.x,5.5,pillar.position.z); arena.add(lamp);
}
const ring = new THREE.Mesh(new THREE.TorusGeometry(24.5,.08,8,120),new THREE.MeshBasicMaterial({color:0x16bfff}));
ring.rotation.x=Math.PI/2; ring.position.y=-1.05; arena.add(ring);

const drones=[], drops=[], effects=[];
const raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2();
let running=false, health=100, energy=100, score=0, wave=1, medkits=2, spawnClock=0, dropClock=13, last=0, boostUntil=0;
let yaw=0, pitch=-.06, dragging=false, lastX=0, lastY=0, selected=null;

function material(color,metalness=.55,roughness=.35,emissive=0x000000){
 return new THREE.MeshStandardMaterial({color,metalness,roughness,emissive,emissiveIntensity:.65});
}
function makeDrone(){
 const g=new THREE.Group();
 const shell=new THREE.Mesh(new THREE.SphereGeometry(.48,20,14),material(0x314e68,.8,.25,0x06243b));
 shell.scale.set(1.35,.62,1); shell.castShadow=true; g.add(shell);
 const core=new THREE.Mesh(new THREE.SphereGeometry(.2,16,12),new THREE.MeshStandardMaterial({color:0x8af4ff,emissive:0x16bfff,emissiveIntensity:2}));
 core.position.z=-.12; g.add(core);
 const eye=new THREE.Mesh(new THREE.SphereGeometry(.095,12,10),new THREE.MeshBasicMaterial({color:0xff5e78}));
 eye.position.set(0,.04,-.47); g.add(eye);
 const rotors=[];
 for(const x of [-.65,.65]) for(const z of [-.35,.35]){
   const arm=new THREE.Mesh(new THREE.CylinderGeometry(.035,.05,.72,8),material(0x8aa9bd));
   arm.rotation.z=Math.PI/2; arm.position.set(x*.58,.08,z*.75); g.add(arm);
   const rotor=new THREE.Group(); rotor.position.set(x,.15,z*.95);
   const hub=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.1,12),material(0x9ab6c8)); rotor.add(hub);
   for(let j=0;j<3;j++){const blade=new THREE.Mesh(new THREE.BoxGeometry(.62,.025,.09),material(0x54cfff));blade.rotation.y=j*Math.PI/3;rotor.add(blade);}
   g.add(rotor); rotors.push(rotor);
 }
 const halo=new THREE.Mesh(new THREE.TorusGeometry(.7,.025,6,32),new THREE.MeshBasicMaterial({color:0x24d8ff,transparent:true,opacity:.8}));
 halo.rotation.x=Math.PI/2; halo.position.y=-.22; g.add(halo);
 const hit=new THREE.Mesh(new THREE.SphereGeometry(.9,12,10),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));
 g.add(hit);
 g.userData={rotors,hit,hp:2,phase:Math.random()*6.28,speed:1.2+Math.random()*.6,baseY:1.2+Math.random()*3};
 return g;
}
function spawnDrone(){
 if(drones.length>=9)return;
 const d=makeDrone(), angle=Math.random()*Math.PI*2, radius=9+Math.random()*7;
 d.position.set(Math.cos(angle)*radius,d.userData.baseY, -7-Math.random()*9);
 d.userData.origin=d.position.clone(); scene.add(d); drones.push(d);
}
function makeDrop(){
 const g=new THREE.Group();
 const box=new THREE.Mesh(new THREE.BoxGeometry(.75,.65,.75),material(0x1a9d91,.6,.3,0x063d38)); box.castShadow=true;g.add(box);
 const lid=new THREE.Mesh(new THREE.BoxGeometry(.82,.12,.82),material(0x5cf0cf,.4,.3,0x0c6b5a));lid.position.y=.38;g.add(lid);
 const beam=new THREE.Mesh(new THREE.CylinderGeometry(.06,.35,3,16,1,true),new THREE.MeshBasicMaterial({color:0x3effc6,transparent:true,opacity:.13,side:THREE.DoubleSide}));beam.position.y=1.7;g.add(beam);
 const ring2=new THREE.Mesh(new THREE.TorusGeometry(.8,.035,6,32),new THREE.MeshBasicMaterial({color:0x48ffce}));ring2.rotation.x=Math.PI/2;ring2.position.y=-.35;g.add(ring2);
 g.position.set((Math.random()-.5)*12,-.75,-7-Math.random()*8);g.userData.phase=Math.random()*6;scene.add(g);drops.push(g);
}
function burst(pos,color=0x43dfff){
 const group=new THREE.Group();group.position.copy(pos);scene.add(group);
 for(let i=0;i<14;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.055,6,5),new THREE.MeshBasicMaterial({color,transparent:true}));m.userData.v=new THREE.Vector3((Math.random()-.5)*4,Math.random()*3,(Math.random()-.5)*4);group.add(m);}
 effects.push({group,life:.65,max:.65});
}
function pulseAt(drone){
 if(!running||energy<10)return;
 energy-=10; updateHud();
 const start=camera.position.clone(), end=drone.position.clone();
 const lineGeo=new THREE.BufferGeometry().setFromPoints([start,end]);
 const line=new THREE.Line(lineGeo,new THREE.LineBasicMaterial({color:0x76f4ff,transparent:true,opacity:1}));
 scene.add(line);effects.push({line,life:.14,max:.14});
 drone.userData.hp--;
 burst(drone.position,0x55eaff);
 if(drone.userData.hp<=0){
   score+=100; burst(drone.position,0x9bffda);
   scene.remove(drone);drones.splice(drones.indexOf(drone),1);
   $('message').textContent='DRONE TAGGED +100';
   setTimeout(()=>{if(running)$('message').textContent='DRAG TO LOOK · TAP A DRONE TO TAG'},850);
   if(score>0&&score%500===0)wave++;
   updateHud();
 }else $('message').textContent='TAG HIT · ONE MORE';
}
function updateHud(){
 $('healthFill').style.width=health+'%';$('healthText').textContent=Math.ceil(health);
 $('energyFill').style.width=energy+'%';$('energyText').textContent=Math.ceil(energy);
 $('score').textContent='SCORE '+String(score).padStart(4,'0');$('wave').textContent='WAVE '+wave;
 $('medCount').textContent=medkits+' LEFT';
}
function endGame(){
 running=false;$('finalStats').textContent=`SCORE ${score} · WAVE ${wave}`;$('endScreen').classList.remove('hidden');
}
function startGame(){
 for(const d of drones)scene.remove(d);drones.length=0;
 for(const d of drops)scene.remove(d);drops.length=0;
 health=100;energy=100;score=0;wave=1;medkits=2;spawnClock=0;dropClock=10;
 $('startScreen').classList.add('hidden');$('endScreen').classList.add('hidden');
 for(let i=0;i<4;i++)spawnDrone();
 updateHud();running=true;last=performance.now();
}
function onResize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));}
addEventListener('resize',onResize);
renderer.domElement.addEventListener('pointerdown',e=>{
 if(!running)return;
 dragging=true;lastX=e.clientX;lastY=e.clientY;
});
renderer.domElement.addEventListener('pointermove',e=>{
 if(!dragging||!running)return;
 const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;
 yaw-=dx*.004;pitch=Math.max(-.65,Math.min(.55,pitch-dy*.003));
});
addEventListener('pointerup',()=>{dragging=false;});
renderer.domElement.addEventListener('click',e=>{
 if(!running)return;
 const rect=renderer.domElement.getBoundingClientRect();
 pointer.x=((e.clientX-rect.left)/rect.width)*2-1;
 pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;
 raycaster.setFromCamera(pointer,camera);
 const hits=raycaster.intersectObjects(drones.map(d=>d.userData.hit),false);
 if(hits.length){const d=drones.find(x=>x.userData.hit===hits[0].object);if(d)pulseAt(d);}
});
$('startBtn').addEventListener('click',startGame);$('againBtn').addEventListener('click',startGame);
$('pulseBtn').addEventListener('click',()=>{
 if(!running||energy<10)return;
 raycaster.setFromCamera(new THREE.Vector2(0,0),camera);
 const hits=raycaster.intersectObjects(drones.map(d=>d.userData.hit),false);
 if(hits.length){const d=drones.find(x=>x.userData.hit===hits[0].object);if(d)pulseAt(d);}
 else {energy=Math.max(0,energy-3);updateHud();$('message').textContent='AIM AT A DRONE';}
});
$('boostBtn').addEventListener('click',()=>{if(running){boostUntil=performance.now()+1800;$('message').textContent='BOOST ACTIVE';}});
$('medBtn').addEventListener('click',()=>{if(running&&medkits>0&&health<100){medkits--;health=Math.min(100,health+35);updateHud();burst(camera.position,0x51ffc1);}});

function animate(now){
 requestAnimationFrame(animate);
 const dt=Math.min((now-last)/1000,.04);last=now;
 if(running){
   camera.rotation.order='YXZ';camera.rotation.y=yaw;camera.rotation.x=pitch;
   spawnClock+=dt;dropClock+=dt;
   const spawnEvery=Math.max(1.2,4.5-wave*.22);
   if(spawnClock>spawnEvery){spawnClock=0;spawnDrone();}
   if(dropClock>22){dropClock=0;makeDrop();}
   energy=Math.min(100,energy+dt*3.3);
   for(const d of [...drones]){
     const t=now*.001*d.userData.speed+d.userData.phase;
     d.position.x=d.userData.origin.x+Math.sin(t)*2.1;
     d.position.y=d.userData.baseY+Math.sin(t*1.7)*.55;
     d.position.z=d.userData.origin.z+Math.cos(t*.8)*1.6;
     d.rotation.z=Math.sin(t)*.12;d.rotation.y=Math.sin(t*.6)*.4;
     d.userData.rotors.forEach(r=>r.rotation.y+=dt*26);
     d.userData.hit.position.set(0,0,0);
     if(d.position.distanceTo(camera.position)<2.2){
       health=Math.max(0,health-dt*7);updateHud();
       if(health<=0)endGame();
     }
   }
   for(let i=drops.length-1;i>=0;i--){
     const d=drops[i];d.position.y=-.75+Math.sin(now*.002+d.userData.phase)*.18;d.rotation.y+=dt*.6;
     if(d.position.distanceTo(camera.position)<2.5){
       energy=Math.min(100,energy+35);health=Math.min(100,health+15);
       burst(d.position,0x52ffcb);scene.remove(d);drops.splice(i,1);updateHud();
       $('message').textContent='SUPPLY COLLECTED';
     }
   }
   if(now<boostUntil){camera.position.z-=dt*3.2;}
   for(let i=effects.length-1;i>=0;i--){
     const fx=effects[i];fx.life-=dt;
     if(fx.line){fx.line.material.opacity=Math.max(0,fx.life/fx.max);if(fx.life<=0){scene.remove(fx.line);fx.line.geometry.dispose();fx.line.material.dispose();effects.splice(i,1);}}
     else {for(const p of fx.group.children){p.position.addScaledVector(p.userData.v,dt);p.material.opacity=Math.max(0,fx.life/fx.max);}if(fx.life<=0){scene.remove(fx.group);effects.splice(i,1);}}
   }
 }
 renderer.render(scene,camera);
}
requestAnimationFrame(animate);
