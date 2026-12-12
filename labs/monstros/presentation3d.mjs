import * as THREE from './vendor/three.module.js';

// Presentation has no write path into the fixed-step game state.
export const LIGHTING = Object.freeze({
  amber: {sky:'#453962',horizon:'#ffbd77',fog:'#ce8967',sun:'#ffcc85',power:4.55,exposure:1.05,sunPosition:[26,38,-88]},
  dusk: {sky:'#101b46',horizon:'#f97966',fog:'#86647d',sun:'#ff9270',power:3.2,exposure:1.09,sunPosition:[25,26,-85]},
  overcast: {sky:'#425b72',horizon:'#c2cdcf',fog:'#93a1a7',sun:'#e1eced',power:2.1,exposure:1.09,sunPosition:[-22,75,20]},
});

export function createSky(){
  // A tiled noise field gives the clouds three scales of detail at constant cost.
  const values=new Uint8Array(128*128);
  for(let i=0;i<values.length;i++){
    const n=Math.sin(i*3.481)*6732;
    values[i]=(n-Math.floor(n))*255;
  }
  const field=new THREE.DataTexture(values,128,128,THREE.RedFormat);
  field.wrapS=field.wrapT=THREE.RepeatWrapping;
  field.magFilter=field.minFilter=THREE.LinearFilter;
  field.needsUpdate=true;
  const material=new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    uniforms:{
      zenith:{value:new THREE.Color(LIGHTING.amber.sky)},
      horizon:{value:new THREE.Color(LIGHTING.amber.horizon)},
      sunDir:{value:new THREE.Vector3(-.18,.22,-1).normalize()},
      glow:{value:1},drift:{value:0},field:{value:field},
    },
    vertexShader:`
      varying vec3 vDirection;
      void main(){
        vDirection=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`
      varying vec3 vDirection;
      uniform vec3 zenith, horizon, sunDir;
      uniform float glow, drift;
      uniform sampler2D field;
      void main(){
        vec3 dir=normalize(vDirection);
        float h=max(dir.y,0.0);
        float align=dot(dir,sunDir);
        float dist=length(dir-sunDir);
        float sunset=glow*smoothstep(-.3,1.,align);
        float fade=smoothstep(0.0,.5,h);
        vec3 mid=mix(zenith,vec3(.82,.128,.064),sunset*.57);
        vec3 sky=mix(horizon,mix(mid,zenith,fade),smoothstep(0.,.32,h));
        vec2 uv=(dir.xz/(.18+h))*vec2(.055,.16)+vec2(drift,0.);
        float n=texture2D(field,uv).r*.58
               +texture2D(field,uv*2.72).r*.28
               +texture2D(field,uv*7.01).r*.14;
        float w=smoothstep(.012,.22,h)*(1.-smoothstep(.45,1.,h));
        vec3 cloud=mix(zenith*.71,horizon*1.23,sunset*.83);
        sky=mix(sky,cloud,w*smoothstep(.48,.75,n)*.66);
        sky+=vec3(1.,.44,.14)*glow*(.7*exp(-dist*5.)+2.*exp(-dist*19.));
        sky+=vec3(3.,2.4,1.6)*glow*(1.-smoothstep(.058,.061,dist));
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(240,32,16),material);
  mesh.renderOrder=-10;mesh.name='atmospheric-gradient-sky';
  return mesh;
}

