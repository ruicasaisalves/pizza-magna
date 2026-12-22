/* Pizza Magna: the delivery run, a minigame after the 16-bit paper round games. A scooter rides up a street seen at an
   angle; throw the pizzas at the doors of the customers who ordered, dodge what is in the way and finish before the
   pizzas go cold. No libraries: everything is drawn in code from fixed seeds, and the rider, the people and the dog are
   then replaced by the hand-made sheets of assets/delivery/ (`SHEETS`) as each one loads.

   World: u across the street (+ to the right), v along it (+ ahead), z up. On the screen: x = u + v/2, y = u/2 - v - z.
   The ground is one texture for the whole street (`paintGround()`), read pixel by pixel; everything standing is a small
   3D model (boxes, balls, wheels) turned once into a pixel sprite with a depth buffer (`model()`).

   DELIVERY.open({t, level, paid, sfx, onEnd}): t(key, vars) gives the text (dl.* in I18N), level 1-5, paid says if this
   run earns money, onEnd({done, orders, door, garden, time, cold, crashed, pay, reason}) is called once per finished
   run (not when the player leaves half way). */
const DELIVERY=(()=>{
  const H=300;let W=220;
  const U0=-170,UW=470;                              // the ground texture: u from U0, UW wide
  const WALK_L=-26,ROAD_L=0,ROAD_R=88,WALK_R=112,WATER=150,HOUSE=-62;   // garden | pavement | road | pavement | grass | river
  const PITCH=130,BLOCK=4,CROSS=100,BLOCKS=6,START=170;   // houses each PITCH, BLOCK in a row, then a side street
  const V_SLOW=48,V_RUN=80,V_FAST=124,LIVES=3,MAX_LV=5;
  const PAY={door:5,garden:3,all:10,sec:.25};        // $ per pizza on the doormat, in the garden, all delivered, each second left

  /* ---- models to sprites ---- */
  const shade=(c,f)=>{const g=s=>Math.max(0,Math.min(255,Math.round((c>>s&255)*f)));return g(16)<<16|g(8)<<8|g(0)};
  const abgr=(c,a=255)=>(a<<24|(c&255)<<16|(c&0xff00)|c>>16&255)>>>0;
  function model(build,{lean=0,line=0x1d0f0a}={}){
    const S=260,A=130,B=185,px=new Uint32Array(S*S),zb=new Float32Array(S*S).fill(1e9);
    const put=(u,v,z,c,a=255)=>{u+=z*lean;const x=Math.round(u+v/2)+A,y=Math.round(u/2-v-z)+B;if(x<1||y<1||x>=S-1||y>=S-1)return;
      const d=v-u/2-1.25*z,i=y*S+x;if(a<255){if(!px[i]){px[i]=abgr(c,a);zb[i]=1e8}return}
      if(d<zb[i]){zb[i]=d;px[i]=abgr(c)}};
    const col=(c,a,b)=>typeof c==='function'?c(a,b):c;
    const M={put,
      box(u0,v0,z0,u1,v1,z1,c,{top=c,east=c,south=c}={}){   // the three faces one sees: top, right side, near side
        for(let u=u0;u<=u1;u+=.5)for(let v=v0;v<=v1;v+=.5){const k=col(top,u,v);if(k!=null)put(u,v,z1,shade(k,1.12))}
        for(let z=z0;z<=z1;z+=.5){for(let v=v0;v<=v1;v+=.5){const k=col(east,v,z);if(k!=null)put(u1,v,z,shade(k,.96))}
          for(let u=u0;u<=u1;u+=.5){const k=col(south,u,z);if(k!=null)put(u,v0,z,shade(k,.76))}}},
      ball(cu,cv,cz,ru,rv,rz,c){for(let a=0;a<6.283;a+=.55/Math.max(ru,rv))for(let b=-1.57;b<=1.57;b+=.55/Math.max(ru,rz)){
        const x=Math.cos(b)*Math.cos(a),y=Math.cos(b)*Math.sin(a),z=Math.sin(b),l=x*.35-y*.25+z*.75,k=typeof c==='function'?c(x,y,z):c;
        put(cu+x*ru,cv+y*rv,cz+z*rz,shade(k,l>.62?1.2:l>.2?1:l>-.25?.8:.62))}},
      wheel(u,v,z,r,w){for(let q=-w/2;q<=w/2;q+=.5)for(let a=-r;a<=r;a+=.5)for(let b=-r;b<=r;b+=.5){const d=Math.hypot(a,b);if(d<=r)put(u+q,v+a,z+b,d<r*.45?0xb9b4ac:0x26201e)}},
      shadow(u0,v0,u1,v1){for(let u=u0;u<=u1;u+=.5)for(let v=v0;v<=v1;v+=.5)put(u,v,0,0x140a14,90)}};
    build(M);
    if(line!=null)for(const [i,c] of (()=>{const o=[];for(let y=1;y<S-1;y++)for(let x=1;x<S-1;x++){const i=y*S+x;if(zb[i]<1e7)continue;
      if([i-1,i+1,i-S,i+S].some(j=>zb[j]<1e7))o.push([i,abgr(line)])}return o})())px[i]=c;
    let x0=S,y0=S,x1=0,y1=0;for(let i=0;i<px.length;i++)if(px[i]){const x=i%S,y=i/S|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
    const w=x1-x0+1,h=y1-y0+1,cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d'),im=c.createImageData(w,h),out=new Uint32Array(im.data.buffer);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)out[y*w+x]=px[(y+y0)*S+x+x0];
    c.putImageData(im,0,0);return {cv,ax:A-x0,ay:B-y0}}
  const rng=s=>()=>(s=s*16807%2147483647)/2147483647;
  const SKIN=[0xf0c39a,0xc98a5a,0x8a5636];

  let ART=null;
  function art(){
    if(ART)return ART;const A={};
    /* the scooter from behind: thermal box, rider, handlebar; leaning left, straight or right, and with the arm out */
    const rider=(lean,thr)=>model(M=>{M.shadow(-6,-13,7,12);
      M.wheel(0,-9,3.5,3.5,2.5);M.wheel(0,10,3.5,3.5,2);
      M.box(-3.5,-12,4,3.5,-1,10,0xd2372a);M.box(-1.5,-12.5,6,1.5,-12,8,0xffd34a);M.box(-3.5,-1,3,3.5,6,5,0xa92a20);
      M.box(-4,6,3,4,8,15,0xd2372a);M.box(-7,6,16,7,7,17.5,0x3a3330);
      M.box(-3.5,0,7,3.5,6,9.5,0x2f4d86);M.box(-3.5,3,3,3.5,6,8,0x2f4d86);M.box(-3.5,-3.5,9,3.5,1,19,0xf4efe2);
      M.box(3.5,-1,14,5.5,7,16.5,0xf4efe2);
      if(thr){M.box(-12,-1,16,-3.5,1,18,0xf4efe2);M.box(-14,-1,16,-12,1,18,SKIN[0])}else M.box(-5.5,-1,14,-3.5,7,16.5,0xf4efe2);
      M.box(-5.5,-13,10,5.5,-4,19,(a,b)=>0xf3e6c6,{east:(v,z)=>z>17?0xc4352a:0xf3e6c6,south:(u,z)=>z>17?0xc4352a:Math.hypot(u,z-13.5)<2.6?0xd2372a:0xf3e6c6,top:0xfff3d6});
      M.ball(0,-1,23,3.4,3.4,3.6,(x,y,z)=>z>-.15||y<-.3?(Math.abs(x)<.25?0xfff3d6:0xc4352a):SKIN[0])},{lean});
    A.rider=[-.22,0,.22].map(l=>[rider(l,0),rider(l,1)]);
    A.fall=model(M=>{M.shadow(-12,-12,12,12);M.box(-10,-2,0,2,7,5,0xd2372a);M.box(-13,-1,1,-10,6,4,0x26201e);M.box(2,-1,1,5,6,4,0x26201e);
      M.box(3,-11,0,12,-3,8,0xf3e6c6,{top:0xc4352a});M.box(-8,-11,0,0,-7,4,0xf4efe2);M.box(-14,-11,0,-8,-7,3,0x2f4d86);M.ball(2,-9,3,3.2,3.2,3.2,0xc4352a)});
    A.box=[0,1].map(k=>model(M=>{const s=k?4:5,t=k?5.5:4.5;M.box(-s,-t,0,s,t,2.5,0xf3e6c6,{top:(u,v)=>Math.hypot(u,v)<2.8?0xc4352a:0xfff3d6})}));
    const car=(c,on)=>model(M=>{M.shadow(-13,-25,14,24);for(const v of [-15,15])for(const u of [-10,10])M.wheel(u,v,4,4,3);
      M.box(-11,-24,3,11,24,11,c,{south:(u,z)=>Math.abs(u)>6.5&&z>6&&z<9.5?(on?0xfff2a8:0xff5a3a):Math.abs(u)<4&&z>4&&z<7?0xf4f0e6:c,east:(v,z)=>z<4.5?shade(c,.7):Math.abs(v)<.4?shade(c,.75):c});
      const g=0x9fd3e6;M.box(-9.5,on?-9:-17,11,9.5,on?17:9,18.5,c,{south:(u,z)=>Math.abs(u)<8&&z<17.5&&z>12?g:c,east:(v,z)=>{const m=on?4:-4;return z>12&&z<17.5&&Math.abs(v-m)>1&&Math.abs(v-m)<11?g:c}})});
    const CC=[0x3f7fbf,0xe0b53a,0x4f9a57,0xece6da,0x8a5aa8];A.carS=CC.map(c=>car(c,0));A.carO=CC.map(c=>car(c,1));
    A.bin=model(M=>{M.shadow(-5,-5,7,5);M.box(-5,-5,0,5,5,13,(a,b)=>0x4c7a4a);M.box(-6,-6,13,6,6,15.5,0x3b613a);M.box(-1,-1,15,3,3,18,0xe8dcc0)});
    A.cactus=model(M=>{M.shadow(-5,-5,7,5);for(let z=0;z<7;z+=.5){const r=3.6+z*.22;M.ball(0,0,z,r,r,.6,0xb5562e)}M.ball(0,0,7.5,5.6,5.6,1.1,0xd0703e);
      const c=(x,y,z)=>(Math.atan2(y,x)*3.2+30|0)%2?0x3f8a4a:0x57a85a;M.ball(0,0,17,4,4,11,c);M.ball(6,0,16,2.4,2.4,2.4,c);M.ball(6.6,0,20,2.2,2.2,4.5,c);M.ball(-5.6,0,13,2.2,2.2,2.2,c);M.ball(-6.2,0,16.5,2,2,4,c);M.ball(.5,-1,28,2,2,1.6,0xf07aa0)});
    A.hydrant=model(M=>{M.shadow(-4,-4,6,4);M.box(-4,-4,0,4,4,2,0x9a2a20);for(let z=2;z<11;z+=.5)M.ball(0,0,z,3,3,.6,0xd2372a);M.ball(0,0,11,3.8,3.8,2.6,0xe04a38);M.box(-1,-1,13,1,1,15,0xffd34a);M.box(-1.4,-4.6,6,1.4,-2.5,9,0xffd34a);M.box(2.5,-1.4,6,4.8,1.4,9,0xffd34a)});
    A.cone=model(M=>{M.shadow(-4,-4,6,4);M.box(-4,-4,0,4,4,1.5,0xd9571e);for(let z=1.5;z<12;z+=.5){const r=3.2*(1-z/13);M.box(-r,-r,z,r,r,z+.5,z>5&&z<8?0xffffff:0xf26a1f)}});
    A.barrier=model(M=>{M.shadow(-15,-3,16,3);for(const u of [-12,11])M.box(u,-1,0,u+2,1,12,0x6c5233);M.box(-15,-1.5,6,15,-.5,12,0xffffff,{south:(u,z)=>((u+z+60)/5|0)%2?0xd2372a:0xfff6e0})});
    A.ramp=model(M=>{M.shadow(-14,-10,16,12);for(let v=-12;v<=12;v+=.5){const z=(v+12)/24*9;for(let u=-13;u<=13;u+=.5)M.put(u,v,z,Math.abs(u)>11?0xf4c63a:((v+12)/4|0)%2?0xb97a3c:0xa5682f);for(let q=0;q<z;q+=.5)M.put(13,v,q,0x74441c)}});
    A.dog=[0,1].map(k=>model(M=>{M.shadow(-7,-3,8,3);const c=0xb5773a,s=k?2:-1;for(const [u,q] of [[-5,s],[4,-s]])for(const v of [-2,1.5])M.box(u+(v>0?q:-q)*.8,v,0,u+(v>0?q:-q)*.8+1.5,v+1,5,shade(c,.8));
      M.box(-6,-2.5,4,5,2.5,9,c);M.ball(7,0,11,3.4,3,3,c);M.box(9,-1,9,11.5,1,10.5,0x2a1a10);M.box(4.5,-3.2,10,6.5,-2,14,shade(c,.6));M.box(-8.5,-.7,8+k*2,-6,.7,10+k*2,c)}));
    const folk=(top,leg,hair,skin,o={})=>[0,1].map(k=>model(M=>{M.shadow(-4,-3,6,3);const s=o.skate?0:k?1.8:-1.2,b=o.skate?3:0;
      if(o.skate){M.box(-3,-8,1.5,3,8,2.8,0x9a5a2a);M.wheel(0,-6,1,1.2,5);M.wheel(0,6,1,1.2,5)}
      M.box(-3,-1.5+s,b,-.5,1.5+s,b+8,leg);M.box(.5,-1.5-s,b,3,1.5-s,b+8,leg);M.box(-3.5,-2.2,b+7,3.5,2.2,b+17,top);
      if(o.wave){M.box(-6,-1,b+14+k*2,-3.5,1,b+22+k*2,top);M.box(3.5,-1,b+14+k*2,6,1,b+22+k*2,top)}else{M.box(-5.2,-1-s,b+9,-3.5,1-s,b+16,top);M.box(3.5,-1+s,b+9,5.2,1+s,b+16,top)}
      M.ball(0,0,b+21,3.6,3.5,4,(x,y,z)=>z>.35||(o.back&&y<.4)||y>.45?hair:skin);if(o.bun)M.ball(0,2,b+26,1.8,1.8,1.6,hair);if(o.bag)M.box(5,-2,4,8,2,9,0x8c4a7a)}));
    A.granny=folk(0x9a5aa0,0x5a4a6a,0xd9d6d0,SKIN[0],{bun:1,bag:1});A.man=folk(0x3e7a5a,0x3a3a44,0x3a2414,SKIN[1],{});A.skater=folk(0xf2a62e,0x31508a,0x5a2a16,SKIN[0],{skate:1});
    A.cust=[folk(0xd2503a,0x2f4d86,0x3a2414,SKIN[0],{wave:1}),folk(0x3f8fbf,0x5a4a3a,0x1d1512,SKIN[2],{wave:1}),folk(0xe6b83c,0x7a3a5a,0xa5602a,SKIN[1],{wave:1})];
    A.flame=[0,1].map(k=>model(M=>{M.shadow(-4,-3,4,3);M.ball(0,0,9,4.5,4.5,5,0xf25a1e);M.ball(k?1:-1,0,14,3,3,5,0xff8a2a);M.ball(1,-2.5,8,3,3,3.4,0xffe066)}));
    const leaf=(r,c)=>()=>(r()<.22?shade(c,.82):r()<.2?shade(c,1.18):c);
    A.tree=[0x4f8a3a,0x5f9a3c,0x3f7a44].map((c,i)=>model(M=>{const r=rng(91+i*7),f=leaf(r,c);M.shadow(-13,-9,18,13);M.box(-2,-2,0,2,2,18,0x6e4522);M.ball(0,0,28,14,14,12,f);M.ball(-4,3,38,9,9,8,f);M.ball(6,-4,34,8,8,7,f)}));
    A.lamp=model(M=>{M.shadow(-2,-2,4,3);M.box(-1.5,-1.5,0,1.5,1.5,4,0x2f3a3a);M.box(-.6,-.6,4,.6,.6,36,0x2f3a3a);M.box(-2.5,-2.5,36,2.5,2.5,42,0xffe9a0);M.box(-3,-3,42,3,3,43.5,0x2f3a3a)});
    A.bench=model(M=>{M.shadow(-4,-9,5,9);M.box(-3,-8,0,-1.5,8,10,0x8a5a2c);M.box(-3,-8,5,3,8,6.5,0xa56d36);M.box(1.5,-8,0,3,-6.5,5,0x3a3330);M.box(1.5,6.5,0,3,8,5,0x3a3330)});
    // garden fronts, on each side of the path: a picket fence, a hedge, a low wall
    A.fence=[model(M=>{for(let v=-20;v<=20;v+=5)M.box(-.6,v-1.4,0,.6,v+1.4,11,0xf4efe2);M.box(-1.2,-20,3,-.4,20,4.5,0xdcd3bd);M.box(-1.2,-20,7.5,-.4,20,9,0xdcd3bd)}),
      model(M=>{const r=rng(5),f=leaf(r,0x3f7d3a);M.box(-3,-20,0,3,20,11,f)}),
      model(M=>{M.box(-2,-20,0,2,20,8,(a,b)=>((a/6+(b/3|0)*.5)%1+1)%1<.12||(b%3)<.5?0xb59a72:0xd8c39a);M.box(-3,-20.5,8,3,20.5,9.5,0xefe3c6)})];
    A.house=[0,1,2,3,4,5].map(house);
    A.arch=model(M=>{for(const u of [-52,52]){M.shadow(u-3,-3,u+6,3);M.box(u-2.5,-2.5,0,u+2.5,2.5,62,0xc4352a)}
      M.box(-55,-2,48,55,2,64,0xfff3d6,{south:(u,z)=>((u+60)/8|0)%2^((z-48)/8|0)%2?0x2a1407:0xfff6e0})});
    return ART=A}
  /* The hand-made sheets (dev/pilots/delivery-01): frames side by side, [cell w, h, anchor x, y, frames]. Each takes the
     place of the art drawn in code once it has decoded and has the right size; one that fails keeps the code's art and
     is tried again the next time the run opens. */
  const SHEETS={rider:[43,57,23,35,6],fall:[47,45,24,22,1],dog:[32,34,14,22,2],granny:[27,47,12,36,2],man:[25,43,12,32,2],skater:[25,49,12,35,2],'customer-a':[24,44,11,33,2],'customer-b':[24,44,11,33,2],'customer-c':[24,44,11,33,2]};
  const sheetOn={};
  function loadSheets(){const A=art(),slot={rider:A.rider.flat(),fall:[A.fall],'customer-a':A.cust[0],'customer-b':A.cust[1],'customer-c':A.cust[2]};
    for(const id in SHEETS){if(sheetOn[id])continue;sheetOn[id]='loading';const [w,h,ax,ay,n]=SHEETS[id],im=new Image();im.src='assets/delivery/'+id+'.png';
      im.decode().then(()=>{if(im.naturalWidth!==w*n||im.naturalHeight!==h)throw 0;
        const fr=(slot[id]||A[id]).map((s,i)=>{const cv=document.createElement('canvas');cv.width=w;cv.height=h;cv.getContext('2d').drawImage(im,-i*w,0);return [s,{cv,ax,ay}]});
        for(const [s,o] of fr)Object.assign(s,o);sheetOn[id]='ok'}).catch(()=>{delete sheetOn[id]})}}
  /* a house seen from the street: 100 along the street, its front on the right side of the model (u=0), 56 deep */
  function house(k){
    const wall=[0xf0d9a4,0xe59a72,0xf4efe2,0x9cc3cf,0xd98f8a,0xc9d39a][k],shut=[0x3b6e4a,0x2f5a8a,0x2f6fb0,0xb5402e,0x4a3a2a,0x7a3a5a][k],hi=[46,60,60,46,60,46][k],flat=k===2||k===4,door=[0x7e1d14,0x2a4a7a,0x1f4f9c,0x7a4520,0x2e6a4a,0x8a2a20][k];
    const win=(v,z,cv,cz)=>{const a=Math.abs(v-cv),b=z-cz;if(b<-1||b>15||a>11.5)return null;if(a>6.5)return b<0||b>14?null:(b*2|0)%4?shut:shade(shut,.8);if(a>5.5||b<0||b>14)return 0xfff8e8;return a<.5||Math.abs(b-7)<.5?0xfff8e8:b>9-a*.6?0xbfe6f0:0x5f9fb8};
    const front=(v,z)=>{if(Math.abs(v)<=8&&z<=24)return Math.abs(v)>6.8||z>22.8?0xfff8e8:z>16&&Math.abs(v)<4.5?0xffe7a0:v>3.5&&v<5&&z>10&&z<11.5?0xffd34a:door;
      const w=win(v,z,-31,13)??win(v,z,31,13)??(hi>50?win(v,z,-31,38)??win(v,z,31,38)??win(v,z,0,38):null);if(w!=null)return w;
      if(k===2){const a=((v+60)%8+8)%8-4,b=(z%8+8)%8-4,m=Math.abs(a)+Math.abs(b);return m<1.6?0x1f4f9c:Math.abs(m-4)<.7?0x6f9fd0:0xf4f7fa}   // azulejo tiles
      if(k===4)return z%4<.6||((v+(z/4|0)%2*4+80)%8)<.6?0xc9a08c:0xb0573e;   // brick
      return z<5?shade(wall,.8):wall};
    const side=(u,z)=>{const w=win(u,z,-28,13);return w??(z<5?shade(wall,.8):k===4?front(u*1.01+200,z):wall)};
    return model(M=>{M.shadow(-56,-50,10,-40);M.shadow(0,-50,9,54);
      M.box(-56,-50,0,0,50,hi,wall,{east:front,south:side,top:flat?0xb8a88c:wall});
      M.box(-8,-9,0,0,9,0,0xd8c39a);M.box(0,-9,0,7,9,1.5,0xcfc3ae);   // the doorstep
      M.box(0,-11,25,8,11,26.5,k%2?0xc4352a:0x2e7b2c,{top:(u,v)=>((v+44)/4|0)%2?0xfff6e0:k%2?0xc4352a:0x2e7b2c,east:(v,z)=>((v+44)/4|0)%2?0xfff6e0:k%2?0xc4352a:0x2e7b2c});   // awning
      if(hi>50&&k!==2){M.box(0,-10,34,6,10,35.5,0xe9dfca);for(let v=-10;v<=10;v+=2.5)M.box(5,v-.4,35,5.6,v+.4,42,0x2f2a28);M.box(5,-10,42,5.8,10,43,0x2f2a28)}
      if(flat){M.box(-56,-50,hi,-53,50,hi+5,wall);M.box(-3,-50,hi,1,50,hi+5,0xf4efe2);M.box(-56,-50,hi,0,-47,hi+5,0xf4efe2);M.box(-34,10,hi,-22,22,hi+14,0xb0573e)}
      else{const top=22;for(let u=-59;u<=4;u+=.4){const f=1-Math.abs(u+27.5)/31.5,z=hi-2+f*top;
        for(let v=-53;v<=53;v+=.5){const r=(u+59)/4|0,t=((v+60+(r%2)*2)%4);M.put(u,v,z,(u+59)%4<.8?0x8e3a22:t<.7?0xa8472a:0xc75f38);}
        if(u>-56&&u<0)for(let q=hi;q<z-.5;q+=.5)M.put(u,-50,q,shade(wall,.76))}
        M.box(-46,18,hi+6,-38,28,hi+27,0xb0573e,{top:0x5a2a1a})}})}

  /* ---- the street: ground texture and what stands on it ---- */
  const PAL=[];const C=(...cs)=>cs.map(c=>PAL.push(abgr(c))-1);
  const G=C(0x6fa544,0x659b3e,0x7bb04c),WK=C(0xcdbfa6,0xc3b498,0xa99a80),RD=C(0x5c5a63,0x57555e,0x64626b),[IRON,IRON2,LINE,KERB,KERB2,WA,WA2,WA3,STONE,STONE2,CHK,CHK2,OIL,OIL2,HOLE,HOLE2,DIRT]=C(0x8b8f98,0x6c707a,0xf1ead6,0xe6dcc6,0x8f8471,0x3f86b5,0x4a93c1,0x7fbad8,0xd9c9a4,0xc4b28a,0xfff6e0,0x2a1407,0x2b2733,0x4a4560,0x1c1412,0x3a2a22,0x8a6a48);
  const FLOWER=C(0xe8504a,0xffd34a,0xf4efe2,0xc77ad0);
  const blockV=b=>START+b*(BLOCK*PITCH+CROSS),LEN=blockV(BLOCKS)+190;
  function paintGround(g,houses,ents){
    const r=rng(4242),noise=new Uint8Array(4096).map(()=>r()*256);const N=(u,v)=>noise[(u*31+v*57+(u*v>>3))&4095];
    const crossAt=v=>{const q=((v-START)%(BLOCK*PITCH+CROSS)+BLOCK*PITCH+CROSS)%(BLOCK*PITCH+CROSS);return v<START-CROSS?-1:q>=BLOCK*PITCH?q-BLOCK*PITCH:-1};
    for(let v=0;v<LEN;v++){const x=crossAt(v),row=v*UW;for(let i=0;i<UW;i++){const u=i+U0,n=N(i,v);let c;
      if(u>=WATER)c=u<WATER+3?KERB2:((u*3+v+(n>>5))%41<5&&n>90)?WA3:n>150?WA2:WA;
      else if(x>=12&&x<CROSS-12&&u<WALK_R-8)c=RD[n%19===0?2:n&1];                         // the side street
      else if(u>=ROAD_L&&u<ROAD_R){c=RD[n%17===0?2:n&1];if(x<0&&u>=43&&u<45&&v%28<15)c=LINE;if(x<0&&(u===2||u===85))c=LINE}
      else if(u<WALK_L){c=G[n>215?2:n>120?1:0]}
      else if(u<WALK_R){const e=u<ROAD_L?ROAD_L-1-u:u-ROAD_R;c=e<2?KERB:e===2?KERB2:((u+400)%12===0||v%12===0)?WK[2]:WK[n>140?1:0]}
      else c=G[n>215?2:n>120?1:0];
      if(x>=0&&u>=ROAD_L+4&&u<ROAD_R-4&&((x>=0&&x<11)||(x>=CROSS-11))&&(u-4)%12<7)c=LINE;   // zebra crossings
      g[row+i]=c}}
    const at=(u,v,c)=>{u=Math.round(u)-U0;v=Math.round(v);if(u>=0&&u<UW&&v>=0&&v<LEN)g[v*UW+u]=c};
    for(const h of houses){for(let u=HOUSE;u<WALK_L;u++)for(let v=-7;v<=7;v++)at(u,h.v+v,(u+(v>0?3:0))%7===0||v%7===0?STONE2:STONE);
      const f=rng(h.v);for(let i=0;i<16;i++){const u=HOUSE+6+f()*26,v=(f()<.5?-1:1)*(13+f()*34),c=FLOWER[i%4];at(u,h.v+v,c);at(u+1,h.v+v,c)}}
    for(const e of ents){if(e.k==='oil')for(let a=-15;a<=15;a++)for(let b=-15;b<=15;b++){const d=Math.hypot(a/13,b/14)+Math.sin(a*.6+b*.3)*.12;if(d<1)at(e.u+a,e.v+b,d<.55&&(a+b&3)===0?OIL2:OIL)}
      if(e.k==='hole')for(let a=-12;a<=12;a++)for(let b=-12;b<=12;b++){const d=Math.hypot(a/10,b/10)+Math.sin(a*1.1)*.08+Math.cos(b*.9)*.08;if(d<1.12)at(e.u+a,e.v+b,d>.95?DIRT:b>3?HOLE2:HOLE)}
      if(e.k==='manhole'){for(let a=-9;a<=9;a++)for(let b=-9;b<=9;b++){const d=Math.hypot(a,b);if(d<=9)at(e.u+a,e.v+b,d>7?IRON:b>3?HOLE2:HOLE)}   // open, with its iron lid pushed ahead of it
        for(let a=-8;a<=8;a++)for(let b=-8;b<=8;b++){const d=Math.hypot(a,b);if(d<=8)at(e.u+a,e.v+16+b,d>6.6?HOLE2:(a+32)%4<2^(b+32)%4<2?IRON:IRON2)}}}
    const f=LEN-120;for(let u=ROAD_L;u<ROAD_R;u++)for(let v=0;v<16;v++)at(u,f+v,(u/8|0)%2^(v/8|0)%2?CHK:CHK2)}

  function street(level,seed){
    const r=rng(seed*7919+level*101+3),houses=[],ents=[],decor=[],pick=a=>a[r()*a.length|0];
    for(let b=0;b<BLOCKS;b++)for(let i=0;i<BLOCK;i++){const v=blockV(b)+i*PITCH+PITCH/2;houses.push({v,k:r()*6|0,f:r()*3|0,who:r()*3|0})}
    for(let i=1;i<houses.length;i++)if(houses[i].k===houses[i-1].k)houses[i].k=(houses[i].k+1+(r()*4|0))%6;
    // the orders: spread along the street, one in each stretch of houses
    const n=Math.min(6+level-1,10),step=houses.length/n;for(let i=0;i<n;i++)houses[Math.min(houses.length-1,Math.floor(i*step+r()*(step-.6)))].order=true;
    if(houses[0].order){houses[0].order=false;houses[1].order=true}
    houses.forEach(h=>{decor.push({s:'tree',i:r()*3|0,u:HOUSE-14-r()*12,v:h.v+PITCH/2});if(r()<.5)decor.push({s:'tree',i:r()*3|0,u:HOUSE-90,v:h.v+20-r()*40})});
    for(let v=60;v<LEN;v+=150){decor.push({s:'tree',i:r()*3|0,u:134,v:v+r()*30});decor.push({s:'lamp',u:WALK_R-3,v:v+75});if(r()<.5)decor.push({s:'bench',u:124,v:v+50+r()*40})}
    // what is in the way: a new thing every so often, closer together on the higher levels, never two of a kind in a row
    const gap=[215,175,145,138,126][level-1],end=LEN-190;let last='';
    const kinds=[['parked',3],['oncoming',3],['slow',2],['bin',3],['cones',2],['hole',2],['dog',2+level*.4],['oil',1.5],['skater',level>1?2:.6],['ramp',1.6],['flame',1.4]];
    for(let v=START+150;v<end;v+=gap*(.8+r()*.4)){let k;do{let q=r()*kinds.reduce((a,x)=>a+x[1],0);k=kinds.find(x=>(q-=x[1])<=0)[0]}while(k===last);last=k;
      const inCross=((v-START)%(BLOCK*PITCH+CROSS))>BLOCK*PITCH-26,c=r()*5|0;
      if(k==='parked'&&!inCross)ents.push({k:'car',s:'carS',i:c,u:r()<.7?75:13,v,hw:11,hl:23,h:14});
      else if(k==='oncoming')ents.push({k:'car',s:'carO',i:c,u:24,v:v+160,vv:-(38+level*7+r()*14),hw:11,hl:23,h:14,wake:330});
      else if(k==='slow')ents.push({k:'car',s:'carS',i:c,u:64,v,vv:28+r()*14,hw:11,hl:23,h:14,wake:250});
      else if(k==='bin'){ents.push({k:'bin',s:'bin',u:r()<.65?-8-r()*10:98,v,hw:5,hl:5,h:15})}
      else if(k==='cones'){const u=14+r()*46;ents.push({k:'barrier',s:'barrier',u,v:v+6,hw:15,hl:2,h:11});for(const d of [-19,19])ents.push({k:'cone',s:'cone',u:u+d,v,hw:3,hl:3,h:9})}
      else if(k==='hole')ents.push({k:'hole',flat:1,u:14+r()*60,v,hw:8,hl:7,h:1});
      else if(k==='oil')ents.push({k:'oil',flat:1,u:16+r()*56,v,hw:9,hl:9,h:1});
      else if(k==='skater')ents.push({k:'skater',s:'skater',u:r()<.6?-12:22,v:v+90,vv:-34-level*3,hw:4,hl:7,h:20,wake:300,anim:3});
      else if(k==='ramp'){const u=20+r()*46;ents.push({k:'ramp',s:'ramp',u,v,hw:13,hl:10,h:0});ents.push({k:'barrier',s:'barrier',u:u-1,v:v+38,hw:15,hl:2,h:11})}
      else if(k==='flame')ents.push({k:'flame',s:'flame',u:-6+r()*90,v,hw:6,hl:6,h:14,anim:6});
      else if(k==='dog'){const h=houses.reduce((a,b)=>Math.abs(b.v-v)<Math.abs(a.v-v)?b:a);ents.push({k:'dog',s:'dog',u:-34,v:h.v+3,hw:6,hl:3,h:9,wake:120+r()*30,anim:9,run:34+level*6})}}
    // the pavements have their own things in the way (from their own seed, so the road keeps its layout), or riding
    // along them would be the easy way: against one edge or the other, so there is always a way past but never in a straight line
    const q=rng(seed*6007+level*211+7),STEP=[150,130,114,116,108][level-1];
    for(const [lo,hi,k] of [[-18,-7,1],[91,102,1.15]]){let side=q()<.5,was='';
      for(let v=START+60;v<end;v+=STEP*k*(.8+q()*.4)){const x=((v-START)%(BLOCK*PITCH+CROSS));if(x>BLOCK*PITCH-14)continue;   // not on the side streets
        if(ents.some(e=>Math.abs(e.v-v)<42&&(e.k==='bin'||e.k==='flame')&&Math.abs(e.u-lo-7)<16))continue;
        let s;do s=['manhole','cactus','bin','hydrant'][q()*4|0];while(s===was);was=s;side=q()<.75?!side:side;
        const u=Math.round((side?hi:lo)+q()*4);ents.push(s==='manhole'?{k:s,flat:1,u,v,hw:7,hl:6,h:1}:{k:s,s,u,v,hw:5,hl:5,h:s==='cactus'?24:14})}}
    // people on the zebra crossings
    for(let b=1;b<=BLOCKS-1;b++)for(const d of [-CROSS+5,-5])if(r()<.2+level*.12){const g=r()<.5;ents.push({k:'walker',s:g?'granny':'man',u:r()*80,v:blockV(b)+d,vu:(r()<.5?-1:1)*(12+level*2+r()*6),hw:4,hl:3,h:22,anim:4})}
    return {houses,ents,decor}}

  /* ---- a run ---- */
  let g=null,opt=null,root=null,cv=null,ctx=null,img=null,buf=null,raf=0,ground=null;const key={};
  const $=s=>root.querySelector(s),T=(k,v)=>opt.t('dl.'+k,v),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const sfx=k=>{try{opt.sfx&&opt.sfx(k)}catch(_){}};
  function fresh(){
    const lv=opt.level,S=street(lv,opt.seed||1);ground=ground||new Uint8Array(UW*LEN);paintGround(ground,S.houses,S.ents);
    const orders=S.houses.filter(h=>h.order);
    g={...S,orders,u:24,v:40,z:0,vz:0,sp:V_RUN*.6,steer:0,lives:LIVES,boxes:orders.length+4,fly:[],pops:[],bits:[],time:0,safe:1.5,slip:0,down:0,thr:0,door:0,garden:0,extra:0,camU:32,camV:40,on:false,over:false,t:0};
    g.time=7+(orders[0].v-g.v)/pace()}
  const nextOrder=()=>g.orders.find(h=>!h.got&&!h.miss);
  const pace=()=>75+opt.level*2;   // each delivery gives the time to reach the next order at this pace (V_RUN is 80)
  function settle(h,how){   // an order delivered (door or garden) or missed: the heat for the next one
    const i=g.orders.indexOf(h),nx=g.orders[i+1],gap=((nx?nx.v:LEN-120)-h.v)/pace();
    if(how){h.got=how;g[how]++;g.time+=gap;const p=PAY[how];pop(h.v,-50,34,(how==='door'?T('perfect'):T('garden'))+' +$'+p,how==='door'?'#ffe066':'#fff6e0');sparks(-48,h.v,14,12,[0xffe066,0xff6a4a,0xfff6e0]);sfx('ok')}
    else{h.miss=true;g.time+=gap*.6;pop(g.v,g.u,40,T('missed'),'#ff8a7a');sfx('miss')}}
  const pop=(v,u,z,txt,col)=>g.pops.push({v,u,z,txt,col,t:0});
  const sparks=(u,v,z,n,cs)=>{for(let i=0;i<n;i++)g.bits.push({u,v,z,vu:(Math.random()-.5)*70,vv:(Math.random()-.5)*70,vz:30+Math.random()*60,c:cs[i%cs.length],t:0})};
  function throwBox(){if(!g||!g.on||g.over||g.down>0||g.thr>.12)return;if(!g.boxes){pop(g.v,g.u,34,T('nobox'),'#ff8a7a');g.thr=.4;return}
    g.boxes--;g.thr=.3;g.fly.push({u:g.u-8,v:g.v,z:g.z+17,vu:-150,vv:g.sp*.45,vz:62,t:0});sfx('throw')}
  function crash(e){
    g.lives--;g.down=1.3;g.sp=0;g.z=0;g.vz=0;g.slip=0;sparks(g.u,g.v,10,16,[0xf3e6c6,0xc4352a,0xffd34a,0x8a8a8a]);sfx('crash');
    pop(g.v,g.u,36,T('hit.'+(e.k==='cone'?'barrier':e.k)),'#ff8a7a');if(e.k==='car')e.vv=0;if(g.lives<=0)finish('crashed')}
  function finish(reason){if(g.over)return;g.over=reason;g.end=1.3}
  function step(dt){
    g.t+=dt;
    for(const p of g.pops){p.t+=dt;p.z+=14*dt}g.pops=g.pops.filter(p=>p.t<1.3);
    for(const b of g.bits){b.t+=dt;b.u+=b.vu*dt;b.v+=b.vv*dt;b.z=Math.max(0,b.z+b.vz*dt);b.vz-=220*dt}g.bits=g.bits.filter(b=>b.t<.8);
    // things that move: cars and skaters when the rider gets near, dogs out of the gate, people to and fro
    for(const e of g.ents){if(e.gone)continue;const near=e.v-g.v;
      if(e.wake&&!e.awake&&near<e.wake)e.awake=true;if(e.vv&&(!e.wake||e.awake))e.v+=e.vv*dt;
      if(e.k==='skater'&&e.awake){const o=g.ents.find(o=>!o.gone&&/bin|cactus|hydrant|manhole/.test(o.k)&&o.v<e.v&&e.v-o.v<46&&Math.abs(o.u-e.u)<12);if(o)e.u+=(o.u<-11?1:-1)*46*dt}   // round what stands on the pavement
      if(e.k==='walker'){e.u+=e.vu*dt;if(e.u<-4||e.u>92){e.vu=-e.vu;e.u=clamp(e.u,-4,92)}}
      if(e.k==='dog'&&e.awake&&!e.fed&&e.u<120){if(near>-40&&!e.bark){e.bark=1;pop(e.v,e.u,20,T('woof'),'#fff6e0')}e.u+=e.run*dt;if(near<60&&near>-10)e.v+=clamp(g.v+6-e.v,-1,1)*18*dt}
      if(near<-140)e.gone=true;
      if(e.vv<0&&e.k==='car')for(const o of g.ents)if(o!==e&&!o.gone&&o.vv<0&&o.k==='car'&&o.v<e.v&&e.v-o.v<54)e.v=o.v+54}   // cars queue, never one inside another
    for(const b of g.fly){b.t+=dt;b.u+=b.vu*dt;b.v+=b.vv*dt;b.z+=b.vz*dt;b.vz-=190*dt;
      const dog=g.ents.find(e=>e.k==='dog'&&!e.fed&&!e.gone&&Math.abs(e.u-b.u)<9&&Math.abs(e.v-b.v)<10&&b.z<16);
      if(dog){dog.fed=true;b.done=true;pop(dog.v,dog.u,22,T('dog'),'#ffe066');sfx('ok');continue}
      const h=g.houses.find(h=>Math.abs(h.v-b.v)<50);
      if(b.u<HOUSE+5&&h){b.u=HOUSE+5;b.vu=16;b.vv=0;if(b.vz>0)b.vz=0}                                    // the wall: it drops at its foot
      if(b.z<=0){b.z=0;b.done=true;
        if(h&&b.u<WALK_L+2&&h.order&&!h.got&&!h.miss){settle(h,Math.abs(h.v-b.v)<=15&&b.u<-34?'door':'garden');h.box={u:b.u,v:b.v}}
        else{sparks(b.u,b.v,2,7,[0xf3e6c6,0xc4352a,0xffcf4a]);pop(b.v,b.u,14,h&&h.order?T('already'):b.u<WALK_L+2&&h?T('wrong'):T('splat'),'#ff8a7a');sfx('miss')}}}
    g.fly=g.fly.filter(b=>!b.done);g.thr=Math.max(0,g.thr-dt);
    if(g.over){g.end-=dt;if(g.over==='done'){g.v+=g.sp*dt;g.sp*=1-1.5*dt}if(g.end<=0)result();cam(dt);return}
    g.time-=dt;if(g.time<=0){g.time=0;pop(g.v,g.u,36,T('cold'),'#9fd8ff');finish('cold');return}
    if(g.down>0){g.down-=dt;if(g.down<=0){g.safe=2.2;g.sp=V_SLOW;for(const e of g.ents)if(Math.abs(e.v-g.v)<34&&Math.abs(e.u-g.u)<34&&e.k!=='walker')e.gone=true}cam(dt);return}
    g.safe=Math.max(0,g.safe-dt);g.slip=Math.max(0,g.slip-dt);
    const L=key.left?1:0,R=key.right?1:0,want=key.up?V_FAST:key.down?V_SLOW:V_RUN;
    if(!g.z){g.sp+=clamp(want-g.sp,-130*dt,75*dt);g.steer+=((g.slip?Math.sin(g.t*11)*1.2:R-L)-g.steer)*Math.min(1,dt*11)}
    g.u=clamp(g.u+g.steer*(62+g.sp*.22)*dt,-20,107);g.v+=g.sp*dt;
    if(g.z||g.vz){g.z+=g.vz*dt;g.vz-=150*dt;if(g.z<=0){g.z=0;g.vz=0;sfx('land')}}
    for(const e of g.ents){if(e.gone||Math.abs(e.u-g.u)>e.hw+2||Math.abs(e.v-g.v)>e.hl+6)continue;
      if(e.k==='flame'){e.gone=true;g.time+=4;pop(e.v,e.u,24,T('hot'),'#ffb04a');sparks(e.u,e.v,12,10,[0xff8a2a,0xffe066]);sfx('hot');continue}
      if(e.k==='ramp'){if(!g.z&&!g.vz&&g.v<e.v+2){g.vz=75;g.z=.1;g.sp=Math.max(g.sp,V_RUN);g.extra+=1;pop(e.v+20,e.u,40,T('jump')+' +$1','#ffe066');sfx('jump')}continue}
      if(g.z>e.h||g.safe>0||e.fed)continue;
      if(e.k==='oil'){if(!g.slip){g.slip=.9;sfx('slip');pop(g.v,g.u,32,T('oil'),'#c9b8ff')}continue}
      crash(e);break}
    const nx=nextOrder();if(nx&&g.v>nx.v+46&&!g.fly.some(b=>Math.abs(b.v-nx.v)<70))settle(nx,null);
    if(g.v>LEN-112){if(nx)settle(nx,null);g.sp=V_RUN;finish('done')}
    cam(dt)}
  const cam=dt=>{g.camU+=((32+(g.u-32)*.45)-g.camU)*Math.min(1,dt*5);g.camV=g.v};

  /* ---- drawing ---- */
  function draw(){
    const A=art(),RX=Math.round(W*(W>300?.36:.44)),RY=Math.round(H*.74);
    // the camera in whole pixels, so the ground and the sprites move together
    const ox=Math.round(g.camU+g.camV/2)-RX,oy=Math.round(g.camU/2-g.camV)-RY;
    for(let y=0,i=0;y<H;y++){const Y=y+oy;for(let x=0;x<W;x++,i++){const X=x+ox;let u=Math.floor(.8*X+.4*Y)-U0,v=Math.floor(.4*X-.8*Y);
      if(u<0)u=(u%60+60)%60;else if(u>=UW)u=UW-60+(u-UW)%60;if(v<0)v=(v%60+60)%60;else if(v>=LEN)v=LEN-60+(v-LEN)%60;buf[i]=PAL[ground[v*UW+u]]}}
    ctx.putImageData(img,0,0);
    const X=(u,v)=>Math.round(u+v/2)-ox,Y=(u,v,z=0)=>Math.round(u/2-v-z)-oy,L=[],lo=g.camV-170,hi=g.camV+440,add=(s,u,v,z,d,a)=>s&&L.push({s,u,v,z,d:d??v-u/2,a});
    for(const h of g.houses){if(h.v<lo-60||h.v>hi+60)continue;add(A.house[h.k],HOUSE,h.v,0,h.v+50-HOUSE/2);for(const d of [-29,29])add(A.fence[h.f],WALK_L-2,h.v+d,0);
      if(h.order&&!h.miss)add(A.cust[h.who][h.got?(g.t*7|0)%2:(g.t*3|0)%2],-54,h.v+(h.got?0:0),2);
      if(h.box)add(A.box[0],h.box.u+6,h.box.v,1,h.box.v-h.box.u/2-6)}
    for(const d of g.decor)if(d.v>lo&&d.v<hi)add(d.i!=null?A[d.s][d.i]:A[d.s],d.u,d.v,0);
    for(const e of g.ents)if(!e.gone&&!e.flat&&e.v>lo&&e.v<hi){let s=A[e.s];if(Array.isArray(s))s=s[e.i!=null?e.i:(e.fed||(e.k==='dog'&&!e.awake))?0:(g.t*(e.anim||4)|0)%2];add(s,e.u,e.v,e.k==='flame'?2+Math.sin(g.t*5)*2:0)}
    add(A.arch,44,LEN-112,0,LEN-112+8);
    for(const b of g.fly)add(A.box[(b.t*9|0)%2],b.u,b.v,b.z);
    if(g.down>0||g.over==='crashed')add(A.fall,g.u,g.v,0);else if(!(g.safe>0&&g.on&&(g.t*12|0)%2))add(A.rider[g.steer<-.35?0:g.steer>.35?2:1][g.thr>.1?1:0],g.u,g.v,g.z);
    ctx.fillStyle='rgba(20,10,20,.38)';for(const b of g.fly)ctx.fillRect(X(b.u,b.v)-4,Y(b.u,b.v)-1,8,3);if(g.z)ctx.fillRect(X(g.u,g.v)-8,Y(g.u,g.v)-3,16,6);
    L.sort((a,b)=>b.d-a.d);for(const o of L){const x=X(o.u,o.v)-o.s.ax,y=Y(o.u,o.v,o.z)-o.s.ay;if(x<W&&y<H&&x+o.s.cv.width>0&&y+o.s.cv.height>0)ctx.drawImage(o.s.cv,x,y)}
    // the customers who ordered: a bouncing pizza sign over the door, the next one bigger
    const nx=nextOrder();for(const h of g.orders)if(!h.got&&!h.miss&&h.v<hi){const x=X(-50,h.v),y=Y(-50,h.v,42)+Math.round(Math.sin(g.t*6)*2),k=h===nx;
      ctx.fillStyle='#1d0f0a';ctx.beginPath();ctx.arc(x,y,k?10:7,0,7);ctx.fill();ctx.fillStyle=k?'#ffe066':'#e9d2a2';ctx.beginPath();ctx.arc(x,y,k?8.5:6,0,7);ctx.fill();
      ctx.fillStyle='#c4352a';ctx.beginPath();ctx.moveTo(x-5,y-4);ctx.lineTo(x+5,y-4);ctx.lineTo(x,y+6);ctx.fill();ctx.fillStyle='#b97a3c';ctx.fillRect(x-5,y-5,11,2);
      if(k){ctx.fillStyle='#1d0f0a';ctx.fillRect(x-4,y+11,9,3);ctx.fillRect(x-2,y+14,5,3);ctx.fillStyle='#ffe066';ctx.fillRect(x-3,y+11,7,2);ctx.fillRect(x-1,y+13,3,3)}}
    for(const b of g.bits){ctx.fillStyle='#'+b.c.toString(16).padStart(6,'0');ctx.fillRect(X(b.u,b.v),Y(b.u,b.v,b.z),2,2)}
    ctx.font="8px 'Silkscreen',monospace";ctx.textAlign='center';for(const p of g.pops){const w=ctx.measureText(p.txt).width/2,x=clamp(X(p.u,p.v),w+3,W-w-3),y=clamp(Y(p.u,p.v,p.z),46,H-6);
      ctx.fillStyle='#1d0f0a';for(const [a,b] of [[-1,0],[1,0],[0,-1],[0,1],[1,1]])ctx.fillText(p.txt,x+a,y+b);ctx.fillStyle=p.col;ctx.fillText(p.txt,x,y)}
    hud()}
  let hudKey='';
  function hud(){const s=Math.ceil(g.time),done=g.door+g.garden,k=[s,g.lives,g.boxes,done,Math.round(g.v/LEN*60)].join();if(k===hudKey)return;hudKey=k;
    $('.dl-t').textContent=s+'s';$('.dl-heat i').style.width=clamp(g.time/25*100,0,100)+'%';$('.dl-heat').classList.toggle('low',g.time<6);
    $('.dl-n').textContent=done+'/'+g.orders.length;$('.dl-b').textContent='×'+g.boxes;$('.dl-l').innerHTML='♥'.repeat(Math.max(0,g.lives))+`<s>${'♥'.repeat(LIVES-Math.max(0,g.lives))}</s>`;$('.dl-prog i').style.width=clamp(g.v/(LEN-112)*100,0,100)+'%'}
  let last=0;
  function loop(ts){if(!root)return;raf=requestAnimationFrame(loop);const dt=Math.min(.05,(ts-last)/1000||0);last=ts;if(g.on)step(dt);else g.t+=dt;if(root)draw()}
  function fit(){const r=$('.dl-stage').getBoundingClientRect();W=clamp(Math.round(H*r.width/Math.max(1,r.height)),190,600);cv.width=W;cv.height=H;ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;img=ctx.createImageData(W,H);buf=new Uint32Array(img.data.buffer);
    const k=Math.min(r.width/W,r.height/H);cv.style.width=Math.floor(W*k)+'px';cv.style.height=Math.floor(H*k)+'px'}

  /* ---- screens ---- */
  const card=h=>{const c=$('.dl-card');c.innerHTML=h;c.hidden=false;const b=c.querySelector('button');if(b)b.focus({preventScroll:true})};
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function intro(){fresh();hudKey='';card(`<h2>${esc(T('title'))}</h2><p class="dl-lv">${esc(T('level',{n:opt.level}))}</p><p>${esc(T('lead',{n:g.orders.length}))}</p><ul><li>${esc(T('how1'))}</li><li>${esc(T('how2'))}</li><li>${esc(T('how3'))}</li></ul><p class="dl-k">${esc(T('keys'))}</p>${opt.paid?'':`<p class="dl-k">${esc(T('practice'))}</p>`}<button data-d="go" class="go">${esc(T('start'))}</button>`)}
  function result(){
    if(g.shown)return;g.shown=true;g.on=false;const n=g.door+g.garden,all=n===g.orders.length,ok=g.over==='done',sec=ok?Math.floor(g.time):0;
    const pay=Math.round((g.door*PAY.door+g.garden*PAY.garden+(ok&&all?PAY.all:0)+sec*PAY.sec+g.extra)*100)/100,up=ok&&n>=g.orders.length*.75&&opt.level<MAX_LV;
    const row=(k,q,m)=>`<tr><td>${esc(T(k))}</td><td>${q}</td><td>$${m.toFixed(2)}</td></tr>`,was=opt.paid;
    opt.onEnd&&opt.onEnd({done:n,orders:g.orders.length,door:g.door,garden:g.garden,time:sec,pay,reason:g.over,up});if(up)opt.level++;opt.paid=false;opt.seed=(opt.seed||1)+1;
    sfx(ok&&n?'win':'lose');
    card(`<h2>${esc(T('r.'+(ok?(all?'all':'done'):g.over)))}</h2><p>${esc(T('r.count',{a:n,b:g.orders.length}))}</p><table>${row('r.door',g.door,g.door*PAY.door)}${row('r.garden',g.garden,g.garden*PAY.garden)}${g.extra?row('r.jumps',g.extra,g.extra):''}${ok?row('r.time',sec+'s',sec*PAY.sec):''}${ok&&all?row('r.bonus','',PAY.all):''}</table>
      <p class="dl-pay">${was?'+$'+pay.toFixed(2):'$'+pay.toFixed(2)+' · '+esc(T('r.practice'))}</p>${up?`<p class="dl-lv">${esc(T('r.up',{n:opt.level}))}</p>`:''}<div class="dl-row"><button data-d="again" class="go">${esc(T('again'))}</button><button data-d="quit">${esc(T('back'))}</button></div>`)}
  function start(){$('.dl-card').hidden=true;g.on=true;last=performance.now();for(const k in key)key[k]=false;document.activeElement&&document.activeElement.blur()}
  const pause=()=>{if(!g||!g.on||g.over)return;g.on=false;card(`<h2>${esc(T('paused'))}</h2><div class="dl-row"><button data-d="resume" class="go">${esc(T('resume'))}</button><button data-d="quit">${esc(T('quit'))}</button></div>`)};
  const KEYS={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',a:'left',d:'right',w:'up',s:'down',A:'left',D:'right',W:'up',S:'down'};
  const onKey=e=>{if(!root)return;const dn=e.type==='keydown',k=KEYS[e.key];e.stopPropagation();
    if(k){e.preventDefault();key[k]=dn;return}
    if(e.key===' '&&g.on){e.preventDefault();if(dn&&!e.repeat)throwBox()}
    else if(dn&&!e.repeat&&(e.key==='Escape'||e.key==='p'||e.key==='P')){e.preventDefault();g.on?pause():$('[data-d=resume]')?start():e.key==='Escape'&&close()}};
  const onHide=()=>{if(document.hidden)pause()};
  const CSS=`.dl{position:fixed;inset:0;z-index:900;background:#1d0f0a;display:flex;flex-direction:column;color:#fff6e0;font:16px 'PM Digits','Pixelify Sans',system-ui,sans-serif;user-select:none;-webkit-user-select:none;touch-action:none;overscroll-behavior:none}
.dl-hud{display:flex;gap:6px 10px;align-items:center;padding:8px max(12px,env(safe-area-inset-right)) 6px max(12px,env(safe-area-inset-left));background:linear-gradient(#7a4520,#4a260f);border-bottom:3px solid #2a1407;font-size:18px}
.dl-hud b{font-weight:400}.dl-hud span{white-space:nowrap}.dl-heat{flex:1 1 40px;height:14px;background:#2a1407;border:2px solid #e3b34a;min-width:30px}.dl-heat i{display:block;height:100%;background:linear-gradient(90deg,#c4352a,#ffb04a)}.dl-heat.low{animation:dlb .4s steps(2) infinite}@keyframes dlb{50%{border-color:#ff5a3a}}
.dl-t{min-width:2.4em}.dl-l{color:#ff6a5a;letter-spacing:1px}.dl-l s{color:#6c5233;text-decoration:none}.dl-hud svg{width:18px;height:18px;vertical-align:-3px;margin-right:4px}
.dl-prog{height:5px;background:#2a1407}.dl-prog i{display:block;height:100%;background:#8cff73}
.dl-stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative}.dl-stage canvas{image-rendering:pixelated;display:block}
.dl button{font:14px 'Silkscreen',monospace;color:#3a2706;background:linear-gradient(#fbe39a,#e3b34a);border:3px solid #2a1407;box-shadow:inset 0 -4px 0 #94661a;padding:10px 14px;min-height:44px;cursor:pointer;touch-action:none}
.dl button.go{color:#fff6e0;background:linear-gradient(#e8705a,#c4352a);box-shadow:inset 0 -4px 0 #7e1d14}.dl button:focus-visible{outline:3px solid #fff6e0}
.dl .dl-x{min-height:0;padding:5px 9px}
.dl-pad{display:none;justify-content:space-between;align-items:center;gap:8px;padding:10px max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));background:#4a260f;border-top:3px solid #2a1407}.dl-pad>div{display:flex;gap:8px}.dl-col{flex-direction:column}
.dl-pad button{width:62px;height:72px;font-size:22px;padding:0}.dl-col button{height:40px;min-height:40px;width:54px;font-size:15px}.dl-pad .go{width:84px;font-size:13px}.dl-pad button.hit{filter:brightness(.8)}
@media (pointer:coarse){.dl-pad{display:flex}}@media (pointer:coarse) and (max-height:500px){.dl-pad{position:absolute;left:0;right:0;bottom:0;background:none;border:0;pointer-events:none}.dl-pad button{pointer-events:auto;opacity:.85}}
.dl-card{position:absolute;inset:0;margin:auto;height:fit-content;max-height:96%;overflow:auto;width:min(420px,92%);background:#f3e6c6;color:#2c1a0b;border:4px solid #7a4520;outline:3px solid #2a1407;padding:18px;line-height:1.45;touch-action:pan-y;user-select:text}.dl-card[hidden]{display:none}
.dl-card h2{font:20px 'Silkscreen',monospace;margin:0 0 8px}.dl-card p{margin:0 0 10px}.dl-card ul{margin:0 0 10px;padding-left:20px}.dl-k{color:#6c5233;font-size:15px}.dl-lv{color:#b02c20}.dl-card table{width:100%;border-collapse:collapse;margin-bottom:10px}.dl-card td{padding:4px 0;border-bottom:1px dashed #c8ad7c}.dl-card td:nth-child(n+2){text-align:right}.dl-pay{font-size:28px;color:#2e7b2c}.dl-row{display:flex;gap:10px;flex-wrap:wrap}`;
  const IC={box:'<svg viewBox="0 0 18 18" aria-hidden="true"><path fill="#2a1407" d="M1 5h16v10H1z"/><path fill="#f3e6c6" d="M2 6h14v8H2z"/><path fill="#c4352a" d="M2 6h14v2H2zM7 10h4v2H7z"/></svg>',house:'<svg viewBox="0 0 18 18" aria-hidden="true"><path fill="#c75f38" d="M9 1l8 8H1z"/><path fill="#f3e6c6" d="M3 9h12v8H3z"/><path fill="#7e1d14" d="M7 11h4v6H7z"/></svg>'};
  function open(o){
    if(root)close();opt={level:1,paid:true,...o};opt.level=clamp(opt.level||1,1,MAX_LV);
    root=document.createElement('div');root.className='dl';root.setAttribute('role','dialog');root.setAttribute('aria-label',T('title'));
    root.innerHTML=`<style>${CSS}</style><div class="dl-hud"><b class="dl-t"></b><div class="dl-heat" title="${esc(T('heat'))}"><i></i></div><span>${IC.house}<b class="dl-n"></b></span><span>${IC.box}<b class="dl-b"></b></span><span class="dl-l"></span><button class="dl-x" data-d="pause" aria-label="${esc(T('pause'))}">II</button></div><div class="dl-prog"><i></i></div>
      <div class="dl-stage"><canvas></canvas><div class="dl-card" hidden></div></div>
      <div class="dl-pad"><div><button data-k="left" aria-label="${esc(T('left'))}">◀</button><button data-k="right" aria-label="${esc(T('right'))}">▶</button></div><div class="dl-col"><button data-k="up" aria-label="${esc(T('fast'))}">▲</button><button data-k="down" aria-label="${esc(T('slow'))}">▼</button></div><div><button class="go" data-k="throw">${esc(T('throw'))}</button></div></div>`;
    document.body.appendChild(root);cv=$('canvas');fit();loadSheets();
    root.addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(!b)return;e.stopPropagation();const d=b.dataset.d;if(d==='go'||d==='resume')start();else if(d==='pause')pause();else if(d==='again')intro();else if(d==='quit')close()});
    for(const b of root.querySelectorAll('[data-k]')){const k=b.dataset.k,off=()=>{b.classList.remove('hit');if(k!=='throw')key[k]=false};
      b.addEventListener('pointerdown',e=>{e.preventDefault();b.classList.add('hit');if(k==='throw')throwBox();else key[k]=true;try{b.setPointerCapture(e.pointerId)}catch(_){}});for(const n of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,off);b.addEventListener('contextmenu',e=>e.preventDefault())}
    window.addEventListener('keydown',onKey,true);window.addEventListener('keyup',onKey,true);window.addEventListener('resize',fit);document.addEventListener('visibilitychange',onHide);
    intro();last=performance.now();raf=requestAnimationFrame(loop)}
  function close(){if(!root)return;cancelAnimationFrame(raf);window.removeEventListener('keydown',onKey,true);window.removeEventListener('keyup',onKey,true);window.removeEventListener('resize',fit);document.removeEventListener('visibilitychange',onHide);
    root.remove();root=null;g=null;opt.onClose&&opt.onClose()}
  return {open,close,art,sheetOn,key,LEN,MAX_LV,run:()=>g,throwBox,tick:step}})();   // run(), tick(): for the tests
