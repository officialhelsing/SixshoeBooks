/* The light follows two inclined orbits. Draw the near and far arcs on
   either side of the book, so the artwork itself stays sharp. */
(() => {
  const tau=Math.PI*2, {sin,cos,pow}=Math;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const root=document.documentElement;
  const link=document.querySelector('.visit');
  const compact=matchMedia((link?'(max-width:43rem)':'(max-width:46rem)')+
    ', (pointer:coarse) and (max-height:32rem) and (max-width:64rem)');
  const painting=document.querySelector('.painting');
  const title=document.querySelector('.leaf h1');
  const honey='#ffc063', ivory='#fff6d0', frost='#b4e1ff';
  const layers=[];
  let seed=1541;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  const bell=()=>random()+random()+random()+random()-2;
  const specks=n=>Array.from({length:n},(_,i)=>({
    a:random()*tau,rate:random(),phase:random()*tau,offset:bell(),depth:bell(),size:random()**4,
    color:i%7===0?frost:i%3===0?ivory:honey
  }));
  const glow={};
  for(const color of [honey,ivory,frost]){
    const img=document.createElement('canvas');
    img.width=img.height=64;
    const ctx=img.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#fffceb');g.addColorStop(.085,color+'f0');g.addColorStop(.24,color+'6b');
    g.addColorStop(.58,color+'13');g.addColorStop(1,color+'00');
    ctx.fillStyle=g;ctx.fillRect(0,0,64,64);glow[color]=img;
  }
  function star(ctx,x,y,r,color,opacity){
    if(opacity<.035)return;
    ctx.globalAlpha=Math.min(opacity,1);
    ctx.drawImage(glow[color],x-r*1.6,y-r*1.6,r*3.2,r*3.2);
    ctx.fillStyle=ivory;
    ctx.beginPath();
    ctx.moveTo(x,y-r);
    ctx.quadraticCurveTo(x+.35,y-.38,x+r*.72,y);
    ctx.quadraticCurveTo(x+.35,y+.38,x,y+r);
    ctx.quadraticCurveTo(x-.35,y+.38,x-r*.72,y);
    ctx.quadraticCurveTo(x-.35,y-.38,x,y-r);
    ctx.fill();
  }
  function glint(ctx,p,x,y,t,scale,brightness){
    const high=(.5+.5*sin(p.phase+t*(1.26+p.rate*.92)))**5;
    const level=brightness*(.33+high*.64);
    if(level<.024)return;
    const d=(.53+1.05*p.size+.72*high)*scale;
    ctx.globalAlpha=Math.min(1,level);ctx.fillStyle=p.color;
    ctx.fillRect(x-d*.5,y-d*.5,d,d);
    if(p.size>.46||high>.82){
      const w=d*(3.9+high*3.1);
      ctx.drawImage(glow[p.color],x-w/2,y-w/2,w,w);
    }
  }
  function layer(host,behind,padding,render){
    const same=layers.find(item=>item.host===host&&item.behind===behind);
    if(same){same.renders.push(render);return}
    const canvas=document.createElement('canvas');
    canvas.className='dust'+(behind?' behind':'');
    canvas.setAttribute('aria-hidden','true');
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    host.append(canvas);
    const item={host,behind,visible:false,ready:false,renders:[render]};
    item.fit=()=>{
      const w=host.offsetWidth,h=host.offsetHeight;
      item.ready=w>0&&h>0&&!(host===title&&compact.matches);
      if(!item.ready)return;
      const [px,py]=padding(w,h);
      const width=Math.ceil(w+px*2),height=Math.ceil(h+py*2);
      const dpr=Math.min(2,window.devicePixelRatio||1,1500/Math.max(width,height));
      Object.assign(canvas.style,{width:width+'px',height:height+'px',top:-py+'px',left:-px+'px'});
      canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
      // Canvas offsets use backing pixels, just like the scaled artwork.
      ctx.setTransform(dpr,0,0,dpr,px*dpr,py*dpr);
      ctx.globalCompositeOperation='lighter';
      const paints=item.renders.map(setup=>setup(w,h));
      item.draw=t=>{
        ctx.clearRect(-px-1,-py-1,width+2,height+2);
        if(!link||compact.matches||root.dataset.sky!=='day')for(const paint of paints)paint(ctx,t);
      };
    };
    layers.push(item);
  }
  if(link){
    const field=specks(273);
    // On phones, let a few grains rise from the open pages, clear of the type.
    function bookDust(w,h){
      const motes=field.slice(0,32);
      const spine=link.querySelector('svg').getBoundingClientRect().width/2;
      return (ctx,t)=>{
        const day=root.dataset.sky==='day';
        for(const p of motes){
          const progress=(p.a/tau+t*(.077+p.rate*.036))%1;
          const fade=sin(Math.PI*progress);
          const x=spine+progress**1.55*w*.65+p.depth*9;
          const y=h/2+(p.rate<.31?1:-1)*(spine+2+fade*(4+p.offset*2)+1.5*sin(t*.78+p.phase));
          if(day){
            ctx.fillStyle='#ad6519';
            ctx.globalAlpha=fade*(.24+.21*sin(t+p.phase));
            ctx.fillRect(x,y,1+p.size*.65,1+p.size*.65);
          }else glint(ctx,p,x,y,t*.72,.83,fade*.88);
        }
      };
    }
    layer(link,false,()=>compact.matches?[6,3]:[25,24],(w,h)=>compact.matches?bookDust(w,h):(ctx,t)=>{
      // A narrow wake of tiny sparks escapes the open book.
      for(const p of field){
        const a=p.a+t*(.082+.06*p.rate);
        const x=w*(.5+.54*cos(a))+p.depth*4;
        const y=h*(.51+.454*sin(a)) + p.offset*(5+p.rate*8)+sin(a*4+t*.63)*2.4;
        const clear=Math.abs(y-h*.5)<10&&x>19&&x<w? .12:1;
        glint(ctx,p,x,y,t,.91,clear*(1.12-.22*cos(a)));
      }
      star(ctx,12,h*.5-10,7.4,ivory,.53+.38*sin(t*1.3));
      star(ctx,w-1,h*.5-13,6,honey,pow(.5+.5*sin(1+t*1.1),4));
      star(ctx,w*.51,h*.5+12,4,ivory,pow(.5+.5*sin(3+t*1.46),6));
    });
  }
  if(painting){
    const halo=specks(1280),belt=specks(1640),floating=specks(280);
    const cover=painting.querySelector('.volume');
    const padding=(w,h)=>[Math.ceil(w*.20),Math.ceil(h*.19)];
    layer(painting,true,padding,(w,h)=>{
      const v=cover.offsetWidth,u=Math.min(1,v/345+.19);
      const ring=compact.matches?halo.slice(0,320):halo;
      const drift=compact.matches?floating.slice(0,36):floating;
      const radius=Math.min(v*.835,w*.524);
      // Fine graduations leave sight of the dust between the two circles.
      const dial=document.createElement('canvas');
      dial.width=dial.height=Math.ceil(radius*4.35);
      const ink=dial.getContext('2d'),mid=dial.width/2;
      ink.translate(mid,mid);ink.scale(2,2);
      ink.strokeStyle='#fcd486';
      for(const [r,alpha] of [[1,.35],[.98,.16],[.91,.13]]){
        ink.beginPath();ink.lineWidth=.66;ink.globalAlpha=alpha;ink.arc(0,0,r*radius,0,tau);ink.stroke();
      }
      for(let i=0;i<240;i++){
        const major=i%30===0,medium=i%5===0;
        ink.globalAlpha=major?.79:medium?.48:.33;
        ink.lineWidth=major?1:.7;
        ink.beginPath();
        ink.moveTo(radius*(major?.88:medium?.94:.965),0);
        ink.lineTo(radius*(major?1.053:.985),0);ink.stroke();
        if(major){
          ink.beginPath();ink.arc(radius*1.026,0,3.6*u,0,tau);ink.stroke();
        }
        ink.rotate(tau/240);
      }
      return (ctx,t)=>{
        const turn=t*.021-.13;
        ctx.save();ctx.translate(w*.5,h*.51);ctx.rotate(turn);
        ctx.globalAlpha=compact.matches?.63:.98;ctx.drawImage(dial,-mid/2,-mid/2,mid,mid);
        for(let i=0;i<8;i++){
          const a=tau*i/8;
          star(ctx,cos(a)*radius*1.026,sin(a)*radius*1.026,u*(i%2?6:9)*(compact.matches?.69:1),i%3?honey:frost,.61+.26*sin(t*.84+i));
        }
        ctx.restore();
        for(const p of ring){
          const a=p.a+t*(.02+p.rate*.053);
          const height=p.offset*(.025+p.rate*.094)+.026*sin(t*.61+a*5);
          const r=radius*(.966+height);
          const x=w*.5+cos(a)*r,y=h*.51+sin(a)*r;
          glint(ctx,p,x,y,t,u,.33+.69*pow(.5+.5*sin(a*5-t*.64),2));
        }
        for(const p of drift){
          const a=p.a+t*.029;
          const x=w*(.5+.51*cos(a)) + p.offset*radius*.22;
          const y=h*(.5+.46*sin(a)) + p.depth*radius*.18;
          glint(ctx,p,x,y,t,u,.83);
        }
      };
    });
    // Separate the band at the two points where it passes behind the jacket.
    for(const rear of [true,false]){
      layer(painting,rear,padding,(w,h)=>{
        const v=cover.offsetWidth,u=Math.min(1,v/345+.2);
        const band=compact.matches?belt.slice(0,440):belt;
        const rx=Math.min(w*.568,v*.89),ry=v*.385;
        return (ctx,t)=>{
          const angle=-.43+.055*sin(.28*t),s=sin(angle),c=cos(angle);
          for(const p of band){
            const a=p.a+t*(.069+p.rate*.064);
            const near=sin(a),left=cos(a);
            if((near<0)!==rear)continue;
            const spread=(.013+.068*p.rate**3)*v;
            const along=left*(rx+spread*p.depth);
            const across=near*ry+spread*p.offset+v*(.021*sin(4*a-t*.68)+.017*sin(6*a+t*.45));
            const x=w*.5+c*along-s*across,y=h*.51+s*along+c*across;
            const edge=Math.min(1,Math.abs(x-w*.5)/(.52*v));
            const strength=compact.matches?(rear?.79:.035+.71*edge**2):(rear?1.04:.18+.96*edge**2);
            glint(ctx,p,x,y,t,u,strength*(.59+pow(.5+.5*cos(a*3+t*.36),2)*.92));
          }
        };
      });
    }
  }
  if(title){
    const field=specks(170);
    layer(title,false,()=>[24,24],(w,h)=>{
      const one=h<w*.25,unit=Math.max(.6,Math.min(1,w/385));
      return (ctx,t)=>{
        for(const p of field){
          const a=p.a+t*.066;
          const x=w*(one?.76:.51)+cos(a)*w*(one?.26:.5)+p.depth*9;
          const y=h*(one?.57:.79)+sin(a)*h*(one?.46:.242)+p.offset*7;
          glint(ctx,p,x,y,t,unit,.57);
        }
        star(ctx,w*.94,h*(one?.17:.6),10*unit,ivory,pow(.5+.5*sin(t*1.05),4));
        star(ctx,w*(one?.68:.29),h*.966,8*unit,honey,pow(.5+.5*sin(t*1.42+2.5),5));
      };
    });
  }
  let frame=0,clock=0,last=0;
  const meadow=link?.closest('.night');
  const playing=()=>!document.hidden&&!motion.matches&&(!link||(compact.matches||root.dataset.sky!=='day')&&!meadow.classList.contains('rest'))&&layers.some(x=>x.visible&&x.ready);
  function tick(now){
    const delta=now-last;
    if(delta>=1000/36){
      clock+=Math.min(80,delta)/1000;last=now;
      for(const x of layers)if(x.visible&&x.ready)x.draw(clock);
    }
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(frame);
    for(const x of layers)if(x.ready&&x.visible)x.draw(clock);
    if(playing()){last=performance.now();frame=requestAnimationFrame(tick)}
  }
  const views=new IntersectionObserver(entries=>{
    for(const e of entries)for(const x of layers)if(x.host===e.target)x.visible=e.isIntersecting;
    sync();
  });
  const resize=new ResizeObserver(entries=>{
    for(const e of entries)for(const x of layers)if(x.host===e.target)x.fit();
    sync();
  });
  for(const host of new Set(layers.map(x=>x.host))){resize.observe(host);views.observe(host)}
  if(link)new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-sky']});
  if(meadow)new MutationObserver(sync).observe(meadow,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',sync);
  compact.addEventListener('change',()=>{for(const x of layers)x.fit();sync()});
  motion.addEventListener('change',sync);
})();
