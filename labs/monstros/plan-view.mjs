import {ARENA, COVER, VEHICLES} from './model.mjs';

export const materials={
  cinder:{top:'#eb7140',side:'#89382e',edge:'#ffbd76',rust:'#712f32',stripe:'#ffe3a6',label:'Armored pickup silhouette'},
  vanta:{top:'#436267',side:'#1c333e',edge:'#91aba0',rust:'#714834',stripe:'#efac63',label:'Armored cargo-truck silhouette'},
  chalk:{top:'#ddd1ad',side:'#8c7965',edge:'#fff1c8',rust:'#70453b',stripe:'#ca5231',label:'Enclosed utility-truck silhouette'}
};
const TAU=Math.PI*2, ink='#151727', team=['#44ffde','#ff714a'];
const project=(x,y,z=0)=>[40+x*.92+(y-300)*.055,62+y*.79-z];
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));

// An independent painter for the same two arcade simulations. Only the current
// match tick advances the artwork, so pausing also holds dust, sparks and lights.
export function createPlanRenderer(canvas){
  const c=canvas.getContext('2d',{alpha:false});
  if(!c)return null;
  const motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const layer=canvas.ownerDocument?.createElement('canvas')??document.createElement('canvas');
  const cache=layer.getContext('2d');
  let width=0, height=0, lastTick=-1, identity='', small=false;
  const tracks=[[],[]];
  const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  function shape(color,...v){
    c.fillStyle=color;c.beginPath();c.moveTo(v[0],v[1]);
    for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);
    c.closePath();c.fill();
  }
  function line(color,w,x,y,u,v){
    c.strokeStyle=color;c.lineWidth=w;
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  }
  function oval(x,y,rx,ry,color){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();
  }
  function shine(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    fill(x-r,y-r,r*2,r*2,g);
  }
  function gradient(x,y,u,v,...colors){
    const g=c.createLinearGradient(x,y,u,v);
    colors.forEach((f,i)=>g.addColorStop(i/(colors.length-1),f));return g;
  }
  function label(text,x,y,size,color){
    c.fillStyle=color;c.textAlign='center';c.font='900 '+size+'px Impact, "Arial Narrow", sans-serif';
    c.fillText(text,x,y);
  }
  function tire(x,y,r){
    oval(x+4,y+3,r+2,r*.73,'#150f2199');
    oval(x,y,r,r*.77,'#131626');
    oval(x,y-3,r,r*.67,'#404048');
    oval(x,y-3,r*.81,r*.55,'#222231');
    oval(x,y-3,r*.42,r*.32,'#100f19');
  }
  function yard(){
    // All terrain texture and shadow passes are rendered once per resize.
    let seed=76512;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    fill(0,0,1000,600,gradient(0,0,0,600,'#663e40','#281f2c','#14182a'));
    c.save();
    c.transform(.92,0,.055,.79,23.5,62);
    fill(-5,-5,1010,610,gradient(125,600,945,0,'#39283a','#8d4d3e','#c1764e','#ae5739','#573741'));
    for(let i=0;i<170;i++){
      const x=random()*1000,y=random()*600,r=random()*37+2;
      oval(x,y,r,r*.38,i%3?'#fcc68110':'#32183012');
    }
    for(const [x,y,r] of [[450,335,251],[513,297,158],[668,305,204],[305,307,190]]){
      c.save();c.translate(x,y);c.rotate(.2);
      for(const offset of [-14,14]){
        c.beginPath();c.ellipse(0,0,r+offset,(r+offset)*.72,0,.23,5.62);
        c.lineWidth=8;c.strokeStyle='#411e242f';c.stroke();
      }
      c.restore();
    }
    // Repaired seams and worn loading bay markings.
    for(let i=0;i<20;i++){
      let x=random()*1000,y=random()*600;
      for(let j=0;j<6;j++){
        const u=x+random()*26-3,v=y+random()*32-13;
        line('#321d2a80',1.1,x,y,u,v);x=u;y=v;
      }
    }
    for(const x of [80,815]){
      for(let i=0;i<4;i++)line('#ffe6a360',3,x+i*35,10,x+i*35,126);
      line('#ffe6a360',3,x,126,x+105,126);
    }
    fill(0,550,1000,17,'#f8aa6845');
    for(let x=3;x<980;x+=28)line('#371f3688',11,x,568,x+15,549);
    for(const [x,y] of [[172,425],[819,214]]){
      label('DESHUESADERO',x,y,19,'#ffecc34a');fill(x-86,y+6,172,2,'#ffecc34a');
    }
    for(let i=0;i<4800;i++){
      const x=random()*1000,y=random()*600;
      fill(x,y,random()*4+.4,random()*1.5+.3,i%4?'#50203535':'#ffe9a94b');
    }
    // Long shadows from the perimeter and the three fixed obstacles.
    shape('#2d20394d',0,0,78,0,200,96,0,226);
    shape('#191e3460',0,487,346,600,0,600);
    for(const b of COVER){
      const {x,y,radius:r}=b;
      shape('#2e173871',x-r,y-r*.73,x+r,y-r*.73,x+r-52,y+r+30,x-r-52,y+r+30);
      oval(x,y,r+6,r+4,'#24182950');
      c.setLineDash([11,9]);c.beginPath();c.arc(x,y,r+8,0,TAU);c.strokeStyle='#ffd776aa';c.lineWidth=2;c.stroke();c.setLineDash([]);
    }
    for(const x of [7,993]){
      for(let y=0;y<600;y+=35){
        fill(x-7,y,14,34,'#633736');fill(x-7,y,4,34,'#e29b61');fill(x+3,y,4,34,'#352333');
        if(y%70===0)fill(x-7,y,14,10,'#efa757');
      }
    }
    c.restore();

    // Tin shutters, a sign hand-painted on enamel, and papel picado.
    fill(19,8,928,60,ink);fill(17,10,931,5,'#f89655');
    for(let x=20;x<944;x+=10)fill(x,16,4,49,'#343039');
    for(const [x,color,word] of [[160,team[0],'COBRES'],[823,team[1],'ÁNIMAS']]){
      fill(x-104,13,208,55,'#1b2230');fill(x-100,15,200,3,color);
      for(let y=20;y<64;y+=5)fill(x-98,y,196,3,'#50404a');
      label(word,x,54,27,'#f9dfb9b8');
      shine(x,20,105,color+'28');
    }
    fill(327,5,346,54,'#241a28');fill(330,8,340,46,'#bd492e');fill(333,11,334,40,'#5a292b');
    label('EL POLVORÍN',499,45,34,'#ff6d37');label('EL POLVORÍN',500,43,34,'#ffdf91');
    for(const x of [348,652]){oval(x,31,5,5,'#fff6cc');shine(x,31,22,'#ff9c4f8c')}
    for(const first of [0,680]){
      let ox=first,oy=7;
      for(let j=1;j<=16;j++){
        const x=first+j*20,y=6+Math.sin(j*Math.PI/16)*39;
        line(ink,1.8,ox,oy,x,y);
        shape(['#f99a47','#388c84','#bc422f','#eaca86'][j%4],ox+2,oy,x-3,y,x-5,y+10,x-9,y+7,ox+1,oy+10);
        ox=x;oy=y;
      }
    }
    for(const x of [36,295,692,937]){
      fill(x-12,59,24,11,ink);fill(x-9,61,18,4,'#fff7ca');
      shine(x,69,66,'#ffaf539e');
      shape('#ffc86026',x-10,65,x+10,65,x+49,164,x-75,176);
    }
    for(let i=0;i<42;i++)tire(random()*1000,551+random()*40,8+random()*9);
    for(const x of [6,31,968,996])for(let j=0;j<5;j++)tire(x,96+j*92,12);
    for(let x=40;x<985;x+=27){
      fill(x,539,26,12,'#372431');fill(x,539,26,3,'#bc7245');
      fill(x+3,542,5,9,x%2?'#dc8539':'#63505a');
    }
    const vignette=c.createRadialGradient(500,270,210,500,280,615);
    vignette.addColorStop(0,'#100c2400');vignette.addColorStop(1,'#0c102599');fill(0,0,1000,600,vignette);
  }
  function obstacle(b,i){
    const [x,y]=project(b.x,b.y),r=b.radius;
    c.save();c.translate(x,y);c.scale(1,.85);c.rotate(i?-.15:.035);
    const w=r*.86,d=r*.72,h=i?16:28;
    fill(-w-2,-d-h-2,2*w+4,2*d+h+4,ink);
    fill(-w,d-h,2*w,h,i?'#36424b':'#713432');
    for(let j=-w+4;j<w;j+=9)fill(j,d-h+1,3,h-3,i?'#657476':'#a95639');
    fill(-w,-d-h,2*w,d*2,i?'#768885':'#ce7541');
    for(let j=-w+4;j<w;j+=9){
      fill(j,-d-h+2,4,2*d-5,i?'#4e6669':'#a34728');
      fill(j+3,-d-h+2,1,2*d-5,'#ffe1a88f');
    }
    line('#f9c283',2,-w,-d-h,w,-d-h);
    fill(-w+3,-h-10,2*w-6,20,'#252338aa');
    label('0'+(i+1),0,-h+6,17,'#ffe4ad');
    if(!i){tire(-30,-54,11);tire(-18,-44,9);tire(-33,-39,13)}
    c.restore();
  }
  function trail(s,v){
    const list=tracks[v.id];
    if(s.tick!==lastTick){
      const prev=list.at(-1);
      if(!prev||Math.hypot(v.x-prev.x,v.y-prev.y)>4){
        list.push({x:v.x,y:v.y,a:v.heading??v.angle,t:s.tick,b:v.boosting});
        if(list.length>42)list.shift();
      }
    }
    for(let i=list.length-1;i>0;i--){
      const cur=list[i],prev=list[i-1],age=s.tick-cur.t;
      if(age>90)break;
      if(cur.t-prev.t>12)continue;
      c.globalAlpha=(1-age/90)*.44;
      for(const side of [-15,15]){
        const a=project(cur.x-Math.sin(cur.a)*side,cur.y+Math.cos(cur.a)*side);
        const b=project(prev.x-Math.sin(prev.a)*side,prev.y+Math.cos(prev.a)*side);
        line('#261424',3,...a,...b);
      }
      if(!motion?.matches&&age<24&&cur.t%3!==1){
        const [x,y]=project(cur.x-Math.cos(cur.a)*34,cur.y-Math.sin(cur.a)*34);
        const size=6+age*.7;
        c.globalAlpha=(1-age/24)*(cur.b?.48:.32);
        oval(x+12*Math.cos(cur.t),y-age*.6,size,size*.58,'#fcc689');
      }
    }
    c.globalAlpha=1;
  }
  function truck(v,tick){
    const m=materials[v.type],large=v.type==='vanta',cargo=v.type==='chalk';
    const teamColor=team[v.id],a=v.heading??v.angle;
    const [x,y]=project(v.x,v.y),dead=v.shield===0;
    const length=large?47:42;
    c.save();c.translate(x,y);c.transform(.92,0,.055,.79,0,0);
    c.save();c.translate(-9,9);c.rotate(a);
    oval(0,1,length+6,25,'#120d2377');c.restore();
    oval(0,0,36,36,teamColor+'20');
    c.beginPath();c.arc(0,0,36,0,TAU);c.strokeStyle=teamColor+'a0';c.lineWidth=2;c.stroke();
    c.rotate(a);
    if(v.boosting&&!motion?.matches){
      const stretch=29+8*Math.sin(tick*2);
      for(const side of [-11,11]){
        shape(teamColor+'aa',-length,side-6,-length-stretch,side,-length,side+6);
        line('#fff8ce',3,-length+2,side,-length-stretch*.8,side);
      }
    }
    if(!dead){
      for(const side of [-12,12]){
        const g=gradient(38,0,123,0,'#ffe39887','#ffeeaa00');
        shape(g,38,side-4,123,side-20,123,side+20,38,side+4);
      }
    }
    // The cab and the bed vary in profile. Raised panels keep an ink edge.
    fill(-length,-18,length+42,36,'#171728');
    for(const side of [-1,1]){
      for(const ax of large?[-32,-13,26]:[-26,26]){
        const yy=side*18;
        fill(ax-9,yy-5,18,10,'#121422');
        for(let n=0;n<4;n++)fill(ax-8+n*4,yy-4,1.6,8,'#474050');
      }
      fill(0,side*22-2,7,4,'#142638');
    }
    c.restore();
    c.save();
    const bob=!motion?.matches&&v.speed?Math.sin(tick*1.4)*Math.min(1,Math.abs(v.speed)/70):0;
    c.translate(x,y-8+bob);c.transform(.92,0,.055,.79,0,0);c.rotate(a);
    const profile=[-length,-18,32,-18,42,-12,42,12,32,18,-length,18];
    shape(ink,...profile);
    fill(-length+2,-16,length+34,32,dead?'#514646':m.top);
    fill(-length+3,11,length+32,5,m.side);
    fill(-length+3,-16,length+32,3,m.edge);
    if(large){
      fill(-43,-15,45,30,m.side);
      for(let j=-41;j<2;j+=6)fill(j,-14,4,28,m.top);
      fill(-42,-5,44,10,m.stripe);
      fill(-42,-1,44,2,m.rust);
    }else if(cargo){
      fill(-38,-13,30,26,m.side);
      tire(-24,2,12);
      fill(-10,-14,3,28,m.rust);fill(-38,-14,3,28,m.rust);
    }else{
      fill(-38,-12,28,24,ink);
      for(let j=-35;j<-10;j+=5)fill(j,-10,3,20,'#473343');
    }
    const cab=large?4:-7;
    fill(cab,-13,27,26,'#152133');fill(cab+2,-12,15,24,m.edge);
    fill(cab+2,-10,15,22,m.top);
    fill(cab+3,-5,13,10,m.stripe);
    fill(cab+4,-1,13,2,m.top);
    shape('#375367',cab+18,-12,cab+24,-10,cab+24,10,cab+18,12);
    line('#9ce1de',1.7,cab+19,-10,cab+21,3);
    shape(m.top,cab+26,-13,31,-13,38,-10,38,10,31,13,cab+26,13);
    fill(cab+26,-5,37-cab-26,3,m.stripe);fill(cab+26,2,37-cab-26,3,m.stripe);
    fill(38,-16,4,32,'#232837');fill(41,-14,2,28,'#9f8978');
    for(const side of [-1,1]){
      fill(-length+1,side*11-3,3,6,dead?ink:'#ff5039');
      fill(-length+6,side*16-1,22,3,teamColor);
      fill(37,side*11-3,5,6,dead?ink:'#fff6bc');
      if(!dead)shine(41,side*11,13,'#fff7b0b5');
    }
    if(!dead)shape(teamColor,51,-6,62,0,51,6,54,0);
    const age=tick-v.lastHit;
    if(age>=0&&age<7&&!motion?.matches)shape('#ffe2b876',...profile);
    c.restore();
    if(v.shield/VEHICLES[v.type].shield<.33&&!motion?.matches){
      for(let j=0;j<4;j++){
        const f=((tick+j*6)%24)/24;
        c.globalAlpha=(1-f)*.6;
        oval(x+Math.sin(j*4)*f*13,y-19-32*f,5+f*9,5+f*9,'#201d2c');
      }
      c.globalAlpha=1;
    }
  }
  function tag(s,v){
    const [x,y]=project(v.x,v.y),frac=v.shield/VEHICLES[v.type].shield;
    const cx=clamp(x,72,928),cy=y<133?y+60:y-71;
    c.save();c.translate(cx,cy);if(small)c.scale(1.32,1.32);
    const color=team[v.id];
    shape('#10131dea',-43,-17,46,-17,42,11,-47,11);
    fill(-42,-15,4,14,color);
    label(v.id===0&&s.schema==='monstros-play-state/v2'?'YOU':v.name.toUpperCase(),1,-2,15,'#fff3d8');
    fill(-40,2,78,5,'#4d3b42');fill(-40,2,78*frac,5,color);
    c.restore();
  }
  function burst(tick,e){
    const age=tick-e.tick,fade=Math.max(0,1-age/18);
    if(!fade)return;
    const [x,y]=project(e.x,e.y,11),r=motion?.matches?18:8+age*2.1;
    c.globalAlpha=fade;
    shine(x,y,r*1.8,e.kind==='hit'?'#ffba44db':'#ffe7aa88');
    c.beginPath();c.arc(x,y,r,0,TAU);c.strokeStyle='#ffe796';c.lineWidth=2;c.stroke();
    if(!motion?.matches){
      for(let i=0;i<10;i++){
        const a=e.tick+i*TAU/10,dx=Math.cos(a),dy=Math.sin(a);
        const length=r*(i%2?1.42:1.1);
        line('#fff6c2',2.2,x+dx*length,y+dy*length,x+dx*(length+10),y+dy*(length+10));
      }
    }
    c.globalAlpha=1;
  }
  return function draw(s){
    const dpr=clamp(canvas.clientWidth/ARENA.width*(globalThis.devicePixelRatio||1),.5,1.75);
    const w=Math.round(ARENA.width*dpr),h=Math.round(ARENA.height*dpr);
    small=canvas.clientWidth<580;
    if(w!==width||h!==height){
      width=canvas.width=layer.width=w;height=canvas.height=layer.height=h;
      c.setTransform(w/1000,0,0,h/600,0,0);
      yard();cache?.drawImage(canvas,0,0);
    }else if(cache)c.drawImage(layer,0,0,1000,600);
    else yard();
    const key=s.schema+'/'+s.pairing+'/'+s.seed;
    if(identity!==key||s.tick<lastTick){
      identity=key;lastTick=-1;
      for(const list of tracks)list.length=0;
    }
    for(const v of s.vehicles)trail(s,v);
    lastTick=s.tick;
    // Occlusion follows the truck's ground contact, independent of roof height.
    const order=[...COVER,...s.vehicles].sort((a,b)=>a.y-b.y);
    for(const item of order){
      if(item.radius)obstacle(item,COVER.indexOf(item));
      else truck(item,s.tick);
    }
    for(const pulse of s.pulses){
      const p=project(pulse.x,pulse.y,12);
      const a=project(pulse.x-pulse.vx*.064,pulse.y-pulse.vy*.064,12);
      const color=team[pulse.owner];
      line(color+'70',10,...a,...p);line(color,5,...a,...p);
      line('#fffee0',2,...a,...p);shine(...p,17,color+'cc');oval(...p,4.6,4.6,'#fffbe0');
    }
    for(const effect of s.effects)burst(s.tick,effect);
    for(const v of s.vehicles)tag(s,v);
    if(s.status==='finished'&&s.schema==='monstros-state/v1'){
      shape('#111321ef',288,240,729,240,707,352,266,352);
      label('EL POLVORÍN   /   FINAL',500,274,17,'#fdb563');
      label(s.winner===null?'DRAW':s.vehicles[s.winner].name.toUpperCase()+' WINS',500,326,42,'#fff4da');
    }
  };
}
