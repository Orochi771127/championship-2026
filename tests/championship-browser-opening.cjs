// The one place the browser gates learn how a player reaches the game.
//
// WHY THIS FILE EXISTS
// --------------------
// Seven gates each hard-coded `page.click("#cm-new-game")`. When the title
// screen gained its LOGIN gate and New Game began running the original's
// opening, every one of them broke at the same line on the same day, and the
// VS1 acceptance gate had been silently failing for six days before anyone
// noticed. Duplicated boot code is what rotted, so the boot lives here now:
// when the opening changes again, it changes once.
//
// WHAT THE OPENING IS
// -------------------
// The optional NS33 TITLE film precedes LOGIN and has its own Skip intro
// action. The story described below is the separate New Game onboarding.
// LOGIN reveals New Game / Continue. New Game then plays the prologue (since
// 2026-12-25 one film with the player's own scenes inside it): the walk home,
// Ai-chan's video call with its answer keys and her cat / catgirl choice, the
// box of eight eggs, the licence card the player signs for one, the tap the egg
// answers, the paper note with its name, and the walk to the ranch.
// The gates perform it the way a player does, with the story's own keys:
// the skip key (which still stops at Ai-chan's form choice until one is
// made) or tapping page by page, and the call and the choice through their own buttons. They
// never write storage or call the story module to get past it: that sequence
// IS the accepted boot path.
//
// Since the interactive tutorial (2026-10-09), a New Game on loopback or the
// approved public host then lands on Raising Home with the tutorial's
// invitation open, and until it is answered the toolbar is held to the hand
// tool. The gates written for the ordinary ranch answer it the way a player
// who skips the tutorial does, with its own 略過教學 action; see declineTutorial.

/** Reveal New Game / Continue. Every entry to the game goes through it. */
async function login(page) {
  await page.waitForFunction(() => document.querySelector('#cm-login')?.disabled === false);
  // These gates cover gameplay after TITLE. The dedicated film gate plays
  // all 48.5 seconds in real time and tests immediate skip. Here only the
  // presentation video runs faster; its native ended event restores TITLE.
  // No application clock, game state, story or tutorial is advanced.
  await page.locator('#cm-opening-film video').evaluateAll(videos => {
    for (const video of videos) video.playbackRate = 8;
  });
  await page.waitForFunction(() => {
    const film = document.querySelector('#cm-opening-film');
    return !film || film.hidden;
  }, null, { timeout: 55000 });
  await page.click("#cm-login");
  // LOGIN opens the menu (which suppresses attract-mode replay) and unlocks
  // title music. Settle those real loads before a gate immediately starts a
  // different scene and asserts that no resource request was cancelled.
  await page.waitForLoadState('networkidle');
}

/**
 * Decline the onboarding tutorial a New Game offers, through the invitation's
 * own 略過教學 action. Declining restores the starting ranch the same way
 * Continue does and finishes the tutorial, so the toolbar is released.
 *
 * The app decides whether to show the invitation in the same task that mounts
 * Raising Home and in the one that settles its field (ready, or the load-error
 * panel), so once both are observed the dialog is either open or not coming.
 * Returns false, changing nothing, when no invitation was shown: a host that
 * does not offer the tutorial, or a field that failed to load.
 */
async function declineTutorial(page, { timeout = 60000, goals = "retire" } = {}) {
  if (!["retire", "keep"].includes(goals)) throw new TypeError(`unknown goals option: ${goals}`);
  await page.waitForFunction(() => document.getElementById("cm-root")?.dataset.activeScreen === "RAISING_HOME"
    && ["ready", "error"].includes(document.querySelector(".int-rh2-field-host")?.dataset.loadState), null, { timeout });
  const decline = page.locator('dialog.cm-dialog [data-action="decline"]');
  if (!(await decline.count())) { if (goals === "retire") await retireGoalChain(page, { timeout: 0 }); return false; }
  await decline.click();
  // The guidance strip hides once the declined tutorial has been saved.
  await page.locator(".cm-tutorial-guidance").waitFor({ state: "hidden", timeout });
  if (goals === "retire") await retireGoalChain(page);
  return true;
}

