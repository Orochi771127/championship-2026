const BAND = [0xdba3b1, 0xdac093, 0xb9ce98, 0x92c9bb, 0x98b4d1, 0xb4a4ce];
// Leave the edge of the original team / warning colour exposed. Only paint live HP.
export function paintStarHealth(g,x,y,fullWidth,hpWidth,height,seconds,still,low) {
  if (!(hpWidth > 0)) return;
  const phase=still ? 0 : Math.floor(seconds*6)/6/2.4;
  const shift=Math.floor(phase), blend=phase-shift;
  const step=Math.min(fullWidth,hpWidth)/BAND.length;
  for(let i=0;i<BAND.length;i++){
    const left=Math.round(i*step),right=Math.min(hpWidth,Math.round((i+1)*step));
    const from=BAND[(i+shift)%BAND.length],to=BAND[(i+shift+1)%BAND.length];
    const channel=bits=>Math.round(((from>>bits)&255)*(1-blend)+((to>>bits)&255)*blend);
    const tint=(channel(16)<<16)|(channel(8)<<8)|channel(0);
    if(right>left) g.rect(x+left,y,right-left,low?1:Math.max(1,height-1))
      .fill({color:tint,alpha:low ? .55 : .74});
  }
}

export function starLightCanvas() {
    const canvas=document.createElement('canvas');canvas.width=96;canvas.height=96;
    const ctx=canvas.getContext('2d');
    for(const [x,y,color] of [[32,36,'225,145,185'],[62,42,'149,208,191'],[44,59,'156,167,226']]){
      const grad=ctx.createRadialGradient(x,y,0,x,y,34);
      grad.addColorStop(0,'rgba('+color+',.85)');grad.addColorStop(1,'rgba('+color+',0)');
      ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
    }
  return canvas;
}
// Each mounted scene owns its generated texture. Replacing actors within the
// scene only destroys sprites; final teardown releases the canvas source too.
export function createStarBacklights(PIXI) {
  let texture = null;
  let disposed = false;
  return {
    add(parent, index) {
      if (disposed) throw new Error("Battle backlights already disposed");
      texture ??= PIXI.Texture.from(starLightCanvas(), true);
      const light = new PIXI.Sprite(texture);
      light.anchor.set(.5);
      try { parent.addChildAt(light, index); }
      catch (error) { light.destroy(); throw error; }
      return light;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      texture?.destroy(true);
      texture = null;
    }
  };
}
export function positionStarLight(light,x,y,width,height,ur,age,still) {
  light.position.set(x,y); light.width=width*1.48; light.height=height*1.22;
  const envelope=still||ur||age>=1?0:Math.sin(Math.PI*Math.max(0,age));
  light.alpha=(ur ? .17 : .26)*(1+.32*envelope);
}