export function createGarage(){
  const group=new THREE.Group();group.name='vehicle-inspection-stage';group.position.set(50,0,30);
  const graphite=new THREE.MeshStandardMaterial({color:'#222929',roughness:.79,metalness:.2});
  const edge=new THREE.MeshStandardMaterial({color:'#58605b',roughness:.54,metalness:.6});
  const glow=new THREE.MeshBasicMaterial({color:'#efd2a0'});
  const disc=new THREE.Mesh(new THREE.CylinderGeometry(9,9.12,.24,96),graphite);disc.position.y=-.14;disc.receiveShadow=true;group.add(disc);
  for(const radius of [8.6,9.03]){const ring=new THREE.Mesh(new THREE.TorusGeometry(radius,.025,6,96),glow);ring.rotation.x=-Math.PI/2;ring.position.y=.005;group.add(ring);}
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(450,450),new THREE.MeshStandardMaterial({color:'#303632',roughness:.94}));floor.rotation.x=-Math.PI/2;floor.position.y=-.29;floor.receiveShadow=true;group.add(floor);
  // Radial machining marks and lit uprights establish scale without a stock grid.
  const linePositions=[];
  for(let i=0;i<72;i++){const a=i*Math.PI/36;linePositions.push(Math.cos(a)*8,.004,Math.sin(a)*8,Math.cos(a)*(i%6?8.35:8.55),.004,Math.sin(a)*(i%6?8.35:8.55));}
  const lines=new THREE.BufferGeometry();lines.setAttribute('position',new THREE.Float32BufferAttribute(linePositions,3));group.add(new THREE.LineSegments(lines,new THREE.LineBasicMaterial({color:'#929181'})));
  for(const x of [-14,14]){const frame=new THREE.Mesh(new THREE.BoxGeometry(.34,9,.34),edge);frame.position.set(x,4.2,-10);group.add(frame);const bar=new THREE.Mesh(new THREE.BoxGeometry(.1,7,.12),glow);bar.position.set(x,4.7,-9.8);group.add(bar);}
  const fill=new THREE.PointLight('#c2deeb',55,32,2);fill.position.set(6,8,7);group.add(fill);
  const rim=new THREE.PointLight('#ffcf9a',65,35,2);rim.position.set(-8,6,-7);group.add(rim);
  group.visible=false;return group;
}

export function createDebris(scene){
  const geometry=new THREE.TetrahedronGeometry(.13,0),material=new THREE.MeshStandardMaterial({color:'#b7aa8a',roughness:.9});
  const mesh=new THREE.InstancedMesh(geometry,material,144);mesh.name='impact-fragments';mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=true;scene.add(mesh);
  const dummy=new THREE.Object3D(),pieces=[];
  const n=v=>{const a=Math.sin(v*45.12)*16745.7;return a-Math.floor(a);};
  function burst(x,y,z,tick){for(let i=0;i<12;i++){const key=tick*12+i;pieces.push({x,y,z,tick,dx:(n(key)-.5)*8,dy:2+n(key+8)*6,dz:(n(key+3)-.5)*8,spin:n(key+9)*10,scale:.5+n(key+11)*1.3});}if(pieces.length>144)pieces.splice(0,pieces.length-144);}
  function update(tick){let count=0;for(let i=pieces.length-1;i>=0;i--){const p=pieces[i],age=(tick-p.tick)/30;if(age>1.7||age<0){pieces.splice(i,1);continue;}dummy.position.set(p.x+p.dx*age,Math.max(.04,p.y+p.dy*age-7.5*age*age),p.z+p.dz*age);dummy.rotation.set(age*p.spin,p.spin+age*4,age*3);dummy.scale.setScalar(p.scale*Math.min(1,(1.7-age)*2));dummy.updateMatrix();mesh.setMatrixAt(count++,dummy.matrix);}mesh.count=count;mesh.instanceMatrix.needsUpdate=true;}
  return {mesh,burst,update,reset(){pieces.length=0;mesh.count=0;}};
}

export function createTracks(scene){
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(.34,.7),new THREE.MeshBasicMaterial({color:'#52442f',transparent:true,opacity:.22,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),300);
  mesh.name='persistent-wheel-trails';mesh.count=0;mesh.frustumCulled=false;scene.add(mesh);
  let cursor=0;const dummy=new THREE.Object3D();
  return {mesh,add(x,z,y,yaw){for(const side of [-1,1]){dummy.position.set(x+Math.sin(yaw)*side*1.63,y+.022,z+Math.cos(yaw)*side*1.63);dummy.rotation.set(-Math.PI/2,0,yaw-Math.PI/2);dummy.updateMatrix();mesh.setMatrixAt(cursor,dummy.matrix);cursor=(cursor+1)%300;mesh.count=Math.min(300,mesh.count+1);}mesh.instanceMatrix.needsUpdate=true;},reset(){cursor=0;mesh.count=0;}};
}