/**
 * A New Game now starts with the new player's goal chain (2026-12-11): the Shop, the gachapon, the cage
 * layout, the story, the arena and more stay under a padlock until their goal is claimed. The gates that use
 * this file were written for the open ranch, so after declining the tutorial they treat the fresh game as an
 * older one, through the loopback-only seam main.js binds (`__championshipGoalsQa.retire()`; a public host
 * never has it, and then nothing is changed). A gate that tests the chain itself passes `goals: "keep"`.
 * With `timeout: 0` it asks once and does not wait.
 */
async function retireGoalChain(page, { timeout = 15000 } = {}) {
  const ask = () => { const qa = globalThis.__championshipGoalsQa; return !qa || qa.retire() === true; };
  if (timeout <= 0) return page.evaluate(ask);
  await page.waitForFunction(ask, null, { timeout });
  return true;
}

/**
 * Play the New Game story to its end through the player's own controls.
 *
 * story            "skip": the skip key (it stops at Ai-chan's choice while no
 *                  form is chosen yet); "read": tap every page.
 * guideAppearance  the form picked at the choice: "cat" or "catgirl".
 * Returns { pages, choice } as observed: the page ids shown and the form picked. It ends on the box of eggs.
 */
async function playStory(page, { story = "skip", guideAppearance = "cat", timeout = 90000 } = {}) {
  if (!["skip", "read"].includes(story)) throw new TypeError(`unknown story option: ${story}`);
  if (!["cat", "catgirl"].includes(guideAppearance)) throw new TypeError(`unknown guide appearance: ${guideAppearance}`);
  await page.locator(".cm-opening-story").waitFor({ timeout });
  const started = Date.now(), pages = [];
  let choice = null;
  const size = page.viewportSize() ?? { width: 390, height: 844 };
  // A tap on the story itself, clear of the top keys and the choice buttons.
  const tap = () => page.locator(".cm-opening-story").click({ position: { x: size.width / 2, y: size.height * 0.42 }, force: true }).catch(() => {});
  while (Date.now() - started < timeout) {
    if (await page.locator('.cm-live:is([data-scene="eggs"], [data-scene="licence"])').count()) return { pages, choice };
    const state = await page.evaluate(() => {
      const root = document.querySelector(".cm-opening-story");
      return root ? { busy: root.getAttribute("aria-busy"), typing: root.dataset.typing, kind: root.dataset.beatKind,
        id: root.dataset.beatId, leaving: root.dataset.storyStage === "leaving" } : null;
    });
    if (!state || state.leaving) { await page.waitForTimeout(100); continue; }
    if (state.busy === "true") {
      // The film is still loading: after a moment, read the text first, as a player can.
      if (Date.now() - started > 3000) await page.locator('[data-story-action="text"]').click().catch(() => {});
      await page.waitForTimeout(150);
      continue;
    }
    if (state.id && pages.at(-1) !== state.id) pages.push(state.id);
    if (state.kind === "choice") {
      if (state.typing === "false") { await page.click(`[data-story-choice="${guideAppearance}"]`); choice = guideAppearance; }
      else await tap();
    } else if (story === "skip") await page.click(".cm-cutscene__skip").catch(() => {});
    else if (state.kind === "answer" && state.typing === "false") await page.click('[data-story-choice="answer"]').catch(() => {});
    else await tap();
    await page.waitForTimeout(120);
  }
  throw new Error(`the New Game story did not finish in ${timeout} ms (pages ${pages.join(",")})`);
}

