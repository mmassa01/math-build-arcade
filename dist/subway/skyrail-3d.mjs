import {Motion,smooth,mix} from './motion.mjs?v=harbor-1';
import {harbor} from './harbor.mjs?v=pier2';
import {effects,bloom,flare} from './effects.mjs?v=harbor-1';
import * as T from '../store/vendor/three.module.min.js';
import {box,sphere,cylinder,material,labelTexture,createTrain,createRunner,poseRunner,batchStatic,worldZ,worldX,LANE_WIDTH,ROOF_HEIGHT} from './models.mjs?v=harbor-1';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mod=(x,n)=>((x%n)+n)%n;
export class SkyrailScene{
 constructor(canvas){
  this.canvas=canvas;this.motion=new Motion();this.cache=new Map();this.reduced=window.matchMedia('(prefers-reduced-motion: reduce)');this.gearId='';this.trainViews=new Map();this.coinViews=new Map();
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=.94;this.renderer.shadowMap.enabled=false;this.quality=1;this.slow=0;
  this.scene=new T.Scene();this.scene.background=new T.Color('#319ed1');this.scene.fog=new T.FogExp2('#9ccddd',.0062);this.camera=new T.PerspectiveCamera(57,1,.1,650);this.camera.position.set(0,6.4,-13.5);
  const fill=new T.HemisphereLight('#c2e9ff','#303944',1.45);this.fill=fill;this.scene.add(fill);
  this.sun=new T.DirectionalLight('#ffdfad',2.8);this.sun.position.set(-22,36,-13);this.sun.castShadow=false;Object.assign(this.sun.shadow.camera,{left:-22,right:22,top:38,bottom:-24,near:.5,far:110});this.sun.shadow.mapSize.set(1536,1536);this.sun.shadow.bias=-.0004;this.sun.shadow.normalBias=.035;this.sun.target.position.set(0,0,20);this.scene.add(this.sun,this.sun.target);
  const rim=new T.DirectionalLight('#b9efff',1.1);rim.position.set(15,10,25);this.rim=rim;this.scene.add(rim);
  this.environment();this.buildWorld();this.glow=bloom();this.port=harbor(this);this.fx=effects(this.scene,this.glow);this.loadCityArt();this.runner=createRunner();this.scene.add(this.runner);
  this.coingeo=new T.CylinderGeometry(.38,.38,.105,24);this.coingeo.rotateX(Math.PI/2);this.ringGeo=new T.TorusGeometry(.26,.025,6,24);this.starGeo=new T.OctahedronGeometry(.135,0);this.coinMat=new T.MeshStandardMaterial({color:'#ffb305',metalness:.32,roughness:.22,emissive:'#cd5a00',emissiveIntensity:.84});this.coinFace=new T.MeshBasicMaterial({color:0xfff5ae,toneMapped:false});
  this.resize();
  this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();document.getElementById('hint').textContent='Graphics paused. Reload to restart your run.';window.dispatchEvent(new Event('skyrail-context-lost'));});
  this.canvas.addEventListener('webglcontextrestored',()=>window.dispatchEvent(new Event('skyrail-context-restored')));
 }
 environment(){
  const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,'#327eb8');g.addColorStop(.48,'#a7d7e7');g.addColorStop(.53,'#edcda1');g.addColorStop(1,'#293842');x.fillStyle=g;x.fillRect(0,0,512,256);const sun=x.createRadialGradient(80,100,0,80,100,50);sun.addColorStop(0,'#fff5dd');sun.addColorStop(.2,'#fff5dd');sun.addColorStop(1,'#fff5dd00');x.fillStyle=sun;x.fillRect(0,0,512,256);const tex=new T.CanvasTexture(c);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace;const pm=new T.PMREMGenerator(this.renderer);this.scene.environment=pm.fromEquirectangular(tex).texture;this.scene.environmentIntensity=.45;tex.dispose();pm.dispose();
 }
 loadCityArt(){
  // Loading art never blocks the game. The procedural facade remains if a download fails.
  new T.TextureLoader().load(new URL('./art/harbor-facades-v1.webp',import.meta.url).href,atlas=>{
   atlas.colorSpace=T.SRGBColorSpace;atlas.wrapS=atlas.wrapT=T.RepeatWrapping;atlas.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());
   for(const v of this.city){const texture=atlas.clone();texture.repeat.set(1/3,v.floors/4);texture.offset.x=v.style/3;texture.needsUpdate=true;v.wall.material=new T.MeshStandardMaterial({map:texture,roughness:v.style===2?.42:.85,metalness:v.style===2?.2:0});}
   this.cityArtLoaded=true;
  },undefined,()=>{this.cityArtLoaded=false;});
 }
 facade(color){
  this.facades??=new Map();if(this.facades.has(color))return this.facades.get(color);const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,256,256);
  for(let row=0;row<3;row++){const y=row*84+15;x.fillStyle='#f6f3df';x.fillRect(0,y+58,256,4);for(let col=0;col<4;col++){const a=col*64+12;x.fillStyle='#365e6b';x.fillRect(a,y,37,52);x.fillStyle=(col+row)%4===0?'#b1d6d0':'#5f939e';x.fillRect(a+3,y+3,31,44);x.fillStyle='#a9c6bd';x.fillRect(a+17,y+2,2,47);x.fillRect(a+2,y+24,33,2);x.fillStyle='#e1ddd0';x.fillRect(a-2,y+50,41,4);x.fillStyle='#ffffff25';x.fillRect(a+4,y+4,6,38);}}
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(1,2);texture.anisotropy=4;const mat=new T.MeshStandardMaterial({color:'#ffffff',map:texture,roughness:.73,metalness:.05});this.facades.set(color,mat);return mat;
 }
 buildWorld(){
  const scene=this.scene,concrete=material('#b5bdbe',.06,.84),steel=material('#163e59',.65,.4),rail=material('#b6d7e7',.78,.26),dark=material('#24313d',.15,.9),yellow=material('#ffbf28',.18,.6),teal=material('#087d92',.25,.38),white=material('#fff0d5'),orange=material('#e26c32');
  // Elevated railway: actual rail geometry, sleepers, side walks, and supports.
  box(scene,0,-.8,105,13,1.4,280,concrete,.15);box(scene,0,-.08,105,10.8,.17,280,dark);
  for(const side of [-1,1]){box(scene,side*5.8,.04,105,1.1,.28,280,concrete);box(scene,side*5.23,.21,105,.16,.045,280,yellow);box(scene,side*6.38,.62,105,.08,.09,280,steel);box(scene,side*6.38,1.12,105,.08,.08,280,rail);}
  for(let lane=-1;lane<=1;lane++){for(const side of [-1,1]){box(scene,lane*LANE_WIDTH+side*.79,.12,105,.11,.16,280,rail);box(scene,lane*LANE_WIDTH+side*.79,.03,105,.22,.08,280,steel);}}
  this.sleepers=new T.InstancedMesh(new T.BoxGeometry(2.1,.12,.24),material('#798a88',.08,.9),3*192);const dummy=new T.Object3D();let k=0;for(let z=-30;z<258;z+=1.5)for(let lane=-1;lane<=1;lane++){dummy.position.set(lane*LANE_WIDTH,-.005,z);dummy.updateMatrix();this.sleepers.setMatrixAt(k++,dummy.matrix)}scene.add(this.sleepers);
  // The viaduct passes above a real city: continuous land, quay walls, roads and sidewalks.
  this.cityGroundTop=-11;const land=new T.Group();land.name='grounded-city';
  for(const side of [-1,1]){
   box(land,side*54,-12.5,150,66,3,900,material('#296389')); // Top exactly matches building footings.
   box(land,side*21.2,-12,150,.4,4,900,material('#a4917a'));
   box(land,side*25,-10.96,150,7,.08,900,material('#293441'));
   box(land,side*28.3,-10.86,150,1.4,.28,900,concrete);
   for(let z=-90;z<490;z+=12){box(land,side*25,-10.9,z,.1,.015,4,yellow);}
  }
  batchStatic(land);scene.add(land);
  // Low city blocks and taller glass towers frame the railway without blocking the lanes.
  this.city=[];const palette=['#c75c3c','#dfac40','#286b9c'];
  for(let i=0;i<28;i++){const group=new T.Group(),side=i%2?1:-1,floors=5+(i*7%9),h=floors*3,w=7+(i%3)*2,d=8+i%5*2,style=i%3;group.name='city-building-'+i;group.position.set(side*(32+(i%4)*11),this.cityGroundTop,26+i*12);
   const wall=box(group,0,h/2,0,w,h,d,this.facade(palette[style]));wall.name='textured-facade';
   const details=new T.Group();group.add(details);
   box(details,0,.35,0,w+2,.7,d+1.7,material('#6b625a'));
   box(details,0,-.17,0,w+6,.4,d+5,material('#b5beb9'));
   box(details,0,.36,0,w+2,.09,d+1.9,material('#edd497'));
   box(details,0,h+.15,0,w+.65,.45,d+.65,white,.08);box(details,0,h+.5,0,w+.3,.25,d+.3,teal);
   for(let floor=1;floor<floors;floor++)box(details,0,floor*3,0,w+.16,.12,d+.16,style===2?steel:white);
   for(const sx of [-1,1]){box(details,sx*(w/2-.12),h/2,-d/2-.1,.23,h,.25,white);}
   for(const sx of [-1,1]){box(details,sx*w*.26,1.45,-d/2-.09,w*.32,2.2,.17,material('#153e51',.25,.25),.05);box(details,sx*w*.26,2.8,-d/2-.4,w*.4,.17,.8,style===1?teal:orange,.04);}
   box(details,0,h+.9,0,w*.42,1.4,d*.35,steel,.12);
   // Architectural details are batched separately so the wall can receive its generated map.
   details.traverse(m=>{m.castShadow=false});batchStatic(details);wall.castShadow=false;scene.add(group);this.city.push({group,wall,floors,style,base:group.position.z,side});
  }
  // Passing station modules, cross beams, copper roof ribs, and illuminated route signs.
  this.stations=[];
  for(let i=0;i<6;i++){
   const g=new T.Group();g.position.z=i*48-24;scene.add(g);this.stations.push(g);
   for(const side of [-1,1]){box(g,side*6.7,4.4,0,.34,9,.4,steel,.06);box(g,side*6.7,8.7,0,.65,.3,.8,orange,.05);box(g,side*7.8,.1,0,2.6,.4,25,concrete,.06);box(g,side*8.85,1.1,0,.1,1.8,25,teal,.025);
    for(let j=0;j<4;j++)box(g,side*6.38,.65,-12+j*7,.07,1.3,.07,rail);
    const planter=box(g,side*7.7,.55,7,1.4,.6,2.3,white,.12);sphere(g,side*7.7,1.1,7,.75,.6,1.1,material('#669465'));sphere(g,side*7.7,1.4,7,.5,.65,.7,material('#81b16c'));
    box(g,side*7.5,1.02,-6,1.65,.18,2.2,orange,.07);box(g,side*7.9,1.56,-6,.18,1.1,2.2,steel,.05);
   }
   // The entire aperture clears the tallest outfit at maximum legal roof jump.
   box(g,0,8.8,0,13.65,.25,.36,steel,.04);box(g,0,9.1,0,13.8,.16,.6,orange,.04);box(g,0,8.51,0,10,.045,.26,new T.MeshBasicMaterial({color:'#fff1b0'}));
   const curve=new T.CatmullRomCurve3([new T.Vector3(-6.8,9,0),new T.Vector3(-3.4,10.2,0),new T.Vector3(0,10.6,0),new T.Vector3(3.4,10.2,0),new T.Vector3(6.8,9,0)]);const arch=new T.Mesh(new T.TubeGeometry(curve,24,.075,6,false),orange);g.add(arch);const arch2=arch.clone();arch2.position.z=6;g.add(arch2);const arch3=arch.clone();arch3.position.z=-6;g.add(arch3);
   for(const x of [-5,-2.5,0,2.5,5])box(g,x,10.45-Math.abs(x)*.18,0,.065,.075,12,rail);
   if(i%2===0){const sign=new T.Mesh(new T.PlaneGeometry(2.9,.45),new T.MeshBasicMaterial({map:labelTexture(i===0?'HARBOR LINE':i===2?'SUNRISE STATION':'SKYRAIL EXPRESS')}));sign.rotation.y=Math.PI;sign.position.set(5,9.45,-.25);g.add(sign);}
   const support=box(g,0,-7.8,0,2.4,13.5,3.2,material('#78989b'),.25);support.castShadow=false;batchStatic(g);
  }
  // Cable bridge beyond the station gives a strong depth cue at the horizon.
  for(const side of [-1,1]){box(scene,side*10,19,190,1.2,59,1.6,white,.2);box(scene,side*10,46.5,190,1.5,.6,3,orange,.1);for(let j=0;j<7;j++){const z=100+j*26,a=new T.Vector3(side*10,44,190),b=new T.Vector3(side*6.4,1,z),line=new T.Line(new T.BufferGeometry().setFromPoints([a,b]),new T.LineBasicMaterial({color:'#f6e4c1'}));scene.add(line);}}
 }
 resize(){
  const r=this.canvas.getBoundingClientRect()
  const w=Math.max(1,r.width),h=Math.max(1,r.height)
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.45,Math.sqrt(1160000/(w*h)))*this.quality)
  this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix()
  this.dirty=true
 }
 event(type,data){this.motion.event(type,data);this.fx.event(type);this.dirty=true}
 update(engine,dt){
  if((engine.paused||document.hidden)&&!this.dirty)return
  const reduced=this.reduced.matches
  dt=engine.paused||document.hidden?0:Math.min(.1,dt)
  // Back off the 3D framebuffer resolution, never the math clock or the DOM card.
  if(!engine.paused&&dt>.04)this.slow+=dt;else this.slow=Math.max(0,this.slow-dt*1.6)
  if(this.slow>1.5&&this.quality>.74){this.quality=Math.max(.73,this.quality*.85);this.slow=0;this.resize()}
  const m=this.motion.sample(engine,dt,reduced)
  if(!m)return
  this.dirty=false
  const travel=m.travel,x=worldX(m.lane),t=m.t
  const gearKey=JSON.stringify([engine.gear?.id,engine.gear?.color,engine.gear?.trim])
  if(gearKey!==this.gearId){this.gearId=gearKey;this.scene.remove(this.runner);this.runner=createRunner(engine.gear||{});this.scene.add(this.runner)}
  this.runner.position.set(x,.18+m.y+m.hop,0)
  this.runner.rotation.y=m.lean*.29
  poseRunner(this.runner,t,{motion:m})
  // The lens stays behind the supporting roof. The runner keeps the collision position.
  const narrow=clamp((1.46-this.camera.aspect)/.72,0,1)
  const yaw=m.idle*(reduced?.93:1.49+.29*Math.sin(t*.78))
  const side=m.side*(.54+.25*narrow)+yaw
  const follow=m.y*.68+m.lift*.265
  const y=Math.min(8.02,3.51+.56*narrow+follow-.57*m.idle-.112*m.impact+.06*m.superLift)
  const dist=7.26+narrow*2.44-1.33*m.idle
  this.camera.position.set(side,y,-dist)
  this.camera.fov=54+narrow*7.1+m.fov
  this.camera.updateProjectionMatrix()
  this.camera.lookAt(side*.66, y-(dist+15)*(.133-.022*m.idle+.023*narrow),15)
  this.camera.rotateZ(m.bank)
  this.sleepers.position.z=-mod(travel,1.5)
  for(let i=0;i<this.stations.length;i++)this.stations[i].position.z=-30+mod(i*48+48-travel,288)
  for(const v of this.city){v.group.position.z=-55+mod(v.base-travel*.34,400);v.group.visible=v.group.position.z>-22&&v.group.position.z<265;}
  this.port(m,this.camera,engine.session)
  const live=new Set()
  for(const tr of engine.trains){
   live.add(tr.id)
   let view=this.trainViews.get(tr.id)
   if(!view){
    const key=tr.color+':'+tr.length
    if(!this.cache.has(key))this.cache.set(key,createTrain(tr.color,tr.length*88))
    view=this.cache.get(key).clone()
    for(const s of [-1,1])flare(view,this.glow,0xffdf8a,s*.91,1.48,-.47,1.57)
    this.scene.add(view);this.trainViews.set(tr.id,view)
   }
   view.position.set(worldX(tr.lane),.18,worldZ(tr.z));const rear=view.position.z+view.userData.length
   // A train leaving the runner's lane must not block the chase camera on descent.
   const between=rear<-.08&&rear>-dist&&Math.abs(view.position.x-x)<1.85&&m.y<2.85
   view.visible=!between&&view.position.z<155&&rear>-15
  }
  for(const [id,view]of this.trainViews)if(!live.has(id)){view.children.forEach(m=>{if(m.isSprite)m.material.dispose()});this.scene.remove(view);this.trainViews.delete(id)}
  const ids=new Set()
  for(const c of engine.coinTrail){
   ids.add(c.id);let v=this.coinViews.get(c.id)
   if(!v){
    v=new T.Group();v.add(new T.Mesh(this.coingeo,this.coinMat))
    const face=new T.Mesh(this.ringGeo,this.coinFace);face.position.z=-.065;v.add(face)
    const star=new T.Mesh(this.starGeo,this.coinFace);star.scale.z=.25;star.position.z=-.074;v.add(star)
    const rim=new T.Mesh(this.ringGeo,this.coinFace);rim.position.z=.065;v.add(rim)
    flare(v,this.glow,0xff9615,0,0,.12,1.85)
    this.scene.add(v);this.coinViews.set(c.id,v)
   }
   v.visible=!c.collected&&c.z<1.1
   const z=worldZ(c.z)
   const covered=engine.trains.some(tr=>tr.lane===c.lane&&tr.z>=c.z&&tr.z-tr.length<=c.z)
   const targetHeight=(covered?ROOF_HEIGHT:0)+1.36
   const p=engine.route&&c.arrive?clamp(engine.route.t/c.arrive,0,1):0
   const pull=smooth((p-.46)/.54)
   v.userData.y??=targetHeight
   v.userData.y+=(targetHeight-v.userData.y)*(1-Math.exp(-dt*10))
   const bob=reduced?0:Math.sin(t*3+c.z*9)*.15
   const altitude=mix(v.userData.y+bob,m.y+1.41+m.hop,pull)+Math.sin(Math.PI*p)*.84
   v.position.set(mix(worldX(c.lane),x,pull),altitude,z)
   v.rotation.y=reduced?0:.93*Math.sin(t*4+c.z*5)
   v.rotation.z=reduced?0:t*1.3
   v.scale.setScalar((1+Math.min(1.73,Math.max(0,z)*.049))*(1-pull*.28))
  }
  for(const [id,v]of this.coinViews)if(!ids.has(id)){v.children.forEach(m=>{if(m.isSprite)m.material.dispose()});this.scene.remove(v);this.coinViews.delete(id)}
  this.fx.draw(m,this.runner,dt);window.SkyrailSound?.step(m)
  this.renderer.render(this.scene,this.camera)
  this.canvas.dataset.renderer='webgl-3d'
 }
}

if(typeof window!=='undefined'){
 window.Skyrail3D={create(canvas){try{const target=canvas.cloneNode(false),view=new SkyrailScene(target);canvas.replaceWith(target);view.resize();if(typeof ResizeObserver!=="undefined"){view.observer=new ResizeObserver(()=>view.resize());view.observer.observe(target)}document.querySelector('.liveTag').textContent='HARBOR LINE ● 3D';window.SkyrailDebug={view,snapshot:()=>({renderer:'webgl-3d',drawCalls:view.renderer.info.render.calls,triangles:view.renderer.info.render.triangles,trains:view.trainViews.size,coins:view.coinViews.size})};return view}catch(error){document.querySelector('.liveTag').textContent='COMPATIBILITY VIEW';console.warn('Skyrail 3D unavailable; using the compatible 2D view.',error);return null}}};
 await import('./game.js?v=harbor-1');
}
