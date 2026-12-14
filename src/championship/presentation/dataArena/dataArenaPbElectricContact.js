// Original transparent parts, shared by close contact and the existing piercing shot.
// The host owns flight, aiming, contact and timing. The small fallback is used while the atlas loads.
const cycle = t => t - Math.floor(t);

function stamp(g, clip, phase, x, y, angle, scale, alpha = 1) {
  if (alpha <= 0) return;
  if (g.part?.("arc-contact", clip, phase, x, y, { rotation: angle, scale, alpha })) return;
  const c = Math.cos(angle)*scale, s = Math.sin(angle)*scale;
  function stroke(points, color) {
    points.forEach(([a,b], i) => {
      const px = x+c*a-s*b, py = y+s*a+c*b;
      if (i === 0) g.top.moveTo(px,py);
      else g.top.lineTo(px,py);
    });
    g.top.stroke({color, width: Math.max(2,scale*2), alpha});
  }
  if (clip === "charge-flecks" || clip === "knuckle-cuff") {
    for (let i=0;i<5;i++) {
      const a=i*Math.PI*0.4+phase*1.3, r=clip==="charge-flecks" ? 5+14*(1-phase) : 9;
      stroke([[Math.cos(a)*r,Math.sin(a)*r],[Math.cos(a+.28)*(r-2),Math.sin(a+.28)*(r-2)]],i%2 ? 0x8df1f3 : 0xffc747);
    }
  } else if (clip === "contact-splinters") {
    for (let i=0;i<7;i++) {
      const a=i*2.4,r=3+phase*17;
      stroke([[Math.cos(a)*r,Math.sin(a)*r],[Math.cos(a)*(r+4),Math.sin(a)*(r+4)]],0xfff7bb);
    }
  } else {
    const width=clip==="plasma-knuckles" ? 6 : 3;
    if (clip==="split-core") { stroke([[-4,0],[2,0],[3+13*phase,0]],0xfff7bb); return; }
    for (const side of [-1,1]) stroke([[-12,side*width],[0,side*(width-2)],[13,0]],side<0 ? 0x8df1f3 : 0xffc747);
  }
}

export function createPbElectricContactScripts(live) {
  function charge({follow, angle = 0, windup}, fist) {
    live(windup, (h,t,dt,g) => {
      const at=follow?.();
      if (!at) return;
      const advance=fist ? 12+t*8 : 21;
      const x=(at.waistX ?? at.x)+Math.cos(angle)*advance;
      const y=(at.waistY ?? at.y)+Math.sin(angle)*advance-3;
      stamp(g,"charge-flecks",t,x,y,angle,fist?1.28:1.55);
      if (fist || t>.68) stamp(g,"knuckle-cuff",cycle(h.age*3),x,y,angle,fist?0.95:0.75);
      stamp(g,"split-core",t,x,y,angle,fist?0.72:1.12);
    });
  }
  function impact({x,y,angle=0},scale) {
    live(.24,(h,t,dt,g)=>stamp(g,"contact-splinters",t,x,y,angle,scale,1-t*t));
  }
  return {
    plasmaFists: {
      cast(args) { charge(args,true); },
      release({follow,angle=0}) {
        live(.22,(h,t,dt,g)=>{
          const at=follow?.(); if (!at) return;
          const advance=12+8*Math.sin(t*Math.PI);
          const x=(at.waistX ?? at.x)+Math.cos(angle)*advance;
          const y=(at.waistY ?? at.y)+Math.sin(angle)*advance-4;
          stamp(g,"plasma-knuckles",cycle(h.age*4),x,y,angle,1.25,Math.min(1,(1-t)*4));
        });
      },
      hit(args) { impact(args,1.35); }
    },
    thunderCage: {
      cast(args) { charge(args,false); },
      release({x,y,angle=0}) {
        live(.11,(h,t,dt,g)=>stamp(g,"knuckle-cuff",t,x,y,angle,0.72+t*.35,1-t));
      },
      projectile({follow,angle=0,life}) {
        live(life,(h,t,dt,g)=>{
          const at=follow?.();
          if (!at) { h.age=h.life; return; }
          const a=at.angle ?? angle, phase=cycle(h.age*5);
          stamp(g,"coil-wake",phase,at.x-19*Math.cos(a),at.y-19*Math.sin(a),a,1.42);
          stamp(g,"lance-head",phase,at.x,at.y,a,1.39);
        });
      },
      hit(args) {
        impact(args,1.32);
        // Close two pixel arcs around the confirmed contact, even for a diagonal shot.
        const {x,y,angle=0}=args;
        live(.29,(h,t,dt,g)=>{
          const radius=38-14*Math.min(1,t*2);
          for(const side of [-1,1]) {
            stamp(g,"split-core",t,x-side*radius*Math.sin(angle),y+side*radius*Math.cos(angle),
              angle+side*.26,1.42,1-t*t);
          }
        });
      }
    }
  };
}