/** Read on in a scene the player acts in: a tap finishes the line, the next one turns it. */
async function readOn(page, scene, { until, timeout = 20000 } = {}) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await until()) return;
    await page.locator(`.cm-live[data-scene="${scene}"][data-typing="false"] [data-live-next]:not([hidden])`).click({ timeout: 400 }).catch(() => {});
    await page.waitForTimeout(80);
  }
  throw new Error(`the ${scene} scene did not go on in ${timeout} ms`);
}
const sceneShown = (page, ...names) => async () => names.includes(await page.locator(".cm-live").getAttribute("data-scene", { timeout: 500 }).catch(() => null));

/**
 * From the box to the ranch: an egg, the player's name on the licence card, the tap the egg answers, its name.
 * `onEggChoice` may look at the box first; returning false stops there. `onLicence` may look at the empty card.
 */
async function finishOpening(page, { trainerName = "測試", eggName = "小蛋", eggSpeciesIndex = 0, onEggChoice = null, onLicence = null } = {}) {
  await page.locator('.cm-live:is([data-scene="eggs"], [data-scene="licence"])').waitFor();
  if (await page.locator(".cm-opening__egg-choice").count()) {
    await page.locator("[data-egg-confirm]:enabled").waitFor();
    if (onEggChoice && await onEggChoice(page) === false) return { cancelled: true };
    await page.locator(`input[name="starterEgg"][value="${eggSpeciesIndex}"]`).check({ force: true });
    await page.click("[data-egg-confirm]");
  }
  await signLicence(page, trainerName, onLicence);
  await readOn(page, "caught", { until: sceneShown(page, "answer") });
  await tapEgg(page);
  await page.fill("#cm-opening-name", eggName);
  await page.click(".cm-opening__name button[type=submit]");
  await readOn(page, "name", { until: sceneShown(page, "ranch") });
  // The walk to the ranch ends by itself; a tap goes straight in.
  await readOn(page, "ranch", { until: async () => await page.locator("#cm-opening").isHidden() || await page.locator(".cm-live").count() === 0 || await page.locator("#cm-opening").evaluate(node => node.inert), timeout: 30000 });
  return { cancelled: false };
}

/** 「等等！蛋只能送給馴獸師」: write the player's name on the card and read on until the egg falls. */
async function signLicence(page, trainerName, look = null) {
  await page.locator('.cm-sign--card[data-state="here"]').waitFor();
  await look?.(page);
  await page.fill("#cm-opening-name", trainerName);
  await page.click(".cm-opening__name button[type=submit]");
  await readOn(page, "licence", { until: sceneShown(page, "caught") });
}

/** Tap the egg once; it pushes back twice and then the naming key appears. */
async function tapEgg(page) {
  await page.click("[data-egg-tap]");
  await page.click("[data-egg-name]");
  await page.locator('.cm-sign--note[data-state="here"] #cm-opening-name').waitFor();
}

/**
 * Play the New Game opening through to the ranch.
 *
 * Assumes LOGIN has already been clicked. Returns the names it entered so a
 * caller can assert on the identity the opening created. The tutorial
 * invitation that follows is declined unless `tutorial: "keep"` leaves it open
 * for a gate that tests the tutorial itself.
 */
async function playOpening(page, { trainerName = "測試", eggName = "小蛋", eggSpeciesIndex = 0, onEggChoice = null, tutorial = "decline",
  story = "skip", guideAppearance = "cat", goals = "retire" } = {}) {
  if (!["decline", "keep"].includes(tutorial)) throw new TypeError(`unknown tutorial option: ${tutorial}`);
  await page.click("#cm-new-game");
  // With a save already stored, New Game first asks before the opening can
  // replace it (2026-09-28). A gate that means to start over says so here.
  const replace = page.locator('dialog.cm-dialog [data-action="new"]');
  if (await replace.isVisible().catch(() => false)) await replace.click();
  const storyRun = await playStory(page, { story, guideAppearance });
  if ((await finishOpening(page, { trainerName, eggName, eggSpeciesIndex, onEggChoice })).cancelled) return { cancelled: true };
  const tutorialDeclined = tutorial === "decline" ? await declineTutorial(page, { goals }) : false;
  return { trainerName, eggName, tutorialDeclined, story: storyRun };
}

