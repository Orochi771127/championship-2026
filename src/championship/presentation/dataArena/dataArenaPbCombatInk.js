const PACK = 'motion-ink';
const clamp = (n) => Math.max(0, Math.min(1,n));
export function ink(g,name,t,x,y,tint,scale=1,rotation=0,alpha=1,layer='top') {
  return g.part?.(PACK,name,clamp(t),x,y,{tint,scale,rotation,alpha:clamp(alpha),layer}) ?? false;
}

export function bindTarget(g,target,age,binding) {
  const foot=target.footY, x=target.x;
  const height=target.airZ ?? 0;
  const cy=foot-height-28;
  const tight=clamp(age/.17);
  if(!ink(g,'bind-back',tight,x,cy-9,0x9f8aff,1.32,0,.94,'under'))return false;
  ink(g,'bind-front',tight,x,cy-9,0xdab2ff,1.32);
  ink(g,'bind-back',tight,x,cy+11,0xb092ff,.93,0,.89,'under');
  ink(g,'bind-front',tight,x,cy+11,0xf2ccff,.93);
  ink(g,'rise-stones',clamp(age/.3),x,foot-height*.37,0xffffff,1.18,0,1,'under');
  if(binding && height>5)g.under.ellipse(x,foot+1,17+height*.05,5).fill({color:0x342944,alpha:.32});
  return true;
}

// Used by the character preview and the arena release handler. Capture a socket once;
// sound propagates from the strike and does not slide along with a moving actor.
export function signatureStyle(speciesId,moveId) {
  if(speciesId==='species-156' && ['pb-074','pb-307','pb-321'].includes(moveId))return 'staff';
  if(['species-139','species-211','species-229'].includes(speciesId) &&
     ['pb-074','pb-248','pb-281','pb-019','pb-321'].includes(moveId))return speciesId==='species-211'?'speakers':'wrist';
  return null;
}

export function characterAccent(live,style,follow,x,y,angle) {
  if(!style)return;
  const c=Math.cos(angle),s=Math.sin(angle);
  const at=follow?.() ?? {x,y};
  const cx=at.waistX ?? at.x,cy=at.waistY ?? at.y;
  const sx=cx+c*(style==='speakers'?6:19);
  const sy=cy+s*12-(style==='speakers'?15:2);
  if(style==='staff'){
    live(.27,(h,t,dt,g)=>{
      ink(g,'staff-sweep',t,sx+c*9,sy,0xbcd990,1.25,angle,.98-t*.58);
      if(t>.34)ink(g,'hit-spark',(t-.34)/.66,sx+c*28,sy+s*17,0xe7ef98,.58,angle,1-t);
    });
    return;
  }
  live(.63,(h,t,dt,g)=>{
    for(let i=0;i<3;i++){
      const p=(h.age-i*.085)/.45;
      if(p<0||p>1)continue;
      const range=(style==='speakers'?112:91)*p;
      const px=sx+c*range, py=sy+s*range;
      const fade=clamp((1-p)*4);
      const width=.83+p*1.10;
      if(style==='speakers'){
        // Independent shoulders merge into one wavefront downrange.
        const offset=10*(1-p);
        ink(g,'sound-front',p,px-s*offset,py+c*offset*.60,0xb578ff,width,angle,fade*.94);
        ink(g,'sound-front',p,px+s*offset-c*3,py-c*offset*.60,0xe5b6ff,width*.79,angle,fade*.86);
      }else{
        ink(g,'sound-front',p,px,py,i===1?0xedb8ff:0xc48aff,width,angle,fade);
      }
    }
  });
}

export function slamInk(live,x,y) {
  live(.43,(h,t,dt,g)=>{
    // Both components begin on the simulation's TK_SLAM_HIT event.
    ink(g,'slam-dust',t,x,y+1,0xffffff,1.55,0,1-t*t,'under');
    if(t<.44)ink(g,'hit-spark',t/.44,x,y-3,0xe2baff,1.47,0,1-t/.44);
  });
}
