// Owner 2026-10-14 batch A: layout only, with the existing Raising scene.
// The historical desktop flag now means the floating Raising working area.
// Compact landscapes keep native-size HUD controls instead of shrinking the body.
// Battle and Hunt leave the frame only through their integrated readiness gates.
export function isDesktopRaisingLayout({width,height,activeScreen,hidden=false}) {
  return Number.isFinite(width)&&Number.isFinite(height)&&width>=568&&height>=320
    &&(width>=1024||width>=height+160)&&activeScreen==='RAISING_HOME'&&!hidden;
}
export function isDesktopBrowseLayout({width,height,activeScreen,hidden=false}) {
  return width>=1024&&height>=420&&['SHOP','DATABASE'].includes(activeScreen)&&!hidden;
}
// These DOM views already own responsive columns and scrolling. Keep this
// explicit: coordinate scenes, opening flows and unreviewed menus stay framed.
const DESKTOP_MENU_SCREENS = Object.freeze([
  'BATTLE_SELECT', 'CHAMPIONSHIP', 'PARTNER_LIST', 'SCHEDULE', 'TAMER_INFO',
  'HELP', 'GATE_SELECT', 'HUNT_LOADOUT', 'HUNT_RESULT', 'MEDALS'
]);
export function isDesktopMenuLayout({width,height,activeScreen,hidden=false}) {
  return Number.isFinite(width)&&Number.isFinite(height)&&width>=1024&&height>=420
    &&DESKTOP_MENU_SCREENS.includes(activeScreen)&&!hidden;
}
// Fill only the short-landscape gap. Existing desktop and portrait layouts
// keep their own contracts. Other scenes retain their existing 720px landscape threshold.
// Viewport health check 2026-11-01: from 640px, so a 667x375 phone (iPhone SE) gets the
// native-size landscape menus instead of the portrait frame scaled to about 54%.
export const COMPACT_LANDSCAPE_MIN_WIDTH = 640;

// Every wide hunt window docks the tools at the bottom over a full-width map, as on a phone.
// Owner 2026-11-25 asked for it on desktop (then from 1024x600); Owner 2026-11-26 extended it to
// phone landscape, where the side panel took 30% of the width and was mostly empty.
export const HUNT_DESKTOP_DOCK_MIN = Object.freeze({width:0,height:0});
export function isHuntDesktopDock({width,height}) {
  return Number.isFinite(width)&&Number.isFinite(height)&&width>=HUNT_DESKTOP_DOCK_MIN.width&&height>=HUNT_DESKTOP_DOCK_MIN.height;
}
export function isCompactLandscapeMenuLayout({width,height,activeScreen,hidden=false}) {
  return Number.isFinite(width)&&Number.isFinite(height)&&width>=COMPACT_LANDSCAPE_MIN_WIDTH&&height>=320
    &&width>=height+160&&(width<1024||height<420)&&!hidden
    &&[...DESKTOP_MENU_SCREENS,'SHOP','DATABASE'].includes(activeScreen);
}
// The editor is DOM, not a Pixi coordinate scene. Its candidate owns a
// two-pane layout while retaining the native 508px board and scrollable cells.
export function isCageLandscapeLayout({width,height,activeScreen,hidden=false}) {
  return Number.isFinite(width)&&Number.isFinite(height)&&width>=COMPACT_LANDSCAPE_MIN_WIDTH&&height>=320
    &&width>=height+160&&activeScreen==='CAGE_EDIT'&&!hidden;
}
// Orientation policy A (Owner 2026-12-07): on a phone every page is designed upright. A sideways
// layout that already exists is kept and must not break; any other page shows the 9:16 frame when
// held sideways. Only the Data Arena relay needs the phone turned (dataArenaScreen.js needsLandscape).
// Desktop windows have their own layout set. Every screen and full-screen mode is listed here, so a
// new one cannot fall into the frame unnoticed (the world map did until 2026-12-07).
//   upright    designed upright; sideways shows its own landscape layout where one exists, else the frame
//   any        lays itself out on the whole window, upright, sideways and desktop; never framed
//   landscape  plays only sideways; upright shows a turn-the-phone notice
export const ORIENTATION_POLICY = Object.freeze({
  screens: Object.freeze({
    RAISING_HOME:'upright', SHOP:'upright', DATABASE:'upright', MEDALS:'upright', CAGE_EDIT:'upright',
    PARTNER_LIST:'upright', SCHEDULE:'upright', HELP:'upright', TAMER_INFO:'upright',
    GATE_SELECT:'upright', HUNT_LOADOUT:'upright', HUNT_FIELD:'upright', HUNT_RESULT:'upright',
    BATTLE_SELECT:'upright', CHAMPIONSHIP:'upright', BATTLE_FIELD:'upright', BATTLE_RESULT:'upright'
  }),
  // Modes mounted beside #cm-root, which they hide: no screen rule can see them, so each names its root.
  modes: Object.freeze({
    WORLD_MAP: Object.freeze({entry:'enterWorldMap', selector:'.wm-root', phone:'any'}),
    // The relay forces landscape itself; its lobby and journey stages take either orientation.
    DATA_ARENA: Object.freeze({entry:'enterDataArena', selector:'.da-root', phone:'any', relay:'landscape'})
  })
});
const OWN_VIEWPORT_SELECTOR = Object.values(ORIENTATION_POLICY.modes)
  .filter(mode=>mode.phone==='any').map(mode=>mode.selector).join(',');