/**
 * Take an already-loaded page from the title screen into the running game.
 *
 * `continueGame` restores the stored save instead of playing the opening.
 */
async function startGame(page, { continueGame = false, ...names } = {}) {
  await login(page);
  if (continueGame) {
    await page.click("#cm-continue");
    return null;
  }
  return playOpening(page, names);
}

/**
 * Navigate and start, clearing the stored save first the way most gates do so
 * each run begins from a real New Game.
 */
async function openFreshGame(page, url, options = {}) {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => window.localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  return startGame(page, options);
}

/** Raising Home is ready and on screen. Replaces waiting on `.cm-vs2-entry`,
 *  which was a Home-screen button before Hunt moved into the shared toolbar. */
const RAISING_HOME = "[data-screen='RAISING_HOME']";

/**
 * Reach Gate Select from Raising Home.
 *
 * The standalone Hunt button on the Home screen is gone: entries live in the
 * shared toolbar's SYSTEM menu now, alongside database, battle and shop.
 */
// Short landscape folds Hunt, Battle, Shop and Dex behind the Go key (Owner 2026-11-16).
async function revealQuickEntries(page) {
  // An open menu owns the space above the rail and the Go key steps back: close it first.
  if (await page.locator('.cm-toolbar__menu:not([hidden])').count()) await page.keyboard.press('Escape');
  const fold = page.locator('.cm-toolbar__quick-toggle[aria-expanded="false"]');
  if (await fold.isVisible().catch(() => false)) await fold.click();
}

async function openHunt(page, { timeout = 15000 } = {}) {
  await page.locator('button[data-menu-id="SYSTEM"]').click();
  await revealQuickEntries(page);
  await page.locator('[data-entry-id="hunt"]').click();
  await page.waitForSelector("[data-screen='GATE_SELECT']", { timeout });
  // The screen attribute lands before the shell is built. Callers measure the
  // shell, so waiting on the attribute alone hands them a half-mounted screen.
  await page.waitForSelector(".cm-vs2-shell", { timeout });
  await page.waitForFunction(() => Boolean(document.getElementById("cm-root")?.dataset.gatePresentation), null, { timeout });
}

const GATE_CONFIRM = ".cm-vs2-footer .cm-vs2-action--primary";

/**
 * Select a destination this player can actually enter, and return its gate id.
 *
 * A fresh game holds 0 Bits and rank 0, and the ROM's gate table charges an
 * entrance fee and gates most destinations behind a tamer rank -- only the
 * fee-free, initially-available ones are open at that point. Picking "the first
 * visible node" therefore lands on a locked gate and leaves the confirm button
 * disabled, which is the game telling the truth, not a defect. Clicking until
 * the confirm enables keeps the gates honest about admission without pinning
 * them to whichever gate happens to be free today.
 *
 * `selector` chooses between the 3D world nodes and the fallback cards.
 */
async function selectEnterableGate(page, { selector = ".cm-vs2-gate3d__node-hit:not([hidden])" } = {}) {
  const nodes = page.locator(selector);
  const total = await nodes.count();
  for (let index = 0; index < total; index += 1) {
    const node = nodes.nth(index);
    await node.click();
    if (!(await page.locator(GATE_CONFIRM).isDisabled())) {
      return node.getAttribute("data-gate-id");
    }
  }
  throw new Error(`no enterable gate among ${total} matching ${selector}`);
}

// --- Hunt capture -----------------------------------------------------------
// Normal input chain: pan on empty ground, sampled circle, hold a taut rope,
// then hand collection. Developer diagnostics expose readonly rendered actor
// positions; no test writes actor state, RNG, HP or inventory.
// The VS3 gate controls browser time so every circle sample reaches the native
// controller. Twelve samples fit its twenty-update slot lifetime. Pull begins
// inside the actor rectangle and one update handles pointer-down before motion.
// Following the live target keeps the tether in range while original AI runs.
const WILD_POSITIONS = "[data-wild-screen-positions]";

