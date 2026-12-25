import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { SOCIAL_LINKS, refuseSocialLinkReason } from "../src/championship/config/socialLinksConfig.js";

const root = process.cwd();

function walk(relative) {
  const start = path.join(root, relative);
  if (!fs.existsSync(start)) return [];
  const output = [];
  for (const entry of fs.readdirSync(start, { withFileTypes: true })) {
    const item = path.join(start, entry.name);
    if (entry.isDirectory()) output.push(...walk(path.relative(root, item)));
    else output.push(item);
  }
  return output;
}

function codeFiles(relative) {
  return walk(relative).filter((file) => /\.(?:js|mjs|cjs|json|html|css)$/.test(file));
}

function relative(file) {
  return path.relative(root, file).replaceAll("\\", "/");
}

function sourceText() {
  return codeFiles("src").map((file) => ({ file, text: fs.readFileSync(file, "utf8") }));
}

function runtimeText() {
  return [...sourceText(), { file: path.join(root, "championship.html"), text: fs.readFileSync("championship.html", "utf8") }];
}

// The storage guard is the one file allowed to name the historical save namespace
// it refuses: a deny-list cannot block a name it may not write down. It is held
// to the external-dependency rule like every other file, and the two tests below
// pin the allowance shut so it cannot widen into an actual dependency.
const STORAGE_GUARD = "src/championship/app/championshipStorageGuard.js";
const EXTERNAL_DEPENDENCY = /R:[\/]|https?:\/\/|(?:from|import\s*\()[^\n]*research[\/]/i;
const HISTORICAL_NAMESPACE = /NexusLink|NEXUS_|nexus:/i;

test("runtime has no unapproved external repository, CDN, or research import", () => {
  const offenders = runtimeText().filter(({ file, text }) => {
    if(relative(file)==='src/data/championship/public-playtest-runtime.v1.json'){
      // Single runtime source of truth for the game's public origin, basePath, assetOrigin and transition legacyOrigins.
      const policy=JSON.parse(text);
      assert.match(policy.origin,/^https:\/\/[a-z0-9.-]+$/i);
      assert.match(policy.basePath,/^\/(?:[A-Za-z0-9._-]+\/)*$/);
      if(policy.assetOrigin!==undefined)assert.match(policy.assetOrigin,/^https:\/\/[a-z0-9.-]+$/i);
      if(policy.legacyOrigins!==undefined){
        assert.ok(Array.isArray(policy.legacyOrigins));
        for(const row of policy.legacyOrigins){
          assert.match(row.origin,/^https:\/\/[a-z0-9.-]+$/i);
          assert.match(row.basePath,/^\/(?:[A-Za-z0-9._-]+\/)*$/);
        }
      }
      const {origin,assetOrigin,legacyOrigins,...rest}=policy;
      return EXTERNAL_DEPENDENCY.test(JSON.stringify(rest));
    }
    if (relative(file) === 'championship.html') {
      // Owner 2026-12-24: a shared link shows a card. Facebook and LINE need full addresses, so exactly these two
      // meta lines may name one, and only the game's own public origin. The page itself loads neither.
      const { origin, basePath } = JSON.parse(fs.readFileSync('src/data/championship/public-playtest-runtime.v1.json', 'utf8'));
      return EXTERNAL_DEPENDENCY.test(['"og:url" content="', '"og:image" content="'].reduce((page, name) => {
        const line = `<meta property=${name}${origin}${basePath}${name.includes('image') ? 'assets/production/web-app/share-card.jpg' : ''}">`;
        assert.equal(page.split(line).length, 2, line);
        return page.replace(line, '');
      }, text));
    }
    if(relative(file)==='src/championship/presentation/publicMetadata.js'){
      // The only URL literal is the controlled-reader loopback default.
      assert.match(text,/'http:\/\/localhost\/'/);
      return EXTERNAL_DEPENDENCY.test(text.replaceAll("'http://localhost/'","''"));
    }
    if (relative(file) === 'src/championship/online/playerAnalyticsTransport.js') {
      // Owner 2026-12-10 / 2026-12-15 (analytics plan D4): the one file that may name
      // the gtag.js address, loaded only after the player grants analytics. Any
      // second URL literal fails here (Supabase URL comes from online-service.v1.json).
      const declaration = 'const GTAG_SCRIPT = "https://www.googletagmanager.com/gtag/js";';
      assert.equal(text.split(declaration).length, 2);
      return EXTERNAL_DEPENDENCY.test(text.replace(declaration, ''));
    }
    if (relative(file) === 'src/championship/online/supportDesk.js') {
      // Owner 2026-12-24: the one file that may name the game's own customer service desk. A second URL literal fails here.
      const declaration = 'export const SUPPORT_DESK_URL = "https://support.cyberpartnergame.com/message";';
      assert.equal(text.split(declaration).length, 2);
      return EXTERNAL_DEPENDENCY.test(text.replace(declaration, ''));
    }
    if (relative(file) === 'src/data/championship/online-service.v1.json') {
      // Owner 2026-10-28: the one place a Supabase project URL may live. It is
      // empty in Git (offline first); when filled it must be that host shape and
      // nothing else in the file may carry a URL. The key is checked at runtime
      // (onlineServiceConfig refuses sb_secret_ / service_role).
      const config = JSON.parse(text);
      assert.equal(config.schemaVersion, 1);
      assert.ok(config.supabaseUrl === '' || /^https:\/\/[a-z0-9]{20}\.supabase\.co$/i.test(config.supabaseUrl), 'supabaseUrl must be empty or a Supabase project host');
      assert.doesNotMatch(String(config.supabaseAnonKey ?? ''), /^sb_secret_/i, 'secret keys never enter the repository');
      // Owner 2026-12-18: the game's own room server is the one other address this file may carry.
      assert.ok(config.arenaServerUrl === '' || config.arenaServerUrl === 'https://live.cyberpartnergame.com', 'arenaServerUrl must be empty or the game room server');
      const { supabaseUrl, arenaServerUrl, ...rest } = config;
      return EXTERNAL_DEPENDENCY.test(JSON.stringify(rest));
    }
    if (relative(file) === 'src/championship/config/socialLinksConfig.js') {
      // Owner 2026-10-29: the one place community links live. Each configured
      // url must be https on its own channel's host list; once those exact
      // values are set aside, nothing else in the file may carry a URL.
      let rest = text;
      for (const link of SOCIAL_LINKS) {
        if (!link.url) continue;
        assert.equal(refuseSocialLinkReason(link.id, link.url), null, `${link.id} link must be https on its channel's own host`);
        rest = rest.replaceAll(JSON.stringify(link.url), '""').replaceAll(`'${link.url}'`, "''");
      }
      return EXTERNAL_DEPENDENCY.test(rest);
    }
    if (relative(file) === 'src/data/championship/public-playtest.r1.json') {
      // Must stay locked to the central runtime site config; all remaining policy text is checked.
      const policy = JSON.parse(text);
      const runtimePolicy = JSON.parse(fs.readFileSync(path.join(root, 'src/data/championship/public-playtest-runtime.v1.json'), 'utf8'));
      assert.equal(policy.origin, runtimePolicy.origin);
      assert.equal(policy.basePath, runtimePolicy.basePath);
      assert.equal(policy.assetOrigin ?? policy.origin, runtimePolicy.assetOrigin ?? runtimePolicy.origin);
      assert.deepEqual(policy.legacyOrigins ?? [], runtimePolicy.legacyOrigins ?? []);
      assert.equal(policy.sourceRepository, 'https://github.com/Orochi771127/championship-2026');
      const {origin, assetOrigin, legacyOrigins, sourceRepository, ...rest} = policy;
      return EXTERNAL_DEPENDENCY.test(JSON.stringify(rest));
    }
    return EXTERNAL_DEPENDENCY.test(text);
  }).map(({ file }) => relative(file));
  assert.deepEqual(offenders, []);
});

test("only the storage guard names the historical save namespace, and only to refuse it", () => {
  const naming = runtimeText().filter(({ text }) => HISTORICAL_NAMESPACE.test(text)).map(({ file }) => relative(file));
  assert.deepEqual(naming, [STORAGE_GUARD]);
});

test("the storage guard is a pure policy leaf with no imports and a populated deny-list", () => {
  const guard = fs.readFileSync(path.join(root, STORAGE_GUARD), "utf8");
  assert.deepEqual(guard.match(/^\s*import[\s{"']/gm) ?? [], [], "the storage guard must import nothing");
  // Positive control: emptying the deny-list must fail here, not silently pass.
  assert.match(guard, HISTORICAL_NAMESPACE);
});

test("only the authorized source families are present", () => {
  // `gate` and `hunt` left this list when the Owner authorized VS2 on 2026-08-28.
  // `shop`, `database` and `cage` left it when the Owner authorized VS4 on 2026-08-30.
  // `battle` left it when the Owner authorized the damage-core formula on 2026-08-31,
  // then the rest of the OVL19 resolver (global / field / crit / variance / HP / cooldown),
  // then heal / one-slot status / curve +1 on 2026-08-31,
  // then the bounded contact/target walk upstream of the resolver on 2026-08-31.
  // That folder is still arithmetic and traced control flow only — not a battle
  // screen, not invented hit/miss.
  // Arena and encounter still have no implementation authority.
  const forbidden = ["arena", "encounter", "heartlake"];
  const present = forbidden.filter((name) => fs.existsSync(path.join(root, "src/championship", name)));
  assert.deepEqual(present, []);

  // Stated in both directions, so the VS4 shop directory is a fact the suite asserts
  // rather than an absence it happens to tolerate.
  // `time` joined on 2026-09-03 for the world clock: the 4/8/24/60/400 cascade
  // read from ARM9 0x020C8A4C, which the original's status bar draws and the
  // title-event schedule slots divide against. Pure arithmetic over a plain
  // reading — it owns no ticker, no state and no renderer.
    // `text` joined on 2026-09-05: product-authored display copy, layered on top
  // of the ROM catalogs and keyed by their record indices. It holds no ROM
  // evidence and never replaces a transcription.
  // `data` joined on 2026-10-28 (Owner, story theater): the rift chapter script
  // and its five-locale copy. Pure frozen data; no imports, no ROM evidence.
  // `online` joined on 2026-10-28 (Owner): the cloud service facade, its local
  // simulation and Supabase adapters. No storage writes (the session port stays
  // in ChampionshipPersistentSavePort), no URL literals, no battle logic.
  // `gacha` joined on 2026-10-29 (Owner, Cyber Gachapon): pure state-in/state-out
  // pull, synthesis and item rules over the one save; no storage, no renderer.
  // `config` joined on 2026-10-29 (Owner): the community link list the Owner
  // edits by hand. Pure data and its validation; its URLs are checked above.
  // `worldMap` joined on 2026-11-30 (Owner, world map survival): the zone world built
  // over the hunt maps. It reads hunt and arena modules and never edits them; no
  // storage writes, no second Pixi application or ticker.
  const authorized = ["app", "battle", "cage", "config", "contracts", "data", "database", "field", "gacha", "gate", "hunt", "kernel", "modes", "online", "presentation", "r2", "raising", "shop", "text", "time", "worldMap"];
  const actual = fs.readdirSync(path.join(root, "src/championship"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  assert.deepEqual(actual, authorized);
  assert.deepEqual(
    fs.readdirSync(path.join(root, "src/championship/battle")).sort(),
    [
      "battleActionApplication.js",
      "battleActionResource.js",
      "battleActionSelection.js",
      // Owner 2026-10-13: the bounded improved AI (OWNER_APPROVED_ADAPTATION),
      // opt-in through the existing runtime; the original rule stays the default.
      "battleAiAdaptation.js",
      // Owner 2026-10-18: opt-in arena hazards (BM03 lava, BM04 conduction,
      // BM05 ice) on the shared Data Arena grid; a local review that reads the
      // session and never changes the original AI.
      "battleArenaHazards.js",
      // Owner 2026-11-02 (STAGE_REDESIGN_BURST_20261102): opt-in burst evolution (OFF by default), a
      // per-hit damage scale and a held wrap on the existing session; it owns no screen or RNG.
      "battleBurst.js",
      "battleCandidateBuckets.js",
      // Committed basic attacks (OWNER_APPROVED_ADAPTATION 2026-12-16): one pure predicate behind an explicit
      // policy (ORIGINAL by default), like battleAiAdaptation.js. It owns no screen, session or RNG.
      "battleCastAdaptation.js",
      "battleCatalogs.js",
      "battleContactTargeting.js",
      "battleCreatureBuild.js",
      "battleDamageCore.js",
      "battleDamageInputs.js",
      "battleDamageResolver.js",
      "battleEconomyTransaction.js",
      // Owner R10: numeric 2D resource banks on existing battle memory.
      "battleEffectActors.js",
      "battleFrameLoop.js",
      // Owner 2026-09-07: original hit writers and notification 15/18..21,
      // attached to the existing session/actor authority.
      "battleHitRuntime.js",
      "battleHitState.js",
      "battleImpactEffects.js",
      "battleInFlight.js",
      "battleLaunchPool.js",
      "battleMatchSelection.js",
      "battleMoveBuckets.js",
      "battleMoveScript.js",
      "battleMoveScriptRun.js",
      // Owner continuation 2026-09-07: remaining 18 bodies, fixed-point native
      // math, and per-invocation byte memory. No new store/renderer/scene owner.
      "battleNativeActors.js",
      "battleNativeLaunch.js",
      "battleNativeMath.js",
      "battleNativeMemory.js",
      // Owner R9: normal target/approach/launch bodies on the existing session.
      "battleNormalFlow.js",
      "battleNormalRuntime.js",
      "battleOpeningPhase.js", // 2026-10-14: bounded existing-runtime READY/FIGHT presentation gate.
      "battleOutcome.js",
      "battleParty.js",
      "battlePresentationHost.js",
      "battleProjectileContact.js",
      "battleRemainingNatives.js",
      "battleRewardTransaction.js",
      "battleRngChannel.js",
      "battleScriptNatives.js",
      "battleScriptVm.js",
      "battleSession.js",
      // ROADMAP_R4_20261118: opt-in tamer skill cards (no hand, no effect); writes HP, TP, the decision cooldown and
      // the status code after the native step, as the taxonomy and the burst do, and owns no screen or RNG.
      "battleSkillCards.js",
      "battleSoundEvents.js",
      "battleSpecialPrelude.js", // Owner 2026-09-07: CPU-checked special prelude slice
      "battleSpriteCellBox.js",
      "battleStateGraph.js",
      "battleStateMachine.js",
      "battleStatus.js",
      "battleSupport.js",
      // Owner 2026-10-29: element matchups and faction resonance as an opt-in battle adaptation
      // policy (ORIGINAL by default), like battleAiAdaptation.js. It owns no screen, session or RNG.
      "battleTaxonomyAdaptation.js",
      "battleTurnStates.js",
      // Joined on 2026-09-10 with the multi-round tournament structure decoded
      // from the OVL10 round-count writers and the 02110A90 opponent draw: round
      // counts, prizes, per-round pool sizes and the run's flag bookkeeping. It
      // composes the existing outcome helpers and owns no screen, session or RNG,
      // and consumes the original initializer's verified team-index pools.
      "nativeChampionshipRounds.js",
      "nativeFreeBattle.js",
      // Joined on 2026-09-14 with the Owner's battle-mode gap closure: the Link
      // team exchange (host arena, fixed 0x14 seed, no record write) and the
      // 22-character Password codec. Both feed the existing battle runtime and
      // own no screen, session or save.
      "nativeLinkBattle.js",
      "nativePasswordBattle.js",
      // Joined on 2026-09-09 with the title/championship writers: OVL8 0210D1C0
      // category 1 and 0210D3EC category 0, plus the 0210E328 rank commit,
      // checked against the CPU oracle. It writes progression only, and changes
      // neither the per-match payout nor any screen.
      "nativeTitleProgression.js",
      // Joined on 2026-09-04 with the fixture board: the season/day columns of the
      // title table at ARM9 0x020CD004, matched by the ROM's own scan at 0x02089230.
      "titleEventSchedule.js"
    ]
  );
});

test("all runtime asset declarations resolve below assets/production", () => {
  const contract = JSON.parse(fs.readFileSync("docs/contracts/championship/raising-home-presentation.v1.json", "utf8"));
  const paths = [
    contract.habitat.image,
    contract.habitat.source,
    ...Object.values(contract.idle.species).map((entry) => entry.sheet),
    ...Object.values(contract.reaction.species).map((entry) => entry.sheet),
    ...Object.values(contract.portrait.species)
  ];
  // Decoupled 9 obsolete temporary int-rh2 creature assets (-9.16MB size cleanup);
  // only the 2 habitat environment declarations (image and source) remain active.
  assert.equal(paths.length, 2);
  for (const asset of paths) {
    assert.match(asset, /^assets\/production\//);
    assert.equal(fs.existsSync(path.join(root, asset)), true, asset);
  }
  const outside = walk("assets").filter((file) => !relative(file).startsWith("assets/production/"));
  assert.deepEqual(outside, []);
});

test("product trees contain no ROM, Nitro, decoded, or forensic payload", () => {
  const forbidden = /\.(?:nds|srl|nxr|ncer|ncgr|nclr|nanr|nscr|nbs|nbsr|atr|datr|col|esc|opm|opmd|nsbmd|nsbtx|nsbca|bsar)$/i;
  const payloads = [...walk("src"), ...walk("assets")].filter((file) => forbidden.test(file)).map(relative);
  assert.deepEqual(payloads, []);
  assert.deepEqual(walk("research/original-evidence").map(relative), ["research/original-evidence/README.md"]);
});

test("exactly one cartridge segment is carried, and it is the authorized one", () => {
  // The rule above matches on extensions, so a .json full of bytecode slips past
  // it and the title quietly becomes untrue. One such file exists: the battle
  // script segment inside battle-scripts.r1.json, carried since the B2 pass and
  // ratified by the Owner on 2026-09-02, without which the move scripts would
  // have to be hand-written across 22,032 reachable instructions. Naming it here
  // keeps the exception visible and keeps a second one from arriving unnoticed.
  const AUTHORIZED = "src/data/championship/catalogs/battle-scripts.r1.json";
  const encoded = codeFiles("src")
    .filter((file) => /"base64"\s*:/.test(fs.readFileSync(file, "utf8")))
    .map(relative);
  assert.deepEqual(encoded, [AUTHORIZED], "one carried segment, and no second copy");

  const catalog = JSON.parse(fs.readFileSync(path.join(root, AUTHORIZED), "utf8"));
  assert.equal(catalog.blob.module, "ovl19");
  assert.equal(catalog.blob.byteLength, 63748);
  assert.equal(catalog.blob.encoding, "base64");
  assert.equal(Buffer.from(catalog.blob.base64, "base64").length, catalog.blob.byteLength);
});

test("one save key, one persistent writer, one Pixi bootstrap and no second ticker", () => {
  const sources = sourceText();
  const saveKeyDeclarations = sources.filter(({ text }) => /championshipModernSave:v1/.test(text)).map(({ file }) => relative(file));
  assert.deepEqual(saveKeyDeclarations, ["src/championship/app/championshipStandaloneSave.js"]);
  const writers = sources.filter(({ text }) => /\.setItem\s*\(/.test(text)).map(({ file }) => relative(file));
  assert.deepEqual(writers, ["src/championship/app/ChampionshipPersistentSavePort.js"]);
  const pixiBootstraps = sources.reduce((count, { text }) => count + (text.match(/new\s+PIXI\.Application\s*\(/g) ?? []).length, 0);
  assert.equal(pixiBootstraps, 1);
  const tickers = sources.filter(({ text }) => /new\s+PIXI\.Ticker|Ticker\.shared/.test(text)).map(({ file }) => relative(file));
  assert.deepEqual(tickers, []);
  // Owner responsive contract requires two stable DOM/font layout samples.
  // This bounded, cancelable measurement is not a game animation clock.
  const layoutFrames=sources.filter(({text})=>/requestAnimationFrame\s*\(/.test(text));
  assert.deepEqual(layoutFrames.map(({file})=>relative(file)).sort(),[
    // Prelaunch batch 2 (PL-018): the arena lobby's move preview, when the stage's ticker is not running,
    // draws on display frames (it was a 33 ms interval); the frame is cancelled with the preview.
    'src/championship/app/dataArenaScreen.js',
    'src/championship/app/huntLayoutResolver.js',
    // Owner 2026-10-28 tactical guide: a bounded wait for Raising Home layout
    // and a bounded spotlight-target retry; both stop on success or dispose.
    'src/championship/app/interactiveTutorialPreview.js',
    'src/championship/app/main.js',
    // Owner 2026-12-25 prologue: where a browser cannot tell each film frame, the page's clock is read per display frame; it stops with the page.
    'src/championship/app/openingStoryFilm.js',
    // Owner 2026-10-26 title parade: walk frames on the title only, stopped when it closes.
    'src/championship/app/titleParade.js',
    // Owner 2026-10-27 HD-2D ambience: at most 35 pooled particles; stops when hidden, reduced or saver.
    'src/championship/app/ui/ambienceLayer.js',
    // Owner 2026-10-26 arcade juice: particles only, the loop stops when none are alive.
    'src/championship/app/ui/arcadeFx.js',
    // Owner 2026-10-27 loading walker: walk frames only while a loading bar is shown.
    'src/championship/app/ui/loadingWalker.js',
    // Owner 2026-12-24 page motion: a number runs up to its own value once (under a second), then the frames stop.
    'src/championship/app/ui/pageMotion.js',
    'src/championship/presentation/medals/medalThreePresentation.js',
    // Owner 2026-10-27 globe focus: one bounded 350 ms turn per choice; the globe keeps no loop.
    'src/championship/presentation/vs2/gateFocusTween.js'
  ]);
  const pageMotion=layoutFrames.find(({file})=>relative(file).endsWith('/ui/pageMotion.js')).text;
  assert.equal((pageMotion.match(/requestAnimationFrame\s*\(/g)??[]).length,2);
  assert.match(pageMotion,/if \(at < 1 && !disposed\) view\.requestAnimationFrame\(step\);/);
  assert.doesNotMatch(pageMotion,/setInterval|localStorage|Math\.random|Ticker/);
  const titleSource=layoutFrames.find(({file})=>relative(file).endsWith('/app/main.js')).text;
  const titleSchedule=titleSource.slice(titleSource.indexOf('function scheduleRanchTitlePreload()'),titleSource.indexOf('const openingPresentation='));
  assert.equal((titleSchedule.match(/requestAnimationFrame\s*\(/g)??[]).length,2);
  assert.match(titleSchedule,/token!==ranchTitlePreloadToken\|\|titleScreen.hidden/);
  assert.match(titleSchedule,/ranchTitlePreloader\.start\(inspected.save\)/);
  assert.doesNotMatch(titleSchedule,/\.step\(|\.advance\(|Ticker|setInterval/);
  // Owner-approved selected medal detail uses one cancelable invalidation
  // queue, never an additional simulation or continuous animation ticker.
  const medal=layoutFrames.find(({file})=>relative(file).endsWith('/medalThreePresentation.js')).text;
  assert.equal((medal.match(/requestAnimationFrame\s*\(/g)??[]).length,1);
  assert.match(medal,/cancelFrame:id=>win\.cancelAnimationFrame\(id\)/);
  assert.match(medal,/runtime\.dispose\(\)/);
  assert.doesNotMatch(medal,/setAnimationLoop|setInterval|setTimeout|Ticker|localStorage|Math\.random/);
  const medalFrames=fs.readFileSync(path.join(root,'src/championship/presentation/medals/medalFrameRuntime.js'),'utf8');
  assert.match(medalFrames,/renderLoop:'ON_DEMAND_ONLY',automaticMotion:false/);
  assert.match(medalFrames,/function tick\(\)\{frame=null;if\(disposed\|\|!visible\|\|!enabled\)return;draw\(\{\.\.\.pose\}\);drawCount\+\+;\}/);
  const layout=layoutFrames.find(({file})=>relative(file).endsWith('/huntLayoutResolver.js')).text;
  assert.equal((layout.match(/requestAnimationFrame\s*\(/g)??[]).length,1);
  // The arena preview frame is one self-renewing frame that its stop cancels; it never steps the match.
  const arena=layoutFrames.find(({file})=>relative(file).endsWith('/dataArenaScreen.js')).text;
  assert.equal((arena.match(/requestAnimationFrame\s*\(/g)??[]).length,2);
  assert.match(arena,/previewStop = \(\) => view\.cancelAnimationFrame\(frame\);/);
  assert.doesNotMatch(arena,/setInterval\s*\(/);
  assert.match(layout,/win\.cancelAnimationFrame\(scheduled\)/);
  assert.match(layout,/if \(entry\.sample !== sample\) \{ entry\.sample = sample; schedule\(\); return; \}/);
  assert.match(layout,/disposed = true/);
  assert.equal(/PIXI|Ticker|\.advance\(|\.step\(|localStorage|Math\.random/.test(layout),false);
});

test("coordination paths are repository-relative and manifests expose all required categories", () => {
  const coordination = codeFiles("docs/coordination");
  const absolute = coordination.filter((file) => /[A-Za-z]:[\/]/.test(fs.readFileSync(file, "utf8"))).map(relative);
  assert.deepEqual(absolute, []);
  const claude = JSON.parse(fs.readFileSync("docs/coordination/CLAUDE_CHAMPIONSHIP_MIGRATION_MANIFEST.json", "utf8"));
  const codex = JSON.parse(fs.readFileSync("docs/coordination/CODEX_CHAMPIONSHIP_MIGRATION_MANIFEST.json", "utf8"));
  for (const key of ["RUNTIME_PRODUCT", "DOMAIN", "SAVE", "PRESENTATION_CONTRACT", "PIXIJ_RUNTIME", "TEST", "REVERSE_REFERENCE_ONLY", "DO_NOT_MIGRATE"]) assert.ok(key in claude, key);
  for (const key of ["PRODUCTION_UI", "TEMPORARY_PRESENTATION", "REFERENCE_ART", "RESEARCH_GALLERY", "PRODUCTION_ASSET", "QA", "DO_NOT_MIGRATE"]) assert.ok(key in codex, key);
});