// Entry owns a dedicated art-and-controls composition, not a stretched scene.
export function isLandscapeEntryLayout({width,height,hidden=false}) {
  // 640 (was 720 until 2026-11-11): a 667x375 phone held sideways fell back to the upright
  // poster scaled into the middle of the screen, with its key hanging off the bottom.
  return Number.isFinite(width)&&Number.isFinite(height)&&width>=640&&height>=320
    &&width>=height+160&&!hidden;
}
// Three layout sets (Owner 2026-11-11): phone upright, phone sideways, desktop. The desktop
// set is drawn for a 1366x768 window; a larger desktop window shows that same layout larger
// (one CSS zoom on <html>) instead of the same controls ever smaller in an ever larger void.
// Steps of 0.05 keep hairlines crisp; under 1.1 the gain is not worth resampling the art.
// Phones and tablets (coarse pointer, mobile UA) never zoom: their sets are already sized by
// the device. The title and opening keep their own full-bleed composition.
export const DESKTOP_UI_REFERENCE = Object.freeze({width:1366,height:768});
export const DESKTOP_UI_ZOOM_MAX = 2;
export function desktopUiZoom({width,height,touch=false,gameVisible=true}={}) {
  if(!gameVisible||touch||!Number.isFinite(width)||!Number.isFinite(height))return 1;
  const raw=Math.min(width/DESKTOP_UI_REFERENCE.width,height/DESKTOP_UI_REFERENCE.height);
  const stepped=Math.floor(Math.min(DESKTOP_UI_ZOOM_MAX,raw)*20+1e-6)/20;
  return stepped>=1.1?stepped:1;
}
// The set a window belongs to, by its size in page pixels: "desktop" from 1024x600,
// "sideways" for a window wider than tall and at most 520px high (a phone held sideways),
// "upright" for everything else (phones upright, tablets, narrow desktop windows). Published
// as <html data-layout-set> so a sheet or a test can name the set it is written for.
export const LAYOUT_SETS = Object.freeze(['upright','sideways','desktop']);
export function layoutSetFor({width,height}={}) {
  if(!(width>0&&height>0))return 'upright';
  if(width>height&&height<=520)return 'sideways';
  return width>=1024&&height>=600?'desktop':'upright';
}
// One rule for every screen (Owner 2026-11-11: 「以後有不同大小的螢幕寬比…讓他自適應」). Each set is
// drawn for one reference window, and the two ends of the range show their set scaled as a
// whole:
//   desktop   1366x768   a larger desktop window shows it larger (desktopUiZoom)
//   upright   390x667    a phone narrower or shorter than about 350x600 shows it smaller
//   sideways  667x390    a phone shorter than about 350px held sideways shows it smaller
// Between the ends the sheets' own breakpoints do the adapting (two columns from 700px,
// compact rows under 520px high, and so on). Phones and tablets are never scaled up: CSS
// media queries read the real window, so a tablet zoomed to a 512px layout would still get
// the rules written for 768px (measured: the tool rail's captions turned on their side).
// Scaling down is safe in that respect: the narrow-window rules it also triggers only
// compact further. The phones the sets were drawn on (360px and wider) are exactly as before.
export const UPRIGHT_UI_REFERENCE = Object.freeze({width:390,height:667});
export const SIDEWAYS_UI_REFERENCE = Object.freeze({width:667,height:390});
export const UI_ZOOM_MIN = 0.8;
export function interfaceZoom({width,height,touch=false,gameVisible=true}={}) {
  if(!gameVisible||!Number.isFinite(width)||!Number.isFinite(height)||!(width>0&&height>0))return 1;
  const set=layoutSetFor({width,height});
  if(set==='desktop')return desktopUiZoom({width,height,touch,gameVisible});
  const reference=set==='sideways'?SIDEWAYS_UI_REFERENCE:UPRIGHT_UI_REFERENCE;
  const raw=Math.min(width/reference.width,height/reference.height);
  if(raw>0.9)return 1;
  return Math.floor(Math.max(UI_ZOOM_MIN,raw)*20+1e-6)/20;
}
function touchDevice(win) {
  try{
    if(win.matchMedia?.('(pointer: coarse)')?.matches===true&&win.matchMedia?.('(any-pointer: fine)')?.matches!==true)return true;
    return /iPhone|iPad|iPod|Android|Mobile/i.test(String(win.navigator?.userAgent??''));
  }catch{return false;}
}
// The standalone viewport can be taller than CSS dvh on iOS. Paint the title
// to the measured viewport, while the existing controls retain safe-area insets.
function installedTitle(win) {
  return win.navigator?.standalone === true || win.matchMedia?.('(display-mode: standalone)')?.matches === true
    || win.matchMedia?.('(display-mode: fullscreen)')?.matches === true;
}
export function titleViewportMetrics(win, doc, editing = false) {
  const visual = win.visualViewport;
  const unzoomed = visual && Math.abs((visual.scale ?? 1) - 1) < .01 && visual.height > 0;
  const standalone = installedTitle(win);
  const height = standalone && !editing && (!visual || unzoomed)
    ? Math.max(win.innerHeight || 0, doc.documentElement?.clientHeight || 0, unzoomed ? visual.height : 0)
    : unzoomed ? visual.height : win.innerHeight;
  return {height, top:unzoomed ? visual.offsetTop || 0 : 0};
}
// Read only, shown on demand in Settings > Data for an actual-device report.
// No save, user text, URL query, local storage or network is read here.
export function readTitleViewportDiagnostics(win = globalThis.window, doc = globalThis.document) {
  const rootStyle=win.getComputedStyle?.(doc.documentElement);
  const rect=selector=>{
    const box=doc.querySelector?.(selector)?.getBoundingClientRect?.();
    return box?{top:Math.round(box.top),bottom:Math.round(box.bottom),height:Math.round(box.height)}:null;
  };
  const moduleName=doc.querySelector?.('script[type="module"][src]')?.getAttribute('src')?.split('/').pop();
  return {
    revision:'PWA-20261018C', build:/^main-[A-Z0-9]+\.js$/.test(moduleName??'')?moduleName:'source',
    installed:installedTitle(win), inner:[win.innerWidth,win.innerHeight],
    client:[doc.documentElement?.clientWidth,doc.documentElement?.clientHeight],
    screen:[win.screen?.width,win.screen?.height], dpr:win.devicePixelRatio,
    visual:win.visualViewport?{width:win.visualViewport.width,height:win.visualViewport.height,
      top:win.visualViewport.offsetTop,scale:win.visualViewport.scale}:null,
    safeBottom:rootStyle?.getPropertyValue('--cm-title-safe-bottom')?.trim()??'',
    canvasColor:rootStyle?.backgroundColor??'',bodyColor:win.getComputedStyle?.(doc.body)?.backgroundColor??'',
    title:rect('#cm-title'),panel:rect('#cm-title > .cm-title__panel'),
    game:rect('#cm-root'),toolbar:rect('.cm-toolbar'),
    screenId:doc.getElementById?.('cm-root')?.dataset.activeScreen??'TITLE',
    appHeight:win.getComputedStyle?.(doc.body)?.getPropertyValue('--cm-app-viewport-height')?.trim()??'',
    viewport:doc.querySelector?.('meta[name="viewport"]')?.getAttribute('content')??'',
    themeColor:doc.querySelector?.('meta[name="theme-color"]')?.getAttribute('content')??'',
    statusBar:doc.querySelector?.('meta[name="apple-mobile-web-app-status-bar-style"]')?.getAttribute('content')??''
  };
}
export function mountPortraitFrame({window:win=globalThis.window,document:doc=globalThis.document,responsiveRaising=false,responsiveBattle=false,responsiveMenus=false,responsiveEntry=false,isHuntWide=()=>false}={}) {
  const body=doc.body,visual=win.visualViewport;
  const screenOrientation=win.screen?.orientation;
  const orientationAxis=()=>/^(portrait|landscape)-(primary|secondary)$/.exec(screenOrientation?.type??'')?.[1]??null;
  const portraitScreen=()=>Number.isFinite(win.screen?.width)&&Number.isFinite(win.screen?.height)
    &&win.screen.width>0&&win.screen.width<win.screen.height;
  let knownOrientation=orientationAxis(),portraitRotation=null,unverifiedEditingAxis=null,pendingKeyboardWidth=null;
  const root=doc.getElementById?.('cm-root');
  const title=responsiveEntry?doc.getElementById?.('cm-title'):null;
  const opening=responsiveEntry?doc.getElementById?.('cm-opening'):null;
  const menuProperties=['--cm-menu-viewport-height','--cm-menu-viewport-top'];
  const visibleProperties=['--cm-visible-viewport-height','--cm-visible-viewport-top'];
  const titleProperties=['--cm-title-viewport-height','--cm-title-viewport-top'];
  const appProperties=['--cm-app-viewport-height'];
  const properties=['--cm-frame-scale','--cm-viewport-height','--cm-frame-center-x','--cm-frame-center-y'];
  let sideways=null,inputBaseline=null,disposed=false,uiZoom=1,titleScale=1;
  // Layout sizes are the window's size in the page's own (zoomed) CSS pixels.
  const layoutWidth=()=>win.innerWidth/uiZoom;
  const layoutHeight=()=>(inputBaseline&&Math.abs(win.innerWidth/uiZoom-inputBaseline.width)<=1&&win.innerHeight/uiZoom<inputBaseline.height
    ? inputBaseline.height : win.innerHeight/uiZoom);
  const titleRoot=doc.getElementById?.('cm-title');
  function applyUiZoom(){
    const next=interfaceZoom({width:win.innerWidth,height:win.innerHeight,touch:touchDevice(win),
      gameVisible:!!root&&!root.hidden&&(!titleRoot||titleRoot.hidden)});
    const html=doc.documentElement;
    // The title keeps its own full-bleed picture (no page zoom), but on a large desktop
    // window its logo, keys and strolling partners take the scale the game will have, so
    // entering the game does not jump from a small menu to a large one (Owner 2026-11-11).
    const titleShown=!!titleRoot&&!titleRoot.hidden;
    const nextTitle=titleShown?desktopUiZoom({width:win.innerWidth,height:win.innerHeight,touch:touchDevice(win),gameVisible:true}):1;
    if(html&&nextTitle!==titleScale){
      titleScale=nextTitle;
      if(nextTitle!==1)html.style.setProperty('--cm-title-scale',String(nextTitle));
      else html.style.removeProperty?.('--cm-title-scale');
    }
    if(next===uiZoom)return;
    uiZoom=next;
    if(!html)return;
    if(next!==1){html.style.zoom=String(next);html.style.setProperty('--cm-ui-zoom',String(next));html.dataset.uiZoom=String(next);}
    else{html.style.removeProperty?.('zoom');html.style.removeProperty?.('--cm-ui-zoom');delete html.dataset.uiZoom;}
    // Canvases size their backing store from the device pixel ratio times this zoom.
    win.dispatchEvent?.(new (win.Event??Event)('cm-ui-zoom'));
  }
  const browseWide=(activeScreen=root?.dataset.activeScreen)=>isDesktopBrowseLayout({width:layoutWidth(),height:layoutHeight(),activeScreen,hidden:root?.hidden})
    ||(responsiveMenus&&['SHOP','DATABASE'].includes(activeScreen)&&isCompactLandscapeMenuLayout({width:layoutWidth(),height:layoutHeight(),activeScreen,hidden:root?.hidden}));
  const editing=()=>{
    const e=doc.activeElement;
    return !!e&&(e.isContentEditable||e.tagName==='TEXTAREA'||(e.tagName==='INPUT'&&
      !['button','checkbox','radio','range','submit','reset','file','color','hidden'].includes(e.type)));
  };
  function orientationChanged(event){
    const next=orientationAxis(),previous=knownOrientation;
    if(disposed||next===previous)return;
    knownOrientation=next;
    const wasEditing=editing()||!!inputBaseline||unverifiedEditingAxis===next
      ||(pendingKeyboardWidth!==null&&Math.abs(win.innerWidth-pendingKeyboardWidth)<=1);
    unverifiedEditingAxis=null;pendingKeyboardWidth=null;
    // Use an actual rotation event, never screen orientation as a global
    // window-layout policy. Screen/viewport width agreement keeps this bounded
    // to the rotated viewport; no unoccluded keyboard height is invented.
    portraitRotation=wasEditing&&previous==='landscape'&&next==='portrait'&&portraitScreen()
      ? {width:win.screen.width,fromWidth:win.innerWidth,waiting:true} : null;
    update(event);
  }
  function update(event){
    if(disposed)return;
    if(!(win.innerWidth>0&&win.innerHeight>0))return;
    applyUiZoom();
    const width=win.innerWidth/uiZoom,height=win.innerHeight/uiZoom;
    if(doc.documentElement?.dataset)doc.documentElement.dataset.layoutSet=layoutSetFor({width,height});
    // Opening cards are device-size DOM even inside the scaled title frame.
    // A software keyboard can shrink only the visual viewport; expose that
    // budget independently of frame orientation, without counteracting zoom.
    const cardViewport=visual&&Math.abs((visual.scale??1)-1)<0.01&&visual.width>0&&visual.height>0 ? visual : null;
    if(cardViewport&&(cardViewport.height!==height||(cardViewport.offsetTop??0)!==0)){
      body.style.setProperty('--cm-visible-viewport-height',`${cardViewport.height}px`);
      body.style.setProperty('--cm-visible-viewport-top',`${cardViewport.offsetTop??0}px`);
    }else for(const name of visibleProperties)body.style.removeProperty(name);
    const hasInput=editing();
    // The standalone canvas belongs to the whole application, not just TITLE.
    // Keep native-size game screens on the same measured viewport budget;
    // the legacy sideways frame still owns its separate logical 390px space.
    const standalone=installedTitle(win);
    body.toggleAttribute('data-web-app',standalone);
    if(standalone)body.style.setProperty('--cm-app-viewport-height',`${titleViewportMetrics(win,doc,hasInput).height/uiZoom}px`);
    else for(const name of appProperties)body.style.removeProperty(name);
    if(title){
      body.toggleAttribute('data-title-standalone',installedTitle(win));
      const titleViewport=titleViewportMetrics(win,doc,hasInput);
      body.style.setProperty('--cm-title-viewport-height',`${titleViewport.height}px`);
      body.style.setProperty('--cm-title-viewport-top',`${titleViewport.top}px`);
    }
    const axis=orientationAxis();
    // A resize may expose the new type before its change event. Remember only
    // editing context, including a following blur, until that event verifies it.
    if(hasInput&&axis&&axis!==knownOrientation)unverifiedEditingAxis=axis;
    else if(axis===knownOrientation)unverifiedEditingAxis=null;
    if(portraitRotation){
      if(!portraitScreen()||Math.abs(win.screen.width-portraitRotation.width)>1)portraitRotation=null;
      else if(Math.abs(width-portraitRotation.width)<=1)portraitRotation.waiting=false;
      else if(!portraitRotation.waiting||Math.abs(width-portraitRotation.fromWidth)>1)portraitRotation=null;
      if(portraitRotation&&!portraitRotation.waiting&&width<=height){
        portraitRotation=null;
        if(hasInput)inputBaseline={width,height,sideways:false};
      }
    }
    const revealInput=()=>{
      // Scrolling the visual viewport must not fight an intentional pan.
      if(hasInput&&event?.type!=='scroll')doc.activeElement.scrollIntoView?.({block:'nearest',inline:'nearest'});
    };
    // A keyboard can make a portrait layout viewport wider than it is tall.
    // A genuine device rotation changes width, so it releases this guard.
    if(pendingKeyboardWidth!==null&&(Math.abs(width-pendingKeyboardWidth)>1||width<=height))pendingKeyboardWidth=null;
    if(inputBaseline&&Math.abs(width-inputBaseline.width)>1){
      // The layout resize and blur can both precede the orientation property
      // and event. Retain only an already-shortened keyboard transition at
      // this exact width; it cannot change layout without the verified event.
      if(inputBaseline.keyboard&&width>height)pendingKeyboardWidth=width;
      inputBaseline=null;
    }
    if(hasInput&&!inputBaseline)inputBaseline={width,height,sideways:width>height};
    const keyboard=!!inputBaseline&&height<inputBaseline.height;
    if(inputBaseline)inputBaseline.keyboard=keyboard;
    const effectiveHeight=keyboard?inputBaseline.height:height;
    const entry=responsiveEntry&&!!title&&isLandscapeEntryLayout({width,height:effectiveHeight,hidden:title.hidden});
    body.toggleAttribute('data-landscape-entry',entry);
    const desktop=responsiveRaising
      ? isDesktopRaisingLayout({width,height:effectiveHeight,activeScreen:root?.dataset.activeScreen,hidden:root?.hidden})
      : width>=1024&&height>=600&&root?.dataset.activeScreen==='RAISING_HOME'&&!root?.hidden;
    const battle=responsiveBattle&&!root?.hidden&&['BATTLE_FIELD','BATTLE_RESULT'].includes(root?.dataset.activeScreen);
    // DOM menu readiness is independent of the playable scene's FX gate.
    // Reuse the established DOM layouts only at the bounded desktop threshold.
    const menu=responsiveMenus&&isDesktopMenuLayout({width,height:effectiveHeight,activeScreen:root?.dataset.activeScreen,hidden:root?.hidden});
    const compactMenu=responsiveMenus&&isCompactLandscapeMenuLayout({width,height:effectiveHeight,activeScreen:root?.dataset.activeScreen,hidden:root?.hidden});
    const cage=responsiveMenus&&isCageLandscapeLayout({width,height:effectiveHeight,activeScreen:root?.dataset.activeScreen,hidden:root?.hidden});
    const browse=browseWide();
    const hunt=root?.dataset.activeScreen==='HUNT_FIELD'&&!root?.hidden&&isHuntWide()===true;
    // Owner 2026-11-25/26: every wide hunt window keeps the phone's bottom tool dock over a
    // full-width map (data-hunt-desktop). The side-panel layout (data-hunt-wide) is no longer set.
    const huntDesktop=hunt&&isHuntDesktopDock({width,height:effectiveHeight});
    body.toggleAttribute('data-hunt-wide',hunt&&!huntDesktop);
    body.toggleAttribute('data-hunt-desktop',huntDesktop);
    body.toggleAttribute('data-desktop-raising',desktop);
    body.toggleAttribute('data-responsive-raising',responsiveRaising&&desktop);
    body.toggleAttribute('data-desktop-browse',browse);
    body.toggleAttribute('data-desktop-menu',menu);
    body.toggleAttribute('data-landscape-menu',compactMenu);
    body.toggleAttribute('data-cage-landscape',cage);
    if(compactMenu){
      // Fit the visible keyboard/chrome area, but do not cancel pinch zoom.
      const visible=visual&&Math.abs((visual.scale??1)-1)<0.01&&visual.height>0 ? visual : null;
      body.style.setProperty('--cm-menu-viewport-height',`${visible?.height??height}px`);
      body.style.setProperty('--cm-menu-viewport-top',`${visible?.offsetTop??0}px`);
    }else for(const name of menuProperties)body.style.removeProperty(name);
    // Opening forms own native DOM geometry, including short keyboard and
    // compact landscape viewports. Never fit their input into the legacy frame.
    const openingVisible=!!opening&&!opening.hidden&&!!title&&!title.hidden;
    // A full-screen mode with its own layout (the world map) fills the window in every orientation.
    const ownViewport=!!doc.querySelector?.(OWN_VIEWPORT_SELECTOR);
    sideways=!openingVisible&&!ownViewport&&!(portraitRotation&&!portraitRotation.waiting)&&!entry&&!battle&&!menu&&!compactMenu&&!cage&&!desktop&&!browse&&!hunt&&(keyboard?inputBaseline.sideways:width>height);
    if(!hasInput&&!keyboard)inputBaseline=null;
    body.toggleAttribute('data-portrait-frame',sideways);
    if(!sideways){for(const name of properties)body.style.removeProperty(name);revealInput();return;}

    // Account for browser chrome and the visible keyboard area. Pinch zoom
    // must remain the user's zoom, rather than being cancelled by our scale.
    const visible=visual&&Math.abs((visual.scale??1)-1)<0.01&&visual.width>0&&visual.height>0
      ? visual : {width,height,offsetLeft:0,offsetTop:0};
    const logicalWidth=390,logicalHeight=logicalWidth*16/9;
    const scale=Math.min(visible.width/logicalWidth,visible.height/logicalHeight);
    body.style.setProperty('--cm-frame-scale',String(scale));
    body.style.setProperty('--cm-viewport-height',`${logicalHeight}px`);
    body.style.setProperty('--cm-frame-center-x',`${(visible.offsetLeft??0)+visible.width/2}px`);
    body.style.setProperty('--cm-frame-center-y',`${(visible.offsetTop??0)+visible.height/2}px`);
    revealInput();
  }
  win.addEventListener('resize',update);
  win.addEventListener('pageshow',update);
  visual?.addEventListener('resize',update);
  visual?.addEventListener('scroll',update);
  screenOrientation?.addEventListener?.('change',orientationChanged);
  doc.addEventListener('focusin',update);
  doc.addEventListener('focusout',update);
  const Observer=win.MutationObserver;
  const observer=root&&Observer?new Observer(()=>update()):null;
  observer?.observe(root,{attributes:true,attributeFilter:['data-active-screen','hidden']});
  if(title)observer?.observe(title,{attributes:true,attributeFilter:['hidden']});
  if(opening)observer?.observe(opening,{attributes:true,attributeFilter:['hidden']});
  update();
  return {refresh(){update();},isBrowseWide(activeScreen){return !disposed&&browseWide(activeScreen);},dispose(){
    if(disposed)return;disposed=true;
    win.removeEventListener('resize',update);
    win.removeEventListener('pageshow',update);
    visual?.removeEventListener('resize',update);
    visual?.removeEventListener('scroll',update);
    screenOrientation?.removeEventListener?.('change',orientationChanged);
    doc.removeEventListener('focusin',update);doc.removeEventListener('focusout',update);
    if(doc.documentElement?.dataset)delete doc.documentElement.dataset.layoutSet;
    if(uiZoom!==1){doc.documentElement?.style.removeProperty?.('zoom');doc.documentElement?.style.removeProperty?.('--cm-ui-zoom');delete doc.documentElement?.dataset.uiZoom;uiZoom=1;}
    body.removeAttribute('data-portrait-frame');
    body.removeAttribute('data-landscape-entry');
    body.removeAttribute('data-title-standalone');
    body.removeAttribute('data-web-app');
    body.removeAttribute('data-desktop-raising');
    body.removeAttribute('data-responsive-raising');
    body.removeAttribute('data-desktop-browse');
    body.removeAttribute('data-desktop-menu');
    body.removeAttribute('data-landscape-menu');
    body.removeAttribute('data-cage-landscape');
    body.removeAttribute('data-hunt-wide');
    body.removeAttribute('data-hunt-desktop');
    observer?.disconnect();
    for(const name of [...properties,...menuProperties,...visibleProperties,...titleProperties,...appProperties])body.style.removeProperty(name);
  }};
}