async function liveWilds(page) {
  return page.evaluate((selector) => {
    const raw = document.querySelector(selector)?.dataset.wildScreenPositions;
    return raw ? JSON.parse(raw) : [];
  }, WILD_POSITIONS);
}

async function selectHuntTool(page, label) {
  await page.locator(".cm-hunt-tools .cm-vs2-action").filter({ hasText: label }).first().click();
  await page.waitForTimeout(120);
}

/** Capture through normal tools, returning the collected identity or null.
 * Virtual-time mode controls input cadence only; it never bypasses the game.
 */
async function captureOneWild(page, box, { attempts = 12, controlledClock = false, targetSpeciesId = null, onBound = null } = {}) {
  const trace=async stage=>{if(process.env.CHAMPIONSHIP_QA_TRACE)console.log(stage,await page.locator('[data-hunt-tool-state]').getAttribute('data-hunt-tool-state'));};
  const advance = async ms => {
    if(!controlledClock)return page.waitForTimeout(ms);
    // Chromium may coalesce pointer events on its real compositor cadence.
    // Let input delivery finish while game time is paused, then step timers.
    await page.waitForTimeout(20);
    return page.clock.runFor(ms);
  };
  const sampleFrame=async()=>{
    const read=async()=>JSON.parse(await page.locator('[data-hunt-tool-state]').getAttribute('data-hunt-tool-state'));
    const before=await read();
    for(let poll=0;poll<8;poll++){
      await advance(17);const after=await read();
      if(after.fault)throw Error(after.fault);
      if(after.frame>before.frame)return after;
    }
    throw Error('native Hunt controller did not process the pointer sample: '+JSON.stringify({before,after:await read(),browser:await page.evaluate(()=>({time:performance.now(),visibility:document.visibilityState,screen:document.querySelector('#cm-root')?.dataset.screen}))}));
  };
  const tool = async label => {
    await page.locator('.cm-hunt-tools .cm-vs2-action').filter({hasText:label}).first().click({force:controlledClock});
    await advance(120);
  };
  // Actor positions are in logical canvas pixels. Read the current CSS transform
  // at input time because the entrance animation changes the canvas bounds.
  const canvas = page.locator('.cm-vs2-field__canvas canvas');
  const logical = await canvas.evaluate(n => ({ width:n.clientWidth, height:n.clientHeight }));
  box = {x:0,y:0,...logical};
  async function point(x,y,click=false) {
    const rect=await canvas.boundingBox();
    const px=rect.x+x*rect.width/logical.width, py=rect.y+y*rect.height/logical.height;
    if(click) await page.mouse.click(px,py);
    else await page.mouse.move(px,py);
  }
  const centre = { x: box.width / 2, y: box.height / 2 };
  const find = async (id) => (await liveWilds(page)).find((wild) => wild.wildId === id) ?? null;
  const onScreen = (list) => list.filter((wild) => wild.x > 40 && wild.y > 40 && wild.x < box.width - 50 && wild.y < box.height - 60);
  // Prefer lower-HP targets for the initial rope, then standing and nearby
  // targets. Their original HP, motion and capture conditions remain active.
  const nearest = (list) => list.filter(wild => !targetSpeciesId || wild.speciesId === targetSpeciesId)
    .map((wild) => ({ wild, distance: Math.hypot(wild.x - centre.x, wild.y - centre.y) }))
    .sort((a, b) => (a.wild.maxHp-b.wild.maxHp) || (a.wild.moving === b.wild.moving ? a.distance - b.distance : (a.wild.moving ? 1 : -1)))[0] ?? null;

  async function panToward(wild) {
    for(let pan=0;pan<12;pan++) {
      wild=await find(wild.wildId);
      if(!wild||Math.hypot(wild.x-centre.x,wild.y-centre.y)<45)return;
      // huntFieldPointer reports dx as (previous - current)/scale and the camera
      // centre moves by +dx, so pulling the pointer back by the offset brings the
      // target in. The drag has to start on empty ground or it selects instead.
      const occupied=await liveWilds(page);
      const blank=[{x:centre.x,y:centre.y},{x:30,y:centre.y},{x:box.width-30,y:centre.y},{x:centre.x,y:centre.y+100}]
        .find(p=>!occupied.some(a=>Math.abs(a.x-p.x)<35&&Math.abs(a.y-p.y)<55));
      if(!blank)return;
      const from = { x: box.x + blank.x, y: box.y + blank.y };
      const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
      const to = {
        x: clamp(from.x - (wild.x - centre.x), box.x + 6, box.x + box.width - 6),
        y: clamp(from.y - (wild.y - centre.y), box.y + 6, box.y + box.height - 6)
      };
      await point(from.x, from.y);
      await page.mouse.down();
      for (let step = 1; step <= 10; step += 1) {
        await point(from.x + (to.x - from.x) * step / 10, from.y + (to.y - from.y) * step / 10);
      }
      await page.mouse.up();
      await advance(200);
    }
  }

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const available=await liveWilds(page);
    let pick = nearest(onScreen(available))??nearest(available);
    if (!pick) { await advance(300); continue; }
    if (pick.distance > 90) {
      await tool("捕獲移動");
      await panToward(pick.wild);
      pick = nearest(onScreen(await liveWilds(page)));
      if (!pick) continue;
    }

    // Several loops at the freshest position of the same target: the pan just
    // put it in reach, and a miss is usually the target having stepped out of
    // the loop while it was being drawn rather than the wrong target.
    let bound = null;
    for (let loop = 1; loop <= 6 && !bound; loop += 1) {
      let target = await find(pick.wild.wildId);
      if (!target) break;
      // Re-centre before every loop, not just the first. A missed stroke sends
      // the target running and the player does not follow, so without this the
      // second and later loops are drawn at a creature that has already left.
      if (Math.hypot(target.x - centre.x, target.y - centre.y) > 60) {
        await tool("捕獲移動");
        await panToward(target);
        target = await find(pick.wild.wildId);
        if (!target) break;
      }
      await tool("繩索");
      // Wait out a stride rather than drawing around a target mid-step.
      for (let settle = 1; settle <= 6 && target.moving; settle += 1) {
        await advance(220);
        target = await find(pick.wild.wildId);
        if (!target) break;
      }
      if (!target) break;
      // Native recognition needs at least six samples and >25px extreme
      // span. Keep the whole circle within the twenty-update slot lifetime.
      const cx = box.x + target.x, cy = box.y + target.y, radius = 60, arc = controlledClock?12:20;
      await point(cx + radius, cy);
      await page.mouse.down();
      if(controlledClock) await sampleFrame();
      await trace('CIRCLE_DOWN');
      for (let step = 1; step <= arc; step += 1) {
        const angle = (step / arc) * Math.PI * 2;
        await point(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
        if(controlledClock) await sampleFrame();
      }
      await page.mouse.up();
      if(controlledClock)await sampleFrame();
      await trace('CIRCLE_RELEASE');
      await advance(340);
      const now = await find(target.wildId);
      if (now?.state === "TETHERED") bound = now;
    }
    if (!bound) continue;
    if(onBound)await onBound(bound);
    if(process.env.CHAMPIONSHIP_QA_TRACE)console.log('BOUND',JSON.stringify(bound));
    if(process.env.CHAMPIONSHIP_QA_TRACE) console.log('BOUND_BOX', JSON.stringify(box));
    if(bound.y<20||bound.y>box.height-15||bound.x<8||bound.x>box.width-8) {
      await tool('捕獲移動');await panToward(bound);await tool('繩索');
      bound=await find(bound.wildId);
      if(!bound||bound.state!=='TETHERED'||bound.x<30||bound.x>box.width-110||bound.y<200||bound.y>box.height-100)continue;
    }

    // Taut and held: never release until it is down, or it recovers.
    await point(box.x + bound.x, box.y + bound.y - 8);
    await page.mouse.down();
    if(controlledClock){
      const attached=await sampleFrame();
      if(process.env.CHAMPIONSHIP_QA_TRACE) console.log('PULL_START', JSON.stringify({box,bound,rope:attached.rope,hit:await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.outerHTML.slice(0,120),[box.x+bound.x,box.y+bound.y-8])}));
      // Overlapping native hit boxes may select a different bound actor.
      // Follow the controller's selected rope target, not our intended target.
      bound=attached.rope?await find(attached.rope.wildId):null;
      if(!bound||(targetSpeciesId&&bound.speciesId!==targetSpeciesId)){await page.mouse.up();await sampleFrame();continue;}
    }
    for (let step = 1; step <= 12; step += 1) await point(box.x + bound.x + step * 7.5, box.y + bound.y - 15);
    let down = null;
    let refilling=false;
    for (let poll = 1; poll <= (controlledClock?6000:30); poll += 1) {
      const control=controlledClock?await sampleFrame():(await advance(400),null);
      const now = await find(bound.wildId);
      if (!now || now.state === "WILD") break;          // the rope gave out
      if (now.state === "HAND_READY") { down = now; break; }
      if(controlledClock){
        if(control.rope){
          if(control.rope.durability<40)refilling=true;
          if(control.rope.durability>control.rope.capacity*.85)refilling=false;
        }
        // Slack restores the rope without releasing; strong pulls point back
        // into the viewport instead of walking the actor off its right edge.
        const dx=centre.x-now.x,dy=centre.y-now.y,dist=Math.hypot(dx,dy);
        const length=refilling?20:140;
        const vx=dist>45?dx/dist:(now.x>centre.x?-1:1),vy=dist>45?dy/dist:0;
        await point(box.x+now.x+vx*length,box.y+now.y-15+vy*length);
      }
    }
    await page.mouse.up();
    if (!down) continue;

    await tool("捕獲移動");
    for (let tap = 1; tap <= 10; tap += 1) {
      const now = await find(bound.wildId);
      if (!now) return bound.wildId;                     // on the card, off the live list
      await point(box.x + now.x, box.y + now.y,true);
      await advance(320);
    }
    if (!(await find(bound.wildId))) return bound.wildId;
  }
  return null;
}

