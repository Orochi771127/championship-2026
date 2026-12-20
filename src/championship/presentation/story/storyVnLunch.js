// The same tray, rice canvas and food cels travel from opening the lid to the group shot.
import { STORY_VN_STILLS } from "../../data/storyVnProps.js";
import { createRicePad } from "./storyVnWrite.js";

const clamp = t => Math.max(0, Math.min(1, t));
const ease = t => 1 - (1 - clamp(t)) ** 3;
const mix = (a, b, t) => a + (b - a) * t;

// 940 x 819 registered pose pair. Keep the landing in the shadow above the wrist.
export function eggFlight(t, start) {
  return { x: mix(start.x, 503, t) - 68 * Math.sin(t*Math.PI),
    y: mix(start.y, 650, t) - 305 * 4*t*(1-t) };
}

export function createLunchScene({ doc, host, clock, audio, reduced, auto, text, takePartner, placeSnow }) {
  const root = doc.createElement("div");
  root.className = "cm-vn-lunch";
  root.hidden = true;
  function add(parent, name, tag = "div") {
    const item = doc.createElement(tag);
    item.className = "cm-vn-lunch__" + name;
    parent.append(item);
    return item;
  }
  const stillFile = STORY_VN_STILLS.lunch.file;
  const folder = stillFile.slice(0, stillFile.lastIndexOf("/") + 1);
  function cel(parent, name, file = name) {
    const img = add(parent, name, "img");
    img.alt = ""; img.draggable = false;
    img.src = file === "laugh" ? stillFile : folder + file + ".webp";
    return img;
  }
  const table = cel(root, "table");
  const windows = add(root, "windows");
  const frame = add(root, "frame");
  const subaru = cel(frame, "subaru");
  const group = add(frame, "group");
  const picture = add(group, "photo", "picture");
  const portrait = add(picture, "portrait", "source");
  portrait.media = "(orientation: portrait)";
  portrait.srcset = folder + "laugh-portrait.webp";
  cel(picture, "laugh");
  const seat = add(frame, "seat");
  const close = add(frame, "close");
  const rin = cel(close, "rin"), shock = cel(close, "shock");
  const tray = add(frame, "tray");
  cel(tray, "box", "tray");
  const rice = add(tray, "square");
  const canvas = add(rice, "rice", "canvas");
  canvas.tabIndex = -1;
  const grain = cel(rice, "grain"); grain.hidden = true;
  const egg = cel(tray, "egg");
  const grip = add(tray, "grip");
  const hand = cel(grip, "hand"), chicken = cel(grip, "chicken");
  const thumb = cel(grip, "thumb", "hand");
  const lid = cel(tray, "lid");
  const steam = [cel(tray, "steam"), cel(tray, "steam")];
  const sticks = cel(rice, "chopsticks");
  // A second crop of the same inked sleeve occludes the egg as it slips inside.
  const lip = cel(close, "lip", "rin");
  const sauce = cel(close, "sauce");
  const controls = add(root, "controls");
  const hint = add(controls, "hint", "span");
  for (const [action, key] of [["rewrite","VN_REWRITE"], ["write-done","VN_WRITE_DONE"]]) {
    const button = add(controls, "button", "button");
    button.type = "button"; button.dataset.vnAction = action; button.textContent = text(key);
  }
  for (const item of [controls,sticks,hand,thumb,shock,sauce,lip,seat]) item.hidden = true;
  tray.hidden = group.hidden = close.hidden = subaru.hidden = table.hidden = true;
  host.append(root);
  const pad = createRicePad({ canvas, sticks, grain, controls, clock, auto, reduced,
    sound: () => audio.sample("noise-wipe", { gain: .36, playbackRate: 1.6 }) });
  let restore, writing = false, skip = false, off, disposed = false;
  const stopTap = e => { if (writing) e.stopPropagation(); };
  root.addEventListener("click", stopTap);
  const play = (ms, draw) => clock.play(skip || reduced ? 0 : ms, draw);
  const shot = id => { root.hidden = false; root.dataset.shot = id; };
  function steamOff() {
    off?.(); off = null;
    for (const item of steam) item.hidden = true;
  }
  function steamOn() {
    steamOff();
    if (skip || reduced || disposed) return;
    let time = 0;
    off = clock.onFrame(dt => {
      time += dt;
      steam.forEach((item,i) => {
        const t = (time/1800 + .53*i) % 1;
        item.hidden = false;
        item.style.opacity = .75*Math.sin(t*Math.PI);
        item.style.transform = `translate(${Math.sin(t*6)*18}%, ${-t*75}%) scale(${.8+t*.6})`;
      });
    });
  }
  function zoom(t) { tray.style.setProperty("--zoom", t); }
  function hide() {
    restore?.(); restore = null; steamOff();
    placeSnow?.(null);
    root.hidden = true;
  }
  async function prop(b, fast) {
    skip = fast;
    const ms = b.ms;
    if (b.do === "show" && b.id === "lunch") {
      shot("A"); subaru.hidden = false;
      await play(ms, t => { subaru.style.transform = `translateY(${(1-ease(t))*36}%) rotate(${(ease(t)-1)*9}deg)`; });
    } else if (b.do === "drop") {
      shot("B"); table.hidden = tray.hidden = false;
      subaru.hidden = false;
      await play(ms, t => {
        const open = ease((t-.31)/.69);
        const down = ease(t/.43);
        subaru.style.transform = `translateY(${down*115}%)`;
        table.style.opacity = down;
        tray.style.transform = `translateY(${(down-1)*135}%) scale(${.64+down*.36})`;
        lid.style.transform = `perspective(650px) translateY(${-open*240}%) rotateX(${-open*75}deg)`;
      });
      subaru.hidden = lid.hidden = true;
      tray.style.transform = "";
      steamOn();
    } else if (b.id === "egg" && b.do === "show") {
      await play(ms, t => { egg.style.transform = `translateX(${-ease(t)*80}%) rotate(${-ease(t)*52}deg)`; });
    } else if (b.to === "center") {
      steamOff(); shot("C");
      await play(ms, t => zoom(ease(t)));
    } else if (b.to === "subaru") {
      shot("D");
      await play(ms, t => {
        const turn = ease(t);
        const arc = 18*Math.sin(Math.PI*turn) - 8*turn;
        chicken.style.transform = `translate(${turn*9}%, ${arc}%) rotate(${turn*103}deg)`;
      });
    } else if (b.to === "rival") {
      shot("D"); hand.hidden = thumb.hidden = false;
      await play(ms, t => {
        const reach = ease(t/.48), lift = ease((t-.48)/.52);
        // The index lies behind the bone and the thumb in front. Once closed,
        // the whole grip moves as one, lifting clear before travelling left.
        hand.style.transform = `translate(${(reach-1)*112}%, ${(reach-1)*40}%)`;
        thumb.style.transform = hand.style.transform + ` rotate(${-10*ease((t-.36)/.12)}deg)`;
        egg.style.transform = `translateX(${-80-99*reach}%) rotate(${-52-97*reach}deg)`;
        grip.style.transform = `translate(${-12*lift**4}%,${-54*lift}%)`;
        chicken.style.transformOrigin = "11.5% 11.5%";
        chicken.style.transform = `rotate(${-38*lift}deg)`;
      });
    } else if (b.do === "roll") {
      await roll(ms);
    } else if (b.do === "hide") {
      await play(ms, t => { root.style.transform = `translateY(${t*t*101}%)`; });
      hide();
    } else return false;
    return true;
  }
  async function roll(ms) {
    shot("E"); steamOff();
    const fromX = hand.hidden ? 584 : 465;
    hand.hidden = thumb.hidden = table.hidden = true;
    grip.style.transform = "";
    placeSnow?.(windows);
    close.hidden = false;
    chicken.style.transform = "";
    const start = { x: 282, y: 878 };
    close.insertBefore(tray, lip);
    close.insertBefore(egg, lip);
    let launched = false, landed = false;
    await play(ms, t => {
      const reveal = ease(t/.27);
      close.style.transform = `translateY(${(reveal-1)*41}%)`;
      tray.style.transform = `rotate(${-5*Math.sin(reveal*Math.PI)}deg)`;
      const flight = clamp((t-.29)/.41);
      const p = eggFlight(flight, start);
      // Keep the egg on the tilted tray until the launch, then hold at the rim for 65 ms.
      const sink = clamp((t-.74)/.115);
      const swell = Math.sin(clamp((t-.8)/.2)*Math.PI);
      egg.style.left = (p.x + (fromX-start.x)*(1-reveal) - 33*sink)/9.4 + "%";
      egg.style.top = (p.y + 26*sink)/8.19 + "%";
      egg.style.transform = `translate(-50%,-50%) rotate(${flight*645+152*(1-reveal)}deg) scale(${1-sink*.74})`;
      if (!launched && t >= .29) {
        launched = true;
        if (!skip) audio.sample("shell-tap", { gain: .7, playbackRate: 1.22 });
      }
      lip.hidden = t < .68;
      lip.style.transform = `scale(${1+swell*.105})`;
      if (!landed && t >= .79) {
        landed = true; root.dataset.landed = "true";
        if (!skip) audio.sample("knock-palm", { gain: .86, playbackRate: .71 });
        sauce.hidden = shock.hidden = false; rin.hidden = true;
      }
      sauce.style.transform = `translateY(${-swell*92}%) rotate(-28deg) scale(${.65+swell*.55})`;
      egg.hidden = t >= .855;
    });
  }
  async function still(fast, ms) {
    skip = fast; shot("F");
    close.hidden = true; group.hidden = seat.hidden = false;
    placeSnow?.(group);
    tray.style.transform = ""; group.append(tray);
    restore = takePartner?.(seat);
    await play(ms, t => {
      const travel = root.clientWidth > root.clientHeight ? 0 : 1;
      group.style.transform = `translateX(${(1-ease(t))*-72*travel}%) scale(${1+(.05-.05*ease(t))*(1-2*travel)})`;
    });
    if (skip || reduced || root.hidden) return;
    let elapsed = 0;
    off = clock.onFrame(dt => {
      elapsed += dt;
      group.style.transform = `scale(${1+.055*ease(elapsed/4700)})`;
      if (elapsed >= 4700) off();
    });
  }
  return {
    get visible() { return !root.hidden; },
    prop, still,
    async write(prompt, fast) {
      skip = fast; writing = true;
      hint.textContent = prompt; canvas.setAttribute("aria-label", prompt);
      await pad.start(fast);
      writing = false;
      if (!root.hidden) {
        await play(420, t => zoom(1-ease(t)));
        steamOn();
      }
    },
    advance() { if (writing) { pad.confirm(); return true; } return false; },
    skip() { skip = true; if (writing) pad.skip(); steamOff(); },
    dispose() {
      if (disposed) return;
      disposed = true;
      hide(); root.removeEventListener("click", stopTap); pad.dispose(); root.remove();
      portrait.removeAttribute("srcset");
      for (const img of root.querySelectorAll("img")) img.removeAttribute("src");
    }
  };
}
