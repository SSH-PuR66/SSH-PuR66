import * as THREE from './vendor/three.module.js';
import {OrbitControls} from './vendor/OrbitControls.js';
import {createTruck,updateTruck} from './trucks3d.mjs';
import {createTerrain,groundHeight} from './terrain3d.mjs';
import {VEHICLES} from './model.mjs';
import {LIGHTING,createSky,createGarage,createDebris,createTracks} from './presentation3d.mjs';

const clamp=THREE.MathUtils.clamp;
const lerp=THREE.MathUtils.lerp;
const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
const noise=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};

function particleTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,32,1,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,.75)');g.addColorStop(.35,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return new THREE.CanvasTexture(canvas);
}

export function createScene(canvas){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  const scene=new THREE.Scene();scene.background=new THREE.Color('#bbad95');scene.fog=new THREE.FogExp2('#b9ab92',.0048);
  const backdrop=createSky();scene.add(backdrop);
  const atmosphere=backdrop.material.uniforms;
  let posterTime=0,flutterFrame=-1;
  const camera=new THREE.PerspectiveCamera(43,1,.15,550);
  const controls=new OrbitControls(camera,canvas);controls.enableDamping=true;controls.dampingFactor=.08;
  controls.minDistance=13;controls.maxDistance=135;controls.maxPolarAngle=Math.PI*.47;controls.minPolarAngle=.17;
  controls.target.set(50,2,30);camera.position.set(92,30,91);controls.update();
  const sky=new THREE.HemisphereLight('#dce9ef','#584b38',2.05);scene.add(sky);
  const sun=new THREE.DirectionalLight('#ffdfae',3.8);sun.position.set(-45,90,-20);sun.target.position.set(50,0,30);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-90,right:90,top:75,bottom:-75,near:1,far:250});
  sun.shadow.bias=-.0003;sun.shadow.normalBias=.07;sun.shadow.radius=3;
  scene.add(sun,sun.target,new THREE.AmbientLight('#d4bfa2',.32));
  const terrain=createTerrain();scene.add(terrain);
  const garage=createGarage();scene.add(garage);
  const debris=createDebris(scene),tracks=createTracks(scene);
  const garageFill=new THREE.DirectionalLight('#d6e6ff',2.1);
  garageFill.position.set(32,16,13);
  garageFill.target=sun.target;
  garageFill.visible=false;
  scene.add(garageFill);
  let garageDirty=true;
  controls.addEventListener('change',()=>{ garageDirty=true; });
  let garageType=null,garageTruck=null,garageHealth=1,lighting='amber';
  const trucks=new Map(),previous=new Map(),flashes=new Map(),muzzleHeights=new Map(),contactShadows=new Map();
  const poolTexture=particleTexture(),particles=[];
  const pools={};
  for(const [kind,size,color,opacity] of [['dust',3.35,'#ebae77',.46],['smoke',3.1,'#3b3934',.6],['spark',.37,'#ffd679',1]]){
    const positions=new Float32Array(600*3),alpha=new Float32Array(600),sizes=new Float32Array(600),geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('aAlpha',new THREE.BufferAttribute(alpha,1));geometry.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));geometry.setDrawRange(0,0);
    const material=new THREE.ShaderMaterial({uniforms:{sprite:{value:poolTexture},tint:{value:new THREE.Color(color)},baseOpacity:{value:opacity}},transparent:true,depthWrite:false,blending:kind==='spark'?THREE.AdditiveBlending:THREE.NormalBlending,
      vertexShader:'attribute float aAlpha;attribute float aSize;varying float vAlpha;void main(){vAlpha=aAlpha;vec4 p=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*p;gl_PointSize=clamp(aSize*380.0/-p.z,1.0,150.0);}',
      fragmentShader:'uniform sampler2D sprite;uniform vec3 tint;uniform float baseOpacity;varying float vAlpha;void main(){gl_FragColor=vec4(tint,texture2D(sprite,gl_PointCoord).a*vAlpha*baseOpacity);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
    const points=new THREE.Points(geometry,material);points.frustumCulled=false;scene.add(points);pools[kind]={positions,alpha,sizes,size,geometry,points};
  }
  const tracerGeometry=new THREE.BufferGeometry();tracerGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(40*6),3));
  const tracers=new THREE.LineSegments(tracerGeometry,new THREE.LineBasicMaterial({color:'#ffce84',transparent:true,opacity:.95}));tracers.frustumCulled=false;scene.add(tracers);
  // A single, bounded draw of faded arcade shield rings. Use the public effect
  // history rather than creating materials or timers when a vehicle takes damage.
  const rings=new THREE.InstancedMesh(new THREE.RingGeometry(.968,1,56),
    new THREE.MeshBasicMaterial({transparent:true,opacity:.69,blending:THREE.AdditiveBlending,
      depthWrite:false,side:THREE.DoubleSide,toneMapped:false}),12);
  rings.name='shield-ripples';rings.count=0;rings.frustumCulled=false;
  rings.material.forceSinglePass=true;
  const stamp=new THREE.Object3D(),tint=new THREE.Color();
  stamp.rotation.x=-Math.PI/2;
  scene.add(rings);
  const scarGroup=new THREE.Group();scene.add(scarGroup);
  let scars=[],lastTick=-1,identity='',cameraMode='action',quality='auto',disposed=false;
  const desired=new THREE.Vector3(),target=new THREE.Vector3(),muzzlePosition=new THREE.Vector3(),localPoint=new THREE.Vector3();
  let cameraSnap=true,shake=0,inspecting=false,playing=false;
  const rivalMarker=new THREE.Mesh(new THREE.OctahedronGeometry(.55,0),new THREE.MeshBasicMaterial({color:'#ff6b67',depthTest:false}));rivalMarker.visible=false;rivalMarker.renderOrder=5;scene.add(rivalMarker);
  controls.addEventListener('start',()=>{if(playing)return;if(!garageType){cameraMode='orbit';canvas.dispatchEvent(new CustomEvent('camera-mode-change',{detail:'orbit'}));}inspecting=true;});
  controls.addEventListener('end',()=>{inspecting=false;});
  function resetCosmetics(){particles.length=0;previous.clear();lastTick=-1;shake=0;debris.reset();tracks.reset();for(const scar of scars){scarGroup.remove(scar);scar.geometry.dispose();scar.material.dispose();}scars=[];}
  // One translucent mesh per truck. Darker tire prints stay on the dirt in low detail.
  function createContact(truck){
    const map=document.createElement('canvas');map.width=384;map.height=224;
    const ctx=map.getContext('2d');
    function oval(x,z,rx,rz,dark){
      ctx.save();ctx.translate(192+x*24,112+z*28);ctx.scale(rx*24,rz*28);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,'rgba(15,9,5,'+dark+')');
      g.addColorStop(.55,'rgba(17,10,6,'+(dark*.79)+')');g.addColorStop(1,'rgba(17,10,6,0)');
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    oval(-.25,0,7.2,3.85,.81);
    for(const wheel of truck.userData.wheels){
      oval(wheel.position.x,wheel.position.z,1.9,1,.68);
      oval(wheel.position.x,wheel.position.z,.83,.57,.99);
    }
    const texture=new THREE.CanvasTexture(map);texture.colorSpace=THREE.SRGBColorSpace;
    const geom=new THREE.PlaneGeometry(16,8,16,8);geom.rotateX(-Math.PI/2);
    const mesh=new THREE.Mesh(geom,new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1}));
    mesh.renderOrder=1;scene.add(mesh);return mesh;
  }
  function ensureTrucks(state){
    const key=`${state.schema}/${state.seed}/${state.pairing}`;
    if(key!==identity||state.tick<lastTick){resetCosmetics();identity=key;cameraSnap=true;}
    for(const vehicle of state.vehicles){
      let truck=trucks.get(vehicle.id);
      if(truck?.userData.type!==vehicle.type){
        if(truck){scene.remove(truck);disposeObject(truck);}
        truck=createTruck(vehicle.type);truck.userData.type=vehicle.type;truck.visible=!garageType;scene.add(truck);trucks.set(vehicle.id,truck);
        const oldShadow=contactShadows.get(vehicle.id);
        if(oldShadow){scene.remove(oldShadow);disposeObject(oldShadow);}
        contactShadows.set(vehicle.id,createContact(truck));
        const flash=new THREE.Mesh(new THREE.ConeGeometry(.44,1.9,6),new THREE.MeshBasicMaterial({color:'#ffe2a1',transparent:true,opacity:.95,depthWrite:false}));
        flash.rotation.z=-Math.PI/2;flash.position.x=.9;flash.visible=false;
        const socket=new THREE.Group();truck.userData.turret.add(socket);socket.add(flash);flashes.set(vehicle.id,{flash,socket});
      }
    }
  }
  function addParticle(kind,x,y,z,tick,seed){
    if(particles.length>=600)particles.shift();
    particles.push({kind,x,y,z,born:tick,life:kind==='spark'?12:kind==='smoke'?65:36,vx:(noise(seed)-.5)*(kind==='spark'?5:1.8),vz:(noise(seed+3)-.5)*2.2,vy:kind==='spark'?2+noise(seed+8)*5:kind==='smoke'?3.2:1.2});
  }
  function addScar(x,z,tick){
    const scar=new THREE.Mesh(new THREE.CircleGeometry(.4+noise(tick)*.6,9),new THREE.MeshBasicMaterial({color:'#3f3529',transparent:true,opacity:.6,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
    scar.rotation.x=-Math.PI/2;scar.position.set(x,groundHeight(x,z)+.025,z);scarGroup.add(scar);scars.push(scar);
    if(scars.length>32){const old=scars.shift();scarGroup.remove(old);old.geometry.dispose();old.material.dispose();}
  }
  function update(state,{running=false,delta=.016,reduced=false,alpha=1}={}){
    if(disposed)return;
    ensureTrucks(state);const fresh=state.tick!==lastTick;
    const poster=cameraMode==='poster'&&!garageType;
    delta=clamp(delta,0,.1);
    if(poster&&!reduced)posterTime+=delta;
    const mix=running&&!reduced?clamp(alpha,0,1):1;
    const clock=poster?(reduced?0:posterTime):(state.tick+mix-1)/30;
    if(!garageType){
      const frame=reduced?0:Math.floor(clock*24);
      if(frame!==flutterFrame){
        terrain.userData.flutter(frame/24);
        atmosphere.drift.value=frame*.00009;
        flutterFrame=frame;
      }
    }
    if(garageType){
      if(cameraSnap){
        const distance=16*Math.max(1,1.12/camera.aspect);
        camera.position.set(50+distance*.54,3+distance*.23,30+distance*.83);
        controls.target.set(50,2.2,30);
        garageDirty=true;
        cameraSnap=false;
      }
      controls.update();
      if(!garageDirty)return;
      updateTruck(garageTruck,{health:garageHealth,roll:0,steer:0,recoil:0,time:0,moving:false});
      backdrop.position.copy(camera.position);renderer.render(scene,camera);garageDirty=false;canvas.dataset.renderer='webgl-3d';canvas.dataset.drawCalls=String(renderer.info.render.calls);canvas.dataset.triangles=String(renderer.info.render.triangles);canvas.dataset.view='garage';return;
    }
    canvas.dataset.view=poster?'poster':'duel';
    for(const vehicle of state.vehicles){
      const truck=trucks.get(vehicle.id);
      truck.visible=contactShadows.get(vehicle.id).visible=!poster||vehicle.id===0;
      if(!truck.visible)continue;
      const health=vehicle.shield/VEHICLES[vehicle.type].shield;
      // Two fixed-step samples keep wheel speed independent of display refresh.
      const nowX=vehicle.x/10,nowZ=vehicle.y/10,driven=Number.isFinite(vehicle.heading);
      let pose=previous.get(vehicle.id);
      if(fresh||!pose){
        const last=pose?.to||{x:nowX,z:nowZ,yaw:driven?-vehicle.heading:-vehicle.angle,roll:0,steer:0};
        const dx=nowX-last.x,dz=nowZ-last.z,speed=Math.hypot(dx,dz);
        const heading=driven?-vehicle.heading:speed>.001?Math.atan2(-dz,dx):last.yaw;
        const yaw=driven?heading:turn(last.yaw,heading,.18);
        const sign=vehicle.speed<0?-1:1;
        const angle=driven?yaw-last.yaw:heading-yaw;
        const to={x:nowX,z:nowZ,yaw,roll:last.roll+speed/.9*sign,
          steer:clamp(Math.atan2(Math.sin(angle),Math.cos(angle))*(driven?sign*5:1),-.25,.25)};
        pose={from:last,to,speed};
        previous.set(vehicle.id,pose);
      }
      const {from,to,speed}=pose;
      const x=lerp(from.x,to.x,mix),z=lerp(from.z,to.z,mix),yaw=turn(from.yaw,to.yaw,mix);
      const floor=groundHeight(x,z);
      truck.position.set(x,floor-.012,z);truck.rotation.y=yaw;
      const contact=contactShadows.get(vehicle.id);
      if(contact.position.x!==x||contact.position.z!==z||contact.rotation.y!==yaw){
        contact.position.set(x,0,z);contact.rotation.y=yaw;
        const pos=contact.geometry.attributes.position,c=Math.cos(yaw),sn=Math.sin(yaw);
        for(let j=0;j<pos.count;j++){
          const a=pos.getX(j),b=pos.getZ(j);
          pos.setY(j,groundHeight(x+a*c+b*sn,z+b*c-a*sn)+.038);
        }
        pos.needsUpdate=true;
      }
      const pitch=(groundHeight(x+Math.cos(yaw)*2,z-Math.sin(yaw)*2)-groundHeight(x-Math.cos(yaw)*2,z+Math.sin(yaw)*2))/4;
      const lean=(groundHeight(x+Math.sin(yaw),z+Math.cos(yaw))-groundHeight(x-Math.sin(yaw),z-Math.cos(yaw)))/2;
      truck.rotation.z=clamp(pitch+(running&&!reduced?Math.sin(clock*14.7+vehicle.id)*.009:0),-.06,.06);
      truck.rotation.x=clamp(lean+(running&&!reduced?Math.sin(clock*9.6+vehicle.id)*.006:0),-.06,.06);
      truck.userData.turret.rotation.y=-vehicle.angle-yaw;
      const firing=state.events.some(event=>event.type==='pulse'&&event.vehicle===vehicle.name&&state.tick-event.tick<3);
      updateTruck(truck,{health,roll:-lerp(from.roll,to.roll,mix),steer:lerp(from.steer,to.steer,mix),
        recoil:firing?1:0,time:clock,moving:running&&health>0&&!reduced});
      truck.updateMatrixWorld(true);
      const flash=flashes.get(vehicle.id);truck.userData.muzzle.getWorldPosition(muzzlePosition);muzzleHeights.set(vehicle.id,muzzlePosition.y);flash.socket.position.copy(truck.userData.turret.worldToLocal(localPoint.copy(muzzlePosition)));flash.flash.visible=firing&&state.status!=='finished';
      if(fresh){
        if(speed>.008&&state.tick%3===0)tracks.add(x-Math.cos(yaw)*3,z+Math.sin(yaw)*3,groundHeight(x,z),yaw);
        if(!reduced&&speed>.008&&state.tick%2===0)for(let p=0;p<3;p++)addParticle('dust',x-Math.cos(yaw)*4,groundHeight(x,z)+.4,z+Math.sin(yaw)*4,state.tick,state.tick*6+p+vehicle.id*17);
        if(health<.62&&(state.tick%3===0||state.status==='finished')){truck.userData.smokeAnchor.getWorldPosition(muzzlePosition);for(let p=0;p<(health===0?6:2);p++)addParticle('smoke',muzzlePosition.x+(noise(p+7)-.5),muzzlePosition.y+p*.7,muzzlePosition.z+(noise(p+2)-.5),state.tick,state.tick+p+vehicle.id*13);}
      }
    }
    if(fresh){
      for(const effect of state.effects.filter(e=>e.tick>lastTick)){
        const x=effect.x/10,z=effect.y/10,y=groundHeight(x,z)+1.7;
        for(let p=0;p<(reduced?4:15);p++)addParticle(p<9?'spark':'dust',x,y,z,state.tick,state.tick*19+p);
        if(!reduced)debris.burst(x,y,z,state.tick);
        addScar(x,z,state.tick);if(effect.kind==='hit')shake=reduced?0:.16;
      }
    }
    for(const [kind,pool] of Object.entries(pools)){
      let count=0;
      for(const p of particles){const age=Math.max(0,state.tick-p.born+mix-1);if(p.kind!==kind||age>=p.life)continue;const a=age/30,f=age/p.life;pool.positions[count*3]=p.x+p.vx*a;pool.positions[count*3+1]=p.y+p.vy*a-(kind==='spark'?3*a*a:0);pool.positions[count*3+2]=p.z+p.vz*a;pool.alpha[count]=Math.pow(1-f,1.5);pool.sizes[count]=pool.size*(kind==='spark'?1:.5+f*1.8);count++;}
      pool.geometry.setDrawRange(0,count);for(const attribute of Object.values(pool.geometry.attributes))attribute.needsUpdate=true;
    }
    rings.count=0;
    if(!reduced&&!poster){
      for(const e of state.effects){
        const age=clamp((state.tick-e.tick+mix-1)/14,0,1);
        if(e.kind!=='hit'||age>=1||rings.count>=12)continue;
        const x=e.x/10,z=e.y/10;
        stamp.position.set(x,groundHeight(x,z)+.17+.25*age,z);
        stamp.scale.setScalar(1.2+6.2*(1-Math.pow(1-age,2)));
        stamp.updateMatrix();
        rings.setMatrixAt(rings.count,stamp.matrix);
        rings.setColorAt(rings.count++,tint.set('#ffbc64').multiplyScalar(1-age));
      }
      if(rings.count){
        rings.instanceMatrix.needsUpdate=true;
        rings.instanceColor.needsUpdate=true;
      }
    }
    debris.update(state.tick);
    if(fresh)for(let i=particles.length-1;i>=0;i--)if(state.tick-particles[i].born>=particles[i].life)particles.splice(i,1);
    let lineIndex=0;const linePositions=tracerGeometry.attributes.position.array;
    for(const pulse of state.pulses){const x=pulse.x/10,z=pulse.y/10,owner=state.vehicles[pulse.owner],other=state.vehicles[1-pulse.owner];const progress=clamp(Math.hypot(pulse.x-owner.x,pulse.y-owner.y)/Math.max(1,Math.hypot(other.x-owner.x,other.y-owner.y)),0,1);const y=lerp(muzzleHeights.get(pulse.owner)||3,groundHeight(other.x/10,other.y/10)+2.7,progress);linePositions.set([x-pulse.vx/10*.045,y,z-pulse.vy/10*.045,x,y,z],lineIndex*6);lineIndex++;}
    tracerGeometry.setDrawRange(0,lineIndex*2);tracerGeometry.attributes.position.needsUpdate=true;
    const a=state.vehicles[0],b=state.vehicles[1];
    rivalMarker.visible=Number.isFinite(a.heading)&&!poster&&b.shield>0;
    if(rivalMarker.visible){
      rivalMarker.position.copy(trucks.get(1).position);
      rivalMarker.position.y+=7.1+(reduced?0:.23*Math.sin(clock*3.8));
      rivalMarker.rotation.y=reduced?0:clock*1.05;
    }
    if(poster){
      const truck=trucks.get(0),anchor=truck.position;
      const heading=.59+.084*Math.sin(clock*.24)-truck.rotation.y;
      const lateral=clamp((camera.aspect-1.05)*2.45,-.75,2.4);
      const d=Math.max(15.6,(truck.userData.type==='vanta'?20:19)/camera.aspect);
      const a=Math.sin(heading),b=Math.cos(heading);
      // Offset aim in camera space to keep the truck clear of the title.
      const radius=d+.45*Math.sin(clock*.29);
      target.set(anchor.x-b*lateral,anchor.y+2.52,anchor.z+a*lateral);
      desired.set(anchor.x+a*radius,anchor.y+3.58+.18*Math.sin(clock*.31),anchor.z+b*radius);
    }else if(cameraMode==='driver'){
      const truck=trucks.get(0),yaw=truck.rotation.y,scale=Math.max(1,.88/camera.aspect);
      const drift=reduced?0:Math.min(1,Math.abs(a.speed||0)/180);
      target.set(truck.position.x+Math.cos(yaw)*8.6,2.35+truck.position.y,truck.position.z-Math.sin(yaw)*8.6);
      const distance=(18.5+drift*1.5)*scale;
      desired.set(truck.position.x-Math.cos(yaw)*distance,truck.position.y+(7.35+drift*.65)*scale,truck.position.z+Math.sin(yaw)*distance);
    }else if(cameraMode==='action'){
      const chosen=state.vehicles[Math.floor(state.tick/180)%2],truck=trucks.get(chosen.id),yaw=truck.rotation.y,portrait=Math.max(1,.95/camera.aspect);
      target.set(truck.position.x,2.4+groundHeight(truck.position.x,truck.position.z),truck.position.z);
      desired.set(target.x+Math.cos(yaw+.65)*19*portrait,target.y+5.4*portrait,target.z-Math.sin(yaw+.65)*19*portrait);
    }else if(cameraMode==='cinematic'){
      target.set((a.x+b.x)/20,2,(a.y+b.y)/20);
      const separation=Math.hypot(a.x-b.x,a.y-b.y)/10,portraitScale=Math.max(1,1.2/camera.aspect),distance=clamp(separation*.8+22,44,68)*portraitScale;
      const angle=.82+(reduced?0:Math.sin(state.tick*.0015)*.13);
      desired.set(target.x+Math.sin(angle)*distance,(19+separation*.07)*portraitScale,target.z+Math.cos(angle)*distance);
    }else if(cameraMode==='cinder'||cameraMode==='vanta'){
      const chosen=state.vehicles[cameraMode==='cinder'?0:1],truck=trucks.get(chosen.id),yaw=truck.rotation.y;
      target.set(truck.position.x,2.6+groundHeight(truck.position.x,truck.position.z),truck.position.z);
      desired.set(target.x-Math.cos(yaw)*17+Math.sin(yaw)*8,target.y+7,target.z+Math.sin(yaw)*17+Math.cos(yaw)*8);
    }
    if(cameraMode!=='orbit'&&!inspecting){
      const blend=cameraSnap||poster?1:1-Math.exp(-delta*(cameraMode==='driver'?8:3.4));controls.target.lerp(target,blend);camera.position.lerp(desired,blend);cameraSnap=false;
    }
    controls.update();
    // Cosmetic shake is transient. It must not feed the next camera pose.
    const stableX=camera.position.x,stableY=camera.position.y;
    if(shake>.001&&!reduced&&running&&!poster){
      camera.position.x+=Math.sin(clock*47)*shake;camera.position.y+=Math.cos(clock*39)*shake;
      shake*=Math.exp(-delta*9);
    }else shake=0;
    backdrop.position.copy(camera.position);
    renderer.render(scene,camera);
    camera.position.x=stableX;camera.position.y=stableY;
    lastTick=state.tick;
    canvas.dataset.renderer='webgl-3d';canvas.dataset.drawCalls=String(renderer.info.render.calls);canvas.dataset.triangles=String(renderer.info.render.triangles);
  }
  function resize(){const box=canvas.parentElement.getBoundingClientRect();renderer.setSize(Math.max(1,box.width),Math.max(1,box.height),false);camera.aspect=Math.max(1,box.width)/Math.max(1,box.height);camera.updateProjectionMatrix();cameraSnap=true;garageDirty=true;}
  function setCamera(mode){
    if(cameraMode===mode)return;
    cameraMode=mode;cameraSnap=true;setLighting(lighting);
  }
  function setPlaying(value){playing=Boolean(value);controls.enabled=!playing&&(cameraMode!=='poster'||Boolean(garageType));if(playing)inspecting=false;}
  function setLighting(value){
    garageDirty=true;lighting=Object.hasOwn(LIGHTING,value)?value:'amber';const preset=LIGHTING[lighting];
    backdrop.material.uniforms.zenith.value.set(preset.sky);backdrop.material.uniforms.horizon.value.set(preset.horizon);scene.fog.color.set(preset.fog);
    sun.color.set(preset.sun);sun.intensity=preset.power;sun.position.set(...preset.sunPosition);renderer.toneMappingExposure=preset.exposure;
    const poster=cameraMode==='poster'&&!garageType;
    atmosphere.sunDir.value.set(preset.sunPosition[0]-50,lighting==='dusk'?24:30,preset.sunPosition[2]-30).normalize();
    atmosphere.glow.value=garageType||lighting==='overcast'?0:1;
    sky.groundColor.set(lighting==='dusk'?'#573444':'#704236');
    sky.color.set(lighting==='dusk'?'#a6bfde':'#dce9ef');
    garageFill.visible=Boolean(garageType)||poster;
    garageFill.position.set(...(poster?[83,21,63]:[32,16,13]));
    garageFill.intensity=poster?2.8:2.1;
    garageFill.color.set(poster?'#ffdbc1':'#d6e6ff');
    controls.enabled=!playing&&!poster;
    if(garageType){sun.position.set(69,22,55);sun.intensity=3.9;scene.fog.color.set('#303a38');backdrop.material.uniforms.horizon.value.set('#303a38');backdrop.material.uniforms.zenith.value.set('#14232b');}
  }
  function setGarage(type,health=1){
    if(type&&!Object.hasOwn(VEHICLES,type))return;
    rivalMarker.visible=false;
    rings.count=0;
    garageType=type;garageHealth=clamp(health,0,1);garage.visible=Boolean(type);garageFill.visible=Boolean(type);terrain.visible=!type;
    for(const truck of trucks.values())truck.visible=!type;for(const contact of contactShadows.values())contact.visible=!type;
    for(const pool of Object.values(pools))pool.points.visible=!type;tracers.visible=!type;scarGroup.visible=!type;debris.mesh.visible=!type;tracks.mesh.visible=!type;
    if(type&&garageTruck?.userData.type!==type){if(garageTruck){scene.remove(garageTruck);disposeObject(garageTruck);}garageTruck=createTruck(type);garageTruck.position.set(50,garageTruck.userData.baseHeight||.07,30);garageTruck.rotation.y=-.18;scene.add(garageTruck);}
    if(garageTruck)garageTruck.visible=Boolean(type);controls.minDistance=type?8:13;controls.maxDistance=type?45:135;cameraSnap=true;setLighting(lighting);
  }
  function setDamage(value){garageHealth=clamp(value,0,1);garageDirty=true;}
  function setQuality(value){
    quality=value;
    const low=value==='low'||(value==='auto'&&innerWidth<700);
    renderer.setPixelRatio(low?1:Math.min(devicePixelRatio,1.5));
    renderer.shadowMap.enabled=!low;
    resize();
  }
  function dispose(){disposed=true;controls.dispose();disposeObject(scene,true);renderer.dispose();}
  setLighting(lighting);setQuality(quality);resize();
  return {update,resize,setCamera,setQuality,setLighting,setGarage,setDamage,setPlaying,dispose};
}
function disposeObject(object,includeShared=false){
  const geometries=new Set(),materials=new Set(),textures=new Set();
  object.traverse(child=>{if(child.isInstancedMesh)child.dispose();if(child.geometry)geometries.add(child.geometry);for(const material of child.material?Array.isArray(child.material)?child.material:[child.material]:[]){materials.add(material);for(const value of Object.values(material))if(value?.isTexture)textures.add(value);for(const uniform of Object.values(material.uniforms||{}))if(uniform.value?.isTexture)textures.add(uniform.value);}});
  for(const value of [...geometries,...materials,...textures])if(includeShared||!value.userData?.shared)value.dispose();
}