/** exitHunt refuses while a capture animation is still running. */
async function leaveHuntField(page, { attempts = 30 } = {}) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    await page.locator(".cm-vs2-hud__exit").click();
    await page.waitForTimeout(500);
    // The hunt end gate (2026-11-17) closes over the field before the screen
    // changes and blocks input while it does; an empty hunt ends on its
    // 返回牧場 result plate.
    if (await page.locator(".cm-hunt-gate").count()) {
      await page.waitForFunction(() => document.getElementById("cm-root")?.dataset.screen !== "HUNT_FIELD", null, { timeout: 15000 });
      const proceed = page.locator(".cm-hunt-gate__continue");
      await proceed.waitFor({ state: "visible", timeout: 1500 }).then(() => proceed.click()).catch(() => {});
      await page.waitForFunction(() => !document.querySelector(".cm-hunt-gate"), null, { timeout: 5000 });
    }
    const screen = await page.locator("#cm-root").getAttribute("data-screen");
    if (screen !== "HUNT_FIELD") return screen;
  }
  return page.locator("#cm-root").getAttribute("data-screen");
}

module.exports = {
  login, playStory, finishOpening, readOn, signLicence, tapEgg, playOpening, declineTutorial, retireGoalChain, startGame, openFreshGame, openHunt, revealQuickEntries, selectEnterableGate,
  liveWilds, selectHuntTool, captureOneWild, leaveHuntField,
  RAISING_HOME, GATE_CONFIRM, WILD_POSITIONS
};
