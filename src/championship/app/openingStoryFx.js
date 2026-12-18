// Renderer time in seconds. Optional clock supplies now/request/cancel in ms.
export function createOpeningStoryFx({canvas, reduced=false, loadImage, clock}){
  const doc=canvas.ownerDocument, win=doc.defaultView, c=canvas.getContext('2d')
  const {PI,cos,sin,abs,max,min}=Math, tau=2*PI
  const gold='#ffd23f', ice='#3ee8ff', milk='#fff6df', violet='#b26bff', night='#0b1430'
  const full=[0,0,1,1], middle=[.5,.42], phone=[.23,.39,.3,.33]
  const clamp=x=>min(1,max(0,x)), ease=x=>1-(1-clamp(x))**3
  const smooth=x=>(x=clamp(x),x*x*(3-2*x)), mix=(a,b,t)=>a+(b-a)*t
  const now=()=>clock?clock.now():win.performance.now()
  let W,H,S,fade,live=0,frames=0,id=null,dead=false,ready=false
  let pause=doc.hidden?now():null, seed=731
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  // Immutable bank of trajectories, sampled at absolute local time.
  const pool=Array.from({length:220},()=>({
    a:random(),b:random(),d:random(),e:random(),f:random(),g:random()
  }))
  const layers=[], buffers=[], cards=[]
  function surface(n){
    const el=doc.createElement('canvas')
    el.width=el.height=n
    buffers.push(el)
    return el.getContext('2d')
  }
  const fills=new Map()
  function glow(color){
    const g=surface(96),fill=g.createRadialGradient(48,48,0,48,48,48)
    fill.addColorStop(0,milk)
    fill.addColorStop(.14,color+'dc')
    fill.addColorStop(.43,color+'64')
    fill.addColorStop(1,color+'00')
    g.fillStyle=fill
    g.fillRect(0,0,96,96)
    fills.set(g.canvas,fill)
    return g.canvas
  }
  const sun=glow('#ffb128'), blue=glow(ice), haze=glow('#d68246'), uv=glow(violet)
  const shaft=surface(128),grad=shaft.createLinearGradient(0,0,128,0)
  for(const [x,a] of [[0,'00'],[.25,'5b'],[.5,'f1'],[.75,'5b'],[1,'00']])
    grad.addColorStop(x,milk+a)
  shaft.fillStyle=grad
  shaft.fillRect(0,0,128,128)
  const tip=shaft.createLinearGradient(0,0,0,128)
  tip.addColorStop(.89,milk);tip.addColorStop(1,'#fff6df00')
  shaft.globalCompositeOperation='destination-in'
  shaft.fillStyle=tip;shaft.fillRect(0,0,128,128)
  const star=surface(48)
  for(let i=0;i<10;i++){
    let a=i*PI/5,b=a+PI/5,r=i%2?11:23,s=34-r
    star.fillStyle=i%2?gold:milk
    star.beginPath()
    star.moveTo(24,24)
    star.lineTo(24+r*sin(a),24-r*cos(a))
    star.lineTo(24+s*sin(b),24-s*cos(b))
    star.fill()
  }
  function bake(img,i){
    const g=surface(184),soft=surface(32),lit=surface(128)
    g.translate(12,12)
    if(img) g.drawImage(img,6,6,148,148)
    else if(i>=9)g.drawImage(star.canvas,20,20,120,120)
    else{
      g.fillStyle=milk
      g.fillRect(9,6,142,148)
      g.fillStyle=i%2?'#ffac6b':'#366893'
      g.fillRect(16,13,128,115)
      g.fillStyle=gold
      g.beginPath();g.arc(55,56,21,0,tau);g.fill()
      g.fillStyle=night
      g.fillRect(16,94,128,34)
    }
    g.globalCompositeOperation='destination-over'
    g.globalAlpha=.7
    g.drawImage(order.indexOf(i)%3?sun:blue,-12,-12,184,184)
    // Low resolution feathered near plane, including Safari.
    soft.drawImage(g.canvas,1,1,30,30)
    soft.globalAlpha=.16
    for(let j=0;j<8;j++)soft.drawImage(g.canvas,1+cos(j*PI/4),1+sin(j*PI/4),30,30)
    lit.drawImage(g.canvas,0,0,128,128)
    lit.globalCompositeOperation='source-atop'
    lit.fillStyle=i%3?'#fff0aeac':'#b9fcffb0'
    lit.fillRect(0,0,128,128)
    cards[i]=[g.canvas,soft.canvas,lit.canvas]
  }
  const names='p1 p2 p3 p4 p5 p6 p7 p8 p9 w1 w2 w3'.split(' ')
  Promise.all(names.map(async n=>{
    try{return await loadImage?.(n)}catch{return null}
  })).then(async images=>{
    // One card at a time: twelve at once held a slow phone for a third of a second.
    for(let i=0;i<images.length;i++){
      if(dead)return
      bake(images[i],i)
      await new Promise(next=>win.setTimeout(next,40))
    }
    if(dead)return
    ready=true
    if(reduced&&layers.some(g=>g.name==='gather'))paint()
  })

  function alpha(a){c.globalAlpha=clamp(a)*fade}
  function sprite(img,x,y,w,a,h=w){
    if(a<.018||w<=0||h<=0)return
    alpha(a)
    // For broad washes, reuse the same ramp in local space instead of upsampling.
    if(w>95*S&&fills.has(img)){
      c.save()
      c.translate(x-w/2,y-h/2);c.scale(w/96,h/96)
      c.fillStyle=fills.get(img);c.fillRect(0,0,96,96)
      c.restore()
    }else c.drawImage(img,x-w/2,y-h/2,w,h)
  }
  function box(color,x,y,w,h,a){
    alpha(a);c.fillStyle=color;c.fillRect(x-w/2,y-h/2,w,h)
  }
  function stroke(col,width,a){
    alpha(a);c.lineWidth=width*S;c.strokeStyle=col;c.stroke()
  }
  function arc(x,y,r,col,w,a,start=0,end=tau){
    c.beginPath();c.arc(x,y,r,start,end);stroke(col,w,a)
  }
  function glint(x,y,r,a,img=sun){
    sprite(img,x,y,r*4,a)
    box(milk,x,y,r*2,S,a)
    box(milk,x,y,S,3*r,a)
  }
  function ash(t,x,y,w,h){
    for(let i=0;i<25&&live<220;i++){
      const p=pool[i],near=i<5,u=(p.a+t/(near?2.1:2.8+p.d*3))%1
      const X=x+w*p.b+S*(sin(8*u+p.e*8)*12+u*38),Y=y+h*(1-u)
      const a=sin(PI*u)*(.78+.2*sin(t*6+i)),r=(near?33+26*p.f:11+14*p.f)*S
      live++
      if(i%5===4)box('#482329',X,Y,4*S,3*S,a)
      else{
        sprite(haze,X,Y,r*1.36,a,1.62*r)
        sprite(sun,X,Y,r*.73,a,r)
        if(!near){
          c.save();c.translate(X,Y);c.rotate(.39+.33*sin(i+t))
          box('#fa5513',0,0,4*S,10*S,a)
          box(milk,0,0,2.5*S,7*S,a)
          c.restore()
        }
      }
    }
  }
  function impact(t,x,y){
    const u=ease(t/.44),k=1-clamp(t/.4)
    sprite(sun,x,y,340*S,k,90*S)
    c.save();c.translate(x,y);c.rotate(-.14);c.scale(1,.44)
    arc(0,0,(5+239*u)*S,milk,1+7*k,k)
    c.restore()
    for(let i=0;i<38&&live<220;i++){
      const p=pool[i],q=clamp(t/(.48+.42*p.a)),v=ease(q)
      if(q===1)continue
      live++
      const X=x+S*(p.b-.26)*460*v,Y=y+S*((p.d-.76)*99*v+q*q*71)
      if(i<3)sprite(sun,X,Y,(45+39*p.f)*S,1-q*q)
      else if(i<11)sprite(haze,X,Y,(40+61*v)*S,.57*(1-q),S*(29+38*v))
      else if(q>0){
        c.save();c.translate(X,Y);c.rotate((p.e-.65)*.64+q*q*i)
        const r=(2+4*p.f)*S
        alpha((1-q*q)*ease(q*14))
        if(i%3){
          c.beginPath()
          c.moveTo(-r,r*.4);c.lineTo(-r*.65,-r*.64)
          c.lineTo(r*.31,-r);c.lineTo(r,r*.52)
          c.fillStyle=i%2?'#7d463b':'#452938';c.fill()
          c.beginPath();c.moveTo(-r,r*.4);c.lineTo(-r*.65,-r*.64)
          c.lineTo(r*.31,-r);c.fillStyle='#f19451';c.fill()
        }else{
          const len=S*(3+46*(1-q)**4)
          c.beginPath();c.moveTo(-len,0);c.lineTo(r,-2*S);c.lineTo(r,2*S)
          c.fillStyle=gold;c.fill()
          sprite(sun,r,0,22*S,1-q)
        }
        c.restore()
      }
    }
  }
  function noise(t,x,y){
    t=min(t,1.58)
    const k=smooth((t-.08)/.27),z=smooth((t-1.16)/.42)
    sprite(uv,x,y,221*S,k,115*S)
    for(let j=-1;j<=1;j++){
      const Y=y+(j*34+sin(t*9+j)*4)*S,X=x+j*33*S
      const w=S*k*(93+z*113+sin(t*19+j)*32)
      box(night,X,Y,w,6*S,k)
      box(violet,X-8*S,Y-3*S,w*1.2,2*S,k)
      box(milk,X+9*S,Y,w*.83,S,k)
    }
    for(let i=0;i<54&&live<220;i++){
      const p=pool[i],j=i%3-1,u=clamp((t-.11-.61*p.a)/(.73+.25*p.b))
      if(!u)continue
      live++
      const pull=smooth((u-.47)*2)
      const X=x+S*((.53-p.a)*43+sin(u*PI)*(p.d-.5)*146+pull*(p.b-.48)*211)
      const Y=y+S*((p.f-.5)*128*sin(u*PI)+pull*(j*34+sin(t*9+j)*4))
      const r=S*(3+7*p.e),h=r*(1-.85*pull),w=r*(1+2*pull)
      box(night,X+S,Y+S,w+S,h+S,1)
      box(i%3?violet:milk,X,Y,w,h,.98)
      if(pull<.9){
        box(night,X+w*.28,Y-h*.23,w*.5,h*.56,1)
        box(milk,X-w*.36,Y+h*.5,w*.22,h,.95)
      }
    }
  }
  function knock(t,x,y,col,second,egg,touch){
    for(let j=0;j<=(touch?0:1);j++){
      let u=(t-j*second)/(touch?.42:.58)
      if(u<0||u>=1)continue
      const k=ease(u),a=1-u*u,r=(touch?35:egg?86+23*j:50+20*j)*S
      const color=j&&!egg?'#ffad38':col
      const R=r*(egg?.44+.72*k:.08+.92*k)
      sprite(sun,x,y,r*2,(egg?.85:.7)*(1-u)**3)
      arc(x,y,R,night,6,.43*a)
      arc(x,y,R,color,4.4-2*k+j,a)
      arc(x,y,R-S,milk,1.7,a)
      if(egg){
        // The answer catches different parts of the rim on each beat.
        c.save();c.translate(x,y);c.scale(1,1.22);c.rotate(j?-1.07:.74)
        const f=1-smooth((u-.12)/.39)
        for(let i=0;i<3+j;i++){
          if(i)c.rotate(1.46+i*.16)
          const edge=(50+5*sin(i*4))*S,side=(i%2?-1:1)*S
          arc(0,0,edge,color,5,f,-1.93,-1.29)
          c.beginPath();c.moveTo(0,-edge-4*S)
          c.lineTo((4+i)*side,-edge+10*S);c.lineTo(-2*side,-edge+13*S)
          c.lineTo((2-i)*side,-edge+(19+14*k-i)*S)
          if(i!==1){
            c.moveTo(-2*side,-edge+13*S)
            c.lineTo((-10-i)*side,-edge+(9+i)*S)
          }
          stroke('#713541',5.7,f*.88);stroke(color,3.9+j,f);stroke(milk,1.65,f)
          glint(0,-edge,S*(6+3*j),f)
        }
        c.restore()
      }
      for(let i=0;i<(touch?0:egg?13+j*5:6+j)&&live<220;i++){
        const p=pool[i+j*19], angle=p.b*tau
        live++
        const d=R*(.78+p.a*.45)+(egg?S*17*sin(PI*u):0)
        glint(x+cos(angle)*d,y+sin(angle)*d-S*17*sin(u*PI),S*(3+p.d*5),sin(PI*u)**.55)
      }
    }
  }
  function cheer(t,x,y,w,h){
    for(let i=0;i<87&&live<220;i++){
      const p=pool[i],side=i%2?1:-1,n=i<2
      let u=t-p.a*.22,loop=i>=60
      if(loop)u=(u-1.25)*.26+p.e*.41
      if(u<0||(!loop&&u>3.2))continue
      if(loop)u%=1
      const X=x+w*(.5+side*(.54-(n?.16+.08*p.b:.09+.65*p.b)*(loop?1:ease(u/1.4))))+16*S*sin(u*5+i)
      const Y=y+h*(loop?u:.62-.16*p.d-ease(u/.91)*(.24+.27*p.e)+.35*max(0,u-.56))
      if(Y<y-20*S||Y>y+h+18*S)continue
      live++
      const col=i%4<2?gold:'#1488ff'
      const opacity=.34+.66*clamp((abs(X-x-w*.71)+abs(Y-y-h*.23)-43*S)/(48*S))
      if(n){
        c.beginPath()
        for(let k=0;k<43;k++)c.lineTo(X+side*S*(k*1.28+11*sin(k*.45+u*7)),Y+S*k*2.8)
        stroke(night,5,.4);stroke(i?ice:gold,3.6,1)
      }else{
        c.save();c.translate(X,Y);c.rotate(i+u*4)
        const b=S*(1+5*abs(sin(i+u*7)))
        box(night,0,0,b+S,12*S,.55*opacity)
        box(col,0,0,b,11*S,opacity)
        box(milk,0,-3*S,b,2*S,.72*opacity)
        c.restore()
      }
    }
  }
  function ring(t,x,y){
    let u=t%2.6
    if(u>=.77)u-=.77
    for(let i=0;i<4;i++){
      let q=(u-i%2*.081)/.53
      if(q<0||q>1)continue
      let r=S*(72+12*(i%2)+26*ease(q)),b=i<2?0:PI,a=sin(PI*q)**.6
      arc(x,y,r,night,6,a*.77,b-.44,b+.44)
      arc(x,y,r,i%2?milk:ice,3.2,a,b-.44,b+.44)
    }
  }
  function beam(t,x,y){
    const v=smooth((t-.21)/1),b=max(0,t-1.03),pulse=sin(t*2)*.09
    const Y=y*v,r=S*(80+pulse*50+41*Math.exp(-b*5))
    sprite(shaft.canvas,x,Y*.5,r*1.32,.97+pulse,Y)
    sprite(sun,x,Y,171*S,v*(.37+.22*Math.exp(-b*6)),78*S)
    if(t<1.9)glint(x,Y,S*(7+31*sin(v*PI)+27*sin(b*5)),v*(1-smooth(b/.77)))
    for(let i=0;i<34&&live<220;i++){
      const p=pool[i],u=(p.a+t*(.08+.15*p.e))%1
      const X=x+(p.b-.5)*r+S*9*sin(i+t),a=sin(u*PI)*v
      live++
      if(i%4) sprite(sun,X,Y*u,S*(5+p.d*16),a)
      else glint(X,Y*u,S*(2+4*p.g),a)
    }
  }
  // Card order follows the coil. Each group of sparks shares its card's origin.
  const order=[0,9,2,1,3,10,4,6,5,11,7,8]
  const land=[.15,.47,.34,.43,.40,.44,.82,.51,.70,.47,.69,.20,
              .58,.49,.86,.35,.29,.51,.42,.36,.60,.36,.82,.44]
  const pose=Array.from({length:12},()=>({x:0,y:0,r:0,w:0,s:0,f:0,a:0}))
  function spiral(g,t,x,y){
    const b=g.name==='born', age=b?g.age:t, from=g.from
    const spin=smooth(t/.9)*b, tuck=1-.81*spin+.09*sin(PI*spin*2)
    const burst=b?max(0,t-1.02):0, lit=spin**3
    const cx=mix(g.cx*W,x,spin),cy=mix(g.cy*H,y,spin)
    const fx=(from[0]+from[2]/2)*W,fy=(from[1]+from[3]*.42)*H
    if(!ready)return
    if(burst<2.28){
      if(burst<.20){
        sprite(blue,cx,cy,S*(163+16*spin),smooth(age/2)*.48+.37*spin)
        sprite(sun,fx,fy,S*109,(1-smooth((age-2)/2))*(1-spin),S*135)
      }
      for(let i=0;i<12;i++){
        const p=pool[i+20],m=pose[i],u=clamp((age-.2*i)/2)
        const fly=sin(u*PI)**2,near=i%4===0,sign=i%3===2?-1:1
        const ang=i*.88+age*.17-1.7,r=.23+i*.067
        const X=fx+from[2]*W*(p.a-.5)*.7,Y=fy+from[3]*H*(p.b-.5)*.6
        const dx=mix(X-cx,cos(ang)*r*W*.404,smooth(u))+fly*W*sign*(near?.43:.22)
        const dy=mix(Y-cy,sin(ang)*r*H*.284,smooth(u))-H*(.19+.1*p.d)*sin(PI*u)
        const a=spin*3.3+(1-u)*spin*ang
        m.x=cx+(dx*cos(a)-dy*sin(a))*tuck
        m.y=cy+(dx*sin(a)+dy*cos(a))*tuck
        m.r=.29*sin(ang*3)+fly*sign*.52+a*.63
        m.w=S*mix(19+u*(35+29*r)+fly**3*(near?137:25),25+19*r,spin)
        m.f=(.86+.14*cos(fly*6+sin(ang)*1.3))*(1-smooth((burst-p.e*.053)/.143))
        m.s=near?smooth((fly-.76)/.24)*(1-spin):0
        m.a=max(smooth(u*7),smooth(spin*3))*(1-smooth(burst/.19))
        if(m.a&&i){
          const l=pose[i-1],h=(l.x+m.x)*.5-(m.y-l.y)*.21,k=(l.y+m.y)*.5+(m.x-l.x)*.21
          c.beginPath();c.moveTo(l.x,l.y);c.quadraticCurveTo(h,k,m.x,m.y)
          stroke(i%3?gold:ice,4,m.a*.19);stroke(milk,1,m.a*.89)
          if(live<220){
            live++
            glint(h*.5+(l.x+m.x)*.25,k*.5+(l.y+m.y)*.25,S*(3+sin(age*3+i)),m.a)
          }
        }
      }
      for(let pass=0;pass<2;pass++)for(let i=0;i<12&&live<220;i++){
        const m=pose[i],img=cards[order[i]]
        if((m.s>.2?1:0)!==pass||!m.a||!m.f)continue
        live++
        c.save();c.translate(m.x,m.y);c.rotate(m.r);c.scale(m.f,1)
        const size=m.w*1.15
        sprite(img[0],0,0,size,m.a*(1-m.s)*(1-lit))
        if(m.s)sprite(img[1],0,0,size,m.a*m.s)
        if(lit)sprite(img[2],0,0,size,m.a*lit)
        c.restore()
      }
    }
    if(!b)return
    if(t<1.76){
      const k=1-smooth(burst/.58),a=lit*k,v=ease(burst/.74)
      sprite(sun,x,y,(198+93*v)*S,a)
      sprite(blue,x,y,(65+212*v)*S,a)
      sprite(sun,x,y,(520+30*v)*S,a,33*S)
      if(burst){
        const R=(32+v*590)*S
        arc(x,y,R,gold,19,a*.33)
        arc(x,y,R,milk,5,a)
        arc(x,y,R*.88,ice,1.7,a)
      }
    }
    if(!burst)return
    for(let i=0;i<108&&live<220&&burst<2.28;i++){
      const p=pool[i],j=i%12,l=pose[j]
      const q=(burst-pool[j+20].e*.053-p.d*.081)/(.84+.71*p.e),u=clamp(q)
      if(q<0||q>1.43)continue
      live++
      const X=W*(land[2*j]+(p.a-.5)*.17),Y=H*(land[2*j+1]+(p.b-.5)*.094)
      const kick=sin(PI*u**.52)
      const px=mix(l.x,X,ease(u))+(p.f-.5)*kick*S*163
      const py=mix(l.y,Y,u**1.5)-kick*S*(55+p.g*131)
      const a=smooth(q*8)*(1-smooth((q-1)/.43))
      const r=S*(2+4*p.f+6*max(0,1-9*abs(q-1)))
      if(i%4===0||q>.9)glint(px,py,r,a,j%3?sun:blue)
      else {
        sprite(j%3?sun:blue,px,py,4*r,a)
        box(milk,px,py,r*.65,r,a)
      }
    }
    for(let i=0;i<17&&live<220;i++){
      const p=pool[i],u=(p.e+burst*.053)%1
      const X=W*p.a+S*13*sin(i+burst*.8),Y=H*(.74-.68*u)
      const a=sin(u*PI)*smooth((burst-.48)/1.12)
      if(!a)continue
      live++
      c.save();c.translate(X,Y);c.rotate(i+burst*.57)
      sprite(sun,0,0,42*S,a*.6)
      sprite(cards[10][0],0,0,S*(9+p.d*13),a)
      c.restore()
    }
  }
  function draw(g,t){
    const n=g.name,o=g.opts,a=o.area||full
    const l=W*a[0],top=H*a[1],w=W*a[2],h=H*a[3]
    const at=o.at||o.center||middle,x=at[0]*W,y=at[1]*H
    if(reduced){
      if(n==='gather')spiral(g,4.2,x,y)
      else if(n==='born'){
        for(let i=0;i<24&&live<220;i+=2){
          live++
          glint(land[i]*W,land[i+1]*H,S*(5+i%6),.92,i%3?sun:blue)
        }
      }else if(n==='tap'||n==='eggTap'||n==='eggAnswer'||n==='ring')
        arc(x,y,S*(n==='eggTap'?24:n==='tap'?43:86),o.color||gold,2,.88)
      return
    }
    if(o.area){
      c.save();c.beginPath();c.rect(l,top,w,h);c.clip()
    }
    switch(n){
      case 'embers':ash(t,l,top,w,h);break
      case 'impact':impact(t,x,y);break
      case 'noise':noise(t,x,y);break
      case 'cheer':cheer(t,l,top,w,h);break
      case 'ring':ring(t,x,y);break
      case 'gather':case 'born':spiral(g,t,x,y);break
      case 'beam':beam(t,x,y);break
      default:knock(t,x,y,o.color||gold,g.second,n==='eggAnswer',n==='eggTap')
    }
    if(o.area)c.restore()
  }
  function stop(){
    if(id!==null){
      if(clock)clock.cancel(id)
      else win.cancelAnimationFrame(id)
      id=null
    }
  }
  function schedule(){
    if(!layers.length||reduced||pause!==null||dead)stop()
    else if(id===null)id=clock?clock.request(tick):win.requestAnimationFrame(tick)
  }
  function tick(){
    id=null
    if(!dead&&pause===null)paint()
  }
  function paint(){
    const ms=pause??now()
    live=0;frames++
    c.clearRect(0,0,W,H)
    let count=0,then
    for(let i=0;i<layers.length;i++){
      const g=layers[i],age=(ms-g.start)/1000
      if(age>=g.duration||ms>=g.end){
        if(g.end===Infinity&&g.name==='noise'&&typeof g.opts.then==='function'){
          g.next=then
          then=g
        }
        continue
      }
      layers[count++]=g
      fade=clamp((g.end-ms)/200)
      draw(g,age)
    }
    layers.length=count
    c.globalAlpha=1
    schedule()
    while(then){
      const next=then.next
      then.opts.then()
      then=next
    }
  }
  function visibility(){
    if(doc.hidden){
      if(pause===null)pause=now()
      stop()
    }else if(pause!==null){
      const dt=now()-pause
      for(const g of layers){g.start+=dt;g.end+=dt}
      pause=null
      schedule()
    }
  }
  // Moving photos cover most of the screen. Budget their fill at CSS resolution.
  let native,density,photos=false
  function backing(){
    const d=photos&&!reduced?min(1,native):native
    if(density===d)return
    density=d
    canvas.width=Math.round(W*d)
    canvas.height=Math.round(H*d)
    c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0)
    c.lineCap='round';c.lineJoin='round'
  }
  function resize(){
    if(dead)return
    W=canvas.clientWidth||W||canvas.width
    H=canvas.clientHeight||H||canvas.height
    S=min(W/375,H/580)
    native=min(win.devicePixelRatio||1,2)
    density=0
    backing()
    if(layers.length)paint()
  }
  const effects='embers impact noise tap cheer ring gather born beam eggTap eggAnswer'.split(' ')
  function play(name,opts={}){
    if(dead||!effects.includes(name))return
    const ms=pause??now(),second=(opts.second??(name==='eggAnswer'?275:315))/1000
    const duration=name==='impact'?.9:name==='noise'?1.7:name==='eggTap'?.42:
      name==='tap'||name==='eggAnswer'?second+.58:Infinity
    let age=4.2,from=opts.from||phone,center=opts.center||middle
    if(!opts.add){
      for(const g of layers){
        if(name==='born'&&g.name==='gather'&&g.end===Infinity){
          age=(ms-g.start)/1000
          from=g.from;center=g.opts.center||middle
          g.end=ms
        }else g.end=min(g.end,ms+(reduced?0:200))
      }
    }
    if(!opts.add||!layers.length){
      photos=name==='gather'||name==='born'
      backing()
    }
    if(layers.length>=16)layers.shift()
    layers.push({name,opts,next:null,start:ms,end:Infinity,second,duration:reduced?Infinity:duration,
      age,from,cx:center[0],cy:center[1]})
    paint()
    if(reduced&&name==='noise'&&typeof opts.then==='function')opts.then()
  }
  function clear(){
    stop();layers.length=live=0
    photos=false;backing()
    c.clearRect(0,0,W,H)
  }
  function dispose(){
    if(dead)return
    dead=true
    clear()
    doc.removeEventListener('visibilitychange',visibility)
    for(const el of buffers)el.width=el.height=0
    fills.clear()
    buffers.length=cards.length=pool.length=0
  }
  resize()
  doc.addEventListener('visibilitychange',visibility)
  return {play,clear,resize,dispose,stats:()=>({
    particles:live,frames,dpr:density,running:id!==null,active:layers.length,ready,disposed:dead
  })}
}
