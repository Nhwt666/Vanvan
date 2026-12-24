/* Cucu & Vanvan | Winter observatory. WebGL2 with the original SVG as fallback. */
(function () {
  'use strict';
  if (window.__noelGlobeFX && window.__noelGlobeFX.canvas && window.__noelGlobeFX.canvas.isConnected) return;

  var img = document.querySelector('#globe-btn img') || document.querySelector('.globe-rig img') || document.getElementById('globe');
  if (!img) return;
  var host = img.closest('#globe-btn') || img.closest('.globe-rig');
  if (!host) return;

  /* ---------- shared overlay styles ---------- */
  if (!host.matches('button')) host.style.cursor = 'pointer';

  var style = document.createElement('style');
  style.id = 'globe-fx-style';
  style.textContent =
    '.globe-fx-canvas{position:absolute;inset:0;width:100%!important;height:100%!important;display:block;pointer-events:none;z-index:6;-webkit-user-drag:none}' +
    '#globe-btn,.globe-rig{isolation:isolate}#globe-btn:has(canvas[data-ready]){touch-action:pan-y pinch-zoom}' +
    '#globe-btn:has(canvas[data-ready]) img{clip-path:inset(69.5% 0 0)}';
  document.head.appendChild(style);

  // Transparent fireworks layer in the 720 × 780 artwork's coordinate system.
  // It also runs over the SVG when WebGL2 is unavailable.
  function installFireworks(){
    const layer=document.createElement('canvas');
    layer.className='globe-fireworks';
    layer.setAttribute('aria-hidden','true');
    layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:7';
    const ctx=layer.getContext('2d');
    if(!ctx)return;
    host.appendChild(layer);
    const shells=[];
    const rand=(lo,hi)=>lo+(hi-lo)*Math.random();
    const tau=Math.PI*2;
    let frameId=0, lastShape=-1, lastHue=-1;
    function newShell(){
      // Keep the whole burst in the upper hemisphere, clear of the characters.
      const shape=(lastShape+1+Math.floor(rand(0,lastShape<0?6:5)))%6;
      lastShape=shape;
      const hue=lastHue<0?rand(0,360):(lastHue+rand(53,307))%360;
      lastHue=hue;
      const previous=shells[shells.length-1];
      let offset=rand(-129,129);
      if(previous){
        // Sample uniformly outside a gap around the last launch.
        const left=Math.max(-129,previous.x-360-93);
        const right=Math.min(129,previous.x-360+93);
        offset=rand(-129,129-(right-left));
        if(offset>=left)offset+=right-left;
      }
      const radius=rand(52,Math.min(103,112-.31*Math.abs(offset)));
      const x=360+offset,y=rand(300-Math.sqrt((241-radius)**2-offset**2),280-radius*.82);
      const spin=rand(-.45,.45),rotation=rand(0,tau);
      const colors=[hue,hue+rand(26,132),rand(28,51)];
      const petals=Math.floor(rand(5,9)),count=Math.round(radius*rand(.87,1.42));
      const sparks=[];
      for(let i=0;i<count;i++){
        const u=i/count;
        let a=tau*u, r=1, stretch=1;
        // Peony, double ring, star, willow, flower, pinwheel.
        switch(shape){
          case 0: r=Math.sqrt(rand(.025,1)); break;
          case 1: r=i%3===0?.54:1; stretch=i%3===0?1:.84; break;
          case 2: {
            const t=u*10, k=Math.floor(t), f=t-k;
            const r1=k%2?.43:1,r2=1.43-r1;
            const dx=r1*(1-f)+r2*f*Math.cos(tau/10),dy=r2*f*Math.sin(tau/10);
            r=Math.hypot(dx,dy); a=k*tau/10+Math.atan2(dy,dx); break;
          }
          case 3: a=rand(.08,Math.PI-.08); r=rand(.54,1); break;
          case 4: r=.38+.62*Math.abs(Math.cos(a*petals*.5)); break;
          case 5: r=.15+.85*u; a=i%5*tau/5+u*2.5; break;
        }
        a+=shape===3?0:shape===2?Math.PI/2+spin:rotation;
        r*=radius*rand(.964,1.036);
        const h=colors[i%9===0?2:shape===1?(i%3===0?1:0):i%4===0?1:0]+rand(-8,8);
        sparks.push({a,r,stretch,life:rand(.86,1.32),w:rand(1.1,2.5),phase:rand(0,tau),
          color:'hsl('+h+' 100% 64%)',hot:'hsl('+h+' 100% 88%)'});
      }
      return {start:performance.now(),x,y,x0:rand(276,452),rise:rand(.39,.63),bend:rand(-34,34),
        hue,spin,shape,sparks,radius,gravity:shape===3?122:rand(27,53)};
    }
    function glow(x,y,r,color,alpha){
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color);g.addColorStop(1,'transparent');
      ctx.globalAlpha=alpha;ctx.fillStyle=g;
      ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    function drawShell(shell,age){
      const {x,y,rise,x0,bend,shape,spin,gravity,radius}=shell;
      const t=age-rise;
      if(t<.19){
        for(let i=33;i>=0;i--){
          const f=(age-i*.0055)/rise;
          if(f<0||f>1)continue;
          const px=x0+(x-x0)*f+Math.sin(f*Math.PI)*bend;
          const py=300+(y-300)*f*(1.65-.65*f);
          glow(px,py,i===0?12:3.5,'#ffc366',1-i/34);
          ctx.fillStyle='#fff5d4';ctx.fillRect(px-1.5,py-1.5,3,3);
        }
      }
      if(t<0)return;
      if(t<.45)glow(x,y,radius*.85,'hsl('+shell.hue+' 100% 62%)',.44*(1-t/.45));
      if(t<.14)glow(x,y,29,'#fff7c9',1-t/.14);
      ctx.lineCap='round';
      for(const p of shell.sparks){
        const life=t/p.life;
        if(life>=1)continue;
        const fade=(1-life*life)*(.83+.17*Math.sin(p.phase+t*24));
        // Drag decelerates the stars; gravity bends their fading trails.
        let px,py;
        ctx.beginPath();
        for(let j=3;j>=0;j--){
          const dt=Math.max(0,t-j*(shape===3?.092:.062));
          const angle=p.a+spin*dt*(shape===5?3:.34);
          const distance=p.r*(1-Math.exp(-dt*5.2));
          px=x+distance*Math.cos(angle);
          py=y-distance*Math.sin(angle)*p.stretch+gravity*dt*dt;
          ctx.lineTo(px,py);
        }
        ctx.strokeStyle=p.color;ctx.lineWidth=p.w;ctx.globalAlpha=fade*.83;ctx.stroke();
        ctx.fillStyle=p.hot;ctx.globalAlpha=fade;
        ctx.beginPath();ctx.arc(px,py,p.w,0,tau);ctx.fill();
        if(p.w>1.85)glow(px,py,7,p.color,fade*.47);
      }
    }
    function paint(now){
      frameId=0;
      ctx.clearRect(0,0,720,780);
      if(isPaused()||!host.isConnected){shells.length=0;return;}
      ctx.globalCompositeOperation='lighter';
      for(let i=shells.length-1;i>=0;i--){
        const s=shells[i],age=Math.max(0,(now-s.start)/1000);
        if(age>s.rise+1.32){shells.splice(i,1);continue;}
        if(age<.85){
          ctx.save();
          const radius=220+age*108;
          ctx.globalAlpha=.94*(1-(age/.85)**2)**2;
          const gold=ctx.createRadialGradient(360,296,radius-21,360,296,radius+21);
          gold.addColorStop(0,'#ffb32900');
          gold.addColorStop(.42,'#ffc34f52');
          gold.addColorStop(.5,'#ffde86');
          gold.addColorStop(.58,'#ffc34f52');
          gold.addColorStop(1,'#ffb32900');
          ctx.fillStyle=gold;
          ctx.fillRect(0,0,720,620);
          ctx.restore();
        }
        ctx.save();
        ctx.beginPath();ctx.arc(360,296,238,0,tau);ctx.clip();
        drawShell(s,age);
        ctx.restore();
      }
      if(shells.length)frameId=requestAnimationFrame(paint);
    }
    function launch(){
      if(isPaused())return;
      const w=Math.round(host.clientWidth*Math.min(window.devicePixelRatio||1,3));
      if(!w)return;
      if(layer.width!==w||!frameId){
        layer.width=w;layer.height=Math.round(w*780/720);
        ctx.setTransform(w/720,0,0,layer.height/780,0,0);
      }
      if(shells.length>=24)shells.shift();
      const shell=newShell();
      shells.push(shell);
      host.dispatchEvent(new CustomEvent('firework-launch',{
        detail:{at:shell.start+shell.rise*1000,pan:(shell.x-360)/200}
      }));
      if(!frameId)frameId=requestAnimationFrame(paint);
    }
    host.title='Chạm để bắn pháo hoa ✦';
    host.addEventListener('click',launch);
    return launch;
  }
  const launch=installFireworks();

  var canvas = document.createElement('canvas');
  canvas.className = 'globe-fx-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  var gl = null;
  try {
    gl = canvas.getContext('webgl2', {alpha:true, antialias:false, premultipliedAlpha:true, powerPreference:'high-performance', preserveDrawingBuffer:false});
  } catch (e) { gl = null; }

  /* If WebGL2 is unavailable, leave the original animated SVG in charge. */
  if (!gl) { canvas.remove(); return; }

  var TAU = 6.28318530718;

  function makeShader(type, source) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(sh);
      if (window.console && console.warn) console.warn('globe-fx shader: ' + log);
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }
  function makeProgram(vsSource, fsSource, attribs) {
    var vs = makeShader(gl.VERTEX_SHADER, vsSource);
    var fs = makeShader(gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    if (attribs) for (var i = 0; i < attribs.length; i++) gl.bindAttribLocation(prog, i, attribs[i]);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      if (window.console && console.warn) console.warn('globe-fx link: ' + gl.getProgramInfoLog(prog));
      return null;
    }
    gl.deleteShader(vs); gl.deleteShader(fs);
    return prog;
  }

  // The scene uses globe radii as units. +Z points toward the viewer.
  const mesh = [], lights = [];
  let seed = 24122026;
  function random() {
    seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
    return seed / 4294967296;
  }
  const rgb = c => [(c>>16)/255, ((c>>8)&255)/255, (c&255)/255];
  const snow = 0xf0f8ff, brass = 0xd19449, timber = 0x692f26, dark = 0x271b25;
  let rig=[0,0,0,0];
  function face(a,b,c,color,d,gain=1) {
    const u=b.map((x,i)=>x-a[i]), v=c.map((x,i)=>x-a[i]);
    let nx=u[1]*v[2]-u[2]*v[1], ny=u[2]*v[0]-u[0]*v[2], nz=u[0]*v[1]-u[1]*v[0];
    const len=Math.hypot(nx,ny,nz)||1;
    const attr=[nx/len,ny/len,nz/len,...rgb(color),gain];
    for (const p of d?[a,b,c,a,c,d]:[a,b,c]) mesh.push(...p,...attr,...rig);
  }
  function box(x,y,z,w,h,l,col,angle=0,gain=1) {
    const cs=Math.cos(angle),sn=Math.sin(angle);
    const p=Array.from({length:8},(_,i)=>{
      const a=i&1?w/2:-w/2,b=i&2?h/2:-h/2;
      return [x+a*cs-b*sn,y+a*sn+b*cs,z+(i&4?l:-l)/2];
    });
    for(const [a,b,c,d] of [[4,5,7,6],[1,0,2,3],[2,6,7,3],[0,1,5,4],[1,3,7,5],[0,4,6,2]])
      face(p[a],p[b],p[c],col,p[d],gain);
  }
  function cone(x,y,z,r,R,h,col,n=12,phase=0,gain=1) {
    const pt=(i,k)=>[x+(k?R:r)*Math.sin(i*TAU/n+phase),y+k*h,z+(k?R:r)*Math.cos(i*TAU/n+phase)];
    for(let i=0;i<n;i++){
      const a=pt(i,0),b=pt(i+1,0),c=pt(i+1,1),d=pt(i,1);
      face(a,b,c,col,d,gain);
      if(R)face([x,y+h,z],d,c,col,null,gain);
    }
  }
  function oval(x,y,z,w,h,l,col,gain=1) {
    function pt(i,j) {
      const t=i*TAU/12, a=(j/8-.5)*Math.PI;
      return [x+w*Math.sin(t)*Math.cos(a), y+h*Math.sin(a), z+l*Math.cos(t)*Math.cos(a)];
    }
    for(let j=0;j<8;j++)for(let i=0;i<12;i++)
      face(pt(i,j),pt(i+1,j),pt(i+1,j+1),col,pt(i,j+1),gain);
  }
  function lamp(x,y,z,size,color=0xffad46) {
    lights.push(x,y,z,size,...rgb(color),random()*6.28);
  }
  function floor(x,z){return -.467-.16*z-.132*(x*x+z*z)+.014*Math.sin(10*x+5*z)}
  const ground=(i,j)=>{
    const x=i/20,z=j/20;
    return [x,floor(x,z),z];
  };
  for(let i=-27;i<27;i++)for(let j=-18;j<22;j++)
    face(ground(i,j),ground(i,j+1),ground(i+1,j+1),0xb2c7e8,ground(i+1,j));
  // A small chalet with individually stacked timbers, frosted eaves and mullions.
  function cabin(x,y,z) {
    for(let j=0;j<14;j++){
      const w=j<8?.45:.45-(j-7)*.07;
      box(x,y+.019+j*.038,z-.18,w,.037,.36,j%2?0x994838:0x873727);
    }
    for(const side of [-1,1]){
      const a=-side*.74;
      box(x+.146*side,y+.396,z-.18,.413,.044,.49,dark,a);
      box(x+.146*side,y+.428,z-.18,.432,.055,.505,snow,a);
      for(let i=1;i<13;i++){
        const u=i/12;
        const X=x+side*.29*u,Y=y+.55-u*.265;
        oval(X,Y,z+.073,.018,.015+random()*.018,.013,snow);
        if(i%2){
          oval(X,Y-.058,z+.084,.007,.009,.007,0xffdf79,2);
          lamp(X,Y-.058,z+.085,.078);
        }
      }
      box(x+.212*side,y+.15,z+.002,.026,.30,.03,0x512923);
    }
    box(x+.138,y+.482,z-.21,.069,.244,.076,0x75352d);
    box(x+.138,y+.61,z-.21,.096,.032,.10,snow);
    box(x-.10,y+.101,z+.012,.111,.21,.022,0x361b21);
    box(x-.10,y+.096,z+.027,.088,.18,.018,0x783425);
    oval(x-.073,y+.083,z+.04,.008,.008,.007,brass,1.4);
    box(x-.10,y+.012,z+.061,.154,.021,.083,snow);
    function windowPane(X,Y,w,h) {
      box(X,Y,z+.012,w+.037,h+.035,.029,dark);
      box(X,Y,z+.029,w,h,.01,0xffbd53,1.6);
      box(X,Y,z+.04,.009,h,.012,timber);
      box(X,Y,z+.04,w,.009,.012,timber);
      box(X,Y-h/2-.012,z+.046,w+.044,.015,.044,snow);
      lamp(X,Y,z+.065,w*2.45);
    }
    windowPane(x+.091,y+.157,.125,.106);
    windowPane(x,y+.362,.073,.069);
    for(let i=0;i<16;i++){
      const a=i*TAU/16;
      oval(x-.10+.032*Math.cos(a),y+.14+.031*Math.sin(a),z+.041,.009,.012,.009,i%4?0x145043:0xdc3441);
    }
  }
  cabin(.251,-.49,.045);
  // Saplings along the path and a low snow-capped split-rail fence.
  for(let i=0;i<6;i++){
    const x=.369+i*.082,z=.47-.045*i,y=floor(x,z);
    box(x,y+.066,z,.024,.15,.028,0x693629);
    oval(x,y+.143,z,.023,.011,.023,snow);
    if(i<5){
      for(let k=0;k<2;k++){
        box(x+.046,y+.042+k*.056,z-.022,.11,.022,.025,0x884435);
        box(x+.046,y+.055+k*.056,z-.022,.106,.006,.027,snow);
      }
    }
  }
  function fir(x,z,h,lit){
    const y=floor(x,z)-.026;
    cone(x,y,z,h*.043,.005,h*.57,timber,7);
    for(let i=0;i<5;i++){
      const r=(.262-i*.035)*h,base=y+(.074+i*.162)*h;
      const a=random()*.5;
      // Pointed branch tips and uneven caps, with darker, recessed undersides.
      const apex=[x,base+.356*h,z], rim=[], frost=[];
      for(let j=0;j<24;j++){
        const t=j*TAU/24+a;
        const length=r*(j%2?.70:.91+random()*.15);
        const pt=(dy,k)=>[x+Math.sin(t)*length*k,base+dy*h,z+Math.cos(t)*length*k];
        rim.push(pt(j%2?.044:-.028*random(),1));
        frost.push(pt((j%2?.126:.052)+random()*.052,.83+random()*.13));
      }
      for(let j=0;j<24;j++){
        const next=(j+1)%24;
        face(rim[j],rim[next],apex,j%2?0x063632:0x0c594c);
        face(frost[j],frost[next],apex,lit?(j%2?0x93b6c9:0xd0edef):0x567997);
      }
      if(lit)for(let j=0;j<5-i*.65;j++){
        const t=(j/(4-i*.65)-.5)*2.45+i*.22;
        const X=x+Math.sin(t)*r,Y=base+h*(.02+.026*Math.sin(t*2+i)),Z=z+Math.cos(t)*r;
        lamp(X,Y,Z,.121,i%2?0xff8c2e:0xffd65f);
      }
    }
  }
  for(let i=0;i<22;i++)fir(-1.15+i*.109,-.61-random()*.22,.34+random()*.245,false);
  for(const [x,z,h] of [[-.79,-.24,.68],[-.52,-.37,.666],[-.31,-.22,.46],[-.11,-.4,.52],[.69,-.21,.82],[.85,.04,.62],[.59,.26,.44],[-.7,.31,.53],[-.84,.50,.41]])
    fir(x,z,h,true);
  // Lantern and two figures looking out at the northern lights.
  const ly=floor(-.632,.39);
  cone(-.632,ly,.39,.044,.024,.043,dark);
  cone(-.632,ly,.39,.012,.009,.34,dark);
  cone(-.632,ly+.32,.39,.026,.037,.083,0xffd47c,6,0,1.7);
  for(const s of [-1,1])box(-.632+s*.031,ly+.36,.399,.006,.092,.012,dark,-s*.13);
  cone(-.632,ly+.4,.39,.064,.009,.059,dark,8);
  cone(-.632,ly+.411,.39,.058,.009,.054,snow,8);
  lamp(-.632,ly+.363,.426,.36);
  // Four little portraits face the glass. Coordinates are relative to the snow.
  const cream=0xffe9bd, cocoa=0x32192a, blush=0xf17b7c, fur=0xb76329;
  function eyes(x,y,z,gap,r) {
    rig[0]+=10;
    for (const side of [-1,1]) {
      const cx=x+side*gap;
      oval(cx,y,z,r,1.26*r,.58*r,0x140f1c);
      oval(cx-r*.28,y+r*.46,z+r*.54,r*.36,r*.36,r*.15,snow,1.4);
    }
    rig[0]-=10;
  }
  function smile(x,y,z) {
    for(let i=-3;i<=3;i++)oval(x+i*.0048,y+i*i*.00091,z,.0048,.0048,.005,0x591e28);
  }
  function person(x,h,girl) {
    const z=.35,y=floor(x,z),f=y+h;
    rig=[girl?1:2,x,f,z];
    const coat=girl?0xc3123c:0x075956, wool=girl?0xffedc7:0xbf1732;
    const hair=girl?0x572425:0x251421, scarf=girl?cream:0xf9b43c;
    for(const s of [-1,1]){
      const xx=x+s*.038;
      oval(xx,y+.046,z,.025,.048,.026,0x33273b);
      oval(xx,y+.026,z+.015,.033,.029,.044,0x4e2221);
      cone(xx,y+.041,z,.032,.032,.013,cream);
      oval(x+s*.079,y+.14,z,.03,.056,.036,coat);
      const together=(s>0)===girl;
      oval(x+s*(together?.104:.088),y+(together?.128:.102),z+.024,.026,.026,.03,wool);
    }
    cone(x,y+.06,z,.084,.062,h-.133,coat,20);
    cone(x,y+.058,z,.085,.085,.016,girl?cream:0x0a3936,20);
    for(let j=0;j<2;j++)oval(x+.009,y+.1+j*.041,z+.08,.008,.008,.006,0xffc344,1.4);
    oval(x,f-.089,z,.088,.029,.084,scarf);
    box(x-.036,f-.128,z+.079,.036,.078,.015,scarf,-.22);
    box(x-.043,f-.154,z+.09,.036,.009,.006,coat,-.22);
    rig[0]+=10;
    // Hair behind the ears and rounded fringe over the forehead.
    oval(x,f+.004,z-.009,.116,.112,.099,hair);
    for(const s of [-1,1]){
      if(girl)oval(x+s*.092,f-.067,z+.008,.033,.088,.048,hair);
      oval(x+s*.101,f-.014,z+.023,.02,.024,.021,0xfda87e);
    }
    oval(x,f-.008,z+.028,.102,.091,.084,0xffc492);
    for(const s of [-1,1]){
      oval(x+s*.089,f+.029,z+.061,.022,.048,.023,hair);
      oval(x+s*.066,f-.035,z+.09,.02,.011,.009,blush);
    }
    for(let j=-2;j<=2;j++){
      const drop=girl?.012*Math.cos(j*1.45):.012*Math.sin(j*2.2);
      oval(x+j*.033,f+.058+drop,z+.081-.005*j*j,.027,.034,.021,hair);
    }
    eyes(x,f-.014,z+.106,.039,.014);
    smile(x,f-.044,z+.107);
    // Rolled hat with contrasting rib knit and a snowy pompom.
    oval(x,f+.078,z,.116,.078,.103,wool);
    cone(x,f+.052,z,.125,.122,.048,wool,24);
    for(let i=-7;i<=7;i++){
      const a=i*.19;
      oval(x+.121*Math.sin(a),f+.075,z+.123*Math.cos(a),.009,.019,.008,girl?0xf7d199:0xdd3542);
    }
    oval(x+(girl?-.027:.028),f+.16,z,.036,.036,.036,cream);
  }
  function pet(x,cat){
    const z=cat?.436:.323,y=floor(x,z),f=y+.16,side=cat?1:-1;
    rig=[cat?4:3,x,f,z];
    const coat=cat?0xf69634:0xffdc9b;
    oval(x,y+.071,z,.061,.071,.059,coat);
    oval(x,y+.064,z+.024,.044,.053,.042,cream);
    rig[0]+=30;
    // Seated haunches, paws and a curled tail.
    for(let j=0;j<8;j++){
      const u=j/7;
      oval(x+side*(.048+.052*Math.sin(u*1.9)),y+.025+.09*u*u,z-.015,.019,.024,.021,j>5?cream:coat);
    }
    rig[0]-=30;
    for(const s of [-1,1]){
      oval(x+s*.047,y+.033,z,.028,.031,.037,coat);
      if(cat && s===1)rig[0]=44;
      oval(x+s*.025,y+.022,z+.04,.021,.022,.033,cream);
      rig[0]=cat?4:3;
    }
    cone(x,y+.086,z,.056,.053,.023,cat?0xc71434:0x066962);
    oval(x,y+.088,z+.064,.011,.011,.01,0xffc441,1.4);
    rig[0]+=10;
    oval(x,f,z,.083,.07,.073,coat);
    for(const s of [-1,1]){
      if(cat){
        cone(x+s*.052,f+.028,z,.036,.003,.07,coat,8);
        face([x+s*.03,f+.049,z+.035],[x+s*.074,f+.042,z+.035],[x+s*.053,f+.083,z+.016],blush);
        box(x+s*.016,f+.049,z+.052,.009,.021,.009,fur,s*.17);
        for(const d of [-1,1])box(x+s*.072,f-.023+d*.009,z+.052,.05,.004,.005,cream,s*d*.21);
      }else{
        oval(x+s*.073,f-.005,z+.012,.027,.059,.043,fur);
      }
    }
    if(!cat)oval(x-.032,f+.008,z+.053,.031,.033,.018,fur);
    eyes(x,f,z+.068,.031,.011);
    oval(x,f-.026,z+.064,.035,.023,.019,cream);
    oval(x,f-.017,z+.081,.012,.009,.007,cat?0x9c3543:cocoa);
    if(!cat)oval(x,f-.044,z+.079,.01,.013,.006,0xef6375);
    if(cat){
      rig[0]=54;
      oval(x+.01,f-.048,z+.086,.011,.017,.006,0xff5170);
    }
  }
  person(-.218,.28,true);
  person(.018,.308,false);
  pet(-.418,false);
  pet(.215,true);
  rig=[0,0,0,0];
  for(let i=0;i<14;i++){
    const z=.17+i*.053,x=.108+.091*Math.sin(i*.42)+.028*(i%2?1:-1);
    oval(x,floor(x,z),z,.018,.004,.029,0x91aeba);
  }
  const screenVS = `#version 300 es
    out vec2 p;
    void main(){
      p = vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.);
      gl_Position=vec4(p,0.,1.);
    }`;
  const shared = `#version 300 es
    precision highp float;
    uniform float t;
    uniform vec2 tilt;
    vec3 turn(vec3 v){
      float u=tilt.x*.32+.046*sin(.39*t);
      float a=tilt.y*.105;
      v.xz=mat2(cos(u),sin(u),-sin(u),cos(u))*v.xz;
      v.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*v.yz;
      return v;
    }
    vec4 project(vec3 v){
      float w=1.-v.z*.115;
      return vec4(v.xy,-v.z*.46,w);
    }`;
  const skyFS = shared+`
    in vec2 p;
    out vec4 outColor;
    float hash(vec2 v){vec3 q=fract(vec3(v.xyx)*.1031); q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    void main(){
      vec2 q=p-tilt*.045;

      vec3 col=mix(vec3(.98,.535,.39),vec3(.17,.29,.53),smoothstep(-.47,.07,q.y));
      col=mix(col,vec3(.009,.021,.112),smoothstep(-.14,.85,q.y));
      // Backlit veils share a drifting phase, but separate at their folds.
      for(int i=0;i<3;i++){
        float u=float(i),x=q.x+.08*sin(t*.28+u)+.06*u;
        float f=x*4.+.48*sin(x*8.+t*.29)+.28*t;
        float y=.28+.14*sin(f)+.16*x+.08*u+.055*cos(f*1.9+u);
        float d=q.y-y;
        float veil=exp(-abs(d)*(d<0.?48.:6.8))*(.76+.11*sin(x*95.+f*4.)+.06*sin(x*161.-t));
        col+=mix(vec3(.028,.52,.372),vec3(.32,.07,.35),.5+.5*sin(f+u*2.))*veil*.84;
      }
      for(int i=0;i<2;i++){
        vec2 s=q*(i==0?19.:40.),g=floor(s);
        float r=hash(g);
        float d=length(fract(s)-.18-.64*vec2(hash(g+2.),hash(g+7.)));
        col+=vec3(.85,.91,1.)*step(.77,r)*(.67+.31*sin(r*110.+t*1.5))*(1.-smoothstep(.006,.062,d));
      }
      // Brief meteor above the chimney between wishes.
      float progress=mod(t+1.1,8.5);
      if(progress<1.65){
        vec2 tail=q-vec2(.81-.87*progress,.61-.31*progress);
        tail.y-=.356*tail.x;
        float trail=exp(-abs(tail.y)*185.-abs(tail.x)*8.)*step(0.,tail.x);
        col+=vec3(.92,.84,.62)*(trail+exp(-length(tail)*57.));
      }
      vec2 moon=q-vec2(-.367,.46);
      float r=length(moon);
      col+=vec3(.58,.40,.18)*exp(-r*10.);
      col=mix(col,vec3(1.,.93,.72),(1.-smoothstep(.114,.12,r))*smoothstep(.104,.11,length(moon-vec2(.046,.044))));
      for(int i=0;i<2;i++){
        float x=q.x+float(i)*3.5;
        float ridge=abs(fract(x*1.74)-.5)*.375+.026*sin(43.*x)+.018*sin(27.*x)-.136-float(i)*.08;
        col=mix(col,mix(vec3(.108,.18,.32),vec3(.51,.60,.76),smoothstep(ridge-.08,ridge,q.y)*(.6+.4*sin(x*30.))),step(q.y,ridge));
      }
      outColor=vec4(col,1.);
    }`;
  const meshVS=shared+`
    layout(location=0) in vec3 pos;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec4 albedo;
    // Each rigid part shares its character's neck pivot.
    layout(location=3) in vec4 rig;
    mat2 swivel(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    vec3 idle(vec3 p){
      if(rig.x==0.)return p;
      float actor=mod(rig.x,10.), part=floor(rig.x/10.);
      bool girl=actor==1., boy=actor==2., dog=actor==3., cat=actor==4.;
      vec3 pivot=rig.yzw;
      float phase=t*(1.85+.13*actor)+actor*3.7;
      float breath=.005*sin(phase);
      float beat=mod(t,13.);
      float lean=smoothstep(2.,4.,beat)*(1.-smoothstep(7.,9.,beat));
      float wash=mod(t,9.7);
      float paw=smoothstep(.9,1.55,wash)*(1.-smoothstep(4.35,4.92,wash));
      float groom=smoothstep(1.48,1.91,wash)*(1.-smoothstep(3.94,4.32,wash));
      float lick=.5+.5*sin(10.*wash);
      vec3 q=p-pivot;
      if(part==3.){
        float k=smoothstep(-.14,-.04,q.y);
        q.x+=k*(dog?.034*sin(8.*t)*(.6+.4*cos(1.6*t)):.014*sin(2.4*t));
        q.z+=k*.024*sin(t*(dog?7.:1.8));
      }else if(part==4.){
        q+=paw*vec3(-.014,.073,.058);
      }else if(part>=1.){
        if(part==2.){
          float blink=mod(t+actor*1.27,3.1+.31*actor);
          float shut=1.-smoothstep(0.,.135,abs(blink-.15));
          if(cat)shut=max(shut,groom);
          if(girl)shut=max(shut,smoothstep(4.1,4.6,beat)*(1.-smoothstep(6.4,6.9,beat)));
          float eye=girl||boy?-.014:0.;
          q.y=eye+(q.y-eye)*(1.-.86*shut);
          q.z+=.007*shut;
          q.x+=.003*sin(phase*.69)+(girl?.005:boy?-.005:0.)*lean;
        }
        if(part==5.){
          q.y=-.036+(q.y+.036)*groom*(.24+.76*lick);
          q.z=mix(.04,q.z,groom);
        }
        if(girl){
          q.xy=swivel(-.31*lean+.023*sin(phase*.62))*q.xy;
          q+=vec3(.046,-.058,.071)*lean;
        }else if(boy){
          q.xy=swivel(.085*lean+.02*sin(phase*.6))*q.xy;
          q.z-=.04*lean;
        }else if(cat){
          q.yz=swivel(groom*(.12+.1*lick))*q.yz;
          q.y-=.006*groom*lick;
          q.xy=swivel(-.11*groom)*q.xy;
        }else{
          q.xy=swivel(.19*pow(.5+.5*sin(t*1.2),4.)-.035)*q.xy;
        }
        q.y+=breath;
      }else{
        float weight=smoothstep(-.21,-.09,q.y);
        q.y+=breath*weight;
        if(girl)q+=vec3(.026,-.024,.04)*lean*weight;
      }
      return pivot+q;
    }

    out vec3 tint;
    out vec3 world;
    void main(){
      vec3 n=normalize(normal);
      float key=max(dot(n,normalize(vec3(-.55,.79,.4))),0.);
      tint=albedo.rgb*(vec3(.46,.53,.71)+vec3(.46,.41,.34)*key);
      if(albedo.a>1.)tint=albedo.rgb*albedo.a;
      world=idle(pos);
      gl_Position=project(turn(world));
    }`;
  const meshFS=shared+`
    in vec3 tint;
    in vec3 world;
    out vec4 color;
    void main(){
      float lan=distance(world,vec3(-.632,-.26,.445));
      float cabin=distance(world,vec3(.34,-.34,.16));
      float warm=exp(-lan*5.)*1.65+exp(-cabin*4.45)*1.3;
      vec3 c=tint+vec3(1.,.48,.135)*warm*(.49+.025*sin(5.*t));
      // Pool of lamplight and contact shadows on the snow.
      if(world.y<-.43){
        vec2 foot=(world.xz-vec2(-.10,.35))*vec2(3.,10.);
        c*=1.-.50*exp(-dot(foot,foot));
        float house=length((world.xz-vec2(.26,.06))*vec2(3.4,13.));
        c*=1.-.45*exp(-house*house);
        float post=length((world.xz-vec2(-.632,.39))*vec2(11.,23.));
        c*=1.-.57*exp(-post*post);
        c*=1.-.31*smoothstep(.62,.86,world.z);
        c+=vec3(.34,.064,.016)*exp(-length((world.xz-vec2(.2,.27))*vec2(5.,2.)));
      }
      if(world.y<-.50){
        vec2 q=world.xz;
        float a=length((q-vec2(-.218,.354))*vec2(8.,17.));
        float b=length((q-vec2(.018,.354))*vec2(8.,17.));
        float dog=length((q-vec2(-.418,.323))*vec2(10.,16.));
        float cat=length((q-vec2(.215,.436))*vec2(10.,16.));
        float shadow=min(min(a,b),min(dog,cat));
        c*=1.-.64*exp(-shadow*shadow);
      }
      c=mix(c,vec3(.13,.24,.41),.79*smoothstep(.27,.94,-world.z));
      color=vec4(c,1.);
    }`;
  // Points share the mesh depth buffer.
  const particles=[...lights];
  for(let i=0;i<900;i++)particles.push(random()*2-1,random(),random()*1.58-.76,.009+random()**4*.029,1,.96,.87,random()*TAU);
  for(let i=0;i<22;i++)particles.push(.39,i/22,-.165,-.11,.86,.82,.92,random()*TAU);
  const flakesVS=shared+`
    layout(location=0) in vec4 data;
    layout(location=1) in vec4 meta;
    uniform float dim;
    uniform int bulbs;
    out vec4 tint;
    out float mode;
    void main(){
      vec3 v=data.xyz;
      float seed=meta.w,size=data.w;
      mode=0.;
      if(gl_VertexID<bulbs){
        mode=1.;
        tint=vec4(meta.rgb,.84+.15*sin(t*3.+seed*7.));
      }else if(size<0.){
        float f=fract(v.y+t*.135);
        v=vec3(.39+.15*f+.028*sin(t*1.6+f*9.),.122+.34*f,-.165);
        size=.058+.17*f;
        tint=vec4(meta.rgb,.085*(1.-f));
        mode=2.;
      }else{
        float speed=.059+.087*fract(seed*17.);
        v.y=1.06-1.9*fract(v.y+t*speed);
        v.x+=.056*sin(seed+t+v.y*3.);
        float alpha=(.50+.33*cos(t*2.+seed))*smoothstep(-.79,-.51,v.y);
        tint=vec4(meta.rgb,alpha);
      }
      gl_Position=project(turn(v));
      gl_PointSize=max(1.,size*dim*.5);
    }`;
  const flakesFS=`#version 300 es
    precision highp float;
    in vec4 tint;
    in float mode;
    out vec4 color;
    void main(){
      float r=length(gl_PointCoord-.5)*2.;
      float s=mode>1.5?exp(-4.*r*r):mode>.5?exp(-r*4.)+.96*(1.-smoothstep(.04,.18,r)):exp(-5.*r*r);
      color=vec4(tint.rgb*s*tint.a,0.);
    }`;
  const glassFS=shared+`
    uniform sampler2D picture;
    in vec2 p;
    out vec4 color;
    float flare(vec2 q,float size){
      q=abs(q)/size;
      return .54*exp(-length(q)*4.)+1.48*exp(-min(q.x,q.y)*74.-max(q.x,q.y)*3.);
    }
    float bell(float d,float w){return exp(-abs(d)/w);}
    void main(){
      vec2 q=(p*vec2(360.,390.)-vec2(0.,94.))/250.;
      float r=length(q),d=r-1.,a=atan(q.y,q.x);
      vec3 honey=vec3(1.,.74,.36),ice=vec3(.54,.86,1.);
      vec3 outer=mix(ice,honey,.54+.45*cos(a*2.-t*.25))*bell(d,.087)*.26;
      vec3 c=vec3(0.);
      if(r<1.01){
        float z=sqrt(max(.0,1.-r*r));
        vec3 N=vec3(q,z);
        vec3 R=reflect(vec3(0.,0.,-1.),N);
        // Refract the rendered diorama. The three channels separate at grazing angles.
        vec3 ray=refract(vec3(0.,0.,-1.),N,.72);
        vec2 uv=.5+.5*(q+.295*ray.xy+.012*q);
        uv+=tilt*.019*(1.-z);
        vec2 delta=q*.004*pow(r,5.);
        c=vec3(texture(picture,uv+delta).r,texture(picture,uv).g,texture(picture,uv-delta).b);
        vec3 edge=mix(honey,ice,.5+.5*sin(a*3.+t*.34));
        float fres=pow(1.-z,2.);
        c=mix(c,vec3(.026,.095,.14),fres*.84+.3*smoothstep(.80,.98,r));
        c+=edge*(.26*fres+.22*bell(d+.041,.009));
        c+=vec3(.54,.73,.89)*bell(d+.013,.004);
        // Long softbox reflections curve around the shell, following the viewer.
        vec3 L=normalize(vec3(-.82,.58,-.4)+vec3(tilt*.23,0.));
        float s=length(R-L);
        c+=vec3(.78,.93,1.)*(.25*exp(-s*s*7.)+.56*exp(-s*s*88.));
        float arc=bell(dot(q,normalize(vec2(-.76,.64)+tilt*.08))-.89,.018);
        c+=vec3(.81,.93,1.)*arc*(1.-smoothstep(.895,.982,r))*.56;
        c+=ice*.22*bell(r-.915,.019)*smoothstep(.1,.83,q.x-q.y);
        c+=honey*.12*bell(r-.89,.018)*smoothstep(.34,.93,-q.y);
      }
      float cover=1.-smoothstep(.994,1.004,r);
      c*=cover;
      c+=outer+vec3(.85,.96,1.)*.76*bell(d,.004);
      // Two inclined celestial tracks tuck behind the sphere.
      for(int j=0;j<2;j++){
        float side=j==0?1.:-1.;
        float b=side*.395+.07*sin(.32*t+float(j));
        vec2 u=mat2(cos(b),-sin(b),sin(b),cos(b))*q;
        vec2 axis=vec2(1.343,.62+side*.15);
        vec2 orbit=u/axis;
        float rr=length(orbit);
        float phase=atan(orbit.y,orbit.x);
        float hide=1.-cover;
        float line=bell(rr-1.,.004)*.56+bell(rr-1.,.026)*.064;
        float ticks=pow(max(0.,cos(phase*72.)),12.)*bell(rr-1.024,.007);
        float move=side*t*.35+float(j)*2.8+.25;
        vec2 star=axis*vec2(cos(move),sin(move));
        float tail=exp(-mod((move-phase)*side+12.56637,6.283185)*6.);
        c+=hide*mix(honey,ice,float(j)*.55)*(line*(1.+tail*2.3)+ticks*.54+flare(u-star,.19));
      }
      float ang=-.68+.13*sin(t*.7)-tilt.x*.12;
      c+=flare(q-.982*vec2(cos(ang),sin(ang)),.26)*vec3(1.,.94,.76);
      c+=flare(q-vec2(-.63,.765),.18)*vec3(.94,.98,1.);
      // Reflected gold from the brass seat, below the crystal.
      float seat=smoothstep(.55,.62,-q.y)*(1.-smoothstep(.49,.63,abs(q.x)));
      float band=q.y+1.019-.135*q.x*q.x;
      float metal=seat*(1.-smoothstep(.021,.027,abs(band)));
      c=mix(c,honey*(.31+.18*cos(q.x*19.)+.57*bell(band-.019,.009)+.31*bell(band+.006,.003)),metal);
      cover=max(cover,metal);
      // Dissolve the outer spray before it reaches the rectangular canvas edge.
      c*=1.-smoothstep(.90,1.,max(abs(p.x),abs(p.y)));
      float alpha=max(cover,max(c.r,max(c.g,c.b)));
      color=vec4(c,min(alpha,1.));
    }`;
  function pipeline(vs,fs,data,widths){
    const program=makeProgram(vs,fs);
    if(!program)throw new Error('Globe pipeline failed');
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    let count=3;
    if(data){
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
      const stride=widths.reduce((x,y)=>x+y);
      count=data.length/stride;
      let offset=0;
      widths.forEach((w,i)=>{
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i,w,gl.FLOAT,false,stride*4,offset*4);
        offset+=w;
      });
    }
    const loc=name=>gl.getUniformLocation(program,name);
    const clock=loc('t'),look=loc('tilt'),dim=loc('dim'),bulbs=loc('bulbs');
    return function(){
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform1f(clock,time);
      gl.uniform2f(look,tilt.x,tilt.y);
      if(dim)gl.uniform1f(dim,size);
      if(bulbs)gl.uniform1i(bulbs,lights.length/8);
      gl.drawArrays(bulbs?gl.POINTS:gl.TRIANGLES,0,count);
    };
  }
  let sky,village,flakes,lens,target,texture,depth;
  function init(){
    sky=pipeline(screenVS,skyFS);
    village=pipeline(meshVS,meshFS,mesh,[3,3,4,4]);
    flakes=pipeline(flakesVS,flakesFS,particles,[4,4]);
    lens=pipeline(screenVS,glassFS);
    target=gl.createFramebuffer();
    texture=gl.createTexture();
    depth=gl.createRenderbuffer();
  }
  let size=0,time=0;
  const tilt={x:0,y:0},targetTilt={x:0,y:0};
  let running=false,raf=0,last=0,inView=true;
  function isPaused(){
    return document.documentElement.classList.contains('motion-off') || document.body.classList.contains('motion-paused');
  }
  function shouldRun(){
    return host.isConnected && !gl.isContextLost() && inView && !document.hidden && !isPaused();
  }
  function resize(){
    if (!host.clientWidth) return;
    const w=Math.round(host.clientWidth*Math.min(2.5,Math.max(1.75,window.devicePixelRatio)));
    if(!w||gl.isContextLost()||(canvas.width===w&&size))return;
    canvas.width=w;
    canvas.height=Math.round(w*780/720);
    size=Math.round(w*.89);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,size,size);
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    draw();
  }
  function draw(){
    if(!size||gl.isContextLost())return;
    gl.bindFramebuffer(gl.FRAMEBUFFER,target);
    gl.viewport(0,0,size,size);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    sky();
    gl.enable(gl.DEPTH_TEST);
    village();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE);
    gl.depthMask(false);
    flakes();
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    lens();
    if(!canvas.dataset.ready)canvas.dataset.ready='1';
  }
  function frame(now){
    if(!shouldRun()){running=false;return;}
    if(now-last<14){raf=requestAnimationFrame(frame);return;}
    const dt=Math.max(0,Math.min((now-last)/1000,.1));
    last=now;
    time+=dt;
    tilt.x+=(targetTilt.x-tilt.x)*(1-Math.exp(-dt*5));
    tilt.y+=(targetTilt.y-tilt.y)*(1-Math.exp(-dt*5));
    draw();
    raf=requestAnimationFrame(frame);
  }
  function start(){
    if(running||!shouldRun())return;
    running=true;
    last=performance.now();
    raf=requestAnimationFrame(frame);
  }
  function stop(){
    running=false;
    cancelAnimationFrame(raf);
  }
  function syncState(){
    if(shouldRun())start();
    else { stop(); if(isPaused()){draw();} }
  }
  try{init();}catch(error){canvas.remove();console.warn(error);return;}
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();delete canvas.dataset.ready;size=0;});
  canvas.addEventListener('webglcontextrestored',()=>{init();resize();syncState();});
  /* pointer tilt */
  host.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    var r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    targetTilt.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
    targetTilt.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
  }, {passive:true});
  host.addEventListener('pointerleave', function () { targetTilt.x = 0; targetTilt.y = 0; }, {passive:true});

  /* pause/resume when classes change, tab hidden, or off-screen */
  var mo = new MutationObserver(syncState);
  mo.observe(document.documentElement, {attributes:true, attributeFilter:['class']});
  if (document.body) mo.observe(document.body, {attributes:true, attributeFilter:['class']});
  document.addEventListener('visibilitychange', syncState);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      syncState();
    }, {rootMargin:'90px 0px'}).observe(host);
  }

  var ro = null;
  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(function () { resize(); });
    ro.observe(host);
  }
  window.addEventListener('resize', resize, {passive:true});

  var prefersReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  if (prefersReduce) {
    var onPref = function () { syncState(); };
    if (prefersReduce.addEventListener) prefersReduce.addEventListener('change', onPref);
    else if (prefersReduce.addListener) prefersReduce.addListener(onPref);
  }

  window.__noelGlobeFX = {canvas: canvas, pulse: launch, refresh: function () { size = 0; resize(); }};


  // First paint as soon as layout settles; setTimeout bypasses initial font/layout jitter.
  resize();
  requestAnimationFrame(function () { resize(); syncState(); });
  setTimeout(function () { resize(); syncState(); }, 350);
})();
