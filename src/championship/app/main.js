import { medalTitle, openTitles, bossPrizeNodes } from "./tamerTitlesPage.js";
import { campaignMechanic, campaignRivalRules } from "../contracts/productCampaign.js";
import { uiIconSrc, withUiIcon } from "../presentation/uiIconArt.js";
import { lookAura } from "../contracts/championshipContracts.js";
import {svgElement} from "../presentation/taxonomyBadgeArt.js";
import {createResidentAssetNotice,collectRaisingInitialSequences} from './residentAssetNotice.js';
import { resonanceStrip, taxonomyBadgeRow, taxonomyGlyph } from '../presentation/taxonomyBadgeArt.js';
import { speciesTaxonomyForId } from '../contracts/speciesTaxonomy.js';
import { arenaRivalCompletion } from '../contracts/productArenaProfile.js';
import {huntThreeProductionRequest} from '../presentation/vs2/huntThree/manifestBindings.mjs';
import { resolveFriendsPlaytestPolicy } from './friendsPlaytestPolicy.js';
// Owner 2026-11-10: the friends mode is off on the public site and a hidden switch elsewhere (friendsPlaytestPolicy.js).
const FRIENDS_PLAYTEST_POLICY = resolveFriendsPlaytestPolicy({ hostname: globalThis.location?.hostname ?? '',
  search: globalThis.location?.search ?? '', forced: globalThis.__CHAMPIONSHIP_FRIENDS_PLAYTEST__ === true,
  remembered: createChampionshipFriendsSwitchPort({ storage: (() => { try { return globalThis.localStorage ?? null; } catch { return null; } })() }) });
import {PRODUCT_BATTLE_CODE_MAX_LENGTH} from '../contracts/productBattleTransport.js';
import {isOriginalRuntimeLocation,isApprovedOriginalPublicLocation,isOriginalLoopbackLocation,loopbackSearchParams,arenaAddress} from '../presentation/originalRuntimeLocation.js';
import {developerPresentation} from './vs2PresentationAuthority.js';
import { finalHuntArtManifestUrl } from '../presentation/finalHuntArt20261008.js';
import {publicMapManifestPath,fetchRuntimeMapResponse} from '../presentation/publicMapRequests.js';
import {publicMetadataPath,fetchPublicMetadataResponse} from '../presentation/publicMetadata.js';
import {factoryShutterSpec} from '../presentation/vs2/huntFactoryShutters.js';
import {loadHuntDepthOccluders,withHuntDepthOccluders} from '../presentation/vs2/huntDepthOccluders.js';
import { getActiveGameTitle, getTitleEyebrow, getTitleHeadingHtml } from "../text/brandTerms.js";
// Championship Modern -- standalone browser entry.
//
// This is the production standalone shell: the game boots, saves, and reloads
// entirely inside the Championship 2026 product boundary.
//
// The player model is direct manipulation, per ORIGINAL_RAISING_GAMEPLAY_CONTRACT:
// pick a tool, touch a creature, drag it between cages. No avatar, no D-pad, and
// no proximity rule anywhere in the product input path.
//
// VS2 added a second and third screen. This file is the only place that decides
// which view is mounted, and it holds the single PixiJS stage that every playable
// field is a scene on. There is no router: it reads the application's screen
// stack and swaps views.

// A static JSON import, deliberately not a runtime network request: Championship
// source holds no network authority, and a static import makes the one product
// catalog this build reads a visible, compile-time dependency.
//
// This is the transcribed ARM9 species table, not the three invented creatures
// that used to sit here. They were removed on 2026-09-03 at the Owner's
// direction: they were never in the cartridge.
import productEntities from "../../data/championship/catalogs/creature-species.r1.json" with { type: "json" };

import { adaptFeedback } from "./championshipStandaloneMessages.js";
import { createChampionshipStandaloneApp } from "./championshipStandaloneApp.js";
import { createChampionshipClockDriver } from "./championshipClockDriver.js";
import { RAISING_CAGES } from "./cageRoster.js";
import { createRaisingPresentationSource } from "./raisingPresentationSource.js";
import { createGateHuntPresentationSource } from "./gateHuntPresentationSource.js";
import { CHAMPIONSHIP_SCREENS } from "./championshipScreenStack.js";
import { createChampionshipPixiStage } from "../presentation/championshipPixiStage.js";
import { desktopRaisingViewportWidth } from "../presentation/intRh2/raisingFieldViewport.js";
import {loadRegisteredBattleEffectArt,isLocalBattleEffectPreview} from '../presentation/battleEffectArt.js';
import {loadRegisteredRaisingFeedbackArt} from '../presentation/raisingFeedbackArt.js';
import {loadPublicCharacterHudArt as loadRegisteredCharacterHudArt} from '../presentation/publicCharacterHudArt.js';
import {createTitleImageLifecycle} from '../presentation/titleImageLifecycle.js';
import {mountWebAppInstall, isInstalledWebApp, isMobileOrInstalledWebApp, askForOwnBrowser} from './webAppInstall.js';
import {loadRegisteredHuntFeedbackArt} from '../presentation/huntFeedbackArt.js';
import {nativeBattleWinPercent} from '../battle/nativeTitleProgression.js';
import { mountBattleAudioPresentation } from '../presentation/battleAudioPresentation.js';
import { createBattleImpactAudio } from '../presentation/battleFx/battleImpactAudio.js';
// The battle menu box. Its four faces are ROM_VERIFIED from launcher13.nsbmd;
// the geometry is original-created, exactly as the Gate world sphere is.
import { battleMenuLabels, speciesName, speciesNameForId, raisingDisplayName, starterName, titleEventText, tamerRankName, shopItemName } from "../text/zhHant.js";
import { loadPixiCharacterRuntimeBundle, createPixiAssetScope, onPixiAssetSettled } from "../presentation/pixiCharacterRuntimeBundle.js";
import { applyQaUnlock, qaUnlockRequested } from "./qaUnlock.js";
import { listChampionshipGates } from "../gate/gateCatalog.js";
import { createChampionshipStatusBar } from "./championshipStatusBar.js";
import { createPartnerListView, appendCreatureDetail } from "./partnerListScreen.js";
import { createTamerTalentPanel } from "./tamerTalentPanel.js";
import { mountBattleSkillHand } from "./battleSkillHand.js";
import { mountWaveRunField, showWaveBanner, WAVE_RUN_ART_BASE } from './waveRunField.js';
import { buildBattleResultDiagnosis } from './battleResultDiagnosis.js';
import { waveRunText } from '../text/waveRunText.js';
import { talentText } from "../text/tamerTalentText.js";
import { createScheduleView } from "./scheduleScreen.js";
import { createChampionshipView } from "./championshipScreen.js";
import { BATTLE_MATCH_LIST_CAP } from "../battle/battleMatchSelection.js";
import { createHelpView } from "./helpScreen.js";
import { createMedalCollectionView } from "./medalCollectionScreen.js";
import { badgeUnlockText } from "./badgeUnlockText.js";
import { createTamerInfoView } from "./tamerInfoScreen.js";
import { createOpeningPresentation } from './openingPresentation.js';
import { OPENING_EGG_ELEMENTS } from './openingEggChoices.js';
import { createOpeningFilm } from './openingFilm.js';
import { lookupSpeciesIdentity } from "./phase1ProductCreatures.js";
import { TOOLBAR_MODES, createChampionshipToolbar } from "./championshipToolbar.js";
import {
  createRuntimeMapArtFieldLoader,
  createRuntimeMapArtTileSetLoader,
  validateRuntimeMapArtBundle
} from "../presentation/runtimeMapArtBundle.js";
import { createRanchCageArtPlan as createRaisingCageArtPlan, ranchExpansionPreviewPlan } from "../presentation/raisingRanchArtPlan.js";
import { withRanchPassages } from "../presentation/ranchPassages.js";
import { withRanchExpansionPreview } from "../presentation/raisingExpansionPreview.js";
import { openRanchExpansionPreview } from './ranchExpansionPreview.js';
import { createLoadProgressView, observeLoadActivity } from './loadProgress.js';
import { mountPortraitFrame } from './portraitFrame.js';
import { createHuntLayoutResolver } from './huntLayoutResolver.js';
import { showChoiceDialog, isChoiceDialogOpen, choiceDialogFree } from './uiDialog.js';
import { FOUNDER_PAID_PACK, LAND_FULL_PACK } from '../gacha/diamondRewards.js';
import { PURCHASE_TRADE_NO, createFounderPurchase, founderGoods, landGoods, pendingPurchaseTrade } from './founderPurchase.js';
import { openRanchBackpack } from './ranchBackpack.js';
import { RANCH_JOURNAL_OPEN_EVENT } from './ranchDiscoveryJournal.js';
// Story theater (Owner 2026-10-28): the rift chapters over the live ranch.
import { STORY_CHAPTER_OPEN_EVENT, STORY_FIRST_CHAPTER_ID } from './ranchStoryBadge.js';
import { createHybridStoryDirector } from '../presentation/story/HybridStoryDirector.js';
import { createStoryStagePuppeteer } from '../presentation/story/storyStagePuppeteer.js';
import { createPortraitVnOverlay } from '../presentation/story/portraitVnOverlay.js';
import { createStoryChapterMap } from './storyChapterMap.js';
import { storyRiftMapText } from '../data/storyRiftMap.js';
// Story mode part one (Owner 2026-11-11): the half-body story theater.
import { createStoryVnDirector } from '../presentation/story/storyVnDirector.js';
import { playStoryVnCue } from '../presentation/story/storyVnAudio.js';
import { storyVnText } from '../text/storyVnText.js';
import { storyStageText, mainLineChapterText } from '../text/storyStageText.js';
import { mainLineState, mainLineStep, mainLineNeeds, storyActorOf, storySceneFade } from '../data/storyMainLine.js';
import { createStoryStageRun, storyStageScene, storyStageSequence } from '../data/storyStages.js';
import { STORY_VN_CHAPTERS, storyVnBoardRows, storyVnChapterStates, storyVnRewardKey } from '../data/storyVnCampaign.js';
import { mountAmbience } from './ui/ambienceLayer.js';
import {mountInteractiveTutorialPreview,isInteractiveTutorialPreviewLocation,shouldOfferInteractiveTutorial,tutorialGuideLesson} from './interactiveTutorialPreview.js';
import { assetPrefetcher, createAssetPrefetcher, withPrefetchedTextures } from './assetPrefetch.js';
import { createLoadWatchdog, createLoadAttempt, LOAD_MAX_MS } from './loadWatchdog.js';
import {
  aggregateDungeonChips,
  chooseDungeonDoor,
  createCyberDungeonRun,
  pickDungeonChip,
  resolveDungeonCombat,
  resolveDungeonEvent
} from '../contracts/productCyberDungeon.js';
import { cyberDungeonText } from '../text/cyberDungeonText.js';
import { retiredJourneyTabs } from '../contracts/productJourney.js';
import { classifyBattleResultFeedback, HIGHLIGHT_DEFAULTS, highlightOverrides } from '../presentation/highlight/highlightTimeline.js';
import { createHighlightSequence } from '../presentation/highlight/createHighlightSequence.js';
import { configureCeremonyAudio, playCeremony, playCeremonySound } from '../presentation/ceremony/ceremonyRunner.js';
import { bindOverLimitPress } from './ui/overLimitPress.js';
import { OVER_LIMIT_RULES } from '../contracts/productAwakeningOverdrive.js';
import { createSkillCutInLayer } from '../presentation/juicy/skillCutIn.js';
import { moveIconSrc } from './moveIcons.js';
import { juicyPresentationEnabled, juicySpeciesIndex } from '../presentation/juicy/juicyArt.js';
import { createActionPortrait, setActionPortrait, clearActionPortrait, warmActionPortraits, releaseDetachedActionPortraits, setActionPortraitsSuspended } from '../presentation/juicy/actionPortrait.js';
// Owner 2026-11-12: partners outside the Database are drawn as their own animated bodies.
const ACTION_PORTRAITS = Object.freeze({ set: setActionPortrait, clear: clearActionPortrait });
const speciesBody = options => createActionPortrait(options).element;
import { installArcadeFx, requestArcadeFx } from './ui/arcadeFx.js';
import { firstStepGoalText, markFirstStepLock, refuseFirstStepLock } from './ui/firstStepLocks.js';
import { playFirstStepUnlock } from './ui/firstStepUnlock.js';
import { createBriefingRun, showUnlockBriefing, liveUnlockBriefing, liveRookiePlaybook } from './ui/unlockBriefing.js';
import { briefingForGoalClaim } from './ui/unlockBriefingData.js';
import { showModeCards, liveModeCards } from './ui/modeCards.js';
import { showFirstHint, liveFirstHint } from './ui/firstHint.js';
import { createRanchPartnerPointer } from './ui/ranchPartnerPointer.js';
import { MODE_CARD_IDS } from '../contracts/productFirstSteps.js';
import { createHuntGateCurtain } from './ui/huntGateCurtain.js';
import { installTitleParade } from './titleParade.js';
import { buildMedal, buildVersus, buildRankUp } from '../presentation/ceremony/ceremonyScenes.js';
import { RANK_UNLOCKS } from './rankUnlocks.js';
import { createHighlightAudio, primeHighlightAudio } from '../presentation/highlight/highlightAudio.js';
import { downloadSaveBackup, downloadRuntimeDiagnostics } from './downloadSaveBackup.js';
import { createStorageDurability, saveSizeLevel } from './storageDurability.js';
import { createBattleStallWatch, createRuntimeRecoveryDiagnostics, diagnosticsCardShownOn, observeBattleFirstRender } from './runtimeRecoveryDiagnostics.js';
import { createAutosaveScheduler } from './autosaveScheduler.js';
// Settings round (2026-09-29): player preferences, applied to the page, the
// one Pixi stage, the audio graph and the highlight template.
import {
  CHAMPIONSHIP_PREFERENCES_KEY,
  CHAMPIONSHIP_SESSION_CHECKPOINT_TTL_MS,
  createChampionshipPreferencePort,
  createChampionshipFriendsSwitchPort,
  createChampionshipPurchaseNotesPort,
  createChampionshipNewsPort,
  createChampionshipSessionCheckpointPort,
  createChampionshipGuestIdentityPort,
  createChampionshipOnlineSessionPort,
  createChampionshipAnalyticsConsentPort,
  createChampionshipAnalyticsOutboxPort,
  createChampionshipDataArenaPort
} from './ChampionshipPersistentSavePort.js';
import { createArenaRecordPort, dropDeviceArenaProgress } from './arenaRecordPort.js';
// Online (Owner 2026-10-28): guest pass, cloud backup, friends and PvP lobbies;
// local simulation until a Supabase project is configured.
import { createChampionshipCloudService, authReturnReason, saveIdOfText } from '../online/championshipCloudService.js';
import { createCloudAutoBackup } from '../online/cloudAutoBackup.js';
import { arenaMatchReport, sendArenaMatchReport } from '../online/arenaMatchReport.js';
import { resolveOnlineServiceConfig, ONLINE_OAUTH_PROVIDERS } from '../online/onlineServiceConfig.js';
// Phase 01 Playtest Telemetry & Feedback (Owner 2026-12-10 / 2026-12-15):
// opt-in anonymous analytics (GA4 + first-party Supabase dual-sink) & zero-PII feedback.
import {
  ANALYTICS_AUTOMATION_GLOBALS,
  analyticsInternalMarkRequested,
  analyticsTouchQuery,
  classifyAnalyticsTraffic,
  parseAnalyticsFirstTouch,
  resolveAnalyticsServiceConfig
} from '../online/playerAnalyticsCore.js';
import { createAnalyticsConsentStore } from '../online/playerAnalyticsConsent.js';
import {
  createCompositeAnalyticsTransport,
  createGa4Transport,
  createSupabaseTelemetryTransport
} from '../online/playerAnalyticsTransport.js';
import { createAnalyticsDebugSink, createPlayerAnalyticsBridge } from './playerAnalyticsBridge.js';
import { promptAnalyticsConsent, renderAnalyticsSettings } from './playerAnalyticsConsentUi.js';
import { openSupportDialog } from './supportDialog.js';
import { GAME_VERSION_LABEL } from '../gameVersion.js';
import { createNewsPanel } from './newsPanel.js';
import { newsText } from '../text/newsText.js';
import { markNewsKey } from './ui/newsGlyphs.js';
import { createOnlineAccountPanel, createPassportStrip, bindProviderFlow, createTitleSignInKeys } from './onlineAccountPanel.js';
import { createFriendRequestWatch, createFriendsDrawer, friendLabel } from './friendsDrawer.js';
import { mountRoomLobby, mountQuickMatchLobby, mountRoomWatch, roomHolds, roomVerdictText } from './onlineBattleLobby.js';
import { createAuthAndCloudSyncPort, createSocialFriendPort } from './futureSystemsPort.js';
// Social (Owner 2026-10-29): community dock, first-bind gift, brag card.
import { createSocialLinkDock } from './socialLinkDock.js';
import { showBindRewardPopup } from './bindRewardPopup.js';
import { openBragCardPreview, publicPlayUrl } from './bragCardPreview.js';
import { sha256Hex, summarizeSaveText } from '../online/cloudSaveEnvelope.js';
import { chooseSaveSide as chooseSaveSideDialog } from './saveConflictArbiter.js';
import { onlineText, onlineReasonText, ONLINE_PROVIDER_NAMES } from '../text/onlineText.js';
import { socialText } from '../text/socialText.js';
import { generationName, specialSkillName } from '../text/zhHant.js';
import { raisingToolStock } from "../shop/shopCatalog.js";
import { NATIVE_RAISING_LIFECYCLE_RULES } from '../raising/nativeRaisingLifecycle.js';
import { tamerCompletionPercent } from './tamerInfoScreen.js';
import { createPreferenceStore } from './settings/preferenceStore.js';
import { consumeRaisingHintDuration } from './transientHint.js';
import { createPreferenceEnvironment } from './settings/preferenceEnvironment.js';
import { createContextLossReload } from './contextLossReload.js';
import { createQualityController } from './settings/qualityController.js';
import { createSettingsPanel, LOCALE_CHOICES } from './settings/settingsPanel.js';
import { createAudioBus } from '../presentation/audioBus.js';
import { startHuntWeatherSound } from '../presentation/huntWeatherSound.js';
import { huntWeatherAt, huntWeatherOf } from '../hunt/huntWeather.js';
import { createMusicPresentation } from '../presentation/musicPresentation.js';
import { resolveSceneMusic } from '../presentation/sceneMusicCatalog.js';
import { ORIGINAL_MUSIC_CUES, selectOriginalMusic } from '../presentation/originalMusicCatalog.js';
import { resolveGuideAppearance, setGuideAppearance } from '../presentation/aiChanGuide.js';
import { cappedPixelRatio, currentQuality, currentQualityTier, highlightMode, prefersReducedMotion } from '../presentation/presentationPreferences.js';
import { formatDateTime, formatList, onLocaleChange, getLocale } from '../text/locale.js';
import { retranslate, setLabel, setText, uiText } from '../text/uiText.js';
import { paintGachaTicketBadge } from './cyberGachaIcons.js';
import { gachaChipEffectLines, getGachaMetal } from '../gacha/cyberGacha.js';
import { buildSyncGainPanel } from './ui/syncGainPanel.js';
import { loadStylesheet } from './loadStylesheet.js';
import { journeyText } from '../text/journeyText.js';
import { tacticRecordLines, tacticRecordText, tacticPracticeFoeKey } from '../text/tacticRecordText.js';
import { battleStyleText } from '../text/battleStyleText.js';
import { battleGlyphChip, STYLE_GLYPHS } from './battleGlyphs.js';
import { battleMoveName } from '../text/battleMoveNames.js';
import { syncText } from '../text/syncLevelText.js';

// Three.js is about 2MB and only the bounded 3D views read it, so each mount is
// fetched the first time that view asks for one. The wrappers keep the same
// signature and return the same value the views already await.
const mountBattleVfxThreeOverlay = async (options) =>
  (await import("../presentation/vs5/createBattleVfxThreeOverlay.js")).mountBattleVfxThreeOverlay(options);
// The mode prism settles on the app's one Pixi ticker, never a loop of its own.
// Owner 2026-11-16 (P3): the prism shows three pillars — 征途, 錦標賽, 連線 — that hold the original modes.
// World map survival (Owner 2026-11-30): public since 2026-12-06 (Owner: 好); ?worldMap=0 hides its prism face for QA.
const worldMapEntryEnabled = () => { try { return new URLSearchParams(location.search).get("worldMap") !== "0"; } catch { return true; } };
const mountBattleSelectThreePresentation = async (options) => {
  const prism = await import("../presentation/vs5/createBattleSelectThreePresentation.js");
  const faces = worldMapEntryEnabled() ? [...prism.BATTLE_HUB_FACES, prism.BATTLE_WORLD_FACE] : prism.BATTLE_HUB_FACES;
  return prism.mountBattleSelectThreePresentation({ ...options, faces, ticker: pixiStage?.app?.ticker ?? null,
    // GOAL_CHAIN_20261211: a mode a new player's goal still holds reads its goal on the prism and answers a press with it.
    heldBy: (id) => { const lock = battleModeLock(id); return lock ? uiText('FIRST_STEPS_LOCKED_HINT', { goal: firstStepGoalText(lock) }) : null; },
    onHeld: (id) => { const lock = battleModeLock(id); if (lock) refuseFirstStepLock(document.body, lock); } });
};
const mountGateSelectThreePresentation = async (options) =>
  (await import("../presentation/vs2/createGateSelectThreePresentation.js")).mountGateSelectThreePresentation({ ...options, ticker: pixiStage?.app?.ticker?.started ? pixiStage.app.ticker : null }); // a stopped clock: the globe is complete and stands still
const mountHighlightBurstThree = async (options) =>
  (await import("../presentation/highlight/createHighlightBurstThree.js")).mountHighlightBurstThree(options);

// TITLE does not mount field/screen presenters. Fetch them through the same
// serialized foreground mounts; native module caching retains their owners.
const createRaisingHomeP1RView = async options => (await import('./raisingHomeP1RView.js')).createRaisingHomeP1RView(options);
const loadRaisingEvolutionCinematic = () => import('../presentation/juicy/raisingEvolutionCinematic.js')
  .then(module => module.createRaisingEvolutionCinematic({ doc: document }))
  .catch(error => { console.warn('Arcade evolution unavailable', error); return null; });
const createGateSelectView = async options => (await import('./vs2Screens.js')).createGateSelectView(options);
const createHuntLoadoutView = async options => (await import('./vs2Screens.js')).createHuntLoadoutView(options);
const createHuntFieldView = async options => (await import('./vs2Screens.js')).createHuntFieldView(options);
const createHuntResultView = async options => (await import('./vs3Screens.js')).createHuntResultView(options);
const createShopView = async options => (await import('./vs4Screens.js')).createShopView(options);
const createDatabaseView = async options => (await import('./vs4Screens.js')).createDatabaseView(options);
const createCageEditView = async options => (await import('./vs4Screens.js')).createCageEditView(options);
const createBattleSelectView = async options => (await import('./vs5Screens.js')).createBattleSelectView(options);
// Data Arena (OWNER_APPROVED_ADAPTATION 2026-10-15): an original mode opened
// from the title menu; fetched only when the player picks it.
const openDataArena = async options => (await import('./dataArenaScreen.js')).openDataArena(options);
const mountRaisingFieldPixiPresentation = async options => (await import('../presentation/intRh2/createRaisingFieldPixiPresentation.js')).mountRaisingFieldPixiPresentation(options);
const mountHuntFieldPixiPresentation = async options => (await import('../presentation/vs2/createHuntFieldPixiPresentation.js')).mountHuntFieldPixiPresentation(options);
const mountBattleFieldPixiPresentation = async options => (await import('../presentation/vs5/createBattleFieldPixiPresentation.js')).mountBattleFieldPixiPresentation(options);

// battleRuntime reaches the character geometry, profiles, moves, presets and
// scripts -- about 3.7MB no screen before the battle menu reads. Every caller
// is already past that menu, so it is fetched then.
// Owner 2026-10-13: battles opened from the menus use the improved AI
// (OWNER_APPROVED_ADAPTATION, IMPROVED_V1) that walks out of the original
// approach dead band; ?battleAi=original keeps the original rule. The guided
// tutorial battle builds its own runtime and stays on the original rule.
// Owner 2026-12-20: every ?battle... switch below answers on this computer only.
const LOCAL_BATTLE_PARAMS = loopbackSearchParams();
const BATTLE_AI_POLICY =
  LOCAL_BATTLE_PARAMS.get("battleAi") === "original" ? "ORIGINAL" : "IMPROVED_V1";
// Owner 2026-12-16: in menu battles a launched basic attack rides out a light hit instead of vanishing
// (OWNER_APPROVED_ADAPTATION, COMMITTED_V1, both teams alike); ?battleCast=original keeps the original
// rule. The tutorial stays original.
const BATTLE_CAST_POLICY =
  LOCAL_BATTLE_PARAMS.get("battleCast") === "original" ? "ORIGINAL" : "COMMITTED_V1";
// Owner 2026-10-29: menu battles apply element matchups and faction resonance (TAXONOMY_V1, both
// teams alike); ?battleTaxonomy=original keeps the original damage rules. The tutorial stays original.
const BATTLE_TAXONOMY_POLICY =
  LOCAL_BATTLE_PARAMS.get("battleTaxonomy") === "original" ? "ORIGINAL" : "TAXONOMY_V1";
// Owner 2026-11-02 (STAGE_REDESIGN_BURST_20261102): menu battles let a 成熟期 burst into its unlocked form and
// former 覺醒體/究極體 opponents start as their 成熟期 (BURST_V1); ?battleBurst=off keeps the original rules.
// Link battles stay off: their codes carry no burst plan, and both sides must simulate alike.
const BATTLE_BURST_POLICY =
  LOCAL_BATTLE_PARAMS.get("battleBurst") === "off" ? "OFF" : "BURST_V1";
const loadBattleRuntime = async () => {
  const create = (await import("./battleRuntime.js")).createBattleRuntime;
  // A 覺醒體/究極體 match fixes the form that admitted the partner; otherwise its chosen form.
  const planOf = entry => entry?.burst ?? (entry?.instanceId ? app?.getBattleBurstPlan?.(entry.instanceId) ?? null : null);
  const team = list => { const plans = (list ?? []).map(planOf); while (plans.length < 3) plans.push(null); return plans; };
  // Cyber Gachapon: an owned partner's metal bloodline badge rides its battle plate.
  return options => create({ aiPolicy: BATTLE_AI_POLICY, castPolicy: BATTLE_CAST_POLICY, taxonomyPolicy: BATTLE_TAXONOMY_POLICY, getBloodline: id => app?.getPartnerBloodline?.(id) ?? null,
    // Grade aura (Owner 2026-12-01): S gold, UR rainbow behind the owned partner's body.
    getStar: id => app?.getPartnerStar?.(id),
    getGrade: id => app?.getPartnerAura?.(id) ?? null,
    getPartnerName: givenPartnerName,
    burstPolicy: options.mode === 3 ? "OFF" : BATTLE_BURST_POLICY,
    // Awakening raising (2026-11-02): the player calls a partner's burst; Owner 2026-11-08: only on the press.
    burstManual: true,
    burstPlans: [...team(options.playerIndividuals), ...team(options.opponentIndividuals)],
    // The commander talent line for this battle's mode; null for password and link battles.
    commander: app?.getBattleCommander?.(options.mode) ?? null,
    // The tamer's skill-card hand (ROADMAP_R4_20261118); none for password and link battles.
    skillCards: app?.getBattleSkillHand?.(options.mode, { canBurst: BATTLE_BURST_POLICY !== "OFF" && team(options.playerIndividuals).some(Boolean) }) ?? null, ...options });
};

// Screen modules and art load through their existing foreground owners.
// Avoid speculative Battle/Three/whole-roster traffic competing with title music.

const CHARACTER_REVIEW_RUNTIME_URL = new URLSearchParams(globalThis.location?.search ?? "").get("characterArtReview") === "m201"
  ? "assets/production/internal-character-review/m201-remix-v1/runtime.review.json"
  : null;
const LICENSED_HUNT_ART_MANIFEST_URL = publicMapManifestPath('hunt-accepted');
const LOCAL_MAP_REVIEW = ["localhost", "127.0.0.1", "[::1]", "::1"].includes(globalThis.location?.hostname)
  ? new URLSearchParams(globalThis.location?.search ?? "") : new URLSearchParams();
const ORIGINAL_HUNT_ART_MANIFEST_URL = LOCAL_MAP_REVIEW.get("industrialReview") === "r1"
  ? "assets/production/hunt/industrial-review-r1/manifest.json"
  : LOCAL_MAP_REVIEW.get("caveReview") === "natural-r11"
    ? "assets/production/hunt/cave-clearance-natural-r11/manifest.json"
  : LOCAL_MAP_REVIEW.get("caveReview") === "natural-r10"
    ? "assets/production/hunt/cave-clearance-natural-r10/manifest.json"
    : "assets/production/hunt/original-opus-v1/manifest.json";
const HUNT_FACTORY_REVIEW_MANIFEST_URL = LOCAL_MAP_REVIEW.get("factoryShutters") === "r3"
  ? "assets/production/hunt/industrial-review-r1/hm10/warehouse-r3-20261008/manifest.json" : null;
const HUNT_DAY_NIGHT_REVIEW_MANIFEST_URL = LOCAL_MAP_REVIEW.get("huntReview") === "hm01-hm04-20261008"
  ? "assets/production/hunt/hm234-day-review-20261007/day-night-r1-20261008/manifest.json" : null;
const HUNT_DAY_REVIEW_MANIFEST_URL = LOCAL_MAP_REVIEW.get("huntReview") === "hm234-20261007"
  ? "assets/production/hunt/hm234-day-review-20261007/manifest.json" : null;
// Owner 2026-11-02: the 2D ranch, kept for when the 3D one cannot start, draws the
// same renders of the 3D cages as the shop and the facility editor.
const CAGE_ART_MANIFEST_URL = publicMapManifestPath('cage-ui');
// Owner 2026-10-07: completed original arenas in normal local play; publication remains gated.
const LICENSED_BATTLE_ART_MANIFEST_URL = isOriginalRuntimeLocation()
  ? (LOCAL_MAP_REVIEW.get("battleReview") === "stage-20261007"
     ? "assets/production/battle/stage-review-20261007/manifest.json"
     : LOCAL_MAP_REVIEW.get("battleReview") === "bm07-quiet-r1"
    ? "assets/production/battle/bm07-quiet-review-r1/manifest.json"
    : LOCAL_MAP_REVIEW.get("battleReview") === "bm04-lagoon-r2"
    ? "assets/production/battle/bm04-island-polish-r2/manifest.json"
    : LOCAL_MAP_REVIEW.get("battleReview") === "bm05-polar-r2"
    ? "assets/production/battle/bm05-southpole-polish-r2/manifest.json"
    : LOCAL_MAP_REVIEW.get("battleReview") === "arena-polish-20261018"
    ? "assets/production/battle/arena-polish-20261018/manifest.json"
    : LOCAL_MAP_REVIEW.get("battleReview") === "bm03-volcano-r3"
    ? "assets/production/battle/bm03-volcano-polish-r3/manifest.json"
    : LOCAL_MAP_REVIEW.get("battleReview") === "bm03-volcano-r2"
      ? "assets/production/battle/bm03-volcano-review-r2/manifest.json"
      : publicMetadataPath('battle-original'))
  : publicMetadataPath('battle-original');
// Owner 2026-10-19 (local review): each hunt theme is rebuilt as one map with
// about twice the explorable area. ?huntReview=hm01x2-20261019 on loopback loads
// the rebuilt HM01 (180x180 terrain via the app's hunt entry, and its art);
// every other field and every non-review session is unchanged.
// Owner 2026-10-21: the polished cage, battle and hunt maps replace the earlier
// ones on the approved public playtest URL; loopback keeps the review switches.
const MAP_POLISH_PUBLIC = isApprovedOriginalPublicLocation();
const HUNT_EXPANSION_REVIEW = LOCAL_MAP_REVIEW.get("huntReview") === "hm01x2-20261019" || MAP_POLISH_PUBLIC;
// Review-only modules (arena hazards) stay outside the approved public bundle.
// Resolve from this source module so the existing loopback-only gate can load them.
const importLocalReviewModule = (relative, options) => import(new URL(relative, import.meta.url).href, options);
const loadHuntExpansionReview = HUNT_EXPANSION_REVIEW
  ? async () => (await import("../../data/championship/catalogs/hunt-art-expansions-20261023.json", { with: { type: "json" } })).default
  : null;
// Loopback review only (?huntInstinctQa=ELITE|ANCESTOR|mix, HUNT_INSTINCT_VFX_20261110): every wild partner
// takes that instinct (mix: elite, ancestral, normal in turn) so the auras can be reviewed. Public hosts never bind it.
const HUNT_INSTINCT_QA = (() => {
  if (!["localhost", "127.0.0.1", "[::1]", "::1"].includes(globalThis.location?.hostname)) return null;
  const value = new URLSearchParams(globalThis.location?.search ?? "").get("huntInstinctQa");
  if (value === "mix") return (i) => ["ELITE", "ANCESTOR", "NORMAL"][i % 3];
  return ["ELITE", "ANCESTOR", "NORMAL"].includes(value) ? () => value : null;
})();
// Loopback review only (?huntWeatherQa=RAIN|...|CLEAR, HUNT_WEATHER_20261223): this sky over every map that has it.
const HUNT_WEATHER_QA = (() => {
  if (!["localhost", "127.0.0.1", "[::1]", "::1"].includes(globalThis.location?.hostname)) return null;
  return new URLSearchParams(globalThis.location?.search ?? "").get("huntWeatherQa");
})();
const huntWeatherSource = (biomeId, nowMs) => {
  const sky = huntWeatherAt(biomeId, nowMs);
  return sky && HUNT_WEATHER_QA ? huntWeatherOf(biomeId, HUNT_WEATHER_QA === "CLEAR" ? null : HUNT_WEATHER_QA, sky.endsAtMs) ?? sky : sky;
};
const HUNT_ART_PREVIEW_FIELD = new URLSearchParams(globalThis.location?.search ?? "").get("huntArt");
const CAGE_ART_PREVIEW_FIELD = new URLSearchParams(globalThis.location?.search ?? "").get("cageArt");
// Owner 2026-10-27 diorama review: ?ranchPitch=35|40|45 compares camera pitches.
const RANCH_VIEW_PITCH = Number(new URLSearchParams(globalThis.location?.search ?? "").get("ranchPitch")) || undefined;
const BATTLE_ART_PREVIEW_FIELD = LOCAL_BATTLE_PARAMS.get("battleArt");
const VFX_ART_PREVIEW_SYSTEM = new URLSearchParams(globalThis.location?.search ?? "").get("vfxArt");
// Owner 2026-10-18: arena hazards (BM04 lagoon, BM05 ice, BM03 lava) are a local
// review in Free and Practice battles until accepted; other modes stay original.
const ARENA_HAZARDS_REVIEW = ["localhost", "127.0.0.1", "[::1]", "::1"].includes(globalThis.location?.hostname)
  && new URLSearchParams(globalThis.location?.search ?? "").get("arenaHazards") === "1";
// Loopback review QA for arena hazards: heat/water/place at a slot and read the
// hazard snapshot. Bound where a Free/Practice runtime is prepared.
// The hazard layer loads only for that review, so public builds never carry it.
// Loopback grade review (?gradeQa): the last ranch Three scene, for its grade-aura readout.
let gradeQaRanchScene=null;
const loadArenaHazards = async () => ARENA_HAZARDS_REVIEW
  ? (await importLocalReviewModule("../battle/battleArenaHazards.js")).createBattleArenaHazards : null;
// Loopback review only (?battleQaParty=159,145,105): a Free Battle fields hunt-built partners of those species in place
// of the owned party, so any species' moves can be filmed and measured (normal battle move audit, 2026-12-13).
// Public hosts never bind it.
// ?battleQaFoe=… does the same for a Practice Battle's B team.
const battleQaSpecies = key => ["localhost", "127.0.0.1", "[::1]", "::1"].includes(globalThis.location?.hostname)
  ? (new URLSearchParams(globalThis.location?.search ?? "").get(key) ?? "").split(",").filter(Boolean).map(Number)
    .filter(Number.isInteger).slice(0, 3) : [];
const BATTLE_QA_PARTY = battleQaSpecies("battleQaParty"), BATTLE_QA_FOE = battleQaSpecies("battleQaFoe");
async function battleQaParty(owned, species = BATTLE_QA_PARTY, side = "a") {
  if (!species.length) return owned;
  const [{createNativeHuntIndividual}, {nativeHuntSpeciesByIndex}, {nativeIndividualProfile}] = await Promise.all([
    importLocalReviewModule("../hunt/capture/nativeHuntIndividual.js"), importLocalReviewModule("../hunt/capture/nativeHuntSources.js"),
    importLocalReviewModule("../raising/nativeIndividualProfile.js")]);
  return species.map((index, i) => ({instanceId: `qa-${side}-${index}-${i}`,
    nativeProfile: structuredClone(nativeIndividualProfile(createNativeHuntIndividual({species: nativeHuntSpeciesByIndex(index), rng: {next: () => 7 + i}})))}));
}
function exposeArenaHazardsQa(runtime) {
  if (!ARENA_HAZARDS_REVIEW || !String(globalThis.location?.search ?? '').includes('battleFxDebug')) return;
  globalThis.__championshipArenaHazardsQa = { heatAt: slot => runtime.qaArenaHeat?.(slot) ?? 0,
    waterAt: slot => runtime.qaArenaWater?.(slot) ?? 0, place: (slot, x, y) => runtime.qaArenaPlace?.(slot, x, y),
    snapshot: () => runtime.startMatch().getView().arenaHazards };
}
// Free and Practice battles run the original personality wiring (2026-10-05):
// personality picks the target selector and temper threshold, the team policy
// picks the AI profile. Since 2026-12-01 (BATTLE_PERSONALITY_20261201) title and
// password matches run it too; the link battle keeps the baseline (both ends must agree). ?battlePolicy=baseline
// returns these two modes to the baseline so the two can be compared.
const FREE_PRACTICE_PERSONALITY_POLICY =
  LOCAL_BATTLE_PARAMS.get("battlePolicy") === "baseline" ? "BASELINE" : "ORIGINAL";
// Owner 2026-10-12: battles use the dynamic presentation (original proportions,
// following camera, skill-field interaction, callouts) over the unchanged
// simulation. ?battleFx=classic returns to the earlier fixed full-field view.
const BATTLE_DYNAMIC_FX = LOCAL_BATTLE_PARAMS.get("battleFx") !== "classic";
// Public responsive layouts; the explicit legacy URL remains a rollback.
// Keep the existing internal name so every reviewed scene shares one decision.
const RESPONSIVE_LAYOUT_CANDIDATE = new URLSearchParams(globalThis.location?.search ?? '').get('responsiveLayout') !== 'legacy';
const RESPONSIVE_BATTLE_CANDIDATE = RESPONSIVE_LAYOUT_CANDIDATE && BATTLE_DYNAMIC_FX;
// DOM owns the readiness of its chrome. The scene receives only this layout
// sample and never looks up UI controls or their CSS measurement properties.
function readRaisingLayoutSample() {
  const doc=globalThis.document,body=doc?.body,input=doc?.activeElement;
  const editing=input&&(input.isContentEditable||['INPUT','TEXTAREA'].includes(input.tagName));
  const measured=(flag,property)=>body?.dataset?.[flag]!=='on'
    || parseFloat(body.style?.getPropertyValue?.(property))>0;
  return {ready:!doc?.hidden&&!doc?.getElementById?.('cm-root')?.hidden&&!editing
      &&measured('statusBar','--cm-status-bar-height')&&measured('toolbar','--cm-toolbar-height'),
    portrait:!body?.hasAttribute('data-desktop-raising')
      &&globalThis.window?.innerWidth<=globalThis.window?.innerHeight};
}

// TUTORIAL_TOUCH_20261211: the band of the screen the ranch chrome leaves clear, in viewport pixels,
// for the carry lesson's drop pad. The DOM measures its own chrome; the scene receives only the band.
function readRaisingClearBand() {
  const doc=globalThis.document,height=globalThis.window?.innerHeight??0,mid=height/2;
  const box=selector=>{const r=doc?.querySelector?.(selector)?.getBoundingClientRect?.();return r&&r.width>0&&r.height>0?r:null;};
  const companion=box('.int-rh2-companion');
  let top=0,bottom=height;
  for(const r of [companion,box('.cm-tutorial-guidance')])if(r&&r.top<mid)top=Math.max(top,r.bottom);
  const dock=box('.cm-toolbar');if(dock&&dock.top>mid)bottom=Math.min(bottom,dock.top);
  return {top,bottom,companion};
}

const titleScreen = document.getElementById("cm-title");
let sessionCheckpoint = null;
try {
  sessionCheckpoint = createChampionshipSessionCheckpointPort({
    storage: window.localStorage,
    sessionStorage: window.sessionStorage
  });
} catch { sessionCheckpoint = null; }
// Hide #cm-title before title image/parade hooks or async map-polish imports run
// when an iOS/mobile auto-resume checkpoint is live, preventing a title flash.
const preBootCheckpoint = isMobileOrInstalledWebApp(window) ? sessionCheckpoint?.read() : null;
if (preBootCheckpoint && Number.isFinite(preBootCheckpoint.updatedAtMs)
  && Date.now() - preBootCheckpoint.updatedAtMs <= CHAMPIONSHIP_SESSION_CHECKPOINT_TTL_MS && titleScreen) {
  titleScreen.hidden = true;
}
let openingFilm = null;
const titleBackgroundFeedback=document.getElementById('cm-title-background-feedback');
const titleBackgroundStatus=document.getElementById('cm-title-background-status');
const titleBackgroundRetry=document.getElementById('cm-title-background-retry');
const syncTitleImages=createTitleImageLifecycle(titleScreen,{onStateChange(state,progress){
  // Keep the action rows still across music buffering, completion and retry.
  const visible=state==='loading'||state==='error'||(state==='paused'&&!titleScreen.hidden);
  titleBackgroundFeedback.style.visibility=visible?'visible':'hidden';
  titleBackgroundFeedback.setAttribute('aria-hidden',String(!visible));
  titleBackgroundRetry.hidden=state!=='error';
  if(visible)setText(titleBackgroundStatus,state==='error'?'TITLE_BACKGROUND_ERROR':'TITLE_BACKGROUND_LOADING');
  if(visible&&state==='loading'&&progress?.total)titleBackgroundStatus.textContent+=` (${progress.ready}/${progress.total})`;
},onSettled:()=>syncTitleArt()});
setText(titleBackgroundRetry,'TITLE_BACKGROUND_RETRY');
titleBackgroundRetry.addEventListener('click',()=>syncTitleImages.retry());
let titleMusicBuffering=false;
const syncTitleArt=()=>{
  syncTitleImages(document.hidden||titleScreen.hidden||titleMusicBuffering||openingFilm?.isPlaying());
  if(!document.hidden&&!titleScreen.hidden&&openingFilm?.canPreloadTitle())syncTitleImages.warmNext();
};
// A BFCache page resumes the same owner; a discarded page releases its cache.
globalThis.addEventListener('pagehide',event=>{
  if(event.persisted)syncTitleImages.suspend();else syncTitleImages.dispose();
});
globalThis.addEventListener('pageshow',syncTitleArt);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)syncTitleImages.suspend();else syncTitleArt();
});
// Owner 2026-11-02: two fingers must not zoom or drag the page (the home-screen
// app slid off screen). iOS ignores user-scalable=no and zooms through its own
// gesture events; cancelling them leaves pointer events, so the ranch and the
// cage editor keep their own two-finger zoom on their canvases.
for(const type of ['gesturestart','gesturechange'])document.addEventListener(type,event=>event.preventDefault(),{passive:false});
const titleNote = document.getElementById("cm-title-note");
const newGameButton = document.getElementById("cm-new-game");
const continueButton = document.getElementById("cm-continue");
const root = document.getElementById("cm-root");
let huntLayout = null;
const portraitFrame = mountPortraitFrame({
  responsiveRaising:RESPONSIVE_LAYOUT_CANDIDATE, responsiveBattle:RESPONSIVE_BATTLE_CANDIDATE,
  responsiveMenus:RESPONSIVE_LAYOUT_CANDIDATE, responsiveEntry:RESPONSIVE_LAYOUT_CANDIDATE,
  isHuntWide: () => huntLayout?.isWide() ?? false
});
huntLayout = createHuntLayoutResolver({
  enabled: RESPONSIVE_LAYOUT_CANDIDATE,
  getRuntime: () => app?.getHuntRuntime?.() ?? null,
  onLayoutChange: () => portraitFrame.refresh()
});
const loginButton=document.getElementById('cm-login');
const titleActions=titleScreen.querySelector('.cm-title__actions');
let ranchTitlePreloader=null,ranchTitlePreloadToken=0,ranchTitlePreloadProgress=null;
const titleNoteMessage=document.createElement('span'),ranchTitlePreloadStatus=document.createElement('span');
ranchTitlePreloadStatus.dataset.prefetch='ranch';ranchTitlePreloadStatus.hidden=true;
titleNote.replaceChildren(titleNoteMessage,ranchTitlePreloadStatus);
function updateRanchTitlePreloadStatus(progress=ranchTitlePreloadProgress){
  if(!progress)return;
  ranchTitlePreloadProgress=progress;
  ranchTitlePreloadStatus.hidden=!progress.residents;
  titleNoteMessage.hidden=Boolean(progress.residents);
  if(!progress.residents)return;
  ranchTitlePreloadStatus.textContent=progress.phase==='planning'?uiText('RANCH_PREFETCH_PLANNING')
    :progress.complete?uiText('RANCH_PREFETCH_COMPLETE')
    :progress.failed?uiText('RANCH_PREFETCH_PARTIAL')
    :uiText('RANCH_PREFETCH_PROGRESS',{done:progress.done,files:progress.files,mib:(progress.loaded/1048576).toFixed(1)});
}
function stopRanchTitlePreload(){ranchTitlePreloadToken++;ranchTitlePreloadProgress=null;ranchTitlePreloader?.stop();ranchTitlePreloadStatus.hidden=true;titleNoteMessage.hidden=false;}
function scheduleRanchTitlePreload(){
  const token=++ranchTitlePreloadToken;
  // Let the existing title input and paint finish before even importing plans.
  requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(async()=>{
    if(token!==ranchTitlePreloadToken||titleScreen.hidden||document.hidden||navigator.connection?.saveData||!isOriginalRuntimeLocation(location))return;
    const inspected=app.inspectSave();if(!app.canContinue().loadable)return;
    try{
      const {createRanchTitlePreloader}=await import('./ranchTitlePreload.js');
      if(token!==ranchTitlePreloadToken||titleScreen.hidden)return;
      ranchTitlePreloader??=createRanchTitlePreloader({baseUrl:location.href,createPrefetcher:createAssetPrefetcher,onProgress:updateRanchTitlePreloadStatus});
      void ranchTitlePreloader.start(inspected.save);
    }catch{ranchTitlePreloadProgress=null;ranchTitlePreloadStatus.hidden=true;titleNoteMessage.hidden=false;}
  },500)));
}
// Ai-chan's form and the story bookmark live in the preference document (never
// the game save). The bookmark is cleared once a New Game has really started.
const openingPresentation=createOpeningPresentation({host:document.getElementById('cm-opening'),onStart:startNewGame,
  guide:{appearance:()=>settings.store.get().guideAppearance,choose:form=>settings.store.set('guideAppearance',form),
    resume:()=>settings.store.get().openingStoryResume,progress:id=>settings.store.set('openingStoryResume',id),
    started:()=>settings.store.set('openingStoryResume','')},
  allowEggChoice:shouldOfferInteractiveTutorial(location),onCancel(){
    titleActions.hidden=false;if(titleSettingsButton)titleSettingsButton.hidden=false;refreshContinue();newGameButton.focus({preventScroll:true});
  }});

let app = null;
let view = null;
// Story theater run and its battle (declared early: the screen subscription reads them).
let vnRun = null;
let storyScored = false; // a story scene chose the music: the screens leave it alone until the scene ends
let storyBattle = null;
let raisingSource = null;
let expeditionSource = null;
let unsubscribeScreen = null;
let unsubscribeExpedition = null;
let unsubscribeCalendar = null;
// Keeps the bar's bits and save readout current between screen changes.
let unsubscribeHud = null;
// Local autosave after important operations (2026-09-29); one per session.
let autosave = null;
let mountedScreen = null;
let mounting = null;

// The one Pixi Application for the whole product. Created lazily on the first
// field mount and re-attached to whichever screen's field host is current.
let pixiStage = null;
let clockDriver = null;
let dataArenaSession = null;
// Journey (Owner 2026-11-10): the open 征途 overlay, and the floor to open on after a won/lost tower match.
let journeyView = null, pendingJourney = null;
// ONBOARDING_UNLOCK_BRIEFING_20261227: the battle menu's own mode a briefing's key leads to, entered once the menu is up.
let pendingBattleMode = null;
let cyberDungeonRun = null, activeDungeonBattle = null;
let tutorialPreview = null;
let unsubscribeTutorialTools = null;

// The one persistent status bar. It lives OUTSIDE #cm-root on purpose: every
// view calls root.replaceChildren() when it mounts, which would take the bar
// with it. The original's info_bar is Shared for the same reason -- no mode
// overlay owns it.
let statusBar = null;

// The contextual toolbar. Shared like the status bar: ui/toolbar.nxr is
// attached by the ARM9 main binary, not by any mode overlay.
let toolbar = null;
// Stroll finds (Owner 2026-10-28). The ranch announces where a partner found
// something; the item flies on an arc into its toolbar key, whose badge counts
// up only as it lands (the inventory was already saved). Bits fly to the coin pill.
let partnerFindListening = false;
const STROLL_ITEM_LABELS = Object.freeze({feed:'食物',protein:'蛋白質',medicine:'藥品',woundMedicine:'傷藥',bits:'位元幣'});
function strollFindText(entry) {
  const item = uiText('【{item} ×{n}】', { item: uiText(STROLL_ITEM_LABELS[entry.reward] ?? entry.reward), n: entry.quantity });
  return entry.kind === 'greeting'
    ? uiText('{a} 和 {b} 互相打了招呼，一起找到了{item}！', { a: entry.partnerName, b: entry.partnerBName, item })
    : uiText('{name} 散步時找到了{item}！', { name: entry.partnerName, item });
}
// Owner 2026-11-03: a find waits in the journal until 收下發現, so the toast says where to collect it.
function strollFindToastText(entry) {
  return entry.claimed === false ? `${strollFindText(entry)} ${uiText('（到探索手帳收下）')}` : strollFindText(entry);
}
function showStrollToast(entry) {
  let toast = document.querySelector('.cm-stroll-toast');
  if (!toast) { toast = document.createElement('div'); toast.className = 'cm-stroll-toast'; toast.setAttribute('role', 'status'); document.body.append(toast); }
  toast.textContent = strollFindToastText(entry);
  toast.classList.remove('is-shown'); void toast.offsetWidth; toast.classList.add('is-shown');
  clearTimeout(showStrollToast.timer);
  showStrollToast.timer = setTimeout(() => toast.classList.remove('is-shown'), 2800);
}
/** One short status line in the shared toast (超頻協議's pay, a workshop refusal). */
function showGameToast(text, ms = 3200) {
  if (!text) return;
  let toast = document.querySelector('.cm-stroll-toast');
  if (!toast) { toast = document.createElement('div'); toast.className = 'cm-stroll-toast'; toast.setAttribute('role', 'status'); document.body.append(toast); }
  toast.textContent = text;
  toast.classList.remove('is-shown'); void toast.offsetWidth; toast.classList.add('is-shown');
  clearTimeout(showStrollToast.timer);
  showStrollToast.timer = setTimeout(() => toast.classList.remove('is-shown'), ms);
}
/** 超頻協議's end of a run as one line: the pay of a win, or the stake lost. */
function overclockLine(overclock) {
  if (!overclock) return null;
  if (!overclock.won) return journeyText('overclock.lost');
  return overclock.bits ? journeyText('overclock.paidBits', { crystals: overclock.crystals.toLocaleString(), bits: overclock.bits.toLocaleString() })
    : journeyText('overclock.paid', { crystals: overclock.crystals.toLocaleString() });
}
function flyStrollFind(from, target, icon, onLand) {
  const box = target.getBoundingClientRect(), to = { x: box.left + box.width / 2, y: box.top + box.height * 0.42 };
  const token = document.createElement('span');
  token.className = 'cm-stroll-flight'; token.setAttribute('aria-hidden', 'true');
  if (icon) token.style.setProperty('--stroll-icon', icon); else token.dataset.coin = 'true';
  token.style.left = `${from.x}px`; token.style.top = `${from.y}px`;
  document.body.append(token);
  token.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind: 'sparkle' } }));
  const reduced = document.documentElement.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dx = to.x - from.x, dy = to.y - from.y, lift = Math.min(160, 60 + Math.abs(dx) * 0.35);
  // A parabola sampled into keyframes: up first, then down into the key.
  const frames = Array.from({ length: 9 }, (_, i) => { const t = i / 8;
    return { transform: `translate(${dx * t}px, ${dy * t - 4 * lift * t * (1 - t)}px) scale(${1.25 - 0.55 * t})`, opacity: t > 0.92 ? 0.6 : 1 }; });
  const done = () => { token.remove(); onLand(); };
  if (reduced || !token.animate) { done(); return; }
  token.animate(frames, { duration: 820, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'forwards' }).finished.then(done, done);
}
// The app reports a find before its Shop observers repaint, so the badge is held
// at once; the ranch then announces where the item starts. With no ranch to
// fly from (covered, another screen) the badge simply counts up after a moment.
const strollFlightsPending = new Map();
function releaseStrollHold(id) {
  const pending = strollFlightsPending.get(id);
  if (!pending) return null;
  clearTimeout(pending.timer); strollFlightsPending.delete(id);
  return pending;
}
// Awakening raising (OWNER_APPROVED_ADAPTATION 2026-11-02): a partner ready to learn a form says so on the ranch,
// in the stroll toast; the player taps its crest to play the ceremony.
function showBurstUnlockToast() {
  if (app?.getScreen?.() !== CHAMPIONSHIP_SCREENS.RAISING_HOME) return;
  const latest = (app.takeBurstUnlockNotices?.() ?? []).at(-1);
  if (!latest?.forms?.length) return;
  const entry = app.getRaisingInstances().find((e) => e.instanceId === latest.instanceId);
  let toast = document.querySelector('.cm-stroll-toast');
  if (!toast) { toast = document.createElement('div'); toast.className = 'cm-stroll-toast'; toast.setAttribute('role', 'status'); document.body.append(toast); }
  toast.textContent = uiText(latest.ready ? 'AWAKENING_READY_TOAST' : 'BURST_UNLOCK_TOAST', { name: entry ? raisingDisplayName(entry) : '', form: speciesName(latest.forms[0]) });
  toast.classList.remove('is-shown'); void toast.offsetWidth; toast.classList.add('is-shown');
  clearTimeout(showStrollToast.timer);
  showStrollToast.timer = setTimeout(() => toast.classList.remove('is-shown'), 3200);
}
// Overdrive training (AWAKENING_OVERDRIVE_20261109): each boosted, inspired or backfired training says so once.
function showOverdriveToast() {
  const events = app?.takeOverdriveEvents?.() ?? [];
  if (app?.getScreen?.() !== CHAMPIONSHIP_SCREENS.RAISING_HOME) return;
  const latest = events.at(-1);
  if (!latest) return;
  const entry = app.getRaisingInstances().find((e) => e.instanceId === latest.instanceId);
  let toast = document.querySelector('.cm-stroll-toast');
  if (!toast) { toast = document.createElement('div'); toast.className = 'cm-stroll-toast'; toast.setAttribute('role', 'status'); document.body.append(toast); }
  toast.dataset.overdrive = latest.kind;
  toast.textContent = uiText(`OVERDRIVE_TOAST_${latest.kind}`, { name: entry ? raisingDisplayName(entry) : '', multiplier: latest.multiplier ?? '' });
  toast.classList.remove('is-shown'); void toast.offsetWidth; toast.classList.add('is-shown');
  clearTimeout(showStrollToast.timer);
  showStrollToast.timer = setTimeout(() => { toast.classList.remove('is-shown'); delete toast.dataset.overdrive; }, 3200);
}
// Tactile cocoon (AWAKENING_OVERDRIVE_20261109): the ranch's closed awakening shell waits for the resonance key.
// Each tap cracks it (shake, sound); the third shatters it with a white/black flash. 4 s without a tap and the
// field finishes it alone. The key only sends cm-cocoon-tap back to the canvas; the field owns the ceremony.
const COCOON_CUES = Object.freeze(['cocoonCrack', 'cocoonSpread', 'cocoonShatter']);
function cocoonReduced() { return document.documentElement.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches; }
function shakeCocoonStage(canvas, strength) {
  if (!canvas?.animate || cocoonReduced()) return;
  const frames = Array.from({ length: 7 }, (_, i) => { const k = (1 - i / 6) * strength, x = i % 2 ? k : -k, y = i % 3 === 1 ? k * 0.6 : -k * 0.4;
    return { transform: i === 6 ? 'translate(0, 0)' : `translate(${x}px, ${y}px)` }; });
  canvas.animate(frames, { duration: 260 + strength * 12, easing: 'ease-out' });
}
function flashCocoonShatter() {
  if (cocoonReduced()) return;
  const flash = document.createElement('div');
  flash.className = 'cm-cocoon-flash'; flash.setAttribute('aria-hidden', 'true');
  document.body.append(flash);
  flash.addEventListener('animationend', () => flash.remove(), { once: true });
  setTimeout(() => flash.remove(), 1200);
}
function handleCocoonEvent(event) {
  const detail = event.detail ?? {}, canvas = event.target;
  let key = document.querySelector('.cm-cocoon-key');
  if (detail.state === 'OPEN') {
    key?.remove();
    // The "ready to awaken" toast has done its job once the cocoon closes.
    document.querySelector('.cm-stroll-toast')?.classList.remove('is-shown');
    const taps = detail.taps ?? 3;
    key = document.createElement('button');
    key.type = 'button'; key.className = 'cm-cocoon-key'; key.dataset.crack = '0';
    if (detail.color) key.style.setProperty('--bloodline', detail.color);
    const label = document.createElement('span'); label.className = 'cm-cocoon-key__label'; label.textContent = uiText('COCOON_KEY');
    const hint = document.createElement('span'); hint.className = 'cm-cocoon-key__hint'; hint.textContent = uiText('COCOON_KEY_HINT', { taps });
    const pips = document.createElement('span'); pips.className = 'cm-cocoon-key__pips'; pips.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < taps; i++) pips.append(document.createElement('i'));
    key.append(label, hint, pips);
    key.setAttribute('aria-label', `${uiText('COCOON_KEY')} ${uiText('COCOON_KEY_HINT', { taps })}`);
    const tap = () => canvas?.dispatchEvent(new CustomEvent('cm-cocoon-tap'));
    key.addEventListener('pointerdown', (down) => { down.preventDefault(); tap(); });
    key.addEventListener('keydown', (press) => { if (press.key === 'Enter' || press.key === ' ') { press.preventDefault(); tap(); } });
    document.body.append(key);
    key.focus({ preventScroll: true });
    shakeCocoonStage(canvas, 2);
    return;
  }
  if (detail.state === 'CRACK' || detail.state === 'SHATTER') {
    const crack = Math.max(1, Math.min(3, detail.crack | 0));
    if (key) { key.dataset.crack = String(crack); key.classList.remove('is-hit'); void key.offsetWidth; key.classList.add('is-hit'); }
    playCeremonySound(COCOON_CUES[crack - 1]);
    shakeCocoonStage(canvas, [4, 7, 12][crack - 1]);
    if (detail.state === 'SHATTER') { flashCocoonShatter(); setTimeout(() => key?.remove(), 180); }
    return;
  }
  if (detail.state === 'CLOSED') key?.remove();
}
// The ranch's first awakening ends with this card: the form, its stage, what it does now and its bloodline's perk.
function showAwakeningCard(detail) {
  if (!detail?.form) return;
  document.querySelector('.cm-awakening-card')?.remove();
  const card = document.createElement('div');
  card.className = 'cm-awakening-card'; card.setAttribute('role', 'status'); card.dataset.tier = String(detail.tier ?? 1);
  if (detail.bloodline?.color) card.style.setProperty('--bloodline', detail.bloodline.color);
  const line = (className, text) => { const node = document.createElement(className === 'cm-awakening-card__tier' ? 'span' : 'p'); node.className = className; node.textContent = text; return node; };
  const name = line('cm-awakening-card__name', speciesName(detail.form));
  name.prepend(line('cm-awakening-card__tier', uiText(detail.tier === 2 ? 'AWAKENING_TIER_2' : 'AWAKENING_TIER_1')));
  card.append(line('cm-awakening-card__title', uiText('AWAKENING_LEARNED_TITLE')), name, line('cm-awakening-card__note', uiText('AWAKENING_LEARNED_NOTE')));
  if (detail.bloodline?.family) card.append(line('cm-awakening-card__perk', uiText(`BLOODLINE_PERK_${detail.bloodline.family}`)));
  const close = () => card.remove();
  card.addEventListener('click', close);
  document.body.append(card);
  setTimeout(close, 4800);
}
function listenPartnerFinds() {
  if (partnerFindListening) return;
  partnerFindListening = true;
  setInterval(showBurstUnlockToast, 2000);
  setInterval(offerFirstHint, FIRST_HINT_POLL_MS);
  setInterval(showOverdriveToast, 1000);
  // The card follows a moment after the form stands, so the player sees the form first.
  document.addEventListener('cm-awakening', (event) => setTimeout(() => showAwakeningCard(event.detail), 650));
  document.addEventListener('cm-cocoon', handleCocoonEvent);
  app.subscribePartnerLife?.((event) => {
    // Night disturbance (2026-11-02): say who was woken and that it counts as 育成妨礙.
    if (event.kind === 'disturbed' && app.getScreen() === CHAMPIONSHIP_SCREENS.RAISING_HOME) {
      const entry = app.getRaisingInstances().find((e) => e.instanceId === event.partnerId);
      let toast = document.querySelector('.cm-stroll-toast');
      if (!toast) { toast = document.createElement('div'); toast.className = 'cm-stroll-toast'; toast.setAttribute('role', 'status'); document.body.append(toast); }
      toast.textContent = uiText('NIGHT_DISTURBED_TOAST', { name: entry ? raisingDisplayName(entry) : '' });
      toast.classList.remove('is-shown'); void toast.offsetWidth; toast.classList.add('is-shown');
      clearTimeout(showStrollToast.timer);
      showStrollToast.timer = setTimeout(() => toast.classList.remove('is-shown'), 3200);
      return;
    }
    // 收下發現 paid the tools: each badge counts up with its gain (+4 ▲).
    if (event.kind === 'collected' && toolbar) {
      for (const [tool, gained] of Object.entries(event.gains ?? {})) if (tool !== 'bits' && gained > 0) toolbar.landToolStock(tool, { gained });
      if ((event.gains?.bits ?? 0) > 0) document.querySelector('.cm-status-bar__bits')?.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind: 'purchase' } }));
      return;
    }
    // A waiting find changes no count yet; only a paid one (older saves) holds its badge.
    if (event.kind !== 'find' || event.pending || !event.tool || !toolbar || app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME) return;
    toolbar.holdToolStock(event.tool);
    const id = event.entry.id, gained = event.entry.quantity;
    strollFlightsPending.set(id, { tool: event.tool, timer: setTimeout(() => { if (releaseStrollHold(id)) toolbar.landToolStock(event.tool, { gained }); }, 1500) });
  });
  // AUTO_CARE_3D_20261103: a feeding tower's meat leaves the bag with a −1 on the 餵食 key.
  document.addEventListener('cm-stock-spent', (event) => {
    const { tool, spent } = event.detail ?? {};
    if (typeof tool === 'string' && spent > 0) toolbar?.spendToolStock?.(tool, { spent });
  });
  document.addEventListener('cm-partner-find', (event) => {
    const { x, y, find } = event.detail ?? {}, entry = find?.entry;
    if (!entry || !Number.isFinite(x) || !Number.isFinite(y)) return;
    showStrollToast(entry);
    // A waiting find flies to the journal badge, where 收下發現 pays it.
    if (find.pending) {
      const journal = document.querySelector('.int-rh2-discoveries:not([hidden])');
      if (journal) flyStrollFind({ x, y }, journal, null, () => journal.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind: 'sparkle' } })));
      return;
    }
    const tool = find.tool;
    const target = tool ? toolbar?.getToolButton(tool) : document.querySelector('.cm-status-bar__bits');
    const held = releaseStrollHold(entry.id);
    if (!target) { if (held) toolbar.landToolStock(tool, { gained: entry.quantity }); return; }
    if (tool && !held) toolbar.holdToolStock(tool);
    const icon = tool ? getComputedStyle(target).getPropertyValue('--original-intake-icon').trim() || null : null;
    flyStrollFind({ x, y }, target, icon, () => {
      if (tool) toolbar.landToolStock(tool, { gained: entry.quantity });
      target.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind: 'purchase' } }));
    });
  });
}

// ---- Phase 01 Anonymous Playtest Analytics (Owner 2026-12-10 / 2026-12-15) --
// Off on dev/automation hosts unless ?analyticsDebug=1 (local memory only).
// On the approved public site, nothing is sent until the player opts in.
const analyticsConfig = resolveAnalyticsServiceConfig();
const analyticsConsent = createAnalyticsConsentStore({
  port: (() => { try { return createChampionshipAnalyticsConsentPort({ storage: window.localStorage }); } catch { return null; } })()
});
const analyticsTraffic = classifyAnalyticsTraffic({
  approvedPublic: isApprovedOriginalPublicLocation(location),
  webdriver: globalThis.navigator?.webdriver === true,
  injectedGlobal: ANALYTICS_AUTOMATION_GLOBALS.some(name => globalThis[name] !== undefined),
  search: location.search,
  internalDevice: analyticsConsent.read().internalDevice,
  friendsActive: FRIENDS_PLAYTEST_POLICY.enabled === true
});
const analyticsDebugRequested = new URLSearchParams(location.search).get('analyticsDebug') === '1';
const analyticsDebug = analyticsTraffic === 'dev' && analyticsDebugRequested;
const analyticsDebugView = analyticsTraffic === 'internal' && analyticsDebugRequested;
const analyticsFirstTouch = parseAnalyticsFirstTouch(location.search);
const analyticsDebugSink = analyticsDebug ? createAnalyticsDebugSink() : null;
const analyticsDebugFeedbacks = [];
let analyticsBridge = null, analyticsTransport = null, analyticsRestoredBackup = false;
if (analyticsConfig.configured && analyticsTraffic === 'internal' && analyticsInternalMarkRequested(location.search)) {
  analyticsConsent.markInternalDevice();
}

/** The built file this page runs, as in pages-build.json; nothing in a source checkout. */
function bundleName(){return document.querySelector('script[type="module"][src]')?.getAttribute('src')?.match(/main-[A-Z0-9]+\.js/)?.[0];}
// Bounded local technical evidence survives a new document. It never reads the
// save, captures player text, uploads data or controls recovery/navigation.
const recoveryDiagnostics=createRuntimeRecoveryDiagnostics({
  storage:()=>window.localStorage,
  onRecord:row=>analyticsBridge?.observeDiagnostic(row),
  getScreen:()=>root.hidden?'TITLE':app?.getScreen()??'TITLE',
  getRenderer:canvas=>canvas===pixiStage?.app.canvas?'PIXI':'OTHER',
  build:bundleName()
});
onPixiAssetSettled(({url,ok})=>{if(!ok)recoveryDiagnostics.record('ASSET_FAILED',{url});});

// ---- Settings (2026-09-29) --------------------------------------------------
// One preference store, written only through the preference port beside the
// save port (a different key: settings can never overwrite progress). The
// environment turns it into page attributes; the quality controller owns
// data-quality; the audio bus applies the volume and mute to every sound.
function bootSettings() {
  let storage = null;
  try { storage = window.localStorage; } catch { storage = null; }
  let port;
  try { port = createChampionshipPreferencePort({ storage }); }
  catch {
    // Storage is blocked (a privacy mode or a policy): the settings still
    // work for this visit, and say that they are not kept.
    port = Object.freeze({
      storageKey: CHAMPIONSHIP_PREFERENCES_KEY,
      read: () => Object.freeze({ text: null, error: "STORAGE_UNAVAILABLE" }),
      write: () => Object.freeze({ ok: false, error: "STORAGE_UNAVAILABLE" })
    });
  }
  const store = createPreferenceStore({ port });
  const quality = createQualityController({ preference: store.get().quality });
  const environment = createPreferenceEnvironment({ store, quality });
  const levels = () => ({ muted: store.get().muted, masterVolume: store.get().masterVolume, sfxVolume: store.get().sfxVolume, musicVolume: store.get().musicVolume });
  const audio = createAudioBus({ levels: levels() });
  store.subscribe((values, changed) => {
    if (changed.some((id) => id === "muted" || id === "masterVolume" || id === "sfxVolume" || id === "musicVolume")) audio.setLevels(levels());
  });
  quality.subscribe((described) => { pixiStage?.setResolutionCap(described.parameters.pixiResolutionCap); });
  // The desktop interface zoom changed (portraitFrame): the field's backing store follows it.
  window.addEventListener("cm-ui-zoom", () => { pixiStage?.setResolutionCap(quality.describe().parameters.pixiResolutionCap); });
  // Another tab changed the settings: follow it, without writing back.
  window.addEventListener("storage", (event) => { if (event.key === CHAMPIONSHIP_PREFERENCES_KEY) store.reload(); });
  const flush = () => { try { store.flush(); } catch { /* reported by the store */ } };
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
  return Object.freeze({ store, environment, quality, audio });
}
const settings = bootSettings();
// Ceremonies (2026-10-15) play their synthesized cues through the same sfx bus.
configureCeremonyAudio(() => settings.audio.output('sfx'));
// Owner 2026-10-26: the arcade rebuild's motion and synthesized sounds on every key,
// card, sheet and result, through the same sfx bus as the ceremonies.
installArcadeFx({ getOutput: () => settings.audio.output('sfx') });
// The rebuild's title parade, walking with each partner's own in-game walk animation.
installTitleParade();
// The Battle screens import display copy only; their two ceremonies are
// handed in here, as the result highlight is.
const battleCeremonies = Object.freeze({
  medal({ host, label, kicker, title, meta, medal, hint, onDone }) {
    const run = playCeremony({ host, kind: 'medal', cue: 'medal', label, onDone,
      build: (stage, env) => buildMedal(stage, env, { kicker, title, meta, medal, hint }) });
    return Object.freeze({ ...run, setMedal(art) {
      const fallback = art?.src ? run.element.querySelector('.cm-cer-medal__fallback') : null;
      if (!fallback) return;
      const image = document.createElement('img');
      image.className = 'cm-cer-medal__art'; image.src = art.src; image.alt = ''; image.decoding = 'async';
      fallback.replaceWith(image);
    } });
  },
  // RANK_UP_CEREMONY_20261216: the result's 升階 page presents the rank the match just raised.
  rankUp: ({ host }) => presentRankUp({ host }),
  versus: ({ host, playerLabel, playerNames, opponentLabel, opponentNames, onDone }) => playCeremony({ host, kind: 'versus', cue: 'versus', onDone,
    build: (stage, env) => buildVersus(stage, env, { playerLabel, playerNames, opponentLabel, opponentNames }) })
});
const music = createMusicPresentation({bus:settings.audio,cues:ORIGINAL_MUSIC_CUES,
  resolveCue:(id,scene)=>resolveSceneMusic(id,scene,settings.store.get()),
  onState(state){
    document.documentElement.dataset.musicState=JSON.stringify(state);
    titleMusicBuffering=state.cue==='login'&&state.initialBuffering;
    syncTitleArt();
  }});
settings.store.subscribe((values,changed)=>{if(changed.some(id=>['muted','masterVolume','sfxVolume','musicVolume','raisingMusic','battleMusic'].includes(id)))music.preferencesChanged();});
// The tutorial guide and the story follow the stored form; "" (not chosen yet) shows the cat.
setGuideAppearance(settings.store.get().guideAppearance);
settings.store.subscribe((values,changed)=>{if(changed.includes('guideAppearance'))setGuideAppearance(values.guideAppearance);});
const tutorialMusicAttempts=new WeakMap();let tutorialMusicSequence=0;
function syncMusic(){
  if(storyScored)return;
  if(dataArenaSession)return; // the arena picks its own cues on the shared music presentation
  if(openingFilm?.isPlaying()){music.setScene(null);return;}
  if(!titleScreen.hidden){const cue=selectOriginalMusic({titleVisible:true,openingVisible:!document.getElementById('cm-opening').hidden});music.setScene(cue.id);return;}
  const screen=app?.getScreen(),tutorialBattle=app?.getInteractiveTutorialBattle?.(),runtime=tutorialBattle?.runtime??battleRuntime;
  let attemptId=battleAttemptId;
  if(tutorialBattle?.runtime){if(!tutorialMusicAttempts.has(runtime))tutorialMusicAttempts.set(runtime,`tutorial:${++tutorialMusicSequence}`);attemptId=tutorialMusicAttempts.get(runtime);}
  const tutorialActive=app?.getInteractiveTutorial?.()?.finished===false;
  const cue=selectOriginalMusic({screen,tutorial:tutorialActive,
    biome:app?.getConfirmedGate?.()?.biomeId,chosen:runtime?.getChosenMatch?.(),
    outcome:screen===CHAMPIONSHIP_SCREENS.BATTLE_RESULT?(tutorialBattle?.outcome??runtime?.outcome?.()):null,attemptId});
  // The tutorial keeps its own approved cue: the ranch's music preference applies after it.
  music.setScene(cue.id,cue.attemptId,!tutorialActive&&['RAISING_HOME','CAGE_EDIT'].includes(screen)?'raising':null);
}
// Resolve the new cue before art reads its buffering state on title return.
const musicOverlayObserver=new MutationObserver(()=>{syncMusic();syncTitleArt();openingFilm?.sync();});
musicOverlayObserver.observe(titleScreen,{attributes:true,attributeFilter:['hidden']});
musicOverlayObserver.observe(document.getElementById('cm-opening'),{attributes:true,attributeFilter:['hidden']});

// When a quality sample may count: the screen is mounted and settled, the
// page is visible, and nothing is loading. A screen change restarts the clock.
let screenChangedAt = 0;
function sceneIsSettled() {
  if (document.visibilityState !== "visible" || !app || root.hidden) return false;
  if (!mountedScreen || mountedScreen !== app.getScreen() || view?.isPlayable === false) return false;
  if (performance.now() - screenChangedAt < 4000) return false;
  return !root.querySelector(".cm-vs2-field__loading:not([hidden])");
}

let settingsPanel = null;
// Asked once, after a save has succeeded, so a first visit never prompts.
const storageDurability = createStorageDurability({ onChange: () => settingsPanel?.refreshSaveStatus?.() });
function openSettings(from = null, category = null) {
  settingsPanel ??= createSettingsPanel({
    renderAccount: container => { accountPanel().mount(container); },
    renderAnalytics: analyticsBridge ? container => renderAnalyticsSettings(container, {
      consent: analyticsConsent,
      hasSave: () => app?.inspectSave?.()?.present === true,
      firstTouch: analyticsFirstTouch,
      onGranted: () => analyticsBridge?.noteConsentGranted('settings')
    }) : null,
    openSupport,
    store: settings.store,
    environment: settings.environment,
    audio: settings.audio,
    quality: settings.quality,
    getSaveStatus: saveStatusLine,
    exportBackup: () => downloadSaveBackup(() => app?.persistenceFacade().exportRecovery()),
    importBackup: importLocalBackupText,
    exportDiagnostics: () => downloadRuntimeDiagnostics(() => recoveryDiagnostics.exportText()),
    // Owner 2026-12-21: 「正式服我覺得要把這個拿掉」. Still recorded; shown on a public host only after the reveal gesture.
    diagnosticsHidden: !diagnosticsCardShownOn(globalThis.location?.hostname),
    confirm: showChoiceDialog
  });
  settingsPanel.open({ from, category });
}

/** The save facts the Data & Account page shows, as a key and its values. */
function saveStatusLine() {
  const status = app?.savePort?.getStatus?.();
  if (!status || !app?.getSession?.()) return { key: "目前沒有進行中的遊戲。" };
  const when = status.savedAt ? formatDateTime(status.savedAt) : null;
  const lastSaved = when ? { key: 'SAVE_LAST_SUCCESS', params: { time: when } } : { key: 'SAVE_NO_SUCCESS' };
  const notes = saveDurabilityNotes(status);
  if (status.phase === "SAVE_FAILED") return { key: status.lastCode === 'CHAMPIONSHIP_MODERN_SAVE_CONFLICT'
    ? "另一個分頁已寫入較新的存檔，這個分頁不會覆蓋它。請關閉其他分頁後重新開啟遊戲。"
    : "上次保存失敗；可在畫面上方的保存狀態重試。", lastSaved, notes };
  if ((autosave?.inspect().pending.length ?? 0) > 0) return { key: 'SAVE_PENDING', lastSaved, notes };
  if (status.phase === "SAVED" || status.phase === "RESTORED") return when ? { key: "已存到本機（{time}）。", params: { time: when }, notes } : { key: "已存到本機。", notes };
  return { key: "上次寫入後遊戲又有進展，重要操作或離開頁面時會保存。", lastSaved, notes };
}

/** Size against the save budget and whether the browser keeps this site's data. */
function saveDurabilityNotes(status) {
  const notes = [];
  const kb = (bytes) => String(Math.max(1, Math.ceil(bytes / 1024)));
  if (Number.isSafeInteger(status.bytes)) {
    notes.push({ key: 'SAVE_SIZE_USAGE', params: { used: kb(status.bytes), budget: kb(status.byteBudget) } });
    if (saveSizeLevel(status.bytes, status.byteBudget) === 'HIGH') notes.push({ key: 'SAVE_SIZE_HIGH' });
  }
  const storage = storageDurability.getState();
  if (storage === 'PERSISTED') notes.push({ key: 'STORAGE_PERSISTED' });
  else if (storage === 'NOT_PERSISTED') notes.push({ key: 'STORAGE_NOT_PERSISTED' });
  return notes;
}

function note(message) {
  if (titleNoteMessage) setText(titleNoteMessage, message);
}

let pixiModulePromise;
let pixiStagePromise;
function loadPixiModule(){
  return pixiModulePromise??=import("../../../assets/production/public-runtime/vendor-pixi.mjs")
    .catch(error=>{pixiModulePromise=null;throw error;});
}
// Watched from the stage's first moment: the arena and the world map can be its first user, before the ranch.
function watchStageContext(stage) {
  stage.onContextLost(() => { recoveryDiagnostics.record('CONTEXT_LOST', { renderer: 'PIXI' }); clockDriver?.reset(); contextLossReload.arm(); });
  stage.onContextRestored(() => {
    contextLossReload.disarm();
    recoveryDiagnostics.record('CONTEXT_RESTORED', { renderer: 'PIXI' });
    clockDriver?.reset();
    delete root.dataset.fieldFallback;
  });
  return stage;
}
// The one Application, created on first use. The Data Arena attaches to it
// from the title without a game session, so no clock driver is made here.
async function ensureSharedPixiStage(canvasHost, signal) {
  const PIXI = await loadPixiModule();
  signal?.throwIfAborted();
  const reusedStage = Boolean(pixiStage);
  if (!pixiStage) {
    // The quality tier chooses the resolution cap (changeable later) and the
    // antialiasing (fixed for the Application's life: next launch).
    const tier = currentQuality();
    pixiStagePromise ??= createChampionshipPixiStage({ PIXI, canvasHost, resolutionCap: tier.pixiResolutionCap, antialias: tier.pixiAntialias })
      .then(watchStageContext, error => { pixiStagePromise = null; throw error; });
    pixiStage = await pixiStagePromise;
    // "Auto" may step down once if frames stay long on a settled scene.
    settings.quality.attachTicker(pixiStage.app.ticker, { isStable: sceneIsSettled });
  }
  // An abandoned load may finish creating the shared Application, but it must
  // never reattach its canvas over a newer screen. All callers share one init.
  signal?.throwIfAborted();
  pixiStage.attach(canvasHost);
  // Dispose-Before-Load: when reusing the shared stage across screen transitions,
  // yield one animation frame after the previous scene's synchronous teardown so
  // mobile / iOS WebKit GPUs reclaim freed textures before decoding the next scene.
  if (reusedStage && typeof requestAnimationFrame === "function") {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    signal?.throwIfAborted();
  }
  return pixiStage;
}
// A lost GPU context that never comes back (contextLossReload.js): save and reload, or ask when something would be lost.
function stageInUse() {
  // The title, the shop or the cage editor leaves the canvas out of the page; a story's dialogue covers the ranch.
  // The battle menu has a canvas of its own, but turns it on the stage's ticker, and everything behind it needs the stage.
  return titleScreen?.hidden === true && (pixiStage?.app.canvas.isConnected === true || mountedScreen === CHAMPIONSHIP_SCREENS.BATTLE_SELECT)
    && !(vnRun && mountedScreen === CHAMPIONSHIP_SCREENS.RAISING_HOME);
}
/** True while the picture is gone, and the reload or its question follows: no mode may open, or take a stake, on a dead stage. */
function refusedByLostStage() {
  if (pixiStage?.contextLost !== true) return false;
  showGameToast(uiText('畫面停住了'));
  contextLossReload.look();
  return true;
}
function saveBeforeReload() {
  // A cloud copy about to replace this save must not be overwritten.
  if (cloudRestorePending) return true;
  recordSessionScreenMounted(app.getScreen());
  let saved = false;
  try { saved = safeSaveRoute()?.()?.phase === 'SAVED'; }
  catch (error) { console.warn(`CHAMPIONSHIP_SAVE_BEFORE_RELOAD: ${error.message}`); }
  // An arena match, a world map trip and a chapter run over a screen that can be saved, but they are in no save until they end.
  // A room waiting for a friend lives on this page only.
  return saved && !dataArenaSession && !worldMapSession && !storyRun && !vnRun && !cloudService?.state.activeRoom;
}
const contextLossReload = createContextLossReload({
  isLost: () => pixiStage?.contextLost === true,
  inUse: stageInUse,
  save: saveBeforeReload,
  reload: () => location.reload(),
  ask: async (signal, saved) => {
    const choice = await showChoiceDialog({ title: uiText('畫面停住了'),
      message: uiText(saved ? '進度已經存好，重新載入就能繼續。' : '重新載入會失去還沒存的進度。正在對戰或狩獵的話，先離開，能存的會先存好。'),
      actions: [{ id: 'reload', label: uiText('重新載入'), tone: saved ? 'primary' : 'danger' }, { id: 'wait', label: uiText('先不要'), tone: saved ? 'secondary' : 'primary' }], cancelId: 'wait', signal });
    return choice === null ? null : choice === 'reload';
  }
});
async function ensurePixiStage(canvasHost, signal) {
  await ensureSharedPixiStage(canvasHost, signal);
  if (!clockDriver) {
    clockDriver = createChampionshipClockDriver({
      app, ticker: pixiStage.app.ticker,
      isVisible: () => document.visibilityState === "visible",
      isContextLost: () => pixiStage.contextLost,
      // The Management/System panel is a non-blocking toolbar overlay. Keeping
      // it open must not stop raising time or resident simulation.
      // Browser asset latency is outside the native clock. A screen publication
      // can precede its awaited mount; discard that interval without catch-up.
      isSceneReady: () => mountedScreen === app.getScreen() && view?.isPlayable !== false
    });
    document.addEventListener("visibilitychange", () => clockDriver.reset());
  }
  clockDriver.setActive(!root.hidden);
  return pixiStage;
}

// Opt-in loopback review (?vfxOriginal=shared-v1): original shared VFX cells
// drawn over the loaded effect art; pool, timing and collision are unchanged.
// Owner 2026-10-12: the dynamic battle uses the Owner's own effects, so on a
// loopback host and on the approved public playtest URL (the loader checks the
// playtest policy selection) they load by default; ?vfxOriginal=off keeps the
// base art.
async function loadOptionalOriginalVfxReview(stage, effectArt, { signal } = {}) {
  const requested=new URLSearchParams(location.search).get('vfxOriginal');
  const byDefault=requested===null&&BATTLE_DYNAMIC_FX&&(['localhost','127.0.0.1','[::1]'].includes(location.hostname)
    ||isApprovedOriginalPublicLocation(location.href));
  if(!effectArt||(requested!=='shared-v1'&&!byDefault))return effectArt;
  const href=new URL(location.href);href.searchParams.set('vfxOriginal','shared-v1');
  const PIXI=createPixiAssetScope(stage.PIXI,location.href,{signal});
  try {
    const {loadOriginalSharedVfxReview}=await import('../presentation/originalSharedVfxReview.js');
    return await loadOriginalSharedVfxReview({PIXI,baseArt:effectArt,href:href.href,
      onFirstUse:(key,seen)=>{document.documentElement.dataset.vfxReviewSeen=seen.join(' ');}});
  } catch (error) {
    console.warn('Original VFX review unavailable',error);
    return effectArt;
  }
}

async function loadOptionalCharacterReview(stage, speciesIds = [], sides=['main'], { signal, battleAtlas=false, ranchStreaming=false, initialSequences=null } = {}) {
  if(!isOriginalRuntimeLocation(location.href))return null;
  const scopedPIXI=createPixiAssetScope(stage.PIXI,location.href,{signal});
  const PIXI=ranchStreaming&&ranchTitlePreloader
    ?withPrefetchedTextures(scopedPIXI,url=>ranchTitlePreloader.blobOf(url),location.href):scopedPIXI;
  try{
    const {loadPublicCharacterRoster}=await import('../presentation/publicCharacterRoster.js');
    return await loadPublicCharacterRoster({PIXI,speciesIds,sides,signal,battleAtlas,initialSequences},location.href);
  }catch(error){console.warn(`CHAMPIONSHIP_CHARACTER_REVIEW_FALLBACK: ${error.message}`);return null;}
}

/**
 * Licensed Hunt pixels live under assets/production only.
 *
 * Normal Gate hunts use the native entry's resolved day/night field identity.
 * hm00 is the tutorial field, not a Gate biome; ?huntArt=field_hm00_01 still
 * overlays it for visual QA without inventing a Gate mapping or changing collision.
 */
async function loadOptionalHuntFieldArt(stage, { signal = null, onProgress = null } = {}) {
  const wanted = HUNT_ART_PREVIEW_FIELD || app.getHuntRuntime()?.world.artFieldId
    || app.getConfirmedGate()?.originalFields?.dayFieldId || null;
  if (!wanted) return null;
  let frameUrls = [];
  try {
    let manifest = null;
    let field = null;
    const authoredFallback = huntThreeProductionRequest(globalThis.location,wanted)?.key;
    const authoredUrls = authoredFallback ? [publicMapManifestPath('hunt-three-fallback')] : [];
    for (const url of [...authoredUrls, ...(["localhost", "127.0.0.1", "[::1]", "::1"].includes(globalThis.location?.hostname) ? [HUNT_FACTORY_REVIEW_MANIFEST_URL, HUNT_DAY_NIGHT_REVIEW_MANIFEST_URL, HUNT_DAY_REVIEW_MANIFEST_URL, finalHuntArtManifestUrl(wanted, app.getHuntRuntime()?.world.nativeHuntIndex), ORIGINAL_HUNT_ART_MANIFEST_URL, LICENSED_HUNT_ART_MANIFEST_URL].filter(Boolean) : (isApprovedOriginalPublicLocation()?[finalHuntArtManifestUrl(wanted, app.getHuntRuntime()?.world.nativeHuntIndex)].filter(Boolean):[LICENSED_HUNT_ART_MANIFEST_URL]).filter(Boolean))]) {
      const response = await fetchRuntimeMapResponse(url, globalThis.location.href, { signal });
      if (!response.ok) {
        if (url !== LICENSED_HUNT_ART_MANIFEST_URL) continue;
        throw new Error(`HUNT_ART_MANIFEST_HTTP_${response.status}`);
      }
      manifest = validateRuntimeMapArtBundle(await response.json());
      field = manifest.fields.find((entry) => entry.fieldId === wanted) ?? null;
      if (field) break;
    }
    if (!field) return null;
    // The map frames are the heavy part of a Hunt (about a megabyte each).
    // Streaming them first gives the loading screen real progress on a slow
    // link, and the texture loader then reads the same bytes instead of
    // downloading them again.
    const atlasFrames = field.depthOccluders?.animationFrames;
    const atlasEntries = atlasFrames ? atlasFrames.flatMap(frame => frame.atlases) : (field.depthOccluders?.atlases ?? []);
    frameUrls = [...new Set([...field.frames.map((frame) => frame.src), ...atlasEntries.map((atlas) => atlas.src)])]
      .map((src) => new URL(src.replaceAll("\\", "/"), globalThis.location.href).href);
    const report = () => onProgress?.(assetPrefetcher.progress(frameUrls));
    const stopReporting = assetPrefetcher.subscribe(report);
    try { await assetPrefetcher.fetchAll(frameUrls, { signal }); } finally { stopReporting(); }
    if (signal?.aborted) return null;
    const PIXI = withPrefetchedTextures(createPixiAssetScope(stage.PIXI), (url) => assetPrefetcher.blobOf(url));
    // The local base grid shares the expanded map's origin. Its extra tiles
    // are east and south only. Never stretch the map or change walkability.
    const world = app.getHuntRuntime()?.world;
    const baseCrop = isOriginalLoopbackLocation() && !HUNT_ART_PREVIEW_FIELD
      && world?.worldWidthPx === 2048 && world.worldHeightPx === 2048
      && field.worldWidthPx === 2880 && field.worldHeightPx === 2880
      && authoredFallback && field.fieldId === world.artFieldId;
    const art = await createRuntimeMapArtFieldLoader({ PIXI }).load({ manifest, fieldId: wanted,
      ...(baseCrop ? { sourceRect: { x: 0, y: 0, width: world.worldWidthPx, height: world.worldHeightPx } } : {}) });
    // 2.5D: a field rendered from 3D may carry occluder pieces; without them it stays flat.
    const shutters = factoryShutterSpec(field, manifest.assetId);
    const occluders = await loadHuntDepthOccluders({ PIXI, field, cutouts: shutters?.cutouts ?? [], solidRegions: shutters?.solidRegions ?? [] }).catch((error) => {
      console.warn(`CHAMPIONSHIP_HUNT_DEPTH_FALLBACK: ${error.message}`);
      return null;
    });
    return Object.freeze({ ...withHuntDepthOccluders(art, occluders), factoryShutters: occluders ? shutters : null });
  } catch (error) {
    if (!signal?.aborted) console.warn(`CHAMPIONSHIP_HUNT_ART_FALLBACK: ${error.message}`);
    return null;
  } finally {
    // Textures now hold the pixels; the downloaded copies can go.
    assetPrefetcher.forget(frameUrls);
  }
}

/**
 * Licensed Cage pixels live under assets/production only.
 *
 * The ranch is a COMPOSITE: the player's placed cages are drawn together, edge
 * to edge, because that is what the original shows -- several cages with their
 * own floor art reading as one continuous habitat. A single cage stretched to
 * fill the field was never the original layout, it was the shape the one-field
 * loader forced.
 *
 * Placement is PRODUCT_AUTHORED; see ranchSlotGeometry.js. `?cageArt=field_cm09_01`
 * still overlays one named field on its own for visual QA.
 */
async function loadOptionalCageFieldArt(stage, { signal } = {}) {
  const PIXI = createPixiAssetScope(stage.PIXI, location.href, { signal });
  try {
    const response = await fetchRuntimeMapResponse(CAGE_ART_MANIFEST_URL, globalThis.location.href, { signal });
    if (!response.ok) throw new Error(`CAGE_ART_MANIFEST_HTTP_${response.status}`);
    const manifest = validateRuntimeMapArtBundle(await response.json());
    const cageFrame = app.getCageEditFrame();
    const plan = createRaisingCageArtPlan({ manifest,
      placements: cageFrame?.placements ?? [],
      layoutVersion: cageFrame?.layoutVersion,
      unlockedCount: cageFrame?.unlockedCount,
      unlockedSlots: cageFrame?.unlockedSlots ?? null,
      expansion: cageFrame?.expansion ?? null,
      previewFieldId: CAGE_ART_PREVIEW_FIELD || null });
    // Owner 2026-10-21: geometry replaces the ranch's image presentation. Read
    // its established placement metadata without loading unused 2D atlases.
    if(plan.productGrid) {
      try {
        const [{createRanchThreeScene},{ranchThreeField}]=await Promise.all([
          import('../presentation/ranchThreeScene.js'),import('../presentation/ranchThreeCoordinates.js')]);
        const field=ranchThreeField(manifest,plan,{pitch:RANCH_VIEW_PITCH});
        const threeScene=await createRanchThreeScene({stage,placements:plan.placements,field,signal,
          connections:app.getRanchExplorationFrame()?.connections??null,cagePlacements:cageFrame?.placements??[],
          getStar:id=>app.getPartnerStar(id),getBloodline:id=>app.getPartnerBloodline?.(id)??null,getGrade:id=>app.getPartnerAura?.(id)??null});
        gradeQaRanchScene=threeScene;
        const displayObject=new PIXI.Container({label:'3D ranch metadata bridge'});
        return {assetId:'art:cage:three-20261021',field,displayObject,threeScene,update(){},
          getDiagnostics:()=>({assetId:'art:cage:three-20261021',three:threeScene.getDiagnostics()}),
          dispose:async()=>{threeScene.dispose();if(!displayObject.destroyed)displayObject.destroy();}};
      } catch(error) {
        if(signal?.aborted)throw error;
        console.warn(`CHAMPIONSHIP_RANCH_3D_FALLBACK: ${error.message}`);
      }
    }
    const fieldArt=await createRuntimeMapArtTileSetLoader({ PIXI }).load({
      manifest,
      placements: plan.placements,
      residentViewport: plan.residentViewport,
      wrapWidthPx: plan.wrapWidthPx,
      ...(plan.fold ? { fold: plan.fold } : {}),
      placementEvidence: plan.placementEvidence,
      presentationMode: plan.mode,
      productGrid: plan.productGrid ?? null
    });
    const art=await withRanchPassages({art:fieldArt,connections:app.getRanchExplorationFrame()?.connections??[]});
    // A ranch without the expansion shows its locked rows below the board
    // (2026-10-12). Decoration only, so a failure keeps the ranch as it was.
    const preview = app.getInteractiveTutorial()?.finished === false ? null
      : ranchExpansionPreviewPlan({ manifest, layoutVersion: cageFrame?.layoutVersion, unlockedCount: cageFrame?.unlockedCount,
        previewFieldId: CAGE_ART_PREVIEW_FIELD || null });
    if (!preview || signal?.aborted) return art;
    try { return await withRanchExpansionPreview({ PIXI, art, manifest, preview }); }
    catch (error) { console.warn(`CHAMPIONSHIP_EXPANSION_PREVIEW_FALLBACK: ${error.message}`); return art; }
  } catch (error) {
    console.warn(`CHAMPIONSHIP_CAGE_ART_FALLBACK: ${error.message}`);
    return null;
  }
}

/**
 * Licensed Battle pixels live under assets/production only.
 *
 * Default is the current match arena's catalog field (today arenaIndex 0,
 * BATTLE_NORMAL / field_bm01_01). Match-to-arena mapping is untraced.
 * `?battleArt=field_bm07_01` overlays any stored field for visual QA.
 */
async function loadOptionalBattleFieldArt(stage, source, { signal } = {}) {
  const wanted = BATTLE_ART_PREVIEW_FIELD || source?.getFrame()?.arena?.field || null;
  if (!wanted) return null;
  const PIXI = createPixiAssetScope(stage.PIXI, globalThis.location.href, { signal });
  try {
    const fetchManifest = async url => {
      const response = await fetchPublicMetadataResponse(url, globalThis.location.href);
      if (!response.ok) throw new Error(`BATTLE_ART_MANIFEST_HTTP_${response.status}`);
      return validateRuntimeMapArtBundle(await response.json());
    };
    let manifest = await fetchManifest(LICENSED_BATTLE_ART_MANIFEST_URL);
    // A single-field local review (BM03 / BM04 / BM05 polish) leaves other
    // arenas on the normal original arena set instead of failing the battle.
    if (!manifest.fields.some((field) => field.fieldId === wanted) && /bm0[345]-[a-z]+-polish-r[23]/.test(LICENSED_BATTLE_ART_MANIFEST_URL))
      manifest = await fetchManifest(publicMetadataPath('battle-original'));
    if (!manifest.fields.some((field) => field.fieldId === wanted)) return null;
    const art = await createRuntimeMapArtFieldLoader({ PIXI }).load({ manifest, fieldId: wanted });
    if (!art?.field?.ambient || !isOriginalRuntimeLocation()) return art;
    try {
      const { withBattleFieldAmbient } = await import('../presentation/battleFieldAmbient.js');
      return await withBattleFieldAmbient({ PIXI, art, quality: currentQualityTier() === 'saver' ? 'low' : 'high', reducedMotion: prefersReducedMotion(), renderer: stage.app?.renderer ?? null });
    } catch (error) {
      console.warn(`CHAMPIONSHIP_BATTLE_AMBIENT_FALLBACK: ${error.message}`);
      return art;
    }
  } catch (error) {
    console.warn(`CHAMPIONSHIP_BATTLE_ART_FALLBACK: ${error.message}`);
    return null;
  }
}

/**
 * Licensed Nitro VFX: verified prelude events drive the Hyper pair. `?vfxArt=`
 * retains the explicit independent asset preview. Unknown hit/weather bindings
 * are not inferred from HP changes.
 */
async function loadOptionalBattleVfxOverlay(host, stage, source, getFocusPlacement, getFieldPlacement, isActive = () => true, getCues = () => [], pixelHitsOwnSparks = () => false, atlasOwnsImpact = () => false) {
  try {
    return await mountBattleVfxThreeOverlay({
      host,
      stage,
      systemId: VFX_ART_PREVIEW_SYSTEM,
      source: VFX_ART_PREVIEW_SYSTEM ? null : source,
      getFocusPlacement,getFieldPlacement,getCues,pixelHitsOwnSparks,atlasOwnsImpact,
      recordDiagnostic: recoveryDiagnostics.record,isActive
    });
  } catch (error) {
    console.warn(`CHAMPIONSHIP_VFX_ART_FALLBACK: ${error.message}`);
    return null;
  }
}

/** Shared fallback: a field that cannot start must never take the screen with it. */
function fieldFallback(host, error) {
  root.dataset.fieldFallback = "true";
  const message = document.createElement("p");
  message.className = "int-rh2-field-fallback";
  message.textContent = uiText("The live field view is unavailable. Screen controls and save remain available.");
  host.append(message);
  console.warn(`CHAMPIONSHIP_PIXI_FALLBACK: ${error.message}`);
  return Object.freeze({
    isPlayable: false,
    render() {},
    getDiagnostics() {
      return Object.freeze({ renderer: "DOM_FALLBACK", applicationCount: 0, ticker: "NONE", threeUsed: false });
    },
    dispose() { message.remove(); }
  });
}

// A module fetch is not a save parse failure. Recognize only browser module
// loader messages, never generic fetch/asset errors or arbitrary TypeErrors.
function isDynamicModuleLoadError(error) {
  const message = typeof error?.message === 'string' ? error.message : '';
  return /^(?:Failed to fetch dynamically imported module(?::|$)|error loading dynamically imported module(?::|$)|Importing a module script failed\.?$)/i.test(message);
}

function createScreenLoadRecoveryView(error) {
  const status = document.createElement('section'), message = document.createElement('p');
  const reload = document.createElement('button'), leave = document.createElement('button');
  let disposed = false, busy = false;
  status.className = 'int-rh2-resident-assets'; status.dataset.phase = 'error';
  status.dataset.loadOwner = 'screen'; status.dataset.moduleLoadFailed = String(isDynamicModuleLoadError(error));
  message.setAttribute('role', 'alert');
  setText(message, isDynamicModuleLoadError(error) ? 'MODULE_LOAD_ERROR' : 'SCREEN_LOAD_ERROR');
  reload.type = leave.type = 'button';
  reload.dataset.loadAction = 'reload'; leave.dataset.loadAction = 'return';
  setText(reload, 'FIELD_LOAD_RELOAD'); setText(leave, 'FIELD_LOAD_RETURN');
  status.append(message, reload, leave); root.replaceChildren(status);
  async function saveAndNavigate(navigate) {
    if (disposed || busy) return;
    busy = true; reload.disabled = leave.disabled = true;
    try {
      // Use the same safe-route/lifecycle guard as autosave. In particular,
      // a failed Hunt view must not persist an entry fee without its hunt.
      const save = safeSaveRoute();
      if (!save || save()?.phase !== 'SAVED') { setText(message, 'FIELD_LOAD_SAVE_FAILED'); return; }
      if (!disposed) await navigate();
    } catch (failure) {
      if (!disposed) setText(message, 'FIELD_LOAD_SAVE_FAILED');
      console.warn('CHAMPIONSHIP_SCREEN_RECOVERY', failure);
    } finally { busy = false; reload.disabled = leave.disabled = false; }
  }
  reload.addEventListener('click', () => { void saveAndNavigate(() => {
    recoveryDiagnostics.record('DOCUMENT_RELOAD', { source: 'screen-load-reload' });
    location.reload();
  }); });
  leave.addEventListener('click', () => { void saveAndNavigate(() => returnToTitle('screen-load-return')); });
  return Object.freeze({ isPlayable: false, render() {},
    relabel() { retranslate(status); },
    dispose() { disposed = true; status.remove(); }
  });
}

/** A ranch load without one finished file for this long offers the way back; one large sheet can take most of a minute. */
const LOAD_QUIET_MS = 60_000;
async function mountRaisingHome() {
  raisingSource = createRaisingPresentationSource(app);
  const source = raisingSource;
  let disposed = false, hudLoad = null;
  void loadPixiModule().catch(() => {});
  const p1r = await createRaisingHomeP1RView({
    root, hudArt: null, source,
    // Owner 2026-11-03: the partner card's portrait is the encyclopedia's own thumbnail (every published species has one).
    // Owner 2026-11-12: the partner card shows the partner's own idle animation (raisingHomeP1RView).
    actionPortraits: ACTION_PORTRAITS,
    // RANCH_PARTNER_POINTER_20261212: no partner in view -> a key on the edge it walked past.
    mountPartnerPointer: createRanchPartnerPointer,
    // Arcade evolution (Owner 2026-10-28); null keeps the original sequence.
    evolutionCinematic: await loadRaisingEvolutionCinematic(),
    getRosterEntry: creatureId => projectRoster().find(entry => entry.instanceId === creatureId) ?? null,
    renderCreatureDetail: appendCreatureDetail,
    openRoster: (instanceId = null) => { rosterOpenOn = instanceId; runToolbarMenuEntry({ id: "partner", screen: CHAMPIONSHIP_SCREENS.PARTNER_LIST }); },
    selectTool: (toolId) => {
      if (app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME || !toolId) return false;
      const btn = document.querySelector(`.cm-toolbar [data-tool-id="${toolId}"]`);
      if (!btn) return false;
      if (btn.getAttribute('aria-pressed') !== 'true') btn.click();
      return true;
    },
    getGlanceAction: () => app.getRanchGlanceAction?.() ?? null,
    // FIRST_HINTS_20261212 GROWTH: the row itself is the hint the first time a partner can grow.
    markGlanceFirst: () => { const first = app.markFirstHintShown?.('GROWTH') === true; if (first) autosave.request(); return first; },
    // FIRST_STEPS_20261211 / STORY_TIMELINE_20261223: the goal line (onboarding goals, then post-onboarding main-line compass).
    getFirstStep: () => ranchGoalFrame(),
    openFirstStep: (goal) => openFirstStep(goal),
    claimFirstStep: (goal, element) => claimFirstStepFromLine(goal, element),
    openGuide: () => openRookiePlaybookModal(),
    takeGoalWelcome: () => takeGoalWelcome(),
    openPatrol: () => { if (app.getScreen() === CHAMPIONSHIP_SCREENS.RAISING_HOME) { app.openBattle(); void openJourney({ tab: 'FEED' }); } },
    firstRunHint: true, // UI entry guidance; its first-use preference is not calendar/save state.
    nextHintDuration: () => consumeRaisingHintDuration(settings.store),
    storySeen: () => storyChapterOneSeen(),
    mountField({ host, recoveryHost, source: fieldSource, onTrainingFrame, onCageBadgeFrame, isHatchGoal }) {
      let closed = false, attempt = null, effects = null, scene = null, phase = 'loading';
      let residentStates = [], lastFrame = fieldSource.getFrame();
      const residentNotice = createResidentAssetNotice({onChange(){ if (!closed && phase === 'ready') show('ready'); }});
      const status = document.createElement('div'), message = document.createElement('p');
      const retry = document.createElement('button'), leave = document.createElement('button'), reloadGame = document.createElement('button');
      status.className = 'int-rh2-resident-assets';
      if(recoveryHost)status.classList.add('int-rh2-resident-assets--recovery'); status.dataset.loadOwner = 'raising';
      message.setAttribute('role', 'status'); message.setAttribute('aria-live', 'polite');
      for (const button of [retry, leave, reloadGame]) button.type = 'button';
      setText(retry, 'FIELD_LOAD_RETRY'); setText(leave, 'FIELD_LOAD_RETURN');
      setText(reloadGame, 'FIELD_LOAD_RELOAD');
      retry.dataset.loadAction = 'retry'; leave.dataset.loadAction = 'return';
      reloadGame.dataset.loadAction = 'reload';
      // Real progress (2026-10-12): steps finish when their loads do, bytes are
      // what the network delivered, and a load that stops moving is given up
      // on instead of one that is merely slow.
      const progress = createLoadProgressView({ steps: [
        { id: 'engine', key: 'LOAD_STEP_ENGINE' }, { id: 'facilities', key: 'LOAD_STEP_FACILITIES' },
        { id: 'partners', key: 'LOAD_STEP_PARTNERS' }, { id: 'scene', key: 'LOAD_STEP_SCENE' }], walker: true, tips: 'ranch' });
      let tracking = null, quiet = null, listen = null;
      const stopTracking = () => { tracking?.stop(); tracking = null; };
      status.append(message, progress.element, retry, leave, reloadGame); (recoveryHost??host).append(status);
      // The locked expansion rows' call to action: placed over the visible part
      // of the rows by the scene, hidden whenever they are off screen.
      const expansionCta = document.createElement('button');
      expansionCta.type = 'button'; expansionCta.className = 'int-rh2-expansion-cta'; expansionCta.hidden = true;
      const ctaLock = document.createElement('span'), ctaLabel = document.createElement('span'), ctaBadge = document.createElement('small');
      ctaLock.className = 'int-rh2-expansion-cta__lock'; ctaLock.setAttribute('aria-hidden', 'true');
      ctaLabel.className = 'int-rh2-expansion-cta__label'; ctaBadge.className = 'int-rh2-expansion-cta__badge';
      setText(ctaLabel, 'EXPANSION_VIEW'); setText(ctaBadge, 'EXPANSION_VIEW_BADGE'); setLabel(expansionCta, 'aria-label', 'EXPANSION_VIEW_LABEL');
      expansionCta.append(ctaLock, ctaLabel, ctaBadge);
      let expansionSheetOpen = false;
      const openExpansionSheet = () => {
        if (closed || expansionSheetOpen) return;
        expansionSheetOpen = true;
        void openRanchExpansionPreview({
          onPurchaseInterest: info => analyticsBridge?.notePurchaseInterest(info)
        }).finally(() => { expansionSheetOpen = false; });
      };
      expansionCta.addEventListener('click', openExpansionSheet);
      host.append(expansionCta);
      // HD-2D ambience over the ranch (Owner 2026-10-27): vignette and warm motes.
      const ambience = mountAmbience(host, { theme: 'datasea' });
      function placeExpansionCta(rect) {
        const frame = rect?.visible;
        // Too little of the rows on screen to point at: hide rather than float.
        if (closed || !frame || frame.right - frame.left < 150 || frame.bottom - frame.top < 64) { expansionCta.hidden = true; return; }
        expansionCta.hidden = false;
        // Centred on what shows of the rows, clear of their top edge and of
        // the hint strip along the frame's bottom, and always wholly on screen.
        const half = (expansionCta.offsetWidth || 168) / 2, margin = 8;
        const x = Math.min(Math.max((frame.left + frame.right) / 2, half + margin), Math.max(half + margin, host.clientWidth - half - margin));
        const y = Math.min(Math.max(frame.top + 40, (frame.top + frame.bottom) / 2), Math.max(frame.top + 40, host.clientHeight - 88));
        expansionCta.style.setProperty('--cta-x', `${Math.round(x)}px`);
        expansionCta.style.setProperty('--cta-y', `${Math.round(y)}px`);
      }
      function show(next, key) {
        if (closed) return;
        recoveryDiagnostics.record('LOAD',{area:'raising',stage:next});
        phase = next; host.dataset.loadState = next;
        const failed = residentStates.some(s => s.state === 'error'), loading = residentStates.some(s => s.state === 'loading');
        host.setAttribute('aria-busy', String(next === 'loading' || loading));
        status.dataset.phase = next; progress.element.hidden = next === 'ready';
        const residentPending = next === 'ready' && residentNotice.visible;
        status.hidden = next === 'ready' && !residentPending;
        retry.hidden = next === 'loading' || (next === 'ready' && !failed); retry.disabled = next === 'loading';
        // While it loads there is nothing to press (Owner 2026-12-24); a load that fails offers retry and the way back.
        leave.hidden = next === 'loading' || (next === 'ready' && !residentPending);
        if (next === 'loading') listen?.();
        reloadGame.hidden = retry.hidden && !residentPending;
        setText(message, key ?? (failed ? 'RESIDENT_ART_ERROR' : 'RESIDENT_ART_LOADING'));
      }
      const active = owner => !closed && attempt === owner && !owner.signal.aborted;
      function start() {
        if (closed) return;
        attempt?.cancel(); effects?.cancel(); scene?.dispose(); scene = null; residentStates = []; residentNotice.reset();
        delete status.dataset.moduleLoadFailed;
        status.append(retry, leave, reloadGame);
        expansionCta.hidden = true;
        // The hard cap is the watchdog's longest load; stalling ends it sooner.
        // Only finished requests count as progress (bytes in flight are not
        // visible), and one resident sheet can be ~10 MB, a minute and more
        // on a slow phone link, so the stall window is long.
        const owner = attempt = createLoadAttempt({ timeoutMs: LOAD_MAX_MS });
        stopTracking(); progress.reset();
        const watchdog = createLoadWatchdog({ stallMs: 150000, onExpire(reason) {
          if (attempt === owner) owner.cancel(new Error(reason === 'STALLED' ? 'LOAD_STALLED' : 'LOAD_TIMEOUT'));
        } });
        // Nothing to press while it moves; a minute without one finished file (a dropped line) offers the way back.
        listen = () => { clearTimeout(quiet); quiet = setTimeout(() => { if (attempt === owner && phase === 'loading') leave.hidden = false; }, LOAD_QUIET_MS); };
        const bytes = observeLoadActivity(() => { watchdog.activity(); if (attempt === owner && phase === 'loading') leave.hidden = true; listen?.(); }, { subscribeSettled: onPixiAssetSettled });
        listen();
        tracking = { stop() { clearTimeout(quiet); listen = null; watchdog.stop(); bytes.stop(); } };
        tutorialPreview?.dispose(); tutorialPreview = null;
        show('loading', 'FIELD_LOAD_START');
        recoveryDiagnostics.record('LOAD',{area:'raising',stage:'engine',phase:'start'});
        progress.start('engine');
        void (async () => {
          try {
            const stage = await owner.wait(ensurePixiStage(host, owner.signal));
            progress.done('engine');
            recoveryDiagnostics.record('LOAD',{area:'raising',stage:'engine',phase:'done'});
            show('loading', 'FIELD_LOAD_ART');
            progress.start('facilities'); progress.start('partners');
            const [characterBundle, fieldArt] = await Promise.all([
              owner.own(loadOptionalCharacterReview(stage, fieldSource.getFrame().residents.map(r => r.speciesId), ['main'], {
                signal: owner.signal,ranchStreaming:true,initialSequences:collectRaisingInitialSequences(fieldSource.getFrame().residents, id=>fieldSource.getActorFrame?.(id)) }))
                .then(value => { if (value) {progress.done('partners');recoveryDiagnostics.record('LOAD',{area:'raising',stage:'partners',phase:'done'});} return value; }),
              owner.own(loadOptionalCageFieldArt(stage, { signal: owner.signal }))
                .then(value => { if (value) {progress.done('facilities');recoveryDiagnostics.record('LOAD',{area:'raising',stage:'facilities',phase:'done'});} return value; })
            ]);
            owner.signal.throwIfAborted();
            if (!characterBundle || !fieldArt) throw new Error('RAISING_CORE_ART_UNAVAILABLE');
            const uniqueWidth=desktopRaisingViewportWidth(fieldArt.field);
            host.style.setProperty('--cm-ranch-unique-width',uniqueWidth===null?'100%':`${uniqueWidth}px`);
            progress.start('scene');
            recoveryDiagnostics.record('LOAD',{area:'raising',stage:'scene',phase:'start'});
            const pending = mountRaisingFieldPixiPresentation({
              stage, source: fieldSource, fieldArt, characterBundle, signal: owner.signal,
              responsiveLayout: RESPONSIVE_LAYOUT_CANDIDATE,
              getLayoutSample: readRaisingLayoutSample, getClearBand: readRaisingClearBand,
              getSelectedTool: () => toolbar?.getSelectedTool() ?? null, onTrainingFrame, onCageBadgeFrame, isHatchGoal,
              onResidentAssetState(states) {
                if (!active(owner)) return;
                const failed=states.find(s=>s.state==='error');
                if(failed)recoveryDiagnostics.record('LOAD_FAILED',{area:'raising',error:{name:'Error',message:failed.error}});
                residentStates = states; residentNotice.update(states); host.dataset.residentAssets = JSON.stringify(states);
                if (phase === 'ready') show('ready');
              },
              onActorFrame: developerPresentation() || app.getInteractiveTutorial()?.finished === false
                ? positions => { if (active(owner)) host.dataset.residentScreenPositions = JSON.stringify(positions); } : null,
              onFallback(text) { if (active(owner)) console.warn(text); },
              ...(app.getInteractiveTutorial()?.finished === false ? {} : {
                onExpansionPreview(rect) { if (active(owner)) placeExpansionCta(rect); },
                onExpansionPreviewOpen() { if (active(owner)) openExpansionSheet(); }
              })
            }).then(value => { owner.transfer(fieldArt); owner.transfer(characterBundle); return value; });
            const next = await owner.own(pending);
            owner.signal.throwIfAborted(); owner.transfer(next); scene = next; owner.stopTimer();
            // Loopback review only (?awakeningQa): read the awakening signs and find a crest or a partner to tap. Public hosts never bind it.
            if (["localhost", "127.0.0.1", "[::1]", "::1"].includes(location.hostname) && new URLSearchParams(location.search).has("awakeningQa"))
              globalThis.__championshipAwakeningQa = { signs: () => app.getAwakeningSigns(), view: (id) => app.getPartnerAwakening(id),
                focus: (id) => next.focusResident?.(id, { reducedMotion: true }) ?? false, crest: (id) => next.awakeningCrestPoint?.(id) ?? null,
                rect: (id) => next.actorScreenRect?.(id) ?? null };
            progress.done('scene'); stopTracking();
            delete root.dataset.fieldFallback; show('ready'); scene.render(lastFrame);
            resumeTutorialPresentation();
            // Reaction pixels can arrive after the same scene is playable.
            // Their independent deadline cannot hold the router or its clock.
            const extra = effects = createLoadAttempt({ timeoutMs: 30000 });
            void extra.own(loadRegisteredRaisingFeedbackArt({
              PIXI: createPixiAssetScope(stage.PIXI, location.href, { signal: extra.signal }),
              baseUrl: location.href, fetchImpl: extra.fetch
            })).then(art => {
              if (!active(owner)) { extra.cancel(); return; }
              scene.setFeedbackArt(art); extra.transfer(art); extra.stopTimer();
            }).catch(error => { extra.cancel(error); if (active(owner)) console.warn('Raising reaction art unavailable', error); });
          } catch (error) {
            const current = !closed && attempt === owner;
            owner.cancel(error);
            if (current) {
              recoveryDiagnostics.record('LOAD_FAILED',{area:'raising',error});
              stopTracking(); progress.fail();
              root.dataset.fieldFallback = 'true';
              const moduleFailed = isDynamicModuleLoadError(error);
              show('error', moduleFailed ? 'MODULE_LOAD_ERROR' : error?.message === 'LOAD_TIMEOUT' ? 'FIELD_LOAD_TIMEOUT' : error?.message === 'LOAD_STALLED' ? 'FIELD_LOAD_STALLED'
                : owner.signal.reason?.name === 'AbortError' ? 'FIELD_LOAD_CANCELLED' : 'FIELD_LOAD_ERROR');
              if (moduleFailed) {
                // Retrying the same cached module URL cannot recover a release
                // rollover. Keep the save-safe document reload explicit.
                status.dataset.moduleLoadFailed = 'true';
                retry.hidden = true; reloadGame.hidden = false;
                status.insertBefore(reloadGame, retry);
              }
              if (error?.name !== 'AbortError') console.warn('CHAMPIONSHIP_RAISING_LOAD', error);
            }
          }
        })();
      }
      retry.addEventListener('click', () => {
        if (closed || phase === 'loading') return;
        if (phase === 'ready' && scene?.retryResidentAssets?.()) return;
        start(); startHud();
      });
      async function saveAndNavigate(navigate) {
        if (leave.disabled || reloadGame.disabled || closed) return;
        leave.disabled = reloadGame.disabled = true;
        try {
          if (app.save().phase !== 'SAVED') { setText(message, 'FIELD_LOAD_SAVE_FAILED'); return; }
          await navigate();
        } catch (error) { setText(message, 'FIELD_LOAD_SAVE_FAILED'); console.warn(error); }
        finally { leave.disabled = reloadGame.disabled = false; }
      }
      leave.addEventListener('click', () => { void saveAndNavigate(() => returnToTitle('raising-load-return')); });
      // A new document can recover even when Pixi's old download never settles.
      reloadGame.addEventListener('click', () => { void saveAndNavigate(() => {
        recoveryDiagnostics.record('DOCUMENT_RELOAD',{source:'raising-load-reload'});
        console.info('CHAMPIONSHIP_DOCUMENT_RELOAD', { source: 'raising-load-reload', screen: app.getScreen() });
        location.reload();
      }); });
      start();
      return Object.freeze({
        get isPlayable() { return phase === 'ready' && !!scene && scene.isPlayable !== false; },
        render(frame) { lastFrame = frame; scene?.render(frame); },
        actorScreenRect(id) { return scene?.actorScreenRect?.(id) ?? null; },
        focusResident(id, options) { return scene?.focusResident?.(id, options) ?? false; },
        setStoryPuppet(id, options) { return scene?.setStoryPuppet?.(id, options) ?? false; },
        clearStoryPuppet(id) { scene?.clearStoryPuppet?.(id); },
        getDiagnostics() { return scene?.getDiagnostics?.() ?? { renderer: 'LOADING', state: phase }; },
        dispose() {
          if (closed) return; closed = true; residentNotice.dispose();
          attempt?.cancel(); effects?.cancel(); stopTracking(); progress.dispose(); ambience.dispose(); scene?.dispose(); scene = null; status.remove(); expansionCta.remove();
        }
      });
    }
  });
  function startHud() {
    if (disposed) return;
    hudLoad?.cancel();
    const owner = hudLoad = createLoadAttempt({ timeoutMs: 20000 });
    void owner.wait(loadRegisteredCharacterHudArt({ baseUrl: location.href,
      speciesIds: source.getFrame().residents.map(r => r.speciesId), fetchImpl: owner.fetch
    })).then(art => { if (!disposed && hudLoad === owner) p1r.setHudArt(art); })
      .catch(error => { if (!disposed && hudLoad === owner) console.warn('Character HUD art unavailable', error); })
      .finally(() => owner.stopTimer());
  }
  startHud();
  return Object.freeze({
    render: p1r.render, inspect: p1r.inspect, relabel: p1r.relabel,
    get isPlayable() { return p1r.isPlayable; },
    get storyStage() { return disposed ? null : p1r.storyStage; },
    dispose() { disposed = true; hudLoad?.cancel(); p1r.dispose(); }
  });
}

async function mountHuntField() {
  return createHuntFieldView({
    root,
    source: expeditionSource,
    watchLoad: createLoadWatchdog,
    async mountField({ host, source: fieldSource, onActorFrame, onProgress, signal }) {
      // Measure this same field under its legacy portrait gate before widening.
      const huntLayoutLease = huntLayout.attach({ host, runtime: app.getHuntRuntime(), signal });
      let characterBundle = null;
      let fieldArt = null;
      let feedbackArt = null;
      const owned = new Set();
      const releaseArt = () => {
        for (const art of owned) void Promise.resolve(art?.dispose()).catch(error => console.warn('Hunt art cleanup failed', error));
        owned.clear();
      };
      const own = promise => promise.then(art => {
        if (signal.aborted) { void Promise.resolve(art?.dispose()).catch(error => console.warn('Hunt art cleanup failed', error)); return null; }
        if (art) owned.add(art);
        return art;
      });
      signal.addEventListener('abort', releaseArt, { once: true });
      // Owner 2026-11-12: a Hunt entry leaves its own steps in the diagnostics, so a page that is
      // killed part-way shows which step it reached (the battle entry already does).
      const huntLoad = (stage, phase, extra) => recoveryDiagnostics.record('LOAD', { area: 'hunt', stage, ...(phase ? { phase } : {}), ...extra });
      huntLoad('engine', 'start');
      try {
        const stage = await ensurePixiStage(host, signal);
        huntLayoutLease.setStage(() => ({ width: stage.app.screen.width, height: stage.app.screen.height }));
        signal.throwIfAborted();
        const speciesIds = app.getHuntRuntime()?.getTutorialCharacterSpeciesIds?.() ?? fieldSource.field.getView({
          viewportWidth: stage.app.screen.width, viewportHeight: stage.app.screen.height
        }).wildCreatures.map((wild) => wild.speciesId);
        const loaded = await Promise.allSettled([
          // Hunt uses the exact same lossless pages as Raising, eagerly. Every
          // native frame is ready before entry; no Hunt clock/timing changes.
          own(loadOptionalCharacterReview(stage, speciesIds, ['main'], { signal, ranchStreaming:true })),
          own(loadOptionalHuntFieldArt(stage, { signal, onProgress })),
          own(loadRegisteredHuntFeedbackArt({PIXI:createPixiAssetScope(stage.PIXI),baseUrl:location.href,
            kinds:fieldSource.getFrame().huntField.toolState?.tools.map(tool=>tool.subtype??tool.id)??null}))
        ]);
        [characterBundle, fieldArt, feedbackArt] = loaded.map((result) =>
          result.status === 'fulfilled' ? result.value : null);
        huntLoad('partners', loaded.some(result => result.status === 'rejected') ? 'error' : 'done');
        let feedbackFallbackNotice = null;
        let activeScene = null;

        const retryFeedbackArt = async (button) => {
          if (button) {
            button.disabled = true;
            button.textContent = uiText('HUNT_FEEDBACK_RETRYING');
          }
          try {
            const scope = createPixiAssetScope(stage.PIXI);
            const kinds = fieldSource.getFrame().huntField.toolState?.tools.map(tool => tool.subtype ?? tool.id) ?? null;
            const reloadedArt = await loadRegisteredHuntFeedbackArt({
              PIXI: scope,
              baseUrl: location.href,
              kinds
            });
            if (signal.aborted || app.getScreen() !== CHAMPIONSHIP_SCREENS.HUNT_FIELD) {
              void reloadedArt?.dispose();
              return;
            }
            if (activeScene?.setFeedbackArt) {
              activeScene.setFeedbackArt(reloadedArt);
            }
            delete root.dataset.fieldFallback;
            feedbackFallbackNotice?.remove();
            feedbackFallbackNotice = null;
          } catch (error) {
            console.warn('Hunt feedback art retry failed:', error);
            if (button) {
              button.disabled = false;
              button.textContent = uiText('HUNT_FEEDBACK_RETRY_BUTTON');
            }
          }
        };

        if (loaded[2]?.status === 'rejected') {
          root.dataset.fieldFallback = "true";
          console.warn('Hunt feedback art unavailable, using fallback shapes:', loaded[2].reason);
          feedbackFallbackNotice = document.createElement('div');
          feedbackFallbackNotice.className = 'cm-hunt-feedback-fallback-notice';
          feedbackFallbackNotice.setAttribute('role', 'status');
          const noticeText = document.createElement('span');
          noticeText.className = 'cm-hunt-feedback-fallback-text';
          noticeText.textContent = uiText('HUNT_FEEDBACK_FALLBACK_NOTICE');
          const retryBtn = document.createElement('button');
          retryBtn.type = 'button';
          retryBtn.className = 'cm-hunt-feedback-retry-button';
          retryBtn.textContent = uiText('HUNT_FEEDBACK_RETRY_BUTTON');
          retryBtn.addEventListener('click', () => { void retryFeedbackArt(retryBtn); });
          feedbackFallbackNotice.append(noticeText, retryBtn);
          host.append(feedbackFallbackNotice);
        } else {
          delete root.dataset.fieldFallback;
        }
        for (const result of loaded) if (result.status === 'rejected' && result !== loaded[2]) {
          console.warn('Hunt art unavailable', result.reason);
        }
        // An exit received during loading must not attach the abandoned field
        // or start its native actor ticker. The serial mount then returns Home.
        if (signal.aborted || app.getScreen() !== CHAMPIONSHIP_SCREENS.HUNT_FIELD) {
          huntLayoutLease.dispose();
          feedbackFallbackNotice?.remove();
          releaseArt();
          return { isPlayable: false, render() {}, dispose() {} };
        }
        // HUNT_WEATHER_20261223: the hour and the weather this hunt began under, in the light, the air and the ear.
        const sky = app.getHuntSky?.() ?? null;
        let threePilot = null, weatherSound = null;
        const mapRequest = huntThreeProductionRequest(location, fieldArt?.getDiagnostics?.().fieldId);
        if (mapRequest && mapRequest.worldSize === fieldArt.getDiagnostics().worldWidthPx) {
          huntLoad('arena', 'start');
          try {
            const {loadHuntThreeMap} = await import('../presentation/vs2/huntThree/loadHuntThreeMap.mjs');
            signal.throwIfAborted();
            threePilot = await own(loadHuntThreeMap({stage,fieldArt,fieldSource,signal,sky,onThunder:strength=>weatherSound?.thunder(strength),
              onFallback:error=>console.warn('HUNT_THREE_FALLBACK',error)}));
          } catch(error) {
            if (!signal.aborted) console.warn('HUNT_THREE_ENTRY_FALLBACK',error);
          }
          huntLoad('arena', threePilot ? 'done' : 'error', { map: threePilot ? 'THREE' : 'FLAT' });
        }
        signal.throwIfAborted();
        huntLoad('scene', 'start');
        const scene = await mountHuntFieldPixiPresentation({
          threePilot,
          onActorFrame,
          stage,
          source: fieldSource,
          fieldArt,
          feedbackArt,
          characterBundle,
          onFallback(message) {
            root.dataset.fieldFallback = "true";
            console.warn(message);
          }
        });
        activeScene = scene;
        huntLoad('ready');
        weatherSound = startHuntWeatherSound({ output: sky?.weather ? settings.audio.output('sfx') : null, weather: sky?.weather ?? null });
        // The mounted scene now owns these bundles and releases them on exit.
        owned.clear();
        return {
          ...scene,
          retryFeedbackArt,
          dispose() {
            huntLayoutLease.dispose();
            weatherSound?.dispose();
            feedbackFallbackNotice?.remove();
            feedbackFallbackNotice = null;
            activeScene = null;
            scene.dispose();
          }
        };
      } catch (error) {
        huntLayoutLease.dispose();
        releaseArt();
        if (signal.aborted) return { isPlayable: false, render() {}, dispose() {} };
        return fieldFallback(host, error);
      } finally { signal.removeEventListener('abort', releaseArt); }
    }
  });
}

// --- VS5 Auto Battle -------------------------------------------------------
// The runtime holds the chosen match and the live session between the three
// screens; the views below are handed only what they draw.
// Battle-plan record (TACTIC_PRACTICE_LOOP_20261116). The result screen states what each partner
// actually did (launched moves, SP, repositioning) when its plan was read. ?tacticRecord=off is the
// A side of the playtest comparison: same battle, no record panel. Session memory only -- the
// last record per partner and plan feeds one comparison line; nothing is written to the save.
const TACTIC_RECORD_VARIANT = new URLSearchParams(globalThis.location?.search ?? '').get('tacticRecord') === 'off' ? 'A' : 'B';
const tacticRecordHistory = new Map();
const tacticPlaytestLog = [];
globalThis.__championshipTacticLog = () => structuredClone(tacticPlaytestLog);
let tacticPanelCache = null;
function tacticRecordPanelFor(runtime, { attemptId, matchTitle, context = null } = {}) {
  // A result view mounted again for the same attempt reuses its panel: the log and the comparison count it once.
  if (attemptId && tacticPanelCache?.attemptId === attemptId) return tacticPanelCache.value;
  const value = buildTacticRecordPanel(runtime, { attemptId, matchTitle, context });
  tacticPanelCache = { attemptId, value };
  return value;
}
function buildTacticRecordPanel(runtime, { attemptId, matchTitle, context = null } = {}) {
  let record = null;
  try { record = runtime?.getTacticRecord?.() ?? null; } catch { record = null; }
  if (!record || !record.local.some(entry => Number.isInteger(entry.tactic))) return null;
  const previous = entry => entry.instanceId ? tacticRecordHistory.get(entry.instanceId) ?? null : null;
  const lines = tacticRecordLines(record, { nameOf: (slot, speciesId) => record.local.find(e => e.slot === slot)?.displayName ?? '',
    moveName: id => (id >= 1 && id <= 30 ? specialSkillName(id) : null) ?? battleMoveName(id) ?? `#${id}`, previous });
  for (const entry of record.local) if (entry.instanceId && Number.isInteger(entry.tactic))
    tacticRecordHistory.set(entry.instanceId, {
      tactic: entry.tactic,
      total: entry.total,
      counts: { ...entry.counts },
      firstSkillAt: entry.firstSkillAt ?? null,
      spEmptyAt: entry.spEmptyAt ?? null,
      spSpent: entry.spSpent ?? 0,
      tpLeft: entry.tpLeft ?? null,
      seconds: record.seconds
    });
  tacticPlaytestLog.push({ at: new Date().toISOString(), attemptId, matchTitle, variant: TACTIC_RECORD_VARIANT, context,
    outcome: record.outcome, seconds: record.seconds, local: record.local, shownLines: TACTIC_RECORD_VARIANT === 'B' ? lines : [] });
  if (tacticPlaytestLog.length > 200) tacticPlaytestLog.shift();
  return { record, panel: TACTIC_RECORD_VARIANT === 'B' && lines.length ? { kicker: tacticRecordText('kicker'), title: tacticRecordText('title'), lines } : null };
}

let battleRuntime = null;
let battlePlaybackSpeed = 1;
let battleAttemptId = null;
/** A room battle's own team under the ids it fights with (a host's three have others there) -> the partners in the save. */
let linkOwnIds = new Map();
/** The name the player gave an owned partner; null for one that goes by its species. */
function givenPartnerName(id) {
  const entry = app?.getRaisingInstances?.().find(e => e.instanceId === id), name = entry?.displayName ? raisingDisplayName(entry) : null;
  return name && name !== speciesNameForId(entry.speciesId) ? name : null;
}
// Active PvP battle metadata & room session (transferred from onlineBattleLobby on battle start,
// reported once on BATTLE_RESULT, and disposed on exit).
let activePvpBattle = null;
function clearActivePvpBattle() {
  activePvpBattle?.session?.dispose?.();
  activePvpBattle = null;
}
// ROOM_WALKOUT_20261224 (Owner: 20 seconds away and the battle is lost, in both online modes).
/** The room behind this attempt; null for every other battle, and for a room left from an earlier one. */
const roomBattle = (attemptId) => (activePvpBattle?.kind === 'ROOM_SYNC' && activePvpBattle.session && activePvpBattle.attemptId === attemptId ? activePvpBattle : null);
/** The room counts the host as team 0. */
const roomTeam = (room, winner) => (winner === null ? null : (winner === 'me') === (room.role !== 'guest') ? 0 : 1);
/** Off the field before its result page: a battle still running is given up; one already decided is reported as it stands. */
function leaveRoomBattle(attemptId) {
  const room = roomBattle(attemptId);
  if (!room) return;
  const winner = room.session.state.verdict ? room.session.state.verdict.winner : room.fought;
  void (winner === undefined ? room.session.giveUp() : room.session.reportOutcome({ winningTeam: roomTeam(room, winner) }))?.catch?.(() => {});
  clearActivePvpBattle();
}
// Owner 2026-11-03: what each partner did in the presented match (damage dealt,
// knockouts), tallied from the dynamic layer's HIT / KO events for the result's
// summary. Presentation record only; the settlement never reads it.
let battleSummaryTally = null;
function startBattleSummaryTally(attemptId) {
  battleSummaryTally = {attemptId, damage: new Map(), knockouts: new Map(), lastHitter: new Map(), names: new Map(), final: null};
}
// A burst form fights under its own name, so the last frame may name a partner nobody chose (2026-12-18 play
// test: 熔岩龍 won and the result's MVP read 太陽龍). The result names each slot as the match first showed it.
function noteBattleSummaryNames(attemptId, combatants) {
  const tally = battleSummaryTally;
  if (!tally || tally.attemptId !== attemptId) return;
  for (const c of combatants ?? []) if (c?.present !== false && c?.displayName && !tally.names.has(c.slot)) tally.names.set(c.slot, c.displayName);
}
function tallyBattleEvent(event) {
  const tally = battleSummaryTally;
  if (!tally || !event) return;
  if (event.type === 'HIT' && Number.isInteger(event.attackerSlot) && event.damage > 0) {
    tally.damage.set(event.attackerSlot, (tally.damage.get(event.attackerSlot) ?? 0) + event.damage);
    tally.lastHitter.set(event.slot, event.attackerSlot);
  } else if (event.type === 'KO' && tally.lastHitter.has(event.slot)) {
    const by = tally.lastHitter.get(event.slot);
    tally.knockouts.set(by, (tally.knockouts.get(by) ?? 0) + 1);
  }
}
function battleSummaryFor(attemptId) {
  const tally = battleSummaryTally;
  if (!tally || tally.attemptId !== attemptId || !tally.final) return null;
  const {combatants, localTeam} = tally.final;
  // The battle rules' own count when the runtime keeps one: two phones in one room then show the same table.
  // The count rebuilt from redraws (tally) stays as the fallback for a runtime without it.
  const record = battleRuntime?.getDamageRecord?.() ?? tally;
  const rows = combatants.filter(c => c?.present !== false && c?.speciesId).map(c => ({slot: c.slot, name: tally.names.get(c.slot) ?? c.displayName ?? '',
    side: c.team === localTeam ? 'player' : 'opponent', team: c.team === localTeam ? 0 : 1, down: Boolean(c.down),
    damage: record.damage.get(c.slot) ?? 0, knockouts: record.knockouts.get(c.slot) ?? 0}));
  return rows.length ? {rows} : null;
}
let battleProgressBefore = null;

// Entry publishes BATTLE_FIELD synchronously, before an async enterMatch
// resolves. Its subscriber must already see the prepared simulation and ID.
// Keep the previous runtime alive until entry accepts; a refusal restores it.
// The partner the ranch card asked the roster to open on (consumed when the roster mounts).
let rosterOpenOn = null;
/** One line as a match starts: the contract rode it (and at better odds), or why the sponsor refused it. */
function showSponsorNotice(escrow, refusal) {
  const text = escrow ? (escrow.oddsBonus ? uiText('SPONSOR_STARTED_BONUS', { bits: escrow.stake }) : uiText('SPONSOR_STARTED', { bits: escrow.stake }))
    : refusal ? uiText(`SPONSOR_REFUSED_${refusal.reason}`, { cap: refusal.cap ?? 0, limit: 3 }) : null;
  if (!text) return;
  let toast = document.querySelector('.cm-stroll-toast');
  if (!toast) { toast = document.createElement('div'); toast.className = 'cm-stroll-toast'; toast.setAttribute('role', 'status'); document.body.append(toast); }
  toast.textContent = text;
  toast.classList.remove('is-shown'); void toast.offsetWidth; toast.classList.add('is-shown');
  clearTimeout(showStrollToast.timer);
  showStrollToast.timer = setTimeout(() => toast.classList.remove('is-shown'), 3600);
}
async function enterPreparedBattle(prepared, attemptId, enter, overclockMode = null, overclockTarget = null) {
  const previous = { runtime: battleRuntime, attemptId: battleAttemptId, progress: battleProgressBefore };
  battleRuntime = prepared;
  battleAttemptId = attemptId;
  battleProgressBefore = { rank: app.getTamerRank(), badges: app.getBattleBadges(),
    shopIds: app.getShopFrame().listings.map(item => item.shopRecordIndex) };
  let accepted = false;
  try {
    // The sponsor reads the odds from both teams' total maximum HP before the stake is taken (Owner 2026-11-10).
    try {
      const local = prepared.localTeamIndex?.() ?? 0, combatants = prepared.startMatch().getFrame?.()?.combatants ?? [];
      const power = (mine) => combatants.filter((c) => c.present !== false && (c.team === local) === mine).reduce((sum, c) => sum + (c.hp?.maximum ?? 0), 0);
      app.setSponsorMatchOdds?.(power(true), power(false));
    } catch { app.setSponsorMatchOdds?.(0, 0); }
    const result = await enter();
    accepted = result.ok && !result.duplicate;
    if (accepted) previous.runtime?.dispose();
    // A sponsor contract that took its stake with this match may strengthen the foe (AWAKENING_OVERDRIVE_20261109).
    const escrow = accepted ? app.getSponsorEscrow?.() : null;
    // 超頻協議 (JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208): the stake is spent only once the match is accepted.
    let overclockBoost = 0;
    if (accepted && overclockMode) {
      const started = app.startOverclock(overclockMode, overclockTarget);
      if (started.ok) overclockBoost = app.getOverclockPercent(overclockMode);
      else showGameToast(journeyText(`reason.${started.reason}`));
    }
    const foeBoost = Math.min(100, (escrow?.attemptId === attemptId ? escrow.foeBoostPercent || 0 : 0) + overclockBoost);
    if (foeBoost > 0) prepared.setFoeBoostPercent?.(foeBoost);
    if (accepted) showSponsorNotice(escrow?.attemptId === attemptId ? escrow : null, app.takeSponsorRefusal?.() ?? null);
    return result;
  } finally {
    if (!accepted) {
      battleRuntime = previous.runtime;
      battleAttemptId = previous.attemptId;
      battleProgressBefore = previous.progress;
      prepared.dispose();
    }
  }
}

/**
 * A tournament round is an ordinary battle whose opponent came from the run's
 * own pool. Draw once, build the match on that team, then open the attempt.
 */
async function enterChampionshipRound(playerInstanceIds) {
  if (!pixiStage || pixiStage.contextLost || !pixiStage.app.ticker.started) {
    return { ok: false, reason: "BATTLE_NOT_READY", message: "遊戲場景尚未就緒，請返回牧場後重試。" };
  }
  const run = app.getChampionshipRun();
  if (!run) return { ok: false, reason: "NO_CHAMPIONSHIP_RUNNING" };
  const party=await app.prepareChampionshipBattle(playerInstanceIds);
  if(!party.ok)return party;
  const {rngPreparation,opponent}=party;
  const prepared = (await loadBattleRuntime())({ schedule: app.getBattleSchedule(), mode: 0, battleType: 0,
    rng: rngPreparation.rng, playerIndividuals:party.individuals,arenaIndex:10 });
  try {
    prepared.chooseChampionshipRound({ category: run.category, teamIndex: opponent.teamIndex,cursor:run.cursor,totalRounds:run.totalRounds });
    prepared.startMatch();
    const attemptId = `battle:${app.getBattleEconomyState().nextSequence}`;
    const result = await enterPreparedBattle(prepared, attemptId,
      () => app.enterChampionshipRound({ attemptId, playerInstanceIds,rngPreparation }));
    return result;
  } catch (error) {
    prepared.dispose();
    console.warn(`CHAMPIONSHIP_ROUND_PREPARE: ${error.message}`);
    return { ok: false, reason: "BATTLE_NOT_READY" };
  }
}

async function mountBattleSelect() {
  const tutorial=app.getInteractiveTutorialBattle();
  if(tutorial){
    if(battleRuntime!==tutorial.runtime)battleRuntime?.dispose();
    battleRuntime=tutorial.runtime;battleAttemptId=null;battleProgressBefore=null;
    return createBattleSelectView({speciesBody,root,matches:battleRuntime.listMatches(),menuCopy:battleMenuLabels(),onEnter:()=>false,
      tutorial:{read:()=>app.getInteractiveTutorialBattle(),checkpoint:()=>app.getInteractiveTutorial().checkpoint,
        blocked:()=>{const t=app.getInteractiveTutorial();return t.pendingSave||t.restoring;},
        subscribe:listener=>app.subscribeRaising(listener),input:(action,value,cp)=>app.interactiveBattleInput(action,value,cp)}});
  }
  battleRuntime?.dispose();
  battleRuntime = (await loadBattleRuntime())({ schedule: app.getBattleSchedule(), mode:1, battleType:0 });
  battleAttemptId = null;
  battleProgressBefore = null;
  const { shopGoodsPresentation } = await import('../presentation/shopGoodsUiArt.js');
  const view = createBattleSelectView({speciesBody,
    root,
    // Cyber Gachapon bounty beacons, display-ready (Owner 2026-11-02).
    sponsorContracts:{read:()=>app.getSponsorContracts?.()??null,arm:(id,stake)=>app.armSponsorContract?.(id,stake),
      icon:faction=>taxonomyGlyph(`faction.${faction}`,18)},
    gachaBeacons:{
      read:()=>(app.getGachaTacticalSlots?.('BOUNTY')??[]).map(slot=>({...slot,art:slot.art??shopGoodsPresentation(slot.shopRecordIndex)?.src??null,
        effectText:gachaChipEffectLines(slot).map(line=>uiText(line.text,line.params)).join('・')})),
      arm:id=>app.gachaUseItem(id),
      disarm:id=>app.gachaDisarmItem(id)
    },
    matches: battleRuntime.listMatches(),
    arenaChoices:battleRuntime.listSelectableArenas(),
    // Owner 2026-11-03: each roster row shows the partner's Database thumbnail and its three-axis badges.
    // Owner 2026-11-12: the row's portrait is the partner's own body (vs5Screens memberFace), not the Database art.
    describeMember:entry=>{
      // Owner 2026-11-09: the Sync Level rides in the stage slot.
      const sync=entry?.instanceId?app.getSyncLevel?.(entry.instanceId):null;
      // Owner 2026-11-16: the partner's mood face and tier, since mood now moves battle a little.
      const mood=entry?.instanceId?app.getPartnerMoodBadge?.(entry.instanceId)??null:null;
      return {speciesId:entry?.speciesId??null,stage:sync?`★${sync.star} ${sync.next>0?syncText('level',{level:sync.level}):syncText('level.max')}`:null,mood,
        styleChip:battleStyleChip(entry?.battleStyle),
        badges:entry?.speciesId?taxonomyBadgeRow(speciesTaxonomyForId(entry.speciesId)):null};},
    getPracticeSelection:async()=>({candidates:await app.getBattlePartyCandidates(null)}),

    getPasswordSelection:async()=>({maxLength:PRODUCT_BATTLE_CODE_MAX_LENGTH,candidates:await app.getPasswordTeamCandidates(),
      createPassword:instanceIds=>app.createTeamPassword(instanceIds)}),
    getLinkSelection:async()=>({
      maxLength:PRODUCT_BATTLE_CODE_MAX_LENGTH,
      candidates:await app.getBattlePartyCandidates(null),
      createInvite:(instanceIds,options)=>app.createLinkBattleInvite(instanceIds,options),
      prepareGuest:(inviteCode,instanceIds)=>app.prepareLinkBattle({role:'GUEST',inviteCode,instanceIds}),
      prepareHost:(inviteCode,replyCode)=>app.prepareLinkBattle({role:'HOST',inviteCode,replyCode})
    }),
    getPartySelection:async(recordIndex,mode)=>mode==='FREE_BATTLE'
      ?{candidates:await app.getBattlePartyCandidates(null),limit:app.getFreeBattleMatches().find(m=>m.id===recordIndex)?.slots??3}
      :{candidates:await app.getBattlePartyCandidates(recordIndex),limit:await app.getBattlePartyLimit(recordIndex)},
    getModeMatches:async mode=>mode==='TITLE_MATCH'?(offerModeCards('TITLE_MATCH'),battleRuntime.listMatches()):app.openFreeBattle().map(match=>({
      ...match,recordIndex:match.id,crestSpecies:Number.isSafeInteger(match.speciesIndices?.[0])?match.speciesIndices[0]:null,
      title:uiText('{kind} — {species}',{kind:uiText(match.kind==='SINGLE'?'單隻對戰':'三隻對戰'),species:formatList(match.speciesIndices.map(index=>speciesName(index)))})})),
    menuCopy: {
      ...battleMenuLabels(),
      pillars: {
        heading: cyberDungeonText('pillar.heading'),
        autoTitle: cyberDungeonText('pillar.auto.title'),
        autoSub: cyberDungeonText('pillar.auto.sub'),
        arenaTitle: cyberDungeonText('pillar.arena.title'),
        arenaSub: cyberDungeonText('pillar.arena.sub'),
        // CORE_LOOP_ENTRIES_20261130: the dungeon pillar goes with the dungeon tab.
        ...(retiredJourneyTabs(globalThis.location?.search ?? '').includes('DUNGEON') ? {} : {
          dungeonTitle: cyberDungeonText('pillar.dungeon.title'),
          dungeonSub: cyberDungeonText('pillar.dungeon.sub')
        })
      }
    },
    onlineLobby: onlineLobbies(),
    prefill: (() => { const spar = pendingSpar; pendingSpar = null; return spar; })(),
    onOpenChampionship() { if (!refusedByGoal('CHAMPIONSHIP')) app.openChampionship(); },
    // The pillar is the arena's own door; a Journey stage enters the arena directly and is never held here.
    onOpenDataArena: (button, options) => (refusedByGoal('ARENA') ? undefined : enterDataArena(button, options)),
    getModeLock: (id) => battleModeLock(id),
    markModeLock: (node, id) => markFirstStepLock(node, battleModeLock(id), { size: 22 }),
    onOpenJourney: (prefill = null) => void openJourney(prefill),
    onOpenWorldMap: worldMapEntryEnabled() ? () => void enterWorldMap() : null,
    onGoHunt: () => { if (app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME) app.leaveScreen(); expeditionSource?.intents.openGate(); },
    async onEnter(recordIndex,playerInstanceIds,mode,selectedArena=null) {
      // Battle simulation uses this existing Application's ticker. Do not
      // charge for a session that cannot start advancing on the shared stage.
      if (!pixiStage || pixiStage.contextLost || !pixiStage.app.ticker.started) {
        return { ok: false, reason: "BATTLE_NOT_READY", message: "遊戲場景尚未就緒，請返回牧場後重試。" };
      }
      if(mode==='FREE_BATTLE'){
        const party=await app.prepareFreeBattle(recordIndex,playerInstanceIds,selectedArena);if(!party.ok)return party;
        const prepared=(await loadBattleRuntime())({mode:2,battleType:0,playerIndividuals:await battleQaParty(party.individuals),rng:party.rngPreparation.rng,
          personalityPolicy:FREE_PRACTICE_PERSONALITY_POLICY,arenaHazards:await loadArenaHazards()});
        try{
          prepared.chooseFreeBattle({presetIndices:party.match.presetIndices,arenaIndex:party.arenaIndex});prepared.startMatch();exposeArenaHazardsQa(prepared);
          const attemptId=`battle:${app.getBattleEconomyState().nextSequence}`;
          return await enterPreparedBattle(prepared,attemptId,()=>app.enterFreeBattle({attemptId,playerInstanceIds,rngPreparation:party.rngPreparation}));
        }catch(error){prepared.dispose();console.warn(`FREE_BATTLE_PREPARE: ${error.message}`);return {ok:false,reason:'BATTLE_NOT_READY'};}
      }
      if(mode==='PRACTICE_BATTLE'){
        const party=await app.preparePracticeBattle(playerInstanceIds,selectedArena);if(!party.ok)return party;
        const prepared=(await loadBattleRuntime())({mode:5,battleType:0,playerIndividuals:await battleQaParty(party.parties[0]),
          opponentIndividuals:await battleQaParty(party.parties[1],BATTLE_QA_FOE,"b"),rng:party.rngPreparation.rng,
          personalityPolicy:FREE_PRACTICE_PERSONALITY_POLICY,arenaHazards:await loadArenaHazards()});
        try{
          prepared.choosePracticeBattle({arenaIndex:party.arenaIndex});prepared.startMatch();exposeArenaHazardsQa(prepared);
          const attemptId=`battle:${app.getBattleEconomyState().nextSequence}`;
          return await enterPreparedBattle(prepared,attemptId,()=>app.enterPracticeBattle({attemptId,playerInstanceIds:playerInstanceIds.flat(),rngPreparation:party.rngPreparation}));
        }catch(error){prepared.dispose();console.warn(`PRACTICE_BATTLE_PREPARE: ${error.message}`);return {ok:false,reason:'BATTLE_NOT_READY'};}
      }
      if(mode==='PASSWORD_BATTLE'){
        const party=await app.preparePasswordBattle(playerInstanceIds);if(!party.ok)return party;
        const prepared=(await loadBattleRuntime())({mode:4,battleType:0,playerIndividuals:party.parties[0],opponentIndividuals:party.parties[1],rng:party.rngPreparation.rng,
          personalityPolicy:FREE_PRACTICE_PERSONALITY_POLICY});
        try{
          prepared.choosePasswordBattle({arenaIndex:party.arenaIndex});prepared.startMatch();
          const attemptId=`battle:${app.getBattleEconomyState().nextSequence}`;
          return await enterPreparedBattle(prepared,attemptId,()=>app.enterPasswordBattle({attemptId,passwords:party.passwords,rngPreparation:party.rngPreparation}));
        }catch(error){prepared.dispose();console.warn(`PASSWORD_BATTLE_PREPARE: ${error.message}`);return {ok:false,reason:'BATTLE_NOT_READY'};}
      }
      if(mode==='LINK_BATTLE'){
        const party=playerInstanceIds;if(!party?.ok)return party??{ok:false,reason:'LINK_BATTLE_NOT_READY'};
        const looks=new Map(party.parties.flat().filter(entry=>entry.look).map(entry=>[entry.instanceId,entry.look]));
        // A host's own three come back from the code under other ids: their names and badges are found by their own.
        linkOwnIds=new Map(party.parties[party.localTeamIndex].map((entry,index)=>[entry.instanceId,party.localInstanceIds?.[index]??entry.instanceId]));
        const prepared=(await loadBattleRuntime())({mode:3,battleType:0,playerIndividuals:party.parties[0],opponentIndividuals:party.parties[1],
          localTeamIndex:party.localTeamIndex,rng:party.rngPreparation.rng,
          getPartnerName:id=>givenPartnerName(linkOwnIds.get(id)??null),getBloodline:id=>app.getPartnerBloodline?.(linkOwnIds.get(id)??null)??null,
          // RIVAL_LOOK_20261224: UR, S and 5 stars come with the code, so both players see them on both teams.
          getStar:id=>looks.has(id)?looks.get(id).star:app.getPartnerStar?.(id),getGrade:id=>looks.has(id)?lookAura(looks.get(id)):app.getPartnerAura?.(id)??null});
        try{
          prepared.chooseLinkBattle({arenaIndex:party.arenaIndex});prepared.startMatch();
          const attemptId=`battle:${app.getBattleEconomyState().nextSequence}`;
          const room=activePvpBattle?.kind==='ROOM_SYNC'&&activePvpBattle.attemptId===undefined?activePvpBattle:null;
          if(room)room.attemptId=attemptId;
          return await enterPreparedBattle(prepared,attemptId,()=>app.enterLinkBattle({attemptId,linkKey:party.linkKey,rngPreparation:party.rngPreparation}));
        }catch(error){prepared.dispose();console.warn(`LINK_BATTLE_PREPARE: ${error.message}`);return {ok:false,reason:'BATTLE_NOT_READY'};}
      }
      // Title matches read Sync Level under the tamer-rank cap (Owner 2026-11-09).
      const party=await app.prepareBattleParty(recordIndex,playerInstanceIds,{sync:{capped:true}});
      if(!party.ok)return party;
      const rngPreparation=app.prepareBattleRng();
      // BATTLE_PERSONALITY_20261201 (Owner 2026-12-01: 「這些要影響一般對戰」): title matches run the original personality
      // wiring too (target selector and temper by personality, the AI profile by plan or personality), like Free/Practice.
      const prepared = (await loadBattleRuntime())({ schedule: app.getBattleSchedule(), mode:1, battleType:0,playerIndividuals:party.individuals,rng:rngPreparation.rng,
        personalityPolicy:FREE_PRACTICE_PERSONALITY_POLICY });
      try {
        prepared.chooseMatch(recordIndex);
        // Build before charging. startMatch creates the session but never ticks
        // it; a renderer subscribes only after registration succeeds.
        prepared.startMatch();
        const context = prepared.getEconomyContext();
        const attemptId = `battle:${app.getBattleEconomyState().nextSequence}`;
        const result = await enterPreparedBattle(prepared, attemptId,
          () => app.enterMatch({ ...context, attemptId,playerInstanceIds,rngPreparation }));
        return { ...result, wallet: app.getShopFrame().bits, entryFee: context.entryFee };
      } catch (error) {
        prepared.dispose();
        if (error.message === "BATTLE_RUNTIME_MATCH_IS_NOT_OPEN") {
          return { ok: false, reason: "MATCH_NOT_AVAILABLE", message: "目前日期或參賽資格已改變，請重新選擇賽事。" };
        }
        console.warn(`CHAMPIONSHIP_BATTLE_PREPARE: ${error.message}`);
        return { ok: false, reason: "BATTLE_NOT_READY" };
      }
    },
    onExit() { app.leaveScreen(); },
    mountCube: mountBattleSelectThreePresentation
  });
  // "Press on" from a tower result comes back here and opens the next floor at once.
  if (pendingJourney) { const prefill = pendingJourney; pendingJourney = null; queueMicrotask(() => void openJourney(prefill)); }
  return view;
}

// RANK_UP_CEREMONY_20261216 (Owner 2026-12-16 「好，補上」): the one tamer rank rises by level as well as by titles,
// so it can rise anywhere tamer EXP is paid. One ceremony presents it: the battle result plays it on its 升階
// page, the Journey when a pour opens the rank, and every other rise (a lost match, a hunt, a fusion, care) is
// presented on the next calm screen. The app only says which rise has not been shown; nothing here changes it.
const RANK_UP_CALM_SCREENS = new Set([CHAMPIONSHIP_SCREENS.RAISING_HOME, CHAMPIONSHIP_SCREENS.BATTLE_SELECT, CHAMPIONSHIP_SCREENS.GATE_SELECT,
  CHAMPIONSHIP_SCREENS.TAMER_INFO, CHAMPIONSHIP_SCREENS.SHOP, CHAMPIONSHIP_SCREENS.PARTNER_LIST, CHAMPIONSHIP_SCREENS.MEDALS,
  CHAMPIONSHIP_SCREENS.DATABASE, CHAMPIONSHIP_SCREENS.SCHEDULE]);
let rankUpRun = null, rankUpStage = null, rankUpTimer = 0, unsubscribeRankUp = null;
/** What the rungs from `before` (exclusive) to `after` open, as one short chip; empty when they open nothing countable. */
function rankUpChip(before, after) {
  let gates = 0, goods = 0;
  for (let rank = before + 1; rank <= after; rank++) {
    const opened = RANK_UNLOCKS[rank];
    if (!opened) continue;
    gates += opened.gates.length;
    goods += opened.shop.cages.length + opened.shop.tools + opened.shop.plugins;
  }
  return [gates ? uiText('狩獵場 +{count}', { count: gates }) : '', goods ? uiText('商品 +{count}', { count: goods }) : ''].filter(Boolean).join('・');
}
/** Play the rank-up ceremony for the rise not yet shown, over `host` or over the whole page. Null when there is none. */
function presentRankUp({ host = null } = {}) {
  const pending = app?.getPendingRankUp?.() ?? null;
  if (!pending || rankUpRun) return null;
  app.markRankShown();
  const name = tamerRankName(pending.after) ?? '';
  if (!name) return null;
  const stage = host ? null : document.createElement('div');
  if (stage) { stage.className = 'cm-fixed-stage'; document.body.append(stage); rankUpStage = stage; }
  // onDone may run before playCeremony returns (a scene that cannot be built), so the run is kept only while it lives.
  let over = false;
  const run = playCeremony({ host: host ?? stage, kind: 'rank-up', cue: 'rankup', label: uiText('馴獸師升階：{rank}', { rank: name }),
    build: (ceremonyStage, env) => buildRankUp(ceremonyStage, env, { kicker: uiText('馴獸師升階'), title: name,
      chip: rankUpChip(pending.before, pending.after), hint: uiText('輕觸繼續'),
      rank: pending.after, from: pending.before, rungs: RANK_UNLOCKS.length, level: pending.level }),
    onDone: () => { over = true; rankUpRun = null; if (stage) { stage.remove(); if (rankUpStage === stage) rankUpStage = null; } } });
  rankUpRun = over ? null : run;
  return run;
}
/** Leaving for the title: nothing of the ceremony stays behind. */
function clearRankUp() {
  unsubscribeRankUp?.(); unsubscribeRankUp = null;
  clearTimeout(rankUpTimer); rankUpTimer = 0;
  rankUpRun?.dispose(); rankUpRun = null;
  rankUpStage?.remove(); rankUpStage = null;
}
/** Ask for the ceremony on a calm screen. It waits a beat so a ceremony the same action starts (a star, an evolution) goes first. */
function offerRankUp(delay = 450) {
  if (rankUpTimer || !app?.getPendingRankUp?.()) return;
  rankUpTimer = setTimeout(() => {
    rankUpTimer = 0;
    if (!app?.getPendingRankUp?.()) return;
    // Mid-battle, mid-hunt, on a result or in a story scene: the next screen asks again.
    if (!RANK_UP_CALM_SCREENS.has(app.getScreen())) return;
    // A layer over a calm screen (the Data Arena and its result, a story chapter, the world map, a dungeon, the hunt
    // gate and its "caught 0" card, a ranch evolution or day change, another ceremony) keeps the screen calm
    // underneath, so ask again until it is gone.
    if (rankUpWaits()) { offerRankUp(1500); return; }
    presentRankUp();
  }, delay);
}
function rankUpWaits() {
  return Boolean(vnRun || storyRun || dataArenaSession || worldMapSession || cyberDungeonRun || huntGate || gateOutcome
    || app?.hasRaisingPresentation?.() || document.querySelector('.cm-ceremony, .cm-morph, .cm-briefing, .cm-playbook'));
}
/** A whole-page ceremony belongs to the calm screen it began on: a move to any other screen ends it. */
function endRankUpOffCalm() {
  if (!rankUpStage || RANK_UP_CALM_SCREENS.has(app.getScreen())) return;
  rankUpRun?.dispose(); rankUpRun = null;
  rankUpStage?.remove(); rankUpStage = null;
}

/** The Journey overlay over the battle menu (Owner 2026-11-10). */
async function openJourney(prefill = null) {
  if (journeyView || app.getScreen() !== CHAMPIONSHIP_SCREENS.BATTLE_SELECT) return;
  journeyView = 'OPENING';
  try {
    await loadStylesheet(new URL('./ui/journey.css', import.meta.url).href);
    const { createJourneyScreen } = await import('./journeyScreen.js');
    if (app.getScreen() !== CHAMPIONSHIP_SCREENS.BATTLE_SELECT) { journeyView = null; return; }
    const describe = (entry) => {
      const index = juicySpeciesIndex(entry?.speciesId);
      const mood = entry?.instanceId ? app.getPartnerMoodBadge?.(entry.instanceId) ?? null : null;
      const speciesLabel = index === null ? '' : speciesName(index);
      return { name: entry?.displayName ? raisingDisplayName(entry) : speciesLabel, speciesLabel, portrait: index === null ? null : { species: index },
        styleChip: battleStyleChip(entry?.battleStyle), mood };
    };
    root.inert = true;
    journeyView = createJourneyScreen({
      parent: document.body, prefill,
      frame: () => app.getJourneyFrame(), floor: (n) => app.getTowerFloor(n),
      candidates: () => app.getBattlePartyCandidates(null), describe,
      speciesPortrait: (index) => Number.isSafeInteger(index) ? { species: index } : null,
      syncOf: (id) => app.getSyncLevel(id),
      claimPatrol: () => app.claimPatrol(), quickPatrol: () => app.quickPatrol(),
      // ROADMAP_R1_20261118: the crystals feed the tamer, not a partner.
      tamer: () => app.getTamerTalentFrame?.() ?? null,
      feedTamer: (amount) => app.feedTamerCrystals(amount),
      // RANK_UP_CEREMONY_20261216: a pour that opens a rank plays the same ceremony every other rise plays.
      announceRank: () => { presentRankUp(); },
      challenge: (floor, ids, overclock) => startTowerFloor(floor, ids, overclock),
      campaign: () => app.getCampaignFrame(),
      sweep: (zone, stage) => app.sweepCampaignStage(zone, stage),
      challengeZone: (zone, stage, overclock, tier) => startZoneStage(zone, stage, overclock, tier),
      speciesName: (speciesId) => speciesName(Number(String(speciesId).slice(8))),
      // JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B: the Lv.50 結晶工坊 and the 超頻協議 keys.
      workshop: {
        frame: () => app.getWorkshopFrame?.() ?? null,
        buy: (offerId, choice) => { const bought = app.buyWorkshopOffer(offerId, choice); if (bought.ok) autosave?.request('crystal-workshop'); return bought; },
        overclock: (mode, target) => app.getOverclockFrame?.(mode, target) ?? null
      },
      // JOURNEY_MAIN_LINE_20261208: the story rides on the zone maps; a chapter plays on the ranch and comes back.
      openStory: (request) => openStoryFromJourney(request),
      // GOAL_CHAIN_20261211: what a new player's goal still holds (the story keys, the talent web).
      featureLock: (feature) => heldFeature(feature),
      onTalentsOpen: () => offerModeCards('TALENTS'),
      story: () => ({ vnStates: storyVnStates(), chapter1Seen: storyChapterOneSeen() }),
      // JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208: the tamer hub opens the talent web and switches the builds.
      learnTalent: (id) => app.learnTamerTalent(id),
      respecTalents: () => app.respecTamerTalents(),
      switchPreset: (slot) => app.switchTamerTalentPreset(slot),
      // WAVE_RUN_20261118: the challenge's waves start here and come back here.
      wave: {
        frame: () => app.getWaveRun(),
        start: (ids) => { closeJourney(); return runWaveRun({ mode: 'CHALLENGE', encounterId: 'challenge', partyIds: ids }); },
        leave: () => { const done = app.finishWaveRun('LEAVE'); if (done?.ok) autosave?.request('wave-run'); return done; },
        best: () => app.getWaveRunBest?.() ?? 0,
        lastSyncGains: () => app.getLastSyncGains?.() ?? null,
        text: waveRunText, artBase: WAVE_RUN_ART_BASE
      },
      practice: {
        frame: () => app.getTacticPractice(),
        start: (id) => app.startTacticPractice(id),
        end: () => app.endTacticPractice(),

        tendencyOf: (id) => app.getPartnerTrainingTendency?.(id) ?? null,
        tpOf: (id) => app.getTacticPracticeTp(id),

        challenge: () => startSparBout(),
        text: tacticRecordText,
        foeKey: tacticPracticeFoeKey,
        variant: TACTIC_RECORD_VARIANT,
        downloadLog: new URLSearchParams(location.search).get('playtest') === '1' ? downloadTacticPlaytestLog : null
      },
      dungeon: {
        frame: () => cyberDungeonRun,
        start: (sectorId, partyIds) => {
          const seed = (Date.now() ^ ((partyIds?.length ?? 1) * 2654435761)) >>> 0;
          cyberDungeonRun = createCyberDungeonRun({ sectorId, party: partyIds, seed, runId: `dg-${Date.now()}` });
          return cyberDungeonRun;
        },
        fight: () => startDungeonCombat(),
        pickChip: (chipId) => {
          cyberDungeonRun = pickDungeonChip(cyberDungeonRun, chipId);
          return cyberDungeonRun;
        },
        chooseDoor: (doorIndex) => {
          cyberDungeonRun = chooseDungeonDoor(cyberDungeonRun, doorIndex);
          return cyberDungeonRun;
        },
        resolveEvent: (optionId) => {
          const prev = cyberDungeonRun;
          const res = resolveDungeonEvent(prev, optionId);
          cyberDungeonRun = res.run;
          if (res.reward?.kind === 'ALTAR' && res.reward.blessing) {
            app.grantCyberDungeonRewards({ altarBlessing: res.reward.blessing, leadInstanceId: prev?.party?.[0] ?? null });
            autosave?.request('cyber-dungeon');
          } else if (res.reward?.kind === 'SIGNAL_SUPPLY' || res.reward?.kind === 'SIGNAL_HUNT') {
            app.grantCyberDungeonRewards({ crystals: res.reward.crystals, bits: res.reward.bits });
            autosave?.request('cyber-dungeon');
          }
          return res;
        },
        abandon: () => {
          if (!cyberDungeonRun) return;
          cyberDungeonRun = { ...cyberDungeonRun, status: 'DEFEATED' };
        },
        reset: () => {
          cyberDungeonRun = null;
          activeDungeonBattle = null;
        }
      },
      onClose: closeJourney,
      onGoHunt: () => {
        closeJourney();
        if (app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME) app.leaveScreen();
        expeditionSource?.intents.openGate();
      },
      onGoRoster: () => {
        closeJourney();
        if (app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME) app.leaveScreen();
        app.openPartnerList?.();
      }
    });
    offerModeCards('JOURNEY');
    if (app) recordSessionScreenMounted(app.getScreen());
  } catch (error) { console.warn('Journey unavailable', error); closeJourney(); }
}
function closeJourney() {
  if (journeyView && journeyView !== 'OPENING') journeyView.dispose();
  journeyView = null; root.inert = false;
  if (app) recordSessionScreenMounted(app.getScreen());
}
/**
 * The story plays on the ranch: leave the battle menu, then play once the ranch stage is up. From a zone map
 * (JOURNEY_MAIN_LINE_20261208) a chapter plays at once, or the rift chart opens, and the Journey comes back to
 * the same zone when the chapter ends, is refused or the chart is closed.
 */
function openStoryFromJourney({ chapterId = null, zone = null, map = false } = {}) {
  // One main line (Owner 2026-12-19): a chapter on the route needs no goal of its own; only the chart still does.
  if ((map || !chapterId) && refusedByGoal('STORY')) return;
  // FIRST_EGG_20261222: a chapter needs a partner on stage. The Journey stays open and says so itself.
  if (chapterId && !map && chapterId !== 'vn3-hub' && !mainLineActor()) return { ok: false, reason: 'EGG_ONLY' };
  closeJourney();
  app.leaveScreen();
  let tries = 0;
  const attempt = () => {
    // Wait for the ranch to finish mounting before the chart loads its own art, so
    // the two loads do not peak together on iOS (2026-11-16); after ~4 s open anyway.
    const ranchReady = mountedScreen === CHAMPIONSHIP_SCREENS.RAISING_HOME && view?.isPlayable !== false;
    if (app.getScreen() === CHAMPIONSHIP_SCREENS.RAISING_HOME && view?.storyStage && (ranchReady || tries >= 26)) {
      void playFromJourney({ chapterId, zone, map });
      return;
    }
    if (++tries < 60) setTimeout(attempt, 150);
    else returnToJourney(zone);
  };
  setTimeout(attempt, 150);
}
async function playFromJourney({ chapterId, zone, map }) {
  const back = () => returnToJourney(zone);
  if (map || !chapterId) {
    const opened = await openStoryMap({ chapterId: chapterId ?? STORY_FIRST_CHAPTER_ID, source: 'journey', onClosed: back });
    if (!opened) back();
    return;
  }
  let result = null;
  try {
    result = chapterId === 'vn3-hub' ? await openUnionHub({ source: 'journey' }) : STORY_VN_CHAPTERS[chapterId] ? await playVnChapter(chapterId, { source: 'journey' }) : await playStoryChapter(chapterId, { source: 'journey' });
  } catch (error) { console.warn('Journey chapter unavailable', error); }
  if (!result || (result.outcome === 'refused' && result.reason !== 'NO_PARTNER') || result.outcome === 'busy') requestArcadeFx(document.body, 'denied', storyRiftMapText('MAP_REFUSED', getLocale()));
  back();
}
// FIRST_STEPS_20261211 / STORY_TIMELINE_20261223: the goal line's frame & key.
// Onboarding goals run in chronological story order (Chapter 1 -> 1-1 -> ... -> 1-6 -> Chapter 2 -> Zone 2 -> Title).
// Once all onboarding goals are claimed, a lightweight main-line compass continues guiding Zones 3-6 & Chapters 3-19.
const JOURNEY_GOAL_ZONE = Object.freeze({ FIRST_BATTLE: 1, JOURNEY_1_3: 1, ZONE_ONE: 1, ZONE_TWO: 2 });
function ranchGoalFrame() {
  // Chapter 1 may be known only from this device's flag (a second new game): the claim below reads the same fact.
  const goal = app.getFirstSteps?.({ chapter1Seen: storyChapterOneSeen() }) ?? null;
  if (goal) return goal;
  if (!app.isFirstStepsCompleted?.()) return null;
  const next = mainLineNow().next;
  if (!next) return null;
  if (next.kind === 'chapter') {
    const words = mainLineChapterText(next, getLocale());
    return Object.freeze({
      id: 'MAIN_LINE', go: 'STORY_CHAPTER', zone: next.zone,
      chapterId: next.play.vnChapterId ?? next.play.chapterId, chapterNumber: next.number,
      label: uiText('FIRST_STEPS_MAIN_CHAPTER', { n: next.number, title: words.title }),
      count: 0, target: 1, met: false, bits: 0, unlocks: Object.freeze([])
    });
  }
  return Object.freeze({
    id: 'MAIN_LINE', go: 'JOURNEY', zone: next.zone, stage: next.stage,
    label: uiText('FIRST_STEPS_MAIN_STAGE', { stage: next.id }),
    count: 0, target: 1, met: false, bits: 0, unlocks: Object.freeze([])
  });
}
function openFirstStep(goal) {
  if (app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME || app.hasRaisingPresentation()) return;
  if (goal?.go === 'JOURNEY') {
    const requestedZone = goal.zone ?? JOURNEY_GOAL_ZONE[goal.id] ?? null;
    const line = mainLineNow();
    // If an unread chapter blocks this zone (e.g. Chapter 1 before 1-1, or Chapter 2 before Zone 2),
    // open Journey on that chapter's zone so the top "read next chapter" banner is immediately visible.
    const nextChapter = line.next?.kind === 'chapter' ? line.next : null;
    const zone = nextChapter && requestedZone && nextChapter.zone <= requestedZone ? nextChapter.zone : requestedZone;
    const coachChallenge = goal.id === 'FIRST_BATTLE' && mainLineStep(line, '1-1')?.open === true;
    pendingJourney = Object.freeze({ tab: 'ZONES', ...(zone ? { zone } : {}), ...(coachChallenge ? { coach: 'challenge' } : {}) });
    app.openBattle();
  }
  else if (goal?.go === 'TOWER') {
    pendingJourney = Object.freeze({ tab: 'TOWER' });
    app.openBattle();
  }
  else if (goal?.go === 'HUNT') expeditionSource?.intents.openGate();
  else if (goal?.go === 'STORY') {
    const focusChapter = goal.id === 'STORY_TWO' ? 'vn1-c1' : STORY_FIRST_CHAPTER_ID;
    void openStoryMap({ source: 'goal', chapterId: focusChapter });
  }
  else if (goal?.go === 'STORY_CHAPTER') {
    void openStoryMap({ source: 'goal', chapterId: goal.chapterId ?? STORY_FIRST_CHAPTER_ID });
  }
  else if (goal?.go === 'TITLE') app.openBattle();
  else if (goal?.go === 'FUSE') app.openPartnerList?.();
  else if (goal?.go === 'TRAIN') requestArcadeFx(document.body, 'notice', uiText('FIRST_STEPS_TRAIN_HOW'));
}
// GOAL_CHAIN_20261211: what a new player's goal still holds. The application decides (`getFirstStepLock`);
// here a held mode answers a press with its goal, and a claimed goal plays its reward and its unlock card.
const heldFeature = (feature) => app.getFirstStepLock?.(feature) ?? null;
/** True, after saying why, when `feature` is still held: the caller stops there. */
function refusedByGoal(feature, target = null) {
  const lock = heldFeature(feature);
  if (lock) refuseFirstStepLock(target ?? document.body, lock);
  return lock !== null;
}
// MODE_CARDS_20261212: a new player's first visit to a mode opens its three picture cards over the mode.
// The goal slice keeps the visit, so a set opens once; Help replays any set, in any game.
// FIRST_HINTS_20261212: the first time something a new player has not met happens (droppings, a sick or hurt
// partner, the night, food about to spoil, a bait or a sleep shot on a hunt, a talent point), its key is lit and
// one line says what to do. The game decides what is owed (app.getFirstHint); this only finds the key on the page.
const FIRST_HINT_POLL_MS = 1000;
let firstHintScreen = null;
// A tool that is already in hand is not lit (pressing its key again would put it down): the hint waits.
const FIRST_HINT_FREE_KEY = ':not([aria-pressed="true"])';
function firstHintTargets(light) {
  if (!light) return [];
  if (light.tool) return [`.cm-toolbar__cell[data-tool-id="${light.tool}"]${FIRST_HINT_FREE_KEY}`];
  if (light.huntTool) return [`.cm-hunt-tools button[data-tool="${light.huntTool}"]${FIRST_HINT_FREE_KEY}`];
  return [`.cm-toolbar__cell[data-menu-id="${light.menu}"]`, `.cm-toolbar [data-entry-id="${light.entry}"]`];
}
function offerFirstHint() {
  const shown = liveFirstHint();
  // A hint belongs to the screen it was shown on.
  if (shown && firstHintScreen !== app?.getScreen?.()) shown.end('left');
  if (liveFirstHint() || liveModeCards() || document.querySelector('.cm-goal-unlock')) return false;
  if (liveUnlockBriefing() || liveRookiePlaybook()) return false;
  const hint = app?.getFirstHint?.() ?? null;
  if (!hint) return false;
  const live = showFirstHint({ id: hint.id, text: uiText(hint.text), targets: firstHintTargets(hint.light), anchor: '.cm-toolbar',
    avoid: ['.cm-toolbar__quick-toggle', '.cm-toolbar__quick', '.int-rh2-glance'],
    // A partner's card opens right where the bubble lands: the hint waits for it to close.
    hold: ['.int-rh2-root[data-selection="selected"]'], dismiss: uiText('FIRST_HINT_DISMISS') });
  if (!live) return false;
  firstHintScreen = app.getScreen();
  if (app.markFirstHintShown(hint.id)) autosave.request();
  return true;
}
function offerModeCards(id) {
  if (!app?.getModeCardsDue?.(id) || !showModeCards({ id })) return false;
  if (app.markModeCardsShown(id)) autosave.request();
  return true;
}
const BATTLE_MODE_FEATURE = Object.freeze({ CHAMPIONSHIP: 'CHAMPIONSHIP', WORLD_MAP: 'WORLD_MAP', ARENA: 'ARENA' });
const battleModeLock = (id) => (BATTLE_MODE_FEATURE[id] ? heldFeature(BATTLE_MODE_FEATURE[id]) : null);
const TOOLBAR_ENTRY_FEATURE = Object.freeze({ shop: 'SHOP', schedule: 'SCHEDULE', cageEdit: 'CAGE_LAYOUT', story: 'STORY' });
// The key each mode is reached by from the ranch: where its icon lands when it opens.
const FEATURE_TOOLBAR_ENTRY = Object.freeze({ SHOP: 'shop', GACHA: 'shop', CAGE_LAYOUT: 'cageEdit', LAND: 'cageEdit', STORY: 'story', ARENA: 'battle',
  TALENTS: 'tamer', SKILL_CARDS: 'battle', HUNT_MAP_2: 'hunt', WORLD_MAP: 'battle', CHAMPIONSHIP: 'battle', SCHEDULE: 'schedule' });
/** A mode that is reached from the battle menu: the same doors its own keys use, so every refusal still speaks. */
function enterBattleMode(mode) {
  if (app?.getScreen() !== CHAMPIONSHIP_SCREENS.BATTLE_SELECT) return;
  if (mode === 'ARENA') { if (!refusedByGoal('ARENA')) void enterDataArena(document.getElementById('cm-data-arena')); }
  else if (mode === 'WORLD_MAP') { if (worldMapEntryEnabled()) void enterWorldMap(); }
}
function openBriefingDestination(briefId) {
  if (!app || (app.getScreen() === CHAMPIONSHIP_SCREENS.RAISING_HOME && app.hasRaisingPresentation())) return;
  while (app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME) {
    const before = app.getScreen();
    app.leaveScreen();
    if (app.getScreen() === before) return;
  }
  if (briefId === 'SYNC_TOWER') { pendingJourney = Object.freeze({ tab: 'TOWER' }); app.openBattle(); }
  else if (briefId === 'FUSION') runToolbarMenuEntry({ id: 'partner', screen: CHAMPIONSHIP_SCREENS.PARTNER_LIST });
  else if (briefId === 'SHOP' || briefId === 'GACHA') {
    // The gachapon is the Shop's own machine tab.
    mountCurrentScreen.pendingShopCategory = briefId === 'GACHA' ? 'PLUGINS' : null;
    runToolbarMenuEntry({ id: 'shop', screen: CHAMPIONSHIP_SCREENS.SHOP });
  }
  else if (briefId === 'JOURNEY') { pendingJourney = Object.freeze({ tab: 'ZONES' }); app.openBattle(); }
  else if (briefId === 'CAGE_LAYOUT') runToolbarMenuEntry({ id: 'cageEdit', screen: CHAMPIONSHIP_SCREENS.CAGE_EDIT });
  else if (briefId === 'TALENTS') runToolbarMenuEntry({ id: 'tamer', screen: CHAMPIONSHIP_SCREENS.TAMER_INFO });
  else if (briefId === 'CHAMPIONSHIP') runToolbarMenuEntry({ id: 'schedule', screen: CHAMPIONSHIP_SCREENS.SCHEDULE });
  else if (briefId === 'ARENA' || briefId === 'WORLD_MAP') {
    pendingBattleMode = briefId;
    app.openBattle();
    if (app.getScreen() !== CHAMPIONSHIP_SCREENS.BATTLE_SELECT) pendingBattleMode = null;
  }
}
function leadPartnerBriefingSummary() {
  const entries = projectRoster?.() ?? [];
  const lead = entries[0] ?? null;
  if (!lead) return null;
  const sync = lead.instanceId ? app.getSyncLevel?.(lead.instanceId) : null;
  if (!sync) return null;
  return Object.freeze({
    name: lead.displayName || speciesName(lead.speciesIndex ?? 0),
    level: sync.level ?? 1,
    cap: sync.cap ?? 10,
    stars: sync.star ?? 1
  });
}
const briefingRun = createBriefingRun({ screen: () => app?.getScreen?.() ?? null, onGo: openBriefingDestination,
  blocked: () => Boolean(liveModeCards() || liveFirstHint() || isChoiceDialogOpen() || rankUpRun || rankUpWaits() || storyMap?.isOpen
    || document.querySelector('dialog[open]') || root.inert || root.hidden) });
function openRookiePlaybookModal() {
  return briefingRun.playbook({ getPartnerSummary: leadPartnerBriefingSummary,
    getFeatureLock: (feature) => app?.getFirstStepLock?.(feature) ?? null });
}
function claimFirstStepFromLine(goal, element) {
  const receipt = app.claimFirstStep?.({ chapter1Seen: storyChapterOneSeen() }) ?? null;
  if (!receipt?.ok) { if (receipt?.reason && receipt.reason !== 'NOT_MET') requestArcadeFx(element, 'denied'); return; }
  if (receipt.bits > 0) requestArcadeFx(element, 'purchase', uiText('FIRST_STEPS_REWARD', { n: receipt.bits }));
  refreshStatusBar();
  const briefId = briefingForGoalClaim(receipt.id, receipt.unlocks);
  // The card says what opened and its icon goes home; then Ai-chan's briefing shows how it is played.
  briefingRun.claim({ unlocks: receipt.unlocks, briefId, playCard: (landed) => {
    const card = playFirstStepUnlock({ unlocks: [...receipt.unlocks], entryOf: (feature) => FEATURE_TOOLBAR_ENTRY[feature] ?? null,
      anchorOf: (feature) => toolbar?.getEntryAnchor(FEATURE_TOOLBAR_ENTRY[feature]) ?? null,
      onLanded: () => { toolbar?.refreshEntryLocks(); landed(); } });
    return card;
  } });
  if (!receipt.next) requestArcadeFx(document.body, 'notice', uiText('FIRST_STEPS_ALL_DONE'));
}
// What the guided session handed over, kept until the ranch has said it. While the hunt's result card is up
// the ranch behind it waits, so Ai-chan's line starts when the player can read it.
let graduationNotice = null, graduationCardUp = false;
function readGraduation() { const fresh = app.consumeTutorialGraduation?.() ?? null; if (fresh) graduationNotice = fresh; return fresh; }
function takeGoalWelcome() {
  readGraduation();
  if (!graduationNotice || graduationCardUp) return null;
  const notice = graduationNotice; graduationNotice = null; return notice;
}
/** Back to the Journey's main line, on `zone`, from the ranch (a chapter that ended or a chart that closed). */
function returnToJourney(zone) {
  const prefill = Object.freeze({ tab: 'ZONES', ...(Number.isInteger(zone) ? { zone } : {}) });
  const screen = app.getScreen();
  if (screen === CHAMPIONSHIP_SCREENS.BATTLE_SELECT) { void openJourney(prefill); return; }
  if (screen !== CHAMPIONSHIP_SCREENS.RAISING_HOME) return; // somewhere else on purpose: never pull the player away
  pendingJourney = prefill;
  app.openBattle();
}
/** A Journey zone stage, fought in the Data Arena relay; leaving the arena reopens the zone. */
async function startZoneStage(zone, stage, overclock = false, tier = 'NORMAL') {
  if (refusedByLostStage()) return { ok: false, reason: '畫面停住了' }; // the Journey page prints an unknown reason as it is
  // One main line (Owner 2026-12-19): the map already shows a stage that waits as locked; no other way in skips a chapter.
  const needs = mainLineNeeds(mainLineNow(), `${zone}-${stage}`);
  if (needs) return { ok: false, reason: 'MAIN_LINE_LOCKED', needs };
  if (vnRun || storyRun || dataArenaSession) return;
  // FIRST_EGG_20261222: while every partner is an egg there is nobody to play it. Nothing is begun, spent or marked.
  const partner = mainLineActor();
  if (!partner) return { ok: false, reason: 'EGG_ONLY' };
  const begun = app.beginCampaignStage(zone, stage, tier);
  if (!begun.ok) return begun;
  const arenaButton = document.getElementById('cm-data-arena');
  if (!arenaButton) return { ok: false, reason: 'DATA_ARENA_UNAVAILABLE' };
  const stageId = `${zone}-${stage}`;
  const params = { tamer: app.getOpeningState()?.trainerName ?? '', partner: partner?.name ?? '', partnerSpecies: partner?.portrait?.species ?? null };
  const harder = begun.tier !== 'NORMAL';
  const title = journeyText('stage.title', { zone, stage, name: journeyText(`zone.${zone}`) }) + (harder ? `・${journeyText(`tier.${begun.tier}`)}` : '');
  const run = createStoryStageRun(stageId, parts => playZoneScenes(stageId, title, parts, params), {
    chapter: id => playVnChapter(id, { source: 'victory', cast: params }),
    hold: async start => {
      // The arena creates its card synchronously. Keep it out of sight and out of
      // the focus order through both directors, including the handoff between them.
      const arena = document.querySelector('.da-root');
      const visibility = arena?.style.visibility, inert = arena?.inert;
      if (arena) { arena.inert = true; arena.style.visibility = 'hidden'; }
      try { return await start(); }
      catch (error) { console.warn('Story interrupted', error); return { outcome: 'aborted' }; }
      finally { if (arena) { arena.style.visibility = visibility; arena.inert = inert; } }
    }
  });
  if (!await run.enter(begun.introduced, () => {
    if (app.noteCampaignIntroduction(zone, stage)) autosave?.request('campaign-intro');
  })) return;
  if (!arenaButton.isConnected || app.getScreen() !== CHAMPIONSHIP_SCREENS.BATTLE_SELECT) return;
  // 超頻協議: the stake is spent as the stage opens; the rivals read the boost when the arena builds the match.
  app.clearOverclock?.('ZONE');
  if (overclock) {
    const started = app.startOverclock('ZONE', zone);
    if (!started.ok) return started;
  }
  closeJourney();
  // The goal reward remains claimable at home. Stage results always return to the route.
  return enterDataArena(arenaButton, {
    // STAGE_MECHANICS_20261215: the stage's one special rule rides along with its name and one-line rule.
    campaign: Object.freeze({ field: begun.field, rivals: begun.rivals, rivalRules: campaignRivalRules(zone, stage), title, mechanic: begun.mechanic ?? null,
      mechanicLabel: begun.mechanic ? Object.freeze({ name: journeyText(`mechanic.${begun.mechanic.id}.name`), rule: journeyText(`mechanic.${begun.mechanic.id}.rule`) }) : null,
      rivalBoost: () => app.getOverclockPercent?.('ZONE') ?? 0 }),
    afterReturn: run.leave,
    onCampaignResult: (result) => {
      const settled = app.settleCampaignStage(result);
      // A gatekeeper won as the page hides (its fall still playing) settles after this page's own hide save:
      // write it now, a debounced save never runs on an unload.
      if (document.visibilityState === 'hidden') autosaveOnHide();
      else autosave?.request('campaign-stage');
      if (!settled) return null;
      // Every finished fight of the six zones, won or lost (STAGE_RESULT_20261222). Only a player who agreed is recorded.
      analyticsBridge?.noteStageResult({ stageId, tier: begun.tier, outcome: result?.outcome, activeSeconds: result?.timeSeconds,
        firstClear: harder ? settled.firstTier === true : settled.firstClear === true });
      if (!harder && settled.firstClear && settled.stars > 0 && Number(stage) === 6) saveBeforeReload();
      // Past this line the stage is paid: a card that fails to build must not throw, or the arena settles it again.
      try {
        const response = run.result({ ...settled, tier: begun.tier });
        if (harder) return tierResult(settled, storyStageText(response.key, getLocale(), params));
        const lines = [storyStageText(response.key, getLocale(), params), journeyText('campaign.best', { stars: settled.best })];
        if (settled.firstClear) lines.push(journeyText('campaign.first', { crystals: settled.crystals.toLocaleString() }));
        if (settled.tickets) lines.push(journeyText('campaign.tickets', { n: settled.tickets }));
        if (settled.diamonds) lines.push(journeyText('campaign.chest', { diamonds: settled.diamonds }));
        const overclock = overclockLine(settled.overclock);
        if (overclock) lines.push(overclock);
        return { stars: settled.stars, best: settled.best, lines };
      } catch (error) { console.warn('Journey result card unavailable', error); return { stars: null, lines: [] }; }
    },
    reopen: { tab: 'ZONES', zone, ...(harder ? { stage, tier: begun.tier } : {}) }
  });
}
/** The result card of a harder gatekeeper: what it gave the first time, the sweep's crystals after that. */
function tierResult(settled, line) {
  const tier = journeyText(`tier.${settled.tier}`), lines = [line];
  if (settled.won) lines.push(settled.firstTier ? journeyText('tier.first', { tier, crystals: settled.crystals.toLocaleString() })
    : settled.crystals ? journeyText('tier.again', { crystals: settled.crystals.toLocaleString() }) : journeyText('tier.empty'));
  if (settled.tickets) lines.push(journeyText('campaign.tickets', { n: settled.tickets }));
  if (settled.diamonds) lines.push(journeyText('tier.diamonds', { diamonds: settled.diamonds }));
  for (const key of settled.glows) lines.push(journeyText('tier.glow', { name: speciesName(Number(campaignMechanic(Number(key[0]), 6).speciesId.slice(8))) }));
  return { stars: null, stamp: settled.won ? tier : null, lines, nodes: bossPrizeNodes(titleControls(), settled) };
}
/** BATTLE_STYLE_V1 (2026-11-16): the 攻／技／支 chip beside a partner's name, or null. */
function battleStyleChip(style) {
  if (!STYLE_GLYPHS[style]) return null;
  const chip = battleGlyphChip(STYLE_GLYPHS[style], battleStyleText(`short.${style}`), 'cm-glyph-chip cm-style-chip');
  chip.dataset.style = style;
  chip.title = battleStyleText(`style.${style}`);
  chip.setAttribute('aria-label', battleStyleText(`style.${style}`));
  return chip;
}
/** The practice series' next bout (TACTIC_PRACTICE_LOOP_20261116), fought like a Free Battle against fixed presets. */
async function startSparBout() {
  if (!pixiStage || pixiStage.contextLost || !pixiStage.app.ticker.started)
    return { ok: false, reason: "BATTLE_NOT_READY", message: "遊戲場景尚未就緒，請返回牧場後重試。" };
  const party = await app.prepareSparBattle();
  if (!party.ok) return party;
  const prepared = (await loadBattleRuntime())({ mode: 2, battleType: 0, playerIndividuals: party.individuals, rng: party.rngPreparation.rng,
    personalityPolicy: FREE_PRACTICE_PERSONALITY_POLICY, arenaHazards: await loadArenaHazards() });
  try {
    prepared.chooseFreeBattle({ presetIndices: party.presetIndices, arenaIndex: party.arenaIndex }); prepared.startMatch(); exposeArenaHazardsQa(prepared);
    const attemptId = `battle:${app.getBattleEconomyState().nextSequence}`;
    const ids = party.individuals.map((p) => p.instanceId);
    closeJourney();
    return await enterPreparedBattle(prepared, attemptId, () => app.enterSparBattle({ attemptId, playerInstanceIds: ids, rngPreparation: party.rngPreparation }));
  } catch (error) { prepared.dispose(); console.warn(`SPAR_BATTLE_PREPARE: ${error.message}`); return { ok: false, reason: 'BATTLE_NOT_READY' }; }
}
/** Playtest log download (?playtest=1 only): an in-memory Blob, nothing stored. */
function downloadTacticPlaytestLog() {
  const blob = new Blob([JSON.stringify({ exported: new Date().toISOString(), variant: TACTIC_RECORD_VARIANT, entries: tacticPlaytestLog }, null, 1)], { type: 'application/json' });
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `tactic-playtest-${Date.now()}.json` });
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
/** Launch a real combat or boss room inside Cyber Dungeon Phase 1. */
async function startDungeonCombat() {
  if (!cyberDungeonRun || !cyberDungeonRun.activeRoom?.presets?.length) return { ok: false, reason: 'DUNGEON_ROOM_NOT_READY' };
  if (!pixiStage || pixiStage.contextLost || !pixiStage.app.ticker.started)
    return { ok: false, reason: "BATTLE_NOT_READY", message: "遊戲場景尚未就緒，請返回牧場後重試。" };
  const mods = aggregateDungeonChips(cyberDungeonRun.chips);
  const party = await app.prepareDungeonBattle({
    presetIndices: cyberDungeonRun.activeRoom.presets,
    partyIds: cyberDungeonRun.party,
    arenaIndex: cyberDungeonRun.activeRoom.arenaIndex,
    carryRatioById: cyberDungeonRun.carryRatioById,
    startTpBonusPct: mods.startTpBonusPct
  });
  if (!party.ok) return party;
  const prepared = (await loadBattleRuntime())({ mode: 2, battleType: 0, playerIndividuals: party.individuals, rng: party.rngPreparation.rng,
    personalityPolicy: FREE_PRACTICE_PERSONALITY_POLICY, arenaHazards: await loadArenaHazards() });
  try {
    prepared.chooseFreeBattle({ presetIndices: party.presetIndices, arenaIndex: party.arenaIndex }); prepared.startMatch(); exposeArenaHazardsQa(prepared);
    const attemptId = `battle:${app.getBattleEconomyState().nextSequence}`;
    activeDungeonBattle = Object.freeze({ attemptId, runId: cyberDungeonRun.runId, partyIds: [...cyberDungeonRun.party] });
    closeJourney();
    return await enterPreparedBattle(prepared, attemptId, () => app.enterDungeonBattle({ attemptId, playerInstanceIds: cyberDungeonRun.party, rngPreparation: party.rngPreparation }));
  } catch (error) { activeDungeonBattle = null; prepared.dispose(); console.warn(`DUNGEON_BATTLE_PREPARE: ${error.message}`); return { ok: false, reason: 'BATTLE_NOT_READY' }; }
}

/** A tower floor, fought like a Free Battle against that floor's original presets. */
async function startTowerFloor(floor, ids, overclock = false) {
  if (!pixiStage || pixiStage.contextLost || !pixiStage.app.ticker.started)
    return { ok: false, reason: "BATTLE_NOT_READY", message: "遊戲場景尚未就緒，請返回牧場後重試。" };
  app.clearOverclock?.('TOWER');
  const party = await app.prepareTowerBattle(floor, ids);
  if (!party.ok) return party;
  const prepared = (await loadBattleRuntime())({ mode: 2, battleType: 0, playerIndividuals: party.individuals, rng: party.rngPreparation.rng,
    personalityPolicy: FREE_PRACTICE_PERSONALITY_POLICY, arenaHazards: await loadArenaHazards() });
  try {
    prepared.chooseFreeBattle({ presetIndices: party.presetIndices, arenaIndex: party.arenaIndex }); prepared.startMatch(); exposeArenaHazardsQa(prepared);
    const attemptId = `battle:${app.getBattleEconomyState().nextSequence}`;
    closeJourney();
    return await enterPreparedBattle(prepared, attemptId, () => app.enterTowerBattle({ attemptId, playerInstanceIds: ids, rngPreparation: party.rngPreparation }),
      overclock ? 'TOWER' : null, floor);
  } catch (error) { prepared.dispose(); console.warn(`TOWER_BATTLE_PREPARE: ${error.message}`); return { ok: false, reason: 'BATTLE_NOT_READY' }; }
}

async function mountBattleField() {
  const tutorial=app.getInteractiveTutorialBattle();
  if(tutorial)battleRuntime=tutorial.runtime;
  let activeRuntime = battleRuntime;
  let activeAttemptId = battleAttemptId;
  const nativeBattleStartedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const nativeBattleMode = typeof resolveNativeBattleMode === 'function' ? resolveNativeBattleMode(activeRuntime) : 'championship';
  if (!tutorial && typeof analyticsBridge !== 'undefined') analyticsBridge?.noteBattleStart({ battleMode: nativeBattleMode });
  let currentSource = activeRuntime.startMatch();
  const sourceListeners = new Set();
  let unsubSource = currentSource.subscribe?.(() => { for (const fn of [...sourceListeners]) fn(); }) ?? null;
  const source = {
    getFrame: () => currentSource.getFrame(),
    getView: () => currentSource.getView(),
    tick: () => currentSource.tick?.(),
    subscribe: fn => { sourceListeners.add(fn); return () => sourceListeners.delete(fn); },
    dispose: () => { unsubSource?.(); unsubSource = null; sourceListeners.clear(); },
    swap(next) {
      unsubSource?.();
      currentSource = next;
      unsubSource = currentSource.subscribe?.(() => { for (const fn of [...sourceListeners]) fn(); }) ?? null;
      for (const fn of [...sourceListeners]) fn();
    }
  };
  // Owner 2026-12-21 (Free Battle froze mid-fight, no row in the export): faults this screen used to keep to
  // the console leave a BATTLE_FAULT row, three per kind; the stall row below carries the running count.
  let battleFaultCount = 0;
  const battleFaultRows = new Map();
  const noteBattleFault = (fault, error = null, reason = null) => {
    battleFaultCount += 1;
    const rows = battleFaultRows.get(fault) ?? 0;
    if (rows >= 3) return;
    battleFaultRows.set(fault, rows + 1);
    try { recoveryDiagnostics.record('BATTLE_FAULT', { fault, ...(error instanceof Error ? { error } : {}), ...(typeof reason === 'string' ? { reason } : {}) }); }
    catch { /* a diagnostics row never stops a battle */ }
  };
  const reportObserverFault = fn => observed => {
    try { return fn(observed); } catch (error) { noteBattleFault('OBSERVER', error); throw error; }
  };
  startBattleSummaryTally(activeAttemptId);
  activeRuntime.prepareOpening();
  let hudArt=null,viewDisposed=false,loadWaveSprites=null,resetSceneWave=null;
  const impactAudio = typeof createBattleImpactAudio === 'function'
    ? createBattleImpactAudio({ getOutput: () => settings?.audio?.output?.('sfx') ?? null }) : null;
  // Optional portraits must not hold the screen/navigation owner hostage.
  // Cards already read their art on render, so this proxy can fill in later.
  const hudProxy={getBattleFrame:(...args)=>hudArt?.getBattleFrame?.(...args)??null,
    // The plate's mini portrait is the fighter's own body (Owner 2026-11-12).
    setActionPortrait};
  // The cut-in draws its caster from these motion records; load them with the battle (Owner 2026-11-12).
  warmActionPortraits(source.getFrame()?.combatants?.filter(c=>c?.present!==false).map(c=>c.speciesId)??[]);
  const {createBattleFieldView} = await import('./vs5Screens.js');
  const view = createBattleFieldView({
    ceremonies: tutorial ? null : battleCeremonies,
    root,
    createBody: speciesBody,
    frame: { ...source.getFrame(), rosterEvidence: activeRuntime.rosterEvidence() },
    localTeamIndex:activeRuntime.localTeamIndex(),
    hudArt:hudProxy,
    onBurst: (slot, options) => activeRuntime.requestBurst?.(slot, options) ?? false,
    bindBurstPress: (button, calls) => bindOverLimitPress(button, { holdMs: OVER_LIMIT_RULES.holdMs, doubleTapMs: OVER_LIMIT_RULES.doubleTapMs, ...calls }),
    playbackSpeed: tutorial || typeof battlePlaybackSpeed === 'undefined' ? 1 : battlePlaybackSpeed,
    onPlaybackSpeed: tutorial || typeof battlePlaybackSpeed === 'undefined' ? null : (next) => { battlePlaybackSpeed = next; },
    resonance: (()=>{const t=activeRuntime.taxonomy?.(),local=activeRuntime.localTeamIndex();return t?{player:t.resonance[local],opponent:t.resonance[1-local],render:keys=>resonanceStrip(keys,{hint:false})}:null;})(),
    dynamicFx: BATTLE_DYNAMIC_FX,
    responsiveLayout: RESPONSIVE_BATTLE_CANDIDATE,
    // Owner 2026-11-03: the element glyph on each floating card.
    fighterBadge: combatant => { const key = speciesTaxonomyForId(combatant.speciesId)?.element; return key ? taxonomyGlyph(`element.${key}`, 14) : null; },
    askToLeave: options => showChoiceDialog(roomBattle(activeAttemptId) ? { ...options, message: roomVerdictText(activePvpBattle.session.state.verdict) ?? onlineText('roomLeaveAsk') } : options),
    loadingProgress: { createView: options => createLoadProgressView({ ...options, tips: 'battle' }) },
    mountField({ host,onReady,onError,progress=null,safeInsets=null }) {
      let disposed = false;
      const characters = new AbortController();
      let scene = null;
      let vfxOverlay = null;
      let battleAudio = null;
      // Arcade theme (Owner 2026-10-28): the special-move cut-in strip over the
      // field. DOM only; it never pauses or steps the battle.
      const juicy = BATTLE_DYNAMIC_FX && juicyPresentationEnabled(document);
      let cutIn = null;
      let stopFirstRender=()=>{};
      let stallTimer = null;
      const audioLoading = new AbortController();
      const released = new Map();
      const release = resource => {
        if(!resource)return Promise.resolve();
        if(!released.has(resource))released.set(resource,Promise.resolve().then(()=>resource.dispose())
          .catch(error=>console.warn('Battle presentation cleanup unavailable',error)));
        return released.get(resource);
      };
      // Own each settled input immediately. A pending peer (or required VFX)
      // must not retain completed art after this screen has been abandoned.
      const loadingArt = new Set();
      let artFailed = false;
      const releaseLoadingArt = () => {
        for(const resource of loadingArt)void release(resource);
        loadingArt.clear();
      };
      const ownArt = pending => Promise.resolve(pending).then(resource => {
        if(!resource){artFailed=true;releaseLoadingArt();}
        else if(disposed||artFailed)void release(resource);
        else loadingArt.add(resource);
        return resource;
      },error=>{artFailed=true;releaseLoadingArt();throw error;});
      void (async () => {
        let fieldArt = null;
        let characterRoster = null;
        let effectArt = null;
        try {
          recoveryDiagnostics.record('LOAD',{area:'battle',stage:'engine',phase:'start'});
          progress?.start('engine');
          const stage = await ensurePixiStage(host,characters.signal);
          if (disposed) return;
          progress?.done('engine');
          // Each step finishes when its own load resolves with art.
          const step=(id,pending)=>Promise.resolve(pending).then(value=>{if(value&&!disposed){progress?.done(id);recoveryDiagnostics.record('LOAD',{area:'battle',stage:id,phase:'done'});}return value;});
          for(const id of ['arena','fighters','effects'])progress?.start(id);
          // The dynamic presentation's catalog look-ups load beside the art.
          const fxLookupsLoading=BATTLE_DYNAMIC_FX?import('./battleFxLookups.js'):null;
          const loaded=await Promise.allSettled([
            step('arena',ownArt(loadOptionalBattleFieldArt(stage,source))),
            // Burst evolution (2026-11-02): a combatant's burst form is drawn mid-match, so its art loads up front too.
            step('fighters',ownArt(loadOptionalCharacterReview(stage,[...new Set(source.getFrame().combatants.filter(entry=>entry.present&&entry.speciesId)
              .flatMap(entry=>[entry.speciesId,...(entry.burst?[entry.burst.form,...(Number.isInteger(entry.burst.via)?[entry.burst.via]:[])]
                .map(form=>`species-${String(form).padStart(3,'0')}`):[])]))],['main'],{signal:characters.signal,battleAtlas:true}))),
            step('effects',ownArt(loadRegisteredBattleEffectArt({PIXI:stage.PIXI,baseUrl:location.href}).then(art=>loadOptionalOriginalVfxReview(stage,art))))
          ]);
          [fieldArt,characterRoster,effectArt]=loaded.map(result=>result.status==='fulfilled'?result.value:null);
          const fxLookupsModule=fxLookupsLoading?await fxLookupsLoading.catch(error=>{console.warn('Battle dynamic presentation unavailable',error);return null;}):null;
          for(const result of loaded)if(result.status==='rejected')console.warn('Battle art unavailable',result.reason);
          if (disposed) {
            await Promise.all([release(effectArt),release(fieldArt),release(characterRoster)]);return;
          }
          if(!fieldArt||!characterRoster||!effectArt||characterRoster.getDiagnostics?.().failures?.length)
            throw new Error('BATTLE_CORE_ART_UNAVAILABLE');
          // Resolved with the art, so the scene still mounts in the same task as
          // the overlay: no frame may render between the two.
          const fxLookups = fxLookupsModule
            ? fxLookupsModule.createBattleFxLookups({getView:()=>source.getView(),localTeam:()=>activeRuntime.localTeamIndex(),onFeed:(line,cue)=>view.feed?.(line,cue),onTally:tallyBattleEvent,
              onCutIn:juicy?cue=>cutIn?.play({team:cue.team===activeRuntime.localTeamIndex()?'ally':'enemy',species:cue.speciesId,
                moveName:cue.moveName,moveIcon:moveIconSrc(cue.moveId),casterName:cue.casterName,palette:cue.palette}):null,
              // Local acceptance shows stable skill IDs; players see approved names only.
              showIds:String(location.search??'').includes('battleFxDebug')&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)}) : null;
          progress?.start('scene');
          recoveryDiagnostics.record('LOAD',{area:'battle',stage:'overlay',phase:'start'});
          delete root.dataset.fieldFallback;
          // The existing overlay owns Hyper, five impact families and hit flash.
          // Keep its readiness gate: no safe replacement for these cues is proven.
          vfxOverlay = await loadOptionalBattleVfxOverlay(host, stage, source, () => scene?.getFocusPlacement(), () => scene?.getFieldPlacement(), () => !disposed,
            () => scene?.consumeVfxCues?.() ?? [], () => Boolean(scene?.pixelHitsOwnSparks?.()), id => scene?.atlasOwnsImpact(id) === true);
          if (disposed) {
            await Promise.all([release(vfxOverlay),release(effectArt),release(fieldArt),release(characterRoster)]);return;
          }
          if(!vfxOverlay)throw new Error('BATTLE_CORE_VFX_UNAVAILABLE');
          recoveryDiagnostics.record('LOAD',{area:'battle',stage:'scene',phase:'start'});
          // The constructor borrows these inputs until it returns a scene
          // that owns them. Do not destroy them under an in-flight mount;
          // rejection returns cleanup to the catch below, late success to scene.
          for(const resource of [fieldArt,characterRoster,effectArt])loadingArt.delete(resource);
          // Single-entry wave runs reuse the live arena/VFX and swap only newly arriving enemy species sprites.
          let extraWaveRoster = null;
          const liveRoster = {
            createActor: args => extraWaveRoster?.createActor?.(args) ?? characterRoster?.createActor?.(args) ?? null,
            getDiagnostics: () => characterRoster?.getDiagnostics?.() ?? null,
            dispose: async () => { await Promise.allSettled([extraWaveRoster?.dispose?.(), characterRoster?.dispose?.()]); extraWaveRoster = null; }
          };
          loadWaveSprites = async speciesIds => {
            if (disposed || !speciesIds?.length) return;
            const loadedExtra = await loadOptionalCharacterReview(stage, speciesIds, ['main'], { signal: characters.signal, battleAtlas: true }).catch(() => null);
            if (disposed) { void release(loadedExtra); return; }
            const previousExtra = extraWaveRoster;
            extraWaveRoster = loadedExtra;
            if (previousExtra && previousExtra !== loadedExtra) void release(previousExtra);
          };
          scene = await mountBattleFieldPixiPresentation({ stage, source, fieldArt, characterRoster: liveRoster, effectArt,onView:frame=>view.render(frame),
            dynamicFx:BATTLE_DYNAMIC_FX, responsiveLayout:RESPONSIVE_BATTLE_CANDIDATE, fx:fxLookups, localTeam:activeRuntime.localTeamIndex(), juicy, safeInsets,
            impactAudio: typeof impactAudio !== 'undefined' ? impactAudio : null,
            getPlaybackSpeed: typeof battlePlaybackSpeed !== 'undefined' ? () => battlePlaybackSpeed : null, isHeld: roomHeld, onFault: noteBattleFault });
          resetSceneWave = () => { if (!disposed) scene?.resetWaveState?.(); };
          if (disposed) {
            await Promise.all([release(vfxOverlay),release(scene)]);
            return;
          }
          // BATTLE_PACE_20261216: specials that start together take turns instead of wiping each other's strip.
          if (juicy) cutIn = createSkillCutInLayer({ host, queue: true });
          // WAVE_RUN_20261118: the drop layer asks the scene where a foe stood under this frame's camera.
          battleStandProjector = stand => (disposed ? null : scene?.projectStand?.(stand) ?? null);
          stopFirstRender=observeBattleFirstRender({renderer:stage.app.renderer,
            record:recoveryDiagnostics.record,isActive:()=>!disposed});
          progress?.done('scene');
          recoveryDiagnostics.record('LOAD',{area:'battle',stage:'ready'});
          onReady?.();
          activeRuntime.markOpeningReady();
          recoveryDiagnostics.record('LOAD',{area:'battle',stage:'loading-card',phase:'done'});
          // Owner 2026-12-21: a battle that stops on screen leaves a BATTLE_STALL row. Read-only, once a second;
          // the tutorial holds its clock for the player on purpose, so it is not watched.
          if (!tutorial) {
            const stallWatch = createBattleStallWatch({ readView: () => (roomHeld() ? null : source.getView()), readProbe: () => scene?.stallProbe?.() ?? null,
              record: recoveryDiagnostics.record, faults: () => battleFaultCount,
              resultPending: () => !waveSettled && app.getScreen() === CHAMPIONSHIP_SCREENS.BATTLE_FIELD });
            stallTimer = globalThis.setInterval?.(stallWatch.sample, 1000) ?? null;
          }
          // Start bounded, optional audio only after core visual readiness. The
          // adapter discards old sound events and owns cancellation of its work.
          recoveryDiagnostics.record('LOAD',{area:'battle',stage:'audio',phase:'start'});
          // LAYERED_SFX_R3_20261224: the battle has its own recordings; the older sample layer plays only where they cannot be had.
          const olderAudio=()=>mountBattleAudioPresentation({source,output:settings.audio.output('sfx'),signal:audioLoading.signal});
          const layered=BATTLE_DYNAMIC_FX&&typeof impactAudio!=='undefined'?impactAudio?.begin?.({view:source.getView(),
            movesOf:fxLookupsModule?.battleFxMovesOf,pace:()=>battlePlaybackSpeed}):null;
          void (layered?layered.then(here=>here||disposed?null:olderAudio()):olderAudio())
            .then(async audio=>{if(disposed)await release(audio);else battleAudio=audio;})
            .catch(error=>{if(!disposed)console.warn('Battle audio unavailable',error);})
            // The finish highlight's recordings come behind the battle's own.
            .then(()=>{if(!disposed&&typeof primeHighlightAudio==='function')void primeHighlightAudio(settings.audio.output('sfx'));});
        } catch (error) {
          stopFirstRender();
          if (stallTimer !== null) globalThis.clearInterval?.(stallTimer); stallTimer = null;
          audioLoading.abort();
          releaseLoadingArt();
          cutIn?.dispose(); cutIn = null;
          if(scene)void release(scene);
          else {void release(fieldArt);void release(characterRoster);void release(effectArt);}
          void release(vfxOverlay);
          void release(battleAudio);
          if (disposed) return;
          // This scene owns the callback on the shared ticker. A failed mount
          // cannot claim a running or naturally resolving battle.
          root.dataset.fieldFallback = "true";
          onError?.();
          recoveryDiagnostics.record('LOAD_FAILED',{area:'battle',error});
          console.warn(error);
        }
      })();
      return {
        dispose() {
          if(disposed)return;
          disposed = true;
          stopFirstRender();
          if (stallTimer !== null) globalThis.clearInterval?.(stallTimer); stallTimer = null;
          characters.abort();
          audioLoading.abort();
          releaseLoadingArt();
          cutIn?.dispose(); cutIn = null;
          void release(vfxOverlay);
          void release(battleAudio);
          void release(scene);
        }
      };
    },
    onExit: tutorial?undefined:()=>{
      leaveRoomBattle(activeAttemptId);
      app.leaveScreen();
      battleRuntime?.dispose();
      battleRuntime = null;
      battleAttemptId = null;
    },
    // A failed tutorial load must not use leaveScreen (tutorial-locked) or
    // exitInteractiveTutorial (marks it declined). Its save branch preserves
    // the normal-game baseline and the current tutorial checkpoint for Continue.
    onLoadErrorExit: tutorial ? async () => {
      if (viewDisposed || app.getScreen() !== CHAMPIONSHIP_SCREENS.BATTLE_FIELD
        || app.getInteractiveTutorialBattle()?.runtime !== activeRuntime) return false;
      if (app.save()?.phase !== 'SAVED') return false;
      await returnToTitle('tutorial-battle-load-return');
      return true;
    } : null
  });
  // Same optional-HUD deadline and cancellation owner as Raising.
  const hudLoad=createLoadAttempt({timeoutMs:20000});
  void hudLoad.wait(loadRegisteredCharacterHudArt({baseUrl:location.href,
    speciesIds:source.getFrame().combatants.filter(c=>c.present).map(c=>c.speciesId),fetchImpl:hudLoad.fetch}))
    .then(art=>{if(!viewDisposed){hudArt=art;view.render(source.getView());}})
    .catch(error=>{if(!viewDisposed)console.warn('Battle HUD reference unavailable',error);})
    .finally(()=>hudLoad.stopTimer());
  // QA reads each slot's personality wiring and what it decided here.
  const showPersonality = developerPresentation();
  // The session advances itself; this repaints the DOM beside the scene and
  // moves on to the result once the battle has judged itself.
  // WAVE_RUN_20261118: a wave of a story or challenge run gets the wave chip, the drops and the rest over the field.
  const waveField = tutorial || waveDriver?.attemptId !== activeAttemptId ? null : mountWaveRunField({ host: root, frame: () => app.getWaveRun(),
    collect: id => { const got = app.collectWaveDrop(id); if (got?.ok) { impactAudio?.playDropPick?.(); autosave?.request('wave-drop'); } return got; },
    project: stand => battleStandProjector?.(stand) ?? null, canvasRect: () => pixiStage?.app?.canvas?.getBoundingClientRect?.() ?? null,
    partners: () => app.getWaveRun()?.team ?? [], localTeam: activeRuntime.localTeamIndex(),
    choose: choice => waveDriver?.attemptId === activeAttemptId && waveDriver.resolve(choice) });
  const watchedRoom = tutorial ? null : roomBattle(activeAttemptId);
  const roomWatch = watchedRoom ? mountRoomWatch(root, watchedRoom.session) : null;
  const roomHeld = () => Boolean(watchedRoom && watchedRoom.fought === undefined && roomHolds(watchedRoom.session.state));
  // Decided by somebody walking away: the word stands for a moment, then the rest is worked out unseen, for the result page's figures.
  let runningOut = false, runOutTimer = null;
  const stopRoomEnd = watchedRoom?.session.subscribe(state => {
    if (!state.verdict?.reason || runOutTimer !== null) return;
    runOutTimer = globalThis.setTimeout(function runOut() {
      if (viewDisposed || battleRuntime !== activeRuntime || watchedRoom.fought !== undefined) return;
      // Nothing moves before the arena is up; working through it earlier would only slow the loading down.
      if (activeRuntime.getOpening().phase === 'WAITING_ASSETS') { runOutTimer = globalThis.setTimeout(runOut, 500); return; }
      runningOut = true;
      // In slices, so that a slow phone keeps answering while it works.
      try { for (const until = Date.now() + 400; Date.now() < until && !viewDisposed && !source.getFrame().outcome.ended;) source.tick(); }
      finally { runningOut = false; }
      if (!viewDisposed && !source.getFrame().outcome.ended) runOutTimer = globalThis.setTimeout(runOut, 16);
    }, 1500);
  }) ?? null;
  let waveSettled = false;
  let stopObserveRuntime = null;
  const handListeners = new Set();
  function bindRuntimeObserver(runtime, attemptId) {
    stopObserveRuntime?.();
    stopObserveRuntime = runtime.observe(reportObserverFault((observed) => {
      if (viewDisposed || battleRuntime !== runtime || battleAttemptId !== attemptId) return;
      if (runningOut && !observed.outcome.ended) return;
      for (const listener of [...handListeners]) { try { listener(); } catch { /* hand listener */ } }
      if (waveSettled) return;
      waveField?.update(observed);
      if (typeof recordSessionScreenMounted === "function" && app.getScreen() === CHAMPIONSHIP_SCREENS.BATTLE_FIELD) {
        recordSessionScreenMounted(CHAMPIONSHIP_SCREENS.BATTLE_FIELD);
      }
      // A paint fault must never keep a finished battle from its result: settlement below still runs.
      try { view.render(observed); } catch (error) { console.warn('BATTLE_VIEW_RENDER_FAULT', error); noteBattleFault('VIEW', error); }
      if (showPersonality) root.dataset.battlePersonality = battlePersonalityReadout(runtime);
      noteBattleSummaryNames(attemptId, observed.combatants);
      if (observed.outcome.ended && battleSummaryTally?.attemptId === attemptId && !battleSummaryTally.final)
        battleSummaryTally.final = {combatants: observed.combatants.map(c => ({slot: c.slot, present: c.present, speciesId: c.speciesId,
          displayName: c.displayName, team: c.team, down: c.down})), localTeam: runtime.localTeamIndex()};
      if (observed.outcome.ended && app.getScreen() === CHAMPIONSHIP_SCREENS.BATTLE_FIELD) {
        if(tutorial){app.finishInteractiveTutorialBattle(app.getInteractiveTutorial().checkpoint);return;}
        // Fought to its end in a room: the room says whether one of the two had walked away, then the battle is settled once.
        const room = roomBattle(attemptId);
        if (room && !room.called) {
          if (room.fought !== undefined) return;
          const team = runtime.outcome().winningTeam;
          room.fought = team === null ? null : team === 0 ? 'me' : 'peer';
          void room.session.conclude(room.fought).catch(() => null).then((called) => {
            room.called = called ?? { winner: room.fought, reason: null };
            if (!viewDisposed && battleRuntime === runtime && battleAttemptId === attemptId && app.getScreen() === CHAMPIONSHIP_SCREENS.BATTLE_FIELD) settleField(observed, runtime, attemptId);
          });
          return;
        }
        settleField(observed, runtime, attemptId);
      }
    }));
  }
  function settleField(observed, runtime, attemptId) {
        const walkout = roomBattle(attemptId)?.called ?? null;
        let settledMatch = null;
        // The runtime swallows an observer's throw, so a settlement fault is reported here instead of
        // leaving the field silent; 離開對戰 still leaves the battle.
        try { settledMatch = app.finishMatch({ ...runtime.getSettlementResult(), attemptId, ...(walkout?.reason ? { outcomeEntries: [walkout.winner === 'me' ? 1 : 0] } : {}) }); }
        catch (error) { console.error('BATTLE_SETTLE_FAULT', error); noteBattleFault('SETTLE', error); }
        if (settledMatch?.ok && typeof analyticsBridge !== 'undefined') {
          // An observer hears the real team number (runtime.outcome() is the one told from this player's side).
          const winner = observed.outcome?.winningTeam ?? null, mine = winner === (runtime.localTeamIndex?.() ?? 0);
          analyticsBridge?.noteBattleComplete({
            battleMode: nativeBattleMode,
            outcome: winner === null ? 'draw' : mine ? 'win' : 'loss',
            activeSeconds: Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - nativeBattleStartedAt) / 1000)
          });
        }
        if (settledMatch && !settledMatch.ok) { console.warn('BATTLE_SETTLE_REFUSED', settledMatch.reason ?? null); noteBattleFault('SETTLE_REFUSED', null, settledMatch.reason ?? null); }
        // A wave stays on its field: the drops fall where the foes stood (the run itself is already saved).
        if (waveField && settledMatch?.ok && app.getScreen() === CHAMPIONSHIP_SCREENS.BATTLE_FIELD) { waveSettled = true; waveField.settled(observed); }
        // The settlement (prize, rank, titles) is committed in the session; the
        // result screen is a safe place to write it.
        autosave?.request('settlement');
  }
  bindRuntimeObserver(activeRuntime, activeAttemptId);
  // The tamer's skill-card hand (ROADMAP_R4_20261118): over the field, gone with the battle screen.
  const skillHand = tutorial ? null : mountBattleSkillHand({ host: root, snapshot: () => activeRuntime.getSkillCards?.() ?? null,
    play: id => activeRuntime.requestSkillCard?.(id) ?? { ok: false, reason: 'NO_HAND' },
    onPlayed: (card, info) => { impactAudio?.playSupport?.('skillCard'); view.announceSkillCard?.({ ...info, side: /^FOE|MARK/.test(card?.kind ?? '') ? 'opponent' : 'player' }); },
    subscribe: listener => { handListeners.add(listener); return () => handListeners.delete(listener); } });
  // Single-entry wave controller: swaps in Wave N+1 on the same battlefield without leaving BATTLE_FIELD or redrawing the skill hand.
  if (typeof activeWaveController !== 'undefined') activeWaveController = waveField ? {
    async swapWave({ prepared, attemptId, choose }) {
      if (viewDisposed) return { ok: false, reason: 'BATTLE_DISPOSED' };
      const nextSource = prepared.startMatch();
      prepared.prepareOpening();
      const needed = [...new Set(nextSource.getFrame().combatants.filter(entry => entry.present && entry.speciesId)
        .flatMap(entry => [entry.speciesId, ...(entry.burst ? [entry.burst.form, ...(Number.isInteger(entry.burst.via) ? [entry.burst.via] : [])]
          .map(form => `species-${String(form).padStart(3, '0')}`) : [])]))];
      warmActionPortraits(needed);
      if (loadWaveSprites) await loadWaveSprites(needed);
      if (viewDisposed) return { ok: false, reason: 'BATTLE_DISPOSED' };
      const previousRuntime = activeRuntime;
      activeRuntime = prepared;
      activeAttemptId = attemptId;
      battleRuntime = prepared;
      battleAttemptId = attemptId;
      waveDriver = { attemptId, resolve: choose };
      waveSettled = false;
      startBattleSummaryTally(attemptId);
      source.swap(nextSource);
      view.setWaveFrame({ ...nextSource.getFrame(), rosterEvidence: prepared.rosterEvidence() });
      waveField.beginWave();
      resetSceneWave?.();
      bindRuntimeObserver(prepared, attemptId);
      skillHand?.render?.(true);
      prepared.markOpeningReady();
      previousRuntime?.dispose?.();
      return { ok: true, attemptId };
    }
  } : null;
  return {...view,dispose(){if(viewDisposed)return;viewDisposed=true;skillHand?.dispose();
    if(typeof activeWaveController!=='undefined')activeWaveController=null;loadWaveSprites=null;resetSceneWave=null;
    stopObserveRuntime?.();stopObserveRuntime=null;handListeners.clear();if(runOutTimer!==null)globalThis.clearTimeout(runOutTimer);stopRoomEnd?.();roomWatch?.dispose();source.dispose();
    // The field went away under a wave: left mid-fight (no result), or from the rest by the screen's own back.
    waveField?.dispose();if(waveField&&waveDriver?.attemptId===activeAttemptId)waveDriver.resolve(waveSettled?'BACK':'LEFT_FIELD');
    hudLoad.cancel();hudArt=null;impactAudio?.dispose?.();view.dispose();}};
}

/** Developer readout: per slot, the wiring a battle received and its tallies. */
function battlePersonalityReadout(runtime) {
  const d = runtime.getPersonalityDiagnostics();
  return JSON.stringify({ policy: d.policy, frame: d.frame, ended: d.ended, slots: d.slots.map((s) => s && {
    slot: s.slot, team: s.team, personality: s.personality, tactic: s.tactic, profile: s.profile, policy: s.policy, fallback: s.fallback,
    selector: d.decisions.findLast((x) => x.slot === s.slot)?.selector ?? null, decisions: s.decisions, action: s.action,
    targeted: s.targeted, move: s.move, temper: s.temper, launched: s.launched, refused: s.refused, gateTargets: s.gateTargets }) });
}

async function mountHuntResult() {
  // The hunt result named the catch but never showed it. Load the same
  // registered portrait bank the battle result and the Raising home use, on
  // demand and the same way: a bank that fails to load must not take the
  // screen down with it, because this is where the catch is named and saved.
  const hudArt = await loadRegisteredCharacterHudArt({ baseUrl: location.href,speciesIds:[expeditionSource.getFrame().huntResult?.speciesId] }).catch(() => null);
  return createHuntResultView({
    root,
    source: expeditionSource,
    hudArt,
    onAfterConfirm(target, meta = null) {
      if (app.getScreen?.() !== CHAMPIONSHIP_SCREENS.RAISING_HOME) return;
      if (target === "roster") app.openPartnerList?.();
      else if (target === "battle") app.openBattle?.();
      else if (target === "hunt") {
        expeditionSource?.intents.openGate();
        if (meta?.gateId && app.getGateAdmission?.(meta.gateId)?.canConfigure) {
          expeditionSource?.intents.selectGate(meta.gateId);
          expeditionSource?.intents.confirmGate();
        }
      }
    }
  });
}

/** The one result card's sheet (ui/resultCard.css), shared with the 3v3. */
const loadResultCardStyles=()=>loadStylesheet(new URL('./ui/resultCard.css',import.meta.url).href)
  .catch(error=>{console.warn('Result card style unavailable',error);});

/**
 * The important-highlight template on the result stage. The view says where
 * the plate is and which settled figure it shows; this supplies the one Pixi
 * ticker, the synthesized cues and the bounded Three.js shards. Any failure
 * lands the plate at once: a presentation must never hold back a result.
 */
function playResultHighlight(request, getStage, getAnchor = null) {
  let sequence = null, skipRequested = false, disposed = false;
  const land = () => { if (!disposed) { request.onValue(request.target); request.onPhase('DONE'); } };
  (async () => {
    // The view calls this while it is still being built; the stage is asked
    // for only after the caller has had the chance to attach it.
    await Promise.resolve();
    const stage = await Promise.resolve(getStage()).catch(() => null);
    if (disposed) return;
    if (!stage || skipRequested) { land(); return; }
    // The player's preferences, resolved when the run starts: motion, the
    // highlight length, and the quality tier's shards, marks and decoration.
    const reducedMotion = prefersReducedMotion();
    const mode = highlightMode();
    const tier = currentQuality();
    sequence = createHighlightSequence({
      host: request.host, focus: request.focus, anchor: getAnchor, ticker: stage.app.ticker, target: request.target, reducedMotion,
      timing: highlightOverrides({ mode, quality: tier }),
      decor: tier.highlightDecor, shardLife: tier.highlightShardLife,
      burstPixelRatio: cappedPixelRatio(tier.threePixelRatioCap), burstAntialias: tier.threeAntialias,
      audio: createHighlightAudio({ gain: HIGHLIGHT_DEFAULTS.audioGain, output: settings.audio.output('sfx') }),
      mountBurst: mountHighlightBurstThree,
      onPhase: request.onPhase, onValue: request.onValue
    });
    // QA reads the run's own measurements (frame times, phases, cues) here.
    void sequence.done.then((summary) => {
      if (disposed) return;
      request.host.dataset.highlightSummary = JSON.stringify({ phase: summary.phase, elapsedMs: summary.elapsedMs,
        skipped: summary.skipped, target: summary.target, shownValue: summary.shownValue, frames: summary.frames,
        audio: summary.audio, burst: summary.burst, reducedMotion: summary.timing.reducedMotion, totalMs: summary.timing.totalMs,
        mode, quality: document.documentElement.dataset.quality ?? null, particles: summary.timing.particleCount,
        stairs: summary.timing.stairSteps, decor: summary.decor, anchor: summary.anchor, focus: summary.focus });
    });
    sequence.start();
  })().catch((error) => { console.warn('Result highlight unavailable', error); land(); });
  return {
    skip() { skipRequested = true; if (sequence) return sequence.skip(); land(); return true; },
    dispose() { disposed = true; sequence?.dispose(); sequence = null; }
  };
}

async function mountBattleResult() {
  /** The result screen's sponsor panel: what the contract paid, or that it kept the stake (AWAKENING_OVERDRIVE_20261109). */
  function sponsorResultLines(settled, receipt) {
    if (!settled || !receipt || settled.attemptId !== (receipt.attemptId ?? null)) return null;
    const name = (id) => { const entry = app.getRaisingInstances().find((e) => e.instanceId === id); return entry ? raisingDisplayName(entry) : ''; };
    const lines = settled.gains.map((gain) => gain.metal ? uiText('SPONSOR_GAIN_METAL', { item: uiText(getGachaMetal(gain.metal)?.name ?? gain.metal) })
      : gain.points ? uiText('SPONSOR_GAIN_POINTS', { name: name(gain.instanceId), points: gain.points })
      : uiText('SPONSOR_GAIN_PERCENT', { name: name(gain.instanceId), percent: gain.percent, form: speciesName(gain.form) }));
    if (!settled.met) lines.push(uiText(`SPONSOR_${settled.contractId}_RULE`));
    return { ...settled, lines };
  }
  const tutorial=app.getInteractiveTutorialBattle();
  if(tutorial)battleRuntime=tutorial.runtime;
  // The result consumes the app's actual receipt, including loss and clamping.
  const chosen = battleRuntime.getChosenMatch?.() ?? null;
  // Snapshot the settled data before any asynchronous decoration: onExit may
  // clear battleRuntime while those requests are still pending.
  const participants=tutorial?.participants??battleRuntime.getResultParticipants();
  const walkout = tutorial ? null : roomBattle(battleAttemptId)?.called ?? null, fought = tutorial?.outcome ?? battleRuntime.outcome();
  const outcome = walkout?.reason ? { ...fought, winningTeam: walkout.winner === 'me' ? 0 : 1, verdict: walkout.winner === 'me' ? 'TEAM_ZERO_AHEAD' : 'TEAM_ONE_AHEAD' } : fought;
  const summary=tutorial?null:battleSummaryFor(battleAttemptId);
  let disposed=false;
  const receipt = tutorial?null:app.getBattleReceipt();
  const progression = battleProgressBefore?{rankBefore:battleProgressBefore.rank,rankAfter:app.getTamerRank(),
    rankBeforeName:tamerRankName(battleProgressBefore.rank)??null,rankAfterName:tamerRankName(app.getTamerRank())??null,
    earnedTitles:app.getBattleBadges().filter(id=>!battleProgressBefore.badges.includes(id)).map(id=>({id,name:titleEventText(id,'name',uiText('頭銜 {id}',{id}))}))}:null;
  // Only this attempt's own settled receipt can earn the highlight.
  const tier = classifyBattleResultFeedback({ receipt, attemptId: battleAttemptId, progression });
  const feedback = tier === 'highlight'
    ? { tier, settlement: receipt.rewardBits > 0 ? { credited: receipt.credited, rewardBits: receipt.rewardBits, clamped: receipt.clamped === true } : null }
    : { tier };
  let stageReady = null;
  const [{createBattleResultView}] = await Promise.all([import('./vs5Screens.js'), loadResultCardStyles()]);
  // Sync EXP from this attempt's own settlement (Owner 2026-11-09).
  const syncGains=tutorial?null:(gains=>gains&&receipt&&gains.attemptId===(receipt.attemptId??null)?gains:null)(app.getLastSyncGains?.());
  const syncPanel=syncGains?syncGainPanelFor(syncGains,{portraits:false}):null; // the card already shows the whole bodies
  // Journey tower (Owner 2026-11-10): this attempt's floor, and a key to the next one (or a retry).
  const tower=tutorial?null:(entry=>entry&&receipt&&entry.attemptId===(receipt.attemptId??null)?entry:null)(app.getLastTowerResult?.());
  if(tower?.overclock)showGameToast(overclockLine(tower.overclock),4200);
  // Journey practice series (TACTIC_PRACTICE_LOOP_20261116): this attempt's bout, recorded with what the partner did.
  const sparSettled=tutorial?null:(entry=>entry&&receipt&&entry.attemptId===(receipt.attemptId??null)?entry:null)(app.getLastSparResult?.());
  let sparRecord=null;
  if(sparSettled){
    let record=null;try{record=battleRuntime?.getTacticRecord?.()??null;}catch{record=null;}
    sparRecord=app.recordTacticPracticeBout({attemptId:sparSettled.attemptId,seconds:record?.seconds??0,
      entry:record?.local?.find(e=>e.instanceId===sparSettled.instanceId)??record?.local?.[0]??null})??app.getLastSparResult();
  }
  const leaveToJourney=(prefill)=>{
    pendingJourney=Object.freeze(prefill);
    battleRuntime?.dispose();battleRuntime=null;battleAttemptId=null;
    app.leaveScreen();
    if(app.getScreen()!==CHAMPIONSHIP_SCREENS.BATTLE_SELECT){if(app.getScreen()!==CHAMPIONSHIP_SCREENS.RAISING_HOME)app.leaveScreen();app.openBattle();}
  };
  // Cyber Dungeon Roguelike Phase 1 (2026-11-21): settle room combat outcome and pay real room rewards.
  let dungeonSettled = null;
  if (!tutorial && typeof activeDungeonBattle !== 'undefined' && activeDungeonBattle && receipt && activeDungeonBattle.attemptId === (receipt.attemptId ?? null) && cyberDungeonRun?.runId === activeDungeonBattle.runId) {
    const won = outcome?.winningTeam === 0;
    const ratios = {};
    const localSlotFighters = Array.isArray(participants) ? participants.filter((p) => p?.teamIndex === 0) : [];
    activeDungeonBattle.partyIds.forEach((id, idx) => {
      const f = localSlotFighters[idx];
      const maxHp = Math.max(1, f?.maxHp ?? 100);
      const maxTp = Math.max(1, f?.maxTp ?? 100);
      ratios[id] = { hp: Math.max(0, (f?.hp ?? (won ? maxHp : 0)) / maxHp), tp: Math.max(0, (f?.tp ?? 0) / maxTp) };
    });
    const resolved = resolveDungeonCombat(cyberDungeonRun, { attemptId: activeDungeonBattle.attemptId, won, partyRatios: ratios });
    cyberDungeonRun = resolved.run;
    if (resolved.delta && (resolved.delta.crystals > 0 || resolved.delta.bits > 0)) {
      app.grantCyberDungeonRewards({ crystals: resolved.delta.crystals, bits: resolved.delta.bits });
      autosave?.request('cyber-dungeon');
    }
    dungeonSettled = Object.freeze({ won, status: cyberDungeonRun.status, delta: resolved.delta });
    activeDungeonBattle = null;
  }
  const followUp=dungeonSettled?{label:cyberDungeonText('battle.returnCta'),onClick:()=>leaveToJourney({tab:'DUNGEON'})}
    :sparSettled?{label:sparRecord?.next?tacticRecordText('practice.next',{n:sparRecord.next}):tacticRecordText(sparRecord?.result?.clear?'practice.cleared':'practice.done'),
      onClick:()=>leaveToJourney({tab:'PRACTICE'})}
    :!tower?null:tower.won&&tower.next?{label:journeyText('result.next',{floor:tower.next}),onClick:()=>leaveToJourney({floor:tower.next,team:tower.team,autoStart:true})}
    :!tower.won?{label:journeyText('result.retry',{floor:tower.floor}),onClick:()=>leaveToJourney({floor:tower.floor,team:tower.team,autoStart:true})}:null;
  const matchTitle = sparSettled?`${tacticRecordText('practice.title')}・${tacticRecordText('practice.round',{n:sparSettled.bout,foe:tacticRecordText(tacticPracticeFoeKey(app.getTacticPractice?.()?.series?.bouts?.[sparSettled.bout-1]?.kind))})}`
    :tower?journeyText(tower.won?'result.clear':'result.fail',{floor:tower.floor}):chosen?.link?(onlineConfig.configured?onlineText('linkAuto'):uiText('通訊對戰')):chosen?.password?uiText('密碼對戰'):chosen?.practice?uiText('練習對戰'):chosen?.freeBattle?uiText('自由對戰')
    :chosen?.championship?uiText('{event} 第 {round} 戰',{event:uiText(chosen.recordIndex===0?'冠軍賽':'世界冠軍賽'),round:chosen.cursor+1})
    :chosen?titleEventText(chosen.recordIndex,"name",chosen.title):null;
  // A floor's first clear pays crystals, and tickets or diamonds on a chest floor, beside the win's own ticket
  // drop; the result listed only the drop (2026-12-18 play test, floor 5: 1,000 crystals and a ticket unnamed).
  // CUP_ROUTE_20261224: a round leads back to the cup's page, the last one to its prize.
  const cupRun = chosen?.championship ? app.getChampionshipRun() : null;
  const matchNotes = cupRun?.payable ? [uiText('冠軍獎金 {bits} 位元幣', { bits: cupRun.prize.toLocaleString() })] : tower?.won && tower.rewards ? [`${journeyText('tower.rewards')}　${[
    tower.rewards.crystals > 0 ? journeyText('tower.crystals', { value: tower.rewards.crystals.toLocaleString() }) : null,
    tower.rewards.tickets > 0 ? journeyText('tower.tickets', { value: tower.rewards.tickets }) : null,
    tower.rewards.diamonds > 0 ? journeyText('tower.diamonds', { value: tower.rewards.diamonds }) : null].filter(Boolean).join('・')}`] : [];
  const tactic=tutorial?null:tacticRecordPanelFor(battleRuntime,{attemptId:battleAttemptId,matchTitle,context:sparSettled?{series:'PRACTICE',bout:sparSettled.bout,tactic:sparSettled.tactic,won:sparSettled.won}:null});
  // The partners on the card: their own bodies and the names the rest of the game shows.
  const party = participants.filter(Boolean).slice(0, 3).map((entry) => {
    const owned = entry.instanceId ? app.resolveRaisingInstance?.(linkOwnIds.get(entry.instanceId) ?? entry.instanceId) : null, index = juicySpeciesIndex(entry.speciesId);
    return { instanceId: entry.instanceId ?? null, speciesId: entry.speciesId ?? null,
      name: owned?.displayName ? raisingDisplayName(owned) : index === null ? entry.displayName ?? '' : speciesName(index) };
  });
  const diagnosis = tutorial || typeof buildBattleResultDiagnosis !== 'function' ? null : buildBattleResultDiagnosis({
    outcome,
    tacticRecord: tactic?.record ?? null,
    summary,
    // These three are the player's own; the advice names them and looks for that side.
    participants: party.map((member) => ({ ...member, team: 0, displayName: member.name })),
    syncOf: (id) => app.getSyncLevel?.(id) ?? null,
    skillCardState: battleRuntime?.getSkillCardCarryState?.() ?? null,
    syncGains
  });
  const leaveAndOpen = (openNext) => {
    if (typeof clearActivePvpBattle === 'function') clearActivePvpBattle();
    battleRuntime?.dispose();
    battleRuntime = null;
    battleAttemptId = null;
    app.leaveScreen();
    if (app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME) app.leaveScreen();
    openNext();
  };
  let pvpMeta = null;
  if (!tutorial && typeof activePvpBattle !== 'undefined' && activePvpBattle && (chosen?.link || chosen?.password)) {
    const pvp = activePvpBattle;
    if (pvp.kind === 'ROOM_SYNC') {
      let statusNode = null;
      let statusText = pvp.simulated ? onlineText('pvpReportSimulated') : onlineText('pvpReportPending');
      const applyStatus = (text) => { statusText = text; if (statusNode) statusNode.textContent = text; };
      if (pvp.session && typeof pvp.session.reportOutcome === 'function') {
        const localIndex = battleRuntime?.localTeamIndex?.() ?? (pvp.role === 'guest' ? 1 : 0);
        // battleRuntime.outcome() maps winningTeam to local-relative (0 = me, 1 = foe);
        // convert back to canonical host-relative (0 = host, 1 = guest) before reporting to room.
        const canonicalWinningTeam = outcome.winningTeam === null ? null : (localIndex === 1 ? 1 - outcome.winningTeam : outcome.winningTeam);
        const updateFromSession = (s) => {
          if (pvp.simulated) { applyStatus(onlineText('pvpReportSimulated')); return; }
          const walked = roomVerdictText(s?.verdict);
          if (walked) applyStatus(walked);
          else if (s?.reportStatus === 'FAILED') applyStatus(onlineText('pvpReportFailed'));
          else if (s?.reportStatus === 'UNCONFIRMED') applyStatus(onlineText('pvpReportUnconfirmed'));
          else if (s?.reportStatus === 'AGREED') applyStatus(onlineText('pvpReportAgreed'));
          else if (s?.reportStatus === 'DISPUTED') applyStatus(onlineText('pvpReportDisputed'));
          else if (s?.reportStatus === 'WAITING_PEER') applyStatus(onlineText('pvpReportWaiting'));
        };
        pvp.session.subscribe?.(updateFromSession);
        void pvp.session.reportOutcome({ winningTeam: canonicalWinningTeam, verdict: outcome.verdict, reason: outcome.reason })
          .then(() => updateFromSession(pvp.session.state)).catch(() => {});
      }
      pvpMeta = {
        kind: 'ROOM_SYNC',
        label: onlineText('pvpRoomBattleLabel', { code: pvp.roomCode ?? '—' }),
        statusText,
        bindStatus(node) { statusNode = node; node.textContent = statusText; }
      };
    } else if (pvp.kind === 'ASYNC_DEFENSE') {
      pvpMeta = {
        kind: 'ASYNC_DEFENSE',
        label: onlineText('pvpAsyncDefenseLabel', { name: pvp.opponentName ?? onlineText('unknown') }),
        statusText: pvp.simulated ? onlineText('pvpReportSimulated') : ''
      };
    }
  }
  const loopActions = tutorial || chosen?.championship ? null : [
    ...(!followUp ? [{ id: 'battle', label: uiText(outcome.winningTeam === 0 ? 'LOOP_GO_BATTLE' : 'LOOP_RETRY_BATTLE'), primary: outcome.winningTeam !== 0,
      onClick: () => leaveAndOpen(() => app.openBattle?.()) }] : []),
    // BATTLE_RESULT_CARD_20261224: stronger partners are the answer to a loss; a win keeps its two keys.
    ...(outcome.winningTeam === 0 ? [] : [{ id: 'roster', label: uiText('LOOP_GO_ROSTER'), onClick: () => leaveAndOpen(() => app.openPartnerList?.()) }])
  ];
  const resultTitles = titleControls();
  const resultView=createBattleResultView({
    ceremonies: battleCeremonies,
    tacticRecord: tactic?.panel ?? null,
    diagnosis,
    loopActions,
    pvpMeta,
    summary,
    root,
    outcome,
    party,
    reducedMotion: prefersReducedMotion(),
    tutorial:Boolean(tutorial),
    receipt,
    feedback,
    // Only the optional highlight waits for the stage; the card and its keys do not.
    highlight: (request) => playResultHighlight(request, () => stageReady),
    matchTitle,
    matchNotes,
    // A cup pays at its end and a room battle never does: neither is a win that went unpaid.
    prizeLater: Boolean(chosen?.championship || chosen?.link),
    // The title match that opened the Championship says so itself; the letter on the ranch tells it again.
    opened: !tutorial && app.didOpenChampionship?.(battleAttemptId) ? { title: uiText('冠軍賽開放了！'), meta: uiText('到賽程表登錄就能參賽'), art: { src: uiIconSrc('trophy') } } : null,
    // exitBattle returns to the tournament board while the run is still owed
    // a round; the verdict is already recorded when this result mounts.
    exitLabel:tutorial?(await import('../text/interactiveTutorialBattleText.js')).tutorialBattleText().end:cupRun?uiText(cupRun.payable?'去領獎金':'返回賽事'):undefined,
    // Owner 2026-12-21: the 新解鎖 panel showed catalog codes (Rope 3, Radar/Search 1, 育成設施 7) in the Chinese game.
    // Names come from the shop's own localized table; plug-ins are not sold any more, so they are not listed.
    unlocks:battleProgressBefore?app.getShopFrame().listings.filter(item=>!battleProgressBefore.shopIds.includes(item.shopRecordIndex)&&item.category!=='PLUGINS')
      .map(item=>({name:shopItemName(item.shopRecordIndex,uiText(item.displayName))})):[],
    progression,
    // Owner 2026-10-29: 📸 brag card for a won battle, starring the winning partner.
    titles: resultTitles,
    brag: battleResultBrag({ participants, matchTitle, titles: resultTitles }),
    syncPanel,
    followUp,
    walletNow:receipt?app.getShopFrame().bits??null:null,
    gachaDrop:tutorial?null:(drop=>drop&&receipt&&drop.attemptId===(receipt.attemptId??null)
      ?{...drop,metalNames:(drop.metals??[]).map(id=>getGachaMetal(id)?.name??id)}:null)(app.getLastBattleGachaDrop?.()),
    sponsor:tutorial?null:sponsorResultLines(app.getLastSponsorSettlement?.(),receipt),
    onExit() {
      if(tutorial){app.endInteractiveTutorialBattle(app.getInteractiveTutorial().checkpoint);return;}
      if (typeof clearActivePvpBattle === 'function') clearActivePvpBattle();
      battleRuntime?.dispose();
      battleRuntime = null;
      battleAttemptId = null;
      app.leaveScreen();
    }
  });
  const artLoading=new AbortController(),stageHost=resultView.getStageHost();
  let hudLoad=null;
  if(stageHost){
    stageReady=ensurePixiStage(stageHost,artLoading.signal);
    void stageReady.catch(error=>{if(!disposed)console.warn('Battle result stage unavailable',error);});
  }
  // The registered art is asked only for a medal won just now; everyone else's page needs none of it.
  if(progression?.earnedTitles?.length){
    hudLoad=createLoadAttempt({timeoutMs:20000});
    void hudLoad.wait(loadRegisteredCharacterHudArt({baseUrl:location.href,speciesIds:[],fetchImpl:hudLoad.fetch}))
      .then(art=>{if(!disposed)resultView.setHudArt(art);})
      .catch(error=>{if(!disposed)console.warn('Battle result HUD reference unavailable',error);})
      .finally(()=>hudLoad.stopTimer());
  }
  return {...resultView,dispose(){
    if(disposed)return;disposed=true;hudLoad?.cancel();artLoading.abort();resultView.dispose();
  }};
}

async function mountGateSelect() {
  return createGateSelectView({
    root,
    source: expeditionSource,
    mountWorld: mountGateSelectThreePresentation
  });
}

/**
 * Mount the view for the current screen.
 *
 * Serialised through `mounting` because a field mount is asynchronous and a
 * player can leave a screen before it finishes; without this, a late mount could
 * attach a disposed view over a newer one.
 */
async function mountCurrentScreen() {
  const screen = app.getScreen();
  if (screen === mountedScreen) return;

  const previous = mounting;
  let release;
  mounting = new Promise((resolve) => { release = resolve; });
  await previous;

  const target = app.getScreen();
  try {
    // Multiple publications may queue behind one async mount. Re-check after
    // acquiring it, so a queued HUD update cannot remount the same scene.
    if (target === mountedScreen) return;
    const returningFromBrowse = [CHAMPIONSHIP_SCREENS.SHOP, CHAMPIONSHIP_SCREENS.DATABASE].includes(mountedScreen);
    // Hunt end gate (Owner 2026-11-17): a hunt that actually ran ends behind a
    // closing gate, time-up or not, and always on a result. The application
    // has already decided the next screen; the gate only covers the swap.
    if (mountedScreen === CHAMPIONSHIP_SCREENS.HUNT_FIELD && view?.isPlayable !== false
      && app.getInteractiveTutorial?.()?.finished !== false
      && (target === CHAMPIONSHIP_SCREENS.HUNT_RESULT || target === CHAMPIONSHIP_SCREENS.RAISING_HOME)) {
      // TUTORIAL_GRADUATION_20261211: the guided hunt ends here too. Its catch came home, so the gate shows it
      // (not "caught 0"); a session left before the catch has nothing to show and gets no gate, as before.
      const graduation = target === CHAMPIONSHIP_SCREENS.RAISING_HOME ? readGraduation() : null;
      if (!graduation || graduation.caught) {
        huntGate?.dispose();
        huntGate = createHuntGateCurtain({ text: uiText, reducedMotion: prefersReducedMotion(), fx: requestArcadeFx });
        gateOutcome = target === CHAMPIONSHIP_SCREENS.HUNT_RESULT ? 'CATCH' : graduation ? { graduation } : 'EMPTY';
        if (graduation) graduationCardUp = true;
        await huntGate.close();
      }
    }
    view?.dispose?.();
    view = null;
    // The disposed route is no longer mounted, even if navigation returns to
    // it while this load is pending. Keep the clock and queued mounts honest.
    mountedScreen = null;
    if (target !== CHAMPIONSHIP_SCREENS.RAISING_HOME) raisingSource = null;

    if (target === CHAMPIONSHIP_SCREENS.RAISING_HOME) view = await mountRaisingHome();
    else if (target === CHAMPIONSHIP_SCREENS.SHOP) {
      const initialCategory = mountCurrentScreen.pendingShopCategory ?? null;
      mountCurrentScreen.pendingShopCategory = null;
      view = await createShopView({ root, source: expeditionSource, onGachaOpen: () => offerModeCards('GACHA'), initialCategory });
    }
    else if (target === CHAMPIONSHIP_SCREENS.DATABASE) view = await createDatabaseView({ root, source: expeditionSource, isWideLayout: () => portraitFrame.isBrowseWide('DATABASE') });
    else if (target === CHAMPIONSHIP_SCREENS.MEDALS) view = createMedalCollectionView({root, playtestPolicy: FRIENDS_PLAYTEST_POLICY, titles: titleControls(), battleBadges:app.getBattleBadges(), unlockText:badgeUnlockText, calendarKind: app.getTitleCalendarKind?.() ?? 'NATIVE', onExit(){app.leaveScreen();}});
    else if (target === CHAMPIONSHIP_SCREENS.CAGE_EDIT) view = await createCageEditView({
      root, source: expeditionSource,
      openExpansionPreview: () => openRanchExpansionPreview({
        onPurchaseInterest: info => analyticsBridge?.notePurchaseInterest(info)
      })
    });
    else if (target === CHAMPIONSHIP_SCREENS.PARTNER_LIST) view = createPartnerListView({
      root,
      entries: projectRoster(),
      initialInstanceId: (() => { const id = rosterOpenOn; rosterOpenOn = null; return id; })(),
      onRename(instanceId, name) {
        const result = app.renameRosterInstance(instanceId, name);
        if (result.ok) autosave?.request('rename');
        return result.ok ? { ...result, entries: projectRoster() } : result;
      },
      // Pre-update saves may have a local-battle extra move to inspect or unequip.
      arenaMoves: typeof app.getArenaMoveLearning === 'function' ? {
        get: instanceId => app.getArenaMoveLearning(instanceId),
        learn(instanceId, moveId) { const result = app.learnArenaMove(instanceId, moveId); if (result.ok) autosave?.request('arena-move'); return result; }
      } : null,
      onRebirth(instanceId) {
        const result = app.rebirthRaisingPartner(instanceId);
        if (result.ok) autosave?.request('rebirth');
        return result.ok ? { ...result, entries: projectRoster() } : result;
      },
      // LINE_FUSION_20261117 P2: saved partners of the same line feed this partner's Sync EXP, in one save.
      fusion: {
        candidates: (instanceId) => app.getFusionCandidates(instanceId),
        preview: (instanceId, fodderIds, options) => app.previewPartnerFusion(instanceId, fodderIds, options),
        sync: (instanceId) => app.getSyncLevel(instanceId), // R3: stars, cap and meter for the roster line
        // 萃取 (Batch B): the breeder keystone turns the fusion into supplements for the bag.
        extractOpen: () => app.canExtractFusion?.() === true,
        fuse(instanceId, fodderIds, options) {
          const result = app.fusePartners(instanceId, fodderIds, options);
          return result.ok ? { ...result, entries: projectRoster() } : result;
        }
      },
      onBurstForm(instanceId, form) {
        const result = app.setPartnerBurstForm(instanceId, form);
        if (result.ok) autosave?.request('burst-form');
        return result.ok ? { ...result, entries: projectRoster() } : result;
      },
      onToggleEvolutionPin(instanceId, speciesIndex, branchIndex) {
        const result = app.toggleEvolutionPin(instanceId, speciesIndex, branchIndex);
        if (result.ok) autosave?.request('evolution-goal');
        return { ok: result.ok, entries: projectRoster() };
      },
      onSetTrainingTendency(instanceId, kind) {
        const result = kind ? app.setPartnerTrainingTendency(instanceId, kind, { source: 'RANCH_DRILL' }) : app.clearPartnerTrainingTendency(instanceId);
        if (result?.ok) autosave?.request('training-tendency');
        return result?.ok ? { ...result, entries: projectRoster() } : result;
      },
      // CORE_LOOP_ENTRIES_20261130: the partner card's practice shortcut goes with the practice tab.
      onOpenPracticeFor: retiredJourneyTabs(globalThis.location?.search ?? '').includes('PRACTICE') ? null : (instanceId) => {
        pendingJourney = { tab: 'PRACTICE', practiceInstanceId: instanceId };
        app.leaveScreen();
        app.openBattle();
      },
      // Awakening raising (2026-11-02): goal, energy items, core transcendence, battle form and ranch look.
      onAwakening(action, instanceId, value) {
        const result = action === 'target' ? app.setAwakeningTarget(instanceId, value)
          : action === 'feed' ? app.feedAwakening(instanceId, value)
          : action === 'transcend' ? app.transcendPartner(instanceId, value)
          : action === 'battle' ? app.setPartnerBurstForm(instanceId, value)
          : action === 'look' ? app.setPartnerAppearance(instanceId, value)
          : action === 'overdrive' ? app.setPartnerOverdrive(instanceId, value) : { ok: false, reason: 'UNKNOWN_ACTION' };
        if (result?.ok) autosave?.request(`awakening-${action}`);
        return { ...result, entries: projectRoster() };
      },
      onToggleLock(instanceId) {
        const result = app.togglePartnerLock?.(instanceId);
        if (result?.ok) autosave?.request('partner-lock');
        return result?.ok ? { ...result, entries: projectRoster() } : { ok: false };
      },
      onExit() { app.leaveScreen(); },
      onGoSyncTower() { pendingJourney = { tab: 'TOWER' }; app.leaveScreen(); app.openBattle(); },
      onGoHunt() { app.leaveScreen(); expeditionSource?.intents.openGate(); },
      onGoBattle() { app.leaveScreen(); app.openBattle(); }
    });
    else if (target === CHAMPIONSHIP_SCREENS.CHAMPIONSHIP) {
      view = createChampionshipView({
        root,
        source: {
          speciesBody,
          getCategories: () => app.getChampionshipCategories(),
          getRun: () => app.getChampionshipRun(),
          getPartySelection:async()=>({candidates:await app.getBattlePartyCandidates(null),limit:3}),
          intents: {
            open: (category) => app.beginChampionship(category),
            enterRound: ids => enterChampionshipRound(ids),
            // The prize is written at once: closing the page on the coins must not lose them.
            settle: () => { const settled = app.settleChampionship(); if (settled?.ok) { autosave?.request('championship-prize'); autosave?.flush?.(); } return settled; },
            schedule: () => { app.leaveScreen(); if (app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME) app.leaveScreen(); app.openSchedule?.(); },
            leave: () => app.leaveScreen()
          }
        }
      });
    }
    else if (target === CHAMPIONSHIP_SCREENS.SCHEDULE) {
      view = createScheduleView({
        root,
        bits: app.getShopFrame()?.bits ?? null,
        calendar: app.getCalendar(),
        eligibleRecordIndices: app.getAvailableBattleRecordIndices(),
        calendarKind: app.getTitleCalendarKind?.() ?? "NATIVE",
        progress:app.getTitleProgress(),
        onToggleRegistration(recordIndex){app.toggleTitleRegistration(recordIndex);autosave?.request('registration');return app.getTitleProgress();},
        onToggleChampionship(){app.toggleChampionshipRegistration();autosave?.request('registration');return app.getTitleProgress();},
        onExit() { app.leaveScreen(); }
      });
    }
    else if (target === CHAMPIONSHIP_SCREENS.HELP) view = createHelpView({
      root,
      onReplayModeCards(id) { showModeCards({ id, replay: true }); },
      onOpenPlaybook() { openRookiePlaybookModal(); },
      onExit() { app.leaveScreen(); }
    });
    else if (target === CHAMPIONSHIP_SCREENS.TAMER_INFO) {
      // OVL4 0210BB9C reads rank capacity/slots and lifetime completion counters.
      const shopFrame = app.getShopFrame?.() ?? null;
      const titles = titleControls();
      const talentFrame = app.getTamerTalentFrame?.() ?? null;
      const tamerProgress = talentFrame ? {
        level: talentFrame.level,
        shownLevel: talentFrame.overdrive?.open ? talentFrame.level + (talentFrame.overdrive.level ?? 0) : talentFrame.level,
        exp: talentFrame.overdrive?.open ? talentFrame.overdrive.exp : talentFrame.exp,
        next: talentFrame.overdrive?.open ? talentFrame.overdrive.next : talentFrame.next,
        free: talentFrame.free ?? 0,
        crystals: app.getSyncCrystals?.() ?? 0,
        nextLevel: talentFrame.unlock?.nextLevel ?? null,
        nextRank: talentFrame.unlock?.nextRank ?? null
      } : null;
      const tamerView = createTamerInfoView({
        titles,
        root,
        walletBits: Number.isInteger(shopFrame?.bits) ? shopFrame.bits : null,
        titleCount:app.getBattleBadges().filter(id=>id>=0&&id<61).length,
        // Owner 2026-11-04: the cage field shows the land opened with diamonds (product economy).
        landCells:app.getCageEditFrame?.()?.land?.capacity??null,
        ranchCapacity:app.getRanchCapacity?.()??null,
        registeredCount:app.getDatabaseFrame().registeredCount,
        battleRecord:app.getTitleProgress().record??null,
        tamerRank: app.getTamerRank?.() ?? null,
        trainerName:app.getOpeningState()?.trainerName??null,
        partnerSpecies: mainLineActor()?.portrait?.species ?? null,
        tamerProgress,
        onOpenJourneyFeed() { pendingJourney = { tab: 'FEED' }; app.leaveScreen(); app.openBattle(); },
        // Owner 2026-10-29: once the passport is linked the licence no longer reads as a guest pass.
        tamerCard:(card=>{const account=onlineService().state.account,own=onlineConfig.configured?null:card.code;return account?{...card,code:account.tamerCode??own,mode:account.linked?'LINKED':card.mode}:onlineService().state.identity?.isAnonymous===false?{...card,code:own,mode:'LINKED'}:{...card,code:own};})(futureSystems().social.getTamerCard({trainerName:app.getOpeningState()?.trainerName??''})),
        renderOnline: shell => renderTamerOnline(shell, titles),
        onExit() { app.leaveScreen(); }
      });
      // The passport and dock subscribe to the cloud service; they leave with the screen.
      view = Object.freeze({ ...tamerView, dispose() { disposeTamerOnline(); tamerView.dispose(); } });
    }
    else if (target === CHAMPIONSHIP_SCREENS.GATE_SELECT) view = await mountGateSelect();
    else if (target === CHAMPIONSHIP_SCREENS.HUNT_LOADOUT) view = await createHuntLoadoutView({
      root,
      source: expeditionSource,
      onOpenShop(el) {
        if (refusedByGoal('SHOP', el)) return;
        mountCurrentScreen.pendingShopCategory = 'HUNT_ITEMS';
        for (let step = 0; step < 4 && app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME; step += 1) app.leaveScreen();
        expeditionSource?.intents?.openShop?.();
      }
    });
    else if (target === CHAMPIONSHIP_SCREENS.HUNT_FIELD) view = await mountHuntField();
    else if (target === CHAMPIONSHIP_SCREENS.HUNT_RESULT) view = await mountHuntResult();
    else if (target === CHAMPIONSHIP_SCREENS.BATTLE_SELECT) view = await mountBattleSelect();
    else if (target === CHAMPIONSHIP_SCREENS.BATTLE_FIELD) view = await mountBattleField();
    else if (target === CHAMPIONSHIP_SCREENS.BATTLE_RESULT) view = await mountBattleResult();
    mountedScreen = target;
    // The screen that just left may have dropped partner bodies without disposing them; a
    // looping body still holds its Web Animation, which keeps the whole old subtree alive.
    releaseDetachedActionPortraits();
    syncMusic();
    screenChangedAt = performance.now();
    // One attribute every screen carries, whichever view family drew it. The
    // views' own data-screen stays theirs (the status bar also carries one).
    root.dataset.activeScreen = target;
    if (target === CHAMPIONSHIP_SCREENS.CAGE_EDIT && app.getScreen() === target) offerModeCards('CAGE_LAYOUT');
    if (returningFromBrowse && target === CHAMPIONSHIP_SCREENS.RAISING_HOME && app.getScreen() === target) {
      document.querySelector('button[data-menu-id="SYSTEM"]')?.focus({preventScroll:true});
    }
    if (typeof recordSessionScreenMounted === "function") recordSessionScreenMounted(target);
    recoveryDiagnostics.record('SCREEN');
  } catch (error) {
    recoveryDiagnostics.record('LOAD_FAILED', { area: 'screen', error });
    console.warn('CHAMPIONSHIP_SCREEN_LOAD', error);
    // A queued newer route owns its UI. Otherwise mount a non-playable error
    // view so neither a blank page nor the clock can treat failure as ready.
    if (app.getScreen() === target) {
      view?.dispose?.();
      view = createScreenLoadRecoveryView(error);
      mountedScreen = target;
      root.dataset.activeScreen = target;
    }
  } finally {
    release();
    if (huntGate && gateOutcome) settleHuntGate(huntGate, gateOutcome);
    gateOutcome = null;
  }

  // A mode asked for from a briefing opens once the battle menu, and the key it goes through, are on the page.
  if (pendingBattleMode && mountedScreen === CHAMPIONSHIP_SCREENS.BATTLE_SELECT) { const mode = pendingBattleMode; pendingBattleMode = null; enterBattleMode(mode); }
  // A screen change that arrived while this mount was in flight.
  if (app.getScreen() !== mountedScreen) await mountCurrentScreen();
}

// Hunt end gate state; declared beside the mount that drives it.
let huntGate = null, gateOutcome = null;
/** Open the hunt end gate onto the mounted result; with no catch, the gate shows "caught 0" first. */
function settleHuntGate(gate, outcome) {
  void (async () => {
    if (outcome === 'EMPTY') await gate.showEmptyResult({ find: app.getLastHuntScavenge?.() ?? null });
    else if (outcome?.graduation) {
      const index = juicySpeciesIndex(outcome.graduation.caughtSpeciesId);
      await gate.showResult({ kicker: uiText('狩獵結算'), count: 1, countLabel: uiText('捕獲 {count} 隻', { count: 1 }),
        notes: [index === null ? null : uiText('FIRST_STEPS_CAUGHT', { name: speciesName(index) })], button: uiText('返回牧場'),
        portrait: index === null ? null : speciesBody({ species: index, width: 132, height: 112, className: 'cm-hunt-gate__body', lazy: false }) });
    }
    // PLAY_FINDINGS_20261222: the ranch was mounted behind the closed gate, and its partner strolled off while the
    // player read the result: look at the partner again before the gate opens, or it opens on bare ground.
    const ranch = view?.storyStage, partner = ranch?.getFrame?.()?.residents?.[0]?.creatureId;
    if (partner) ranch.field?.focusResident?.(partner, { reducedMotion: true, center: true });
    await gate.open();
    if (huntGate === gate) huntGate = null;
    if (outcome?.graduation) graduationCardUp = false;
  })().catch(() => { gate.dispose(); if (huntGate === gate) huntGate = null; graduationCardUp = false; });
}

// An explicit acceptance-testing grant, off unless the address asks for it.
// It grants the three resources the original's rules read and changes none of
// the rules, so a gate that opens here opened through its own admission check.
function applyQaUnlockIfRequested() {
  if (!qaUnlockRequested(globalThis.location?.search ?? "")) return;
  const granted = applyQaUnlock(app, listChampionshipGates());
  console.info("CHAMPIONSHIP_QA_UNLOCK", granted);
}

function resumeTutorialPresentation() {
  if (!tutorialPreview && !root.hidden && mountedScreen === app.getScreen() && view?.isPlayable !== false
    && app.getInteractiveTutorial()?.finished === false) {
    tutorialPreview = mountInteractiveTutorialPreview({ app, preview: isInteractiveTutorialPreviewLocation(location) });
  }
}

async function openGameplay({ beforeFirstMount = null } = {}) {
  stopRanchTitlePreload();
  tutorialPreview?.dispose();tutorialPreview=null;
  unsubscribeTutorialTools?.();unsubscribeTutorialTools=null;toolbar?.setTutorialTool(null);
  titleScreen.hidden = true;
  root.hidden = false;
  applyQaUnlockIfRequested();

  unsubscribeExpedition?.();
  unsubscribeScreen?.();
  unsubscribeCalendar?.();
  autosave?.dispose();
  // While a confirmation is open the player is still deciding: wait for it.
  autosave = createAutosaveScheduler({ route: () => (isChoiceDialogOpen() ? null : safeSaveRoute()), onChange: () => refreshStatusBar() });
  // A purchase, a confirmed cage layout or a Database rename asks for a save.
  expeditionSource = createGateHuntPresentationSource(app, { onCommitted: (reason) => autosave?.request(reason),
    getHuntViewportLayout: () => huntLayout.getLayout(app.getHuntRuntime()), buyFounderPack: () => buyFounderPack(), buyLandPack: () => buyLandPack() });
  startFounderSale();

  // One subscription repaints the mounted view; a screen change swaps it.
  unsubscribeExpedition = expeditionSource.subscribe((frame) => {
    refreshStatusBar();
    if (frame.screen === CHAMPIONSHIP_SCREENS.HUNT_FIELD || frame.screen === CHAMPIONSHIP_SCREENS.HUNT_LOADOUT) {
      recordSessionScreenMounted(frame.screen);
    }
    if (frame.screen !== mountedScreen) return;
    if (frame.screen === CHAMPIONSHIP_SCREENS.RAISING_HOME) return;
    view?.render?.(frame);
  });
  let calendarKey = "";
  async function refreshCalendarViews() {
    const calendar = app.getCalendar();
    const key = `${calendar.year}:${calendar.season}:${calendar.dayOfSeason}:${calendar.clockMinutes}:${app.getTamerRank()}`;
    if (key === calendarKey) return;
    calendarKey = key;
    refreshStatusBar();
    if (mountedScreen !== app.getScreen()) return;
    if (app.getScreen() === CHAMPIONSHIP_SCREENS.SCHEDULE) {
      view?.render?.({ calendar, eligibleRecordIndices: app.getAvailableBattleRecordIndices(),progress:app.getTitleProgress() });
    } else if (app.getScreen() === CHAMPIONSHIP_SCREENS.BATTLE_SELECT&&!app.getInteractiveTutorialBattle()) {
      const current = (await loadBattleRuntime())({ schedule: app.getBattleSchedule(), mode:1, battleType:0 });
      view?.render?.({ matches: current.listMatches() });
      current.dispose();
    }
  }
  unsubscribeScreen = app.subscribeScreen(() => {
    briefingRun.moved();
    // A story-theater chapter keeps its chart while its battle runs on the battle screens.
    if (app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME && !vnRun) closeStoryMap();
    followStoryBattle();
    syncMusic(); refreshStatusBar(); refreshToolbarMode(); void refreshCalendarViews(); void mountCurrentScreen();
    endRankUpOffCalm();
    offerRankUp();
  });
  // Care EXP, a journey star and a tower clear change no screen: the app says when one of them raised the rank.
  unsubscribeRankUp?.(); unsubscribeRankUp = app.subscribeRankUp?.(() => offerRankUp()) ?? null;
  offerRankUp(); // the first read takes the loaded rank as the one already shown
  let calendarSession=null,stopCalendarSession=null;
  const bindCalendarSession=()=>{
    const next=app.getSession();
    if(next===calendarSession)return;
    stopCalendarSession?.();calendarSession=next;
    stopCalendarSession=next?.subscribeRaisingHome(refreshCalendarViews)??null;
    calendarKey="";
  };
  bindCalendarSession();
  const stopCalendarRebind=app.subscribeRaising(()=>{bindCalendarSession();if(app.getSession())void refreshCalendarViews();});
  unsubscribeCalendar=()=>{stopCalendarSession?.();stopCalendarRebind();calendarSession=null;};
  unsubscribeHud?.();
  {
    const stopShop = app.subscribeShop(refreshStatusBar);
    // Any successful write (autosave, page hide, Save & Quit, the day change,
    // the hunt's home commit) covers every change made before it.
    const stopSave = app.savePort?.subscribe?.((status) => {
      if (status?.phase === "SAVED") { autosave?.settled(); cloudBackup?.request(); }
      refreshStatusBar();
    });
    unsubscribeHud = () => { stopShop?.(); stopSave?.(); };
  }

  if (!statusBar) {
    // No End Day here any more: the original puts it in the toolbar's
    // MANAGEMENT submenu, and that is where it now lives.
    statusBar = createChampionshipStatusBar({ root: document.body,
      // Today's title matches open the same Battle menu the System menu reaches.
      onOpenMatches: () => { if (!app.hasRaisingPresentation() && app.getScreen() === CHAMPIONSHIP_SCREENS.RAISING_HOME) app.openBattle(); },
      onOpenSave: () => { void openSaveDetails(); } });
  }
  if (!toolbar) {
    toolbar = createChampionshipToolbar({
      responsiveLayout: RESPONSIVE_LAYOUT_CANDIDATE,
      root: document.body,
      onMenuEntry: runToolbarMenuEntry,
      relabelEntry: entry => entry.id === "endDay" && app.getClockPolicy?.() === "REALTIME_V1"
        ? { ...entry, label: "讓拍檔休息", hint: "讓牧場的拍檔躺下休息" } : null,
      getTutorialCheckpoint:()=>app.getInteractiveTutorial()?.checkpoint??null,
      onToolChange:(tool,context)=>{if(context?.userInitiated)app.selectInteractiveTutorialTool(tool,context.checkpoint);},
      getFoodStock:()=>raisingToolStock(app.getShopFrame()?.listings??[]),
      subscribeInventory:listener=>app.subscribeShop(listener),
      // Owner 2026-10-29: the System menu ends with the passport strip and the community dock.
      menuExtras: systemMenuExtras,
      // GOAL_CHAIN_20261211: destinations a new player's goal still holds wear a padlock and answer with the goal.
      getEntryLock: (entryId) => (TOOLBAR_ENTRY_FEATURE[entryId] ? heldFeature(TOOLBAR_ENTRY_FEATURE[entryId]) : null),
      onLockedEntry: (entry, lock) => refuseFirstStepLock(document.body, lock)
    });
  }
  listenPartnerFinds();
  // Loopback review only (?partnerLifeQa): pay one stroll find for the selected
  // partner so the flight to the toolbar can be checked. Public hosts never bind it.
  if (["localhost", "127.0.0.1", "[::1]", "::1"].includes(location.hostname) && new URLSearchParams(location.search).has("partnerLifeQa"))
    globalThis.__championshipPartnerLifeQa = { grant: (reward, partnerB = null) => app.grantStrollDiscoveryReward({ partnerId: app.getSelectedCreatureId(), reward, partnerB, quantity: partnerB ? 2 : 1 }),
      frame: () => app.getPartnerLifeFrame(), reading: () => app.getPartnerReading(app.getSelectedCreatureId()) };
  // Loopback gates only: a gate written for the open ranch retires the new player's goal chain on its fresh
  // game (tests/championship-browser-opening.cjs), and the goal gates read the frame. Public hosts never bind it.
  if (["localhost", "127.0.0.1", "[::1]", "::1"].includes(location.hostname))
    globalThis.__championshipGoalsQa = { retire: () => { const retired = app.retireFirstSteps(); toolbar?.refreshEntryLocks(); return retired; },
      frame: () => app.getFirstSteps(), locks: () => app.getFirstStepLocks().map((lock) => lock.feature),
      // FIRST_HINTS_20261212: the hint the screen in front still owes, and the first partner's cage (so a gate
      // can lay a dropping where the partner lives).
      hintDue: () => app.getFirstHint()?.id ?? null,
      homeCage: () => app.getRaisingActorFrame(app.getRaisingInstances()[0]?.instanceId)?.cageDefinitionIndex ?? null,
      openBriefing: (id) => showUnlockBriefing({ id, replay: true, onGo: openBriefingDestination }),
      openPlaybook: () => openRookiePlaybookModal(),
      // MODE_CARDS_20261212: the modes whose first-visit cards this game still owes.
      cardsDue: () => MODE_CARD_IDS.filter((id) => app.getModeCardsDue(id)) };
  // Loopback review only (?gachaQa): top up gacha tickets so the machine, the ten-pull
  // stage and the synthesizer can be checked on an isolated QA save. Public hosts never bind it.
  if (["localhost", "127.0.0.1", "[::1]", "::1"].includes(location.hostname) && new URLSearchParams(location.search).has("gachaQa"))
    globalThis.__championshipGachaQa = { grantTickets: (amount) => app.grantGachaTickets(amount, 'QA'), frame: () => app.getCyberGachaFrame() };
  // Loopback review only (?ranchCrowdQa, RANCH_CROWD_20261206): every partner's state and position, so a crowded
  // ranch can be checked for partners that stop walking. Public hosts never bind it.
  if (["localhost", "127.0.0.1", "[::1]", "::1"].includes(location.hostname) && new URLSearchParams(location.search).has("ranchCrowdQa"))
    globalThis.__championshipRanchCrowdQa = { actors: () => app.getRaisingInstances().map((entry) => {
      const actor = app.getRaisingActorFrame(entry.instanceId);
      return actor ? { id: entry.instanceId, state: actor.state, mode: actor.mode, positionQ12: actor.positionQ12 ? [...actor.positionQ12] : null } : null;
    }).filter(Boolean) };
  // Loopback review only (?gradeQa): read a partner's grade, so the S/UR aura can be checked.
  if (["localhost", "127.0.0.1", "[::1]", "::1"].includes(location.hostname) && new URLSearchParams(location.search).has("gradeQa"))
    globalThis.__championshipGradeQa = { grade: (id) => app.getPartnerGrade?.(id) ?? null, starLights:()=>gradeQaRanchScene?.getDiagnostics?.()?.starLights??[], ranch: () => gradeQaRanchScene?.getDiagnostics?.()?.gradeAuras ?? null };
  // Loopback review only (?syncQa): crystal points and feeding, so the level-up panel can be checked.
  if (["localhost", "127.0.0.1", "[::1]", "::1"].includes(location.hostname) && new URLSearchParams(location.search).has("syncQa"))
    globalThis.__championshipSyncQa = { grant: (n) => app.grantSyncCrystals(n), feed: (id, n) => app.feedSyncCrystals(id, n), level: (id) => app.getSyncLevel(id), partners: () => app.getBattlePartyCandidates(null),
      // UNIFIED_MOVES_20261118: the learned arena move each local party member carries into battle
      party: (ids) => app.prepareBattleParty(null, ids, { sync: { capped: false } }).then(p => p.ok ? p.individuals.map(i => i.arenaMoveRecord ?? null) : p) };
  // Loopback review only (?diamondQa): automation items into the bag, and the land / badge readouts.
  if (["localhost", "127.0.0.1", "[::1]", "::1"].includes(location.hostname) && new URLSearchParams(location.search).has("diamondQa"))
    globalThis.__championshipDiamondQa = { grant: (id, n = 1) => app.grantAutomationItem(id, n, 'QA'), cage: () => app.getCageEditFrame(),
      badges: () => app.getCageAutomationFrame(), events: () => app.getAutomationEvents(), rewards: () => app.getDiamondRewards(),
      saveStatus: () => app.savePort.getStatus(),
      // AUTO_CARE_3D_20261103: the 3D machines and a deploy, for the ranch review.
      autoCare: () => app.getAutoCareFrame(), deploy: (coreId, instanceId) => app.gachaDeployCore(coreId, instanceId) };
  refreshStatusBar();
  refreshToolbarMode();

  let previousTutorialTool=null;
  const refreshTutorialTools=()=>{
    const tutorial=app.getInteractiveTutorial(),active=tutorial&&!tutorial.finished&&app.getScreen()===CHAMPIONSHIP_SCREENS.RAISING_HOME;
    const next=active?tutorial.tool:null,key=active?tutorial.checkpoint.stage+":"+tutorial.checkpoint.message:null;
    if(key===previousTutorialTool)return;
    syncMusic(); previousTutorialTool=key;toolbar.setTutorialTool(next,{select:tutorial?.selectTool??true,key,menuEntry:tutorial?.menuEntry});
  };
  unsubscribeTutorialTools=app.subscribeRaising(refreshTutorialTools);
  refreshTutorialTools();
  // Auto-resume moves to its screen here, so the ranch is not built only to be torn down.
  if (typeof beforeFirstMount === 'function') {
    try { await beforeFirstMount(); } catch (error) { console.warn('CHAMPIONSHIP_RESUME_ROUTE_FALLBACK', error); }
  }
  mountedScreen = null;
  await mountCurrentScreen();
  resumeTutorialPresentation();
  // Back from Google / Facebook / Discord (cloud configured only): finish the link inside the open session.
  takeOnlineAuthReturn();
}

/**
 * Toolbar mode by screen.
 *
 * ROM_VERIFIED: mode 1 is TRAINING_RAISING (called by OVL18) and mode 2 is HUNT
 * (called by OVL0). No other overlay calls the toolbar initializer, so every
 * other screen hides the bar rather than inventing a third mode.
 */
function refreshToolbarMode() {
  if (!toolbar) return;
  const screen = app.getScreen();
  if (screen === CHAMPIONSHIP_SCREENS.RAISING_HOME) { toolbar.setMode(TOOLBAR_MODES.TRAINING); watchFriendRequests(); }
  // The active Hunt presenter already exposes the equipped controllers. The
  // historical neutral eight-slot rail has no commands and duplicated it.
  else if (screen === CHAMPIONSHIP_SCREENS.HUNT_FIELD && !app.getHuntRuntime()?.getToolState?.()) toolbar.setMode(TOOLBAR_MODES.HUNT);
  else toolbar.setMode(null);
}

/**
 * The bag (Owner 2026-11-03): supplies, chips, metals and automation, each usable in place. Chips,
 * metals and cores go through the app's gacha intents (they save first); a supply picks its tool.
 * `cm-open-backpack` opens it from a partner card with that partner chosen.
 */
function openBackpack({ tab = 'supplies', partnerId = null } = {}) {
  void openRanchBackpack({
    getShopFrame: () => app.getShopFrame(),
    getGachaFrame: () => { try { return app.getCyberGachaFrame?.() ?? null; } catch { return null; } },
    getSuppliesFrame: () => app.getSuppliesFrame?.() ?? null,
    tab, partnerId,
    intents: {
      buySupply: (id, quantity) => app.buySupply(id, quantity),
      useSupernovaAlloy:(id,star)=>app.useSupernovaAlloy(id,star),
      useSupply: (id, instanceId) => app.useSupply(id, instanceId),
      unequipSupply: (id, instanceId) => app.unequipSupply(id, instanceId),
      useItem: (itemId, instanceId, options) => app.gachaUseItem(itemId, instanceId, options),
      reshape: (instanceId, personality) => app.gachaReshapePersonality(instanceId, personality),
      imprintScroll: (instanceId, grade, slot) => app.gachaImprintScroll(instanceId, grade, slot),
      engraveScroll: (scrollId, instanceId, slot) => app.gachaEngraveScroll(scrollId, instanceId, slot),
      deployCore: (coreId, cageId) => app.gachaDeployCore(coreId, cageId),
      disarm: (itemId) => app.gachaDisarmItem(itemId),
      selectTool: (toolId) => { if (app.getScreen() === CHAMPIONSHIP_SCREENS.RAISING_HOME) document.querySelector(`.cm-toolbar [data-tool-id="${toolId}"]`)?.click(); },
      openFacilities: () => { if (app.getScreen() === CHAMPIONSHIP_SCREENS.RAISING_HOME && !refusedByGoal('CAGE_LAYOUT')) expeditionSource?.intents.openCageEdit(); },
      openHunt: () => { if (app.getScreen() === CHAMPIONSHIP_SCREENS.RAISING_HOME) expeditionSource?.intents.openGate(); }
    }
  });
}
document.addEventListener('cm-open-backpack', (event) => openBackpack(event.detail ?? {}));

/** Act on a submenu entry. Entries with no destination yet never reach here. */
function runToolbarMenuEntry(entry,context={}) {
  if(app.getInteractiveTutorial()&&!app.getInteractiveTutorial().finished){app.openInteractiveTutorialMenu(entry.id,context.checkpoint);return;}
  if(app.hasRaisingPresentation())return;
  // Product-authored System entry (2026-09-29): the settings screen. It opens
  // over the current screen and changes nothing in the session.
  // Focus returns to the Menu button: the menu item itself is gone by then.
  if (entry.action === "OPEN_SETTINGS") { openSettings(document.querySelector('.cm-toolbar__cell[data-menu-id="SYSTEM"]')); return; }
  // Owner 2026-10-27: the bag and the discovery journal, from the System menu.
  if (entry.action === "OPEN_BACKPACK") { openBackpack(); return; }
  if (entry.action === "OPEN_RANCH_JOURNAL") { document.dispatchEvent(new CustomEvent(RANCH_JOURNAL_OPEN_EVENT)); return; }
  if (entry.action === "OPEN_STORY") { openStoryMap({ source: 'menu' }); return; }
  if (entry.action === "OPEN_FRIENDS") { ensureFriendsDrawer().open(); return; }
  if (entry.action === "OPEN_TITLES") { void titleControls().open(); return; }
  if (entry.action === "OPEN_ACCOUNT") { openSettings(document.querySelector('.cm-toolbar__cell[data-menu-id="SYSTEM"]'), 'data'); return; }
  if (entry.action === "END_DAY") {
    app.requestRaisingDayEnd();
    clockDriver?.reset();
    refreshStatusBar();
    return;
  }
  if (entry.action === "SAVE_AND_QUIT") {
    try {
      if (app.save().phase === "SAVED") void returnToTitle().catch(error=>console.warn(error));
    } catch (error) {
      console.warn(`CHAMPIONSHIP_SAVE_AND_QUIT: ${error.message}`);
    }
    return;
  }
  if (entry.screen === CHAMPIONSHIP_SCREENS.CAGE_EDIT) expeditionSource?.intents.openCageEdit();
  else if (entry.screen === CHAMPIONSHIP_SCREENS.DATABASE) expeditionSource?.intents.openDatabase();
  else if (entry.screen === CHAMPIONSHIP_SCREENS.SHOP) expeditionSource?.intents.openShop();
  else if (entry.screen === CHAMPIONSHIP_SCREENS.GATE_SELECT) expeditionSource?.intents.openGate();
  else if (entry.screen === CHAMPIONSHIP_SCREENS.BATTLE_SELECT) app.openBattle();
  else if (entry.screen === CHAMPIONSHIP_SCREENS.PARTNER_LIST) app.openPartnerList();
  else if (entry.screen === CHAMPIONSHIP_SCREENS.SCHEDULE) app.openSchedule();
  else if (entry.screen === CHAMPIONSHIP_SCREENS.HELP) app.openHelp();
  else if (entry.screen === CHAMPIONSHIP_SCREENS.MEDALS) app.openMedals();
  else if (entry.screen === CHAMPIONSHIP_SCREENS.TAMER_INFO) app.openTamerInfo();
}

/**
 * Owner 2026-09-16: the Raising Home SAVE button is gone, so the session is
 * written when the page goes away instead. A phone browser discards a
 * backgrounded tab without warning, and Save & Quit is otherwise the only way
 * back to disk. A real-time save and an account sign-in are the intended
 * replacements; this is the bridge to them.
 *
 * It carries the guards the button had: Raising Home only, and never while a
 * day change, an evolution, a confirmation or a letter owns the screen. The
 * port refuses outright during a battle or a hunt commit, so a refusal is
 * logged rather than shown -- the player has already left the page.
 */
// Owner 2026-09-28 QA: a purchase made in the Shop was lost when the page was
// left from the Shop, because only Raising Home wrote on hide. These screens
// hold no half-finished transaction: whatever they changed (a purchase, a
// confirmed cage layout, a rename, a registration) is already complete in the
// session, so writing it is what Save & Quit would do. The Hunt field, a
// capture waiting on the memory card and a running or unsettled battle stay
// excluded -- the save port refuses those anyway, and the hunt's entry fee
// must not persist without the hunt it paid for.
// 2026-09-29: the battle result joins them. It mounts only after the match
// has settled (prize, rank and titles are already in the session), so a page
// closed on the result no longer loses the win; app.save() still refuses any
// battle that is running or unsettled.
const HIDE_SAVE_SCREENS = new Set([
  CHAMPIONSHIP_SCREENS.SHOP, CHAMPIONSHIP_SCREENS.DATABASE, CHAMPIONSHIP_SCREENS.MEDALS, CHAMPIONSHIP_SCREENS.CAGE_EDIT,
  CHAMPIONSHIP_SCREENS.PARTNER_LIST, CHAMPIONSHIP_SCREENS.SCHEDULE, CHAMPIONSHIP_SCREENS.HELP,
  CHAMPIONSHIP_SCREENS.TAMER_INFO, CHAMPIONSHIP_SCREENS.GATE_SELECT, CHAMPIONSHIP_SCREENS.HUNT_LOADOUT,
  CHAMPIONSHIP_SCREENS.BATTLE_SELECT, CHAMPIONSHIP_SCREENS.CHAMPIONSHIP, CHAMPIONSHIP_SCREENS.BATTLE_RESULT
]);

/**
 * The save call for the current screen, or null when writing now would not be
 * safe. Shared by the page-hide save and the autosave after important
 * operations, so both obey the same guards: Raising Home only between its
 * lifecycle moments (a day change, an evolution, a confirmation or a letter
 * owns the screen), other screens only from the list above.
 */
function safeSaveRoute() {
  if (!app || !mountedScreen || mountedScreen !== app.getScreen()) return null;
  if (mountedScreen === CHAMPIONSHIP_SCREENS.RAISING_HOME) {
    if (!raisingSource) return null;
    const lifecycle = raisingSource.getFrame()?.lifecycle;
    if (lifecycle?.day || lifecycle?.evolution || lifecycle?.confirmation) return null;
    const mailbox = lifecycle?.mailbox;
    if (mailbox?.queue?.some((entry) => entry.id === mailbox.activeId)) return null;
    return () => raisingSource.intents.requestSave();
  }
  if (!HIDE_SAVE_SCREENS.has(mountedScreen) || app.hasRaisingPresentation()) return null;
  return () => app.save();
}

function autosaveOnHide() {
  if (cloudRestorePending) return;
  const route = safeSaveRoute();
  try { route?.(); }
  catch (error) { console.warn(`CHAMPIONSHIP_AUTOSAVE_ON_HIDE: ${error.message}`); }
  cloudBackup?.flush();
}

/**
 * What "saved" means in this build, from the save indicator: where this save
 * is kept, and when the cloud last took a copy of it. A failed write offers
 * the port's own retry, which rebuilds the current session rather than
 * replaying stale bytes.
 */
async function openSaveDetails() {
  const status = app?.savePort?.getStatus?.();
  if (!status) return;
  // The save time in the reader's own date and clock format.
  const when = status.savedAt ? formatDateTime(status.savedAt) : null;
  const where = cloudSaveLine() ?? uiText("存檔只保存在這台裝置的這個瀏覽器。目前沒有帳號或雲端同步，換裝置或清除網站資料後無法取回。");
  const how = uiText("購買、改名、確認設施配置、報名與對戰結算後會自動保存；離開頁面、換日與「保存並結束」也會保存。");
  if (status.phase === "SAVE_FAILED") {
    const reason = uiText(status.lastCode === "CHAMPIONSHIP_MODERN_SAVE_CONFLICT"
      ? "另一個分頁已寫入較新的存檔，這個分頁不會覆蓋它。請關閉其他分頁後重新開啟遊戲。"
      : "這次沒有寫入本機存檔。可以再試一次；若仍失敗，請確認瀏覽器沒有封鎖網站資料或處於私密瀏覽。");
    const choice = await showChoiceDialog({
      title: uiText("保存失敗"),
      message: `${reason}\n${when ? uiText('SAVE_LAST_SUCCESS', {time: when}) : uiText('SAVE_NO_SUCCESS')}\n${where}`,
      actions: status.canRetry
        ? [{ id: "close", label: uiText("關閉"), tone: "secondary" }, { id: "retry", label: uiText("再試一次"), tone: "primary" }]
        : [{ id: "close", label: uiText("關閉"), tone: "secondary" }],
      cancelId: "close"
    });
    if (choice === "retry") {
      try { app.persistenceFacade().retry(); } catch (error) { console.warn(`CHAMPIONSHIP_SAVE_RETRY: ${error.message}`); }
      refreshStatusBar();
    }
    return;
  }
  const pending = (autosave?.inspect().pending.length ?? 0) > 0;
  const state = pending ? `${uiText('SAVE_PENDING')}\n${when ? uiText('SAVE_LAST_SUCCESS', {time: when}) : uiText('SAVE_NO_SUCCESS')}`
    : status.phase === "DIRTY" ? (when ? uiText("上次寫入後遊戲又有進展（上次：{time}）。", { time: when }) : uiText("上次寫入後遊戲又有進展。"))
    : (when ? uiText("已存到本機（{time}）。", { time: when }) : uiText("已存到本機。"));
  await showChoiceDialog({ title: uiText("存檔狀態"), message: `${state}\n${how}\n${where}`, actions: [{ id: "close", label: uiText("知道了"), tone: "primary" }], cancelId: "close" });
}

/** Save & Quit returns to the title, which is where the original ends a session. */
async function returnToTitle(source = 'save-and-quit') {
  recoveryDiagnostics.record('TITLE_RETURN',{source,phase:'start'});
  sessionCheckpoint?.clear();
  console.info('CHAMPIONSHIP_TITLE_RETURN', { source, screen: app.getScreen(), stack: new Error().stack });
  closeStoryMap();
  clearRankUp();
  briefingRun.drop(); pendingBattleMode = null; mountCurrentScreen.pendingShopCategory = null;
  tutorialPreview?.dispose();tutorialPreview=null;
  unsubscribeTutorialTools?.();unsubscribeTutorialTools=null;toolbar?.setTutorialTool(null);
  clockDriver?.setActive(false);
  autosave?.dispose();autosave=null;
  statusBar?.dispose();statusBar=null;
  unsubscribeScreen?.();
  unsubscribeScreen = null;
  unsubscribeExpedition?.();
  unsubscribeExpedition = null;
  unsubscribeCalendar?.();
  unsubscribeCalendar = null;
  unsubscribeHud?.();
  unsubscribeHud = null;
  toolbar?.setMode(null);
  battleRuntime?.dispose();
  battleRuntime = null;
  battleAttemptId = null;
  await Promise.resolve(view?.dispose?.()).catch(() => {});
  view = null;
  mountedScreen = null;
  await app.dispose();
  root.hidden = true;
  titleScreen.hidden = false;
  openingPresentation.reset();loginButton.hidden=false;titleActions.hidden=true;
  if (titleSettingsButton) titleSettingsButton.hidden = false;
  newGameButton.disabled = false;
  refreshContinue();
  recoveryDiagnostics.record('TITLE_RETURN',{source,phase:'done'});
  scheduleRanchTitlePreload();
}

/**
 * The roster the Digimon screen lists.
 *
 * One instance resolver shared with Raising Home. Species classification is
 * catalog data; individual values come from the canonical persisted profile.
 */
function projectRoster() {
  const snapshot = app.getSnapshot();
  if (!snapshot) return [];
  const build = ({ instanceId, displayName, speciesId, profile, source }) => {
    const identity = lookupSpeciesIdentity(productEntities, speciesId);
    return {
      displayName: raisingDisplayName({ displayName, speciesId, source }),
      instanceId,
      // The starter's name is set by the opening; collected ones can be renamed.
      bloodline: app.getPartnerBloodline?.(instanceId) ?? null,
      // LINE_FUSION_20261117: S/A/B/C from the hunt; null for a partner caught before grades, hatched or from the gachapon.
      grade: app.getPartnerGrade?.(instanceId)?.grade ?? null,
      // PARTNER_LOCK_20261227: protection lock prevents accidental fusion fodder or release.
      locked: app.isPartnerLocked?.(instanceId) === true,
      // CORE_LOOP_CONVERGENCE_20261130: how far its six stats have come (the partner list draws it as a hexagon).
      arenaProfile: app.getArenaPartnerProfile?.(instanceId) ?? null,
      // OWNER_APPROVED_ADAPTATION 2026-11-02: the 成熟期 partner's burst forms and their progress.
      burst: app.getPartnerBurst?.(instanceId) ?? null,
      awakening: app.getPartnerAwakening?.(instanceId) ?? null,
      evolutionCompass: app.getPartnerEvolutionCompass?.(instanceId, {
        pinnedBranchIndex: app.getEvolutionPin?.(instanceId, profile?.speciesIndex ?? null) ?? null
      }) ?? null,
      identityCard: app.getPartnerIdentityCard?.(instanceId) ?? null,
      trainingTendency: app.getPartnerTrainingTendency?.(instanceId) ?? null,
      renameable: source?.kind !== "STARTER"
        && Boolean(app.getRaisingState()?.collection?.some((entry) => entry.instanceId === instanceId)),
      stats: profile,
      identity: identity && {
        ...identity,
        // Eggs (0..7) and the four past the run carry no name; absent, not blank.
        speciesName: speciesName(identity.recordIndex, null),
        familyOrdinal: identity.familyBits === 0 ? null : 32-Math.clz32((identity.familyBits & -identity.familyBits)>>>0)
      }
    };
  };
  return app.getRaisingInstances().map(build);
}

/** Repaint the four info_bar fields from the R2 snapshot and the current screen. */
// Real-time ranch light: morning, day, dusk or night over the field (styles.css), refreshed with the status bar.
function syncDayPeriod() {
  let day = null;
  try { day = app?.getDayPeriod?.() ?? null; } catch { day = null; }
  if (day) { document.body.dataset.dayPeriod = day.period; document.body.dataset.nightNap = String(day.nightNap); }
  else { delete document.body.dataset.dayPeriod; delete document.body.dataset.nightNap; }
}

function refreshStatusBar() {
  syncDayPeriod();
  settingsPanel?.refreshSaveStatus?.();
  // Cyber Gachapon: unspent tickets glow on the Shop button (10 after the welcome grant).
  try {
    const tickets = String(app?.getGachaTickets?.() ?? 0);
    for (const button of document.querySelectorAll('[data-quick-id="shop"], [data-entry-id="shop"]')) {
      button.dataset.gachaTickets = tickets;
      let badge = button.querySelector(':scope > .cm-gacha-dock-badge');
      if (!badge) { badge = document.createElement('span'); badge.className = 'cm-gacha-dock-badge'; badge.setAttribute('aria-hidden', 'true'); button.append(badge); }
      paintGachaTicketBadge(badge, tickets);
    }
  } catch { /* the badge is decoration only */ }
  if (!statusBar) return;
  const screen = app.getScreen();
  const snapshot = app.getSession()?.getRaisingHomeSnapshot?.() ?? null;
  const reading = { screen };
  if (snapshot) {
    const display = app.getCalendar();
    reading.seasonName = display.seasonName;
    reading.dayNumber = display.dayNumber;
    reading.time = display.time;
    // Product readouts on the same bar (2026-09-29): bits held, today's title
    // matches (the same capped list the Battle menu shows), the save state.
    const shop = app.getShopFrame();
    reading.bits = shop?.bits ?? null;
    reading.testDiamonds = shop?.testDiamonds ?? 0;
    reading.todayMatches = Math.min(app.getAvailableBattleRecordIndices().length, BATTLE_MATCH_LIST_CAP);
    const status = app.savePort?.getStatus?.() ?? null;
    reading.save = status ? { ...status, autosavePending: (autosave?.inspect().pending.length ?? 0) > 0 } : null;
    if (status?.phase === 'SAVED') storageDurability.requestOnce();
  }
  statusBar.render(reading);
  // A day may only be closed from the Training side, matching where the
  // original puts the submenu that carries it.
  statusBar.setEndDayEnabled(
    screen === CHAMPIONSHIP_SCREENS.RAISING_HOME || screen === CHAMPIONSHIP_SCREENS.CAGE_EDIT
  );
}

/** Raising Home owns the only entries into Shop and the expedition flow. */
function installHomeEntries() {
  root.addEventListener("click", (event) => {
    const gate = event.target?.closest?.("[data-cm-action='open-gate']");
    if (gate) {
      event.preventDefault();
      expeditionSource?.intents.openGate();
      return;
    }
    const shop = event.target?.closest?.("[data-cm-action='open-shop']");
    if (shop) {
      event.preventDefault();
      expeditionSource?.intents.openShop();
      return;
    }
    const database = event.target?.closest?.("[data-cm-action='open-database']");
    if (database) {
      event.preventDefault();
      expeditionSource?.intents.openDatabase();
      return;
    }
    const battle = event.target?.closest?.("[data-cm-action='open-battle']");
    if (battle) {
      event.preventDefault();
      app.openBattle();
      return;
    }
    const cage = event.target?.closest?.("[data-cm-action='open-cage']");
    if (!cage) return;
    event.preventDefault();
    expeditionSource?.intents.openCageEdit();
  });
}

// Story theater (Owner 2026-10-28, OWNER_APPROVED_ADAPTATION of presentation):
// a rift chapter plays over the live ranch with the partner's own sprite and a
// portrait dialogue box. The clock pauses for its length; nothing is written
// but the device-scope "seen" preference. Refused, never queued, while the
// ranch is not ready, the tutorial runs or a dialog is open.
let storyRun = null;
function speciesIndexOf(speciesId) { const match = /species-([0-9]{3})$/.exec(speciesId ?? ''); return match ? Number(match[1]) : null; }
// Nobody has hatched, so nobody can act: say where to go, once, and start nothing.
function refuseForEgg(chapterId) {
  showGameToast(journeyText('reason.EGG_ONLY'));
  return Object.freeze({ outcome: 'refused', reason: 'NO_PARTNER', chapterId });
}
// Whether the ranch can hand its stage to a chapter right now; null when it can.
function storyStageRefusal() {
  const tutorial = app.getInteractiveTutorial();
  if (app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME || mountedScreen !== app.getScreen() || !view?.storyStage || view?.isPlayable === false) return 'STAGE_NOT_READY';
  if (tutorial && !tutorial.finished) return 'TUTORIAL_ACTIVE';
  if (isChoiceDialogOpen() || app.hasRaisingPresentation()) return 'SCREEN_BUSY';
  return null;
}
// A partner whose next animation is still streaming marks the field not playable for a
// moment (createRaisingFieldPixiPresentation isPlayable). The story entry and its play key
// wait that out instead of refusing: on the menu it looked like a key that did nothing
// (viewport health check 2026-11-01). Any other refusal still answers at once.
async function storyStageReady(timeoutMs = 4000) {
  const started = performance.now();
  let refusal = storyStageRefusal();
  while (refusal === 'STAGE_NOT_READY' && view?.storyStage && view?.isPlayable === false
    && app.getScreen() === CHAMPIONSHIP_SCREENS.RAISING_HOME && performance.now() - started < timeoutMs) {
    await new Promise(resolve => setTimeout(resolve, 100));
    refusal = storyStageRefusal();
  }
  return refusal;
}
// The selected partner acts; otherwise the first hatched one. Nobody while every partner is an egg (storyActorOf).
function storyPartner(frame) {
  const resident = storyActorOf(frame?.residents, frame?.selection?.creatureId, r => speciesIndexOf(r.speciesId));
  if (!resident) return null;
  const speciesIndex = speciesIndexOf(resident.speciesId);
  return { resident, name: resident.displayName ? raisingDisplayName(resident) : (speciesIndex !== null ? speciesName(speciesIndex) : ''), portrait: speciesIndex !== null ? { species: speciesIndex } : null };
}
/** The same partner read from the save, for a screen that has no ranch behind it (the Journey). */
function mainLineActor() {
  return storyPartner({ residents: app.getRaisingInstances().map(entry => ({ ...entry, creatureId: entry.instanceId })), selection: { creatureId: app.getSelectedCreatureId() } });
}
async function playStoryChapter(chapterId = STORY_FIRST_CHAPTER_ID, { source = 'menu' } = {}) {
  if (chapterId === STORY_FIRST_CHAPTER_ID) return playVnChapter(chapterId, { source });
  if (storyRun) return storyRun;
  const refusal = await storyStageReady();
  // A second call that waited alongside joins the run the first one started.
  if (storyRun) return storyRun;
  const stageView = view?.storyStage ?? null;
  if (refusal) return Object.freeze({ outcome: 'refused', reason: refusal, chapterId });
  const partner = storyPartner(stageView.getFrame());
  if (!partner) return refuseForEgg(chapterId);
  const { resident } = partner;
  const reducedMotion = prefersReducedMotion(), quality = currentQualityTier();
  const overlay = createPortraitVnOverlay({ reducedMotion });
  const stage = createStoryStagePuppeteer({ host: stageView.host, field: stageView.field, partnerCreatureId: resident.creatureId, reducedMotion, quality });
  const director = createHybridStoryDirector({ stage, overlay, locale: getLocale(), reducedMotion });
  const params = { tamer: app.getOpeningState()?.trainerName ?? '', partner: partner.name, partnerPortrait: partner.portrait };
  recoveryDiagnostics.record('STORY', { chapterId, source, stage: 'start' });
  clockDriver?.setActive(false);
  root.dataset.storyPlaying = chapterId;
  // Dedicated stage (Owner 2026-10-28): while a chapter plays, the ranch HUD --
  // status bar, dock, menu, badges, hints -- steps away so nothing shows through
  // the dialogue; the field stays as the stage under the rift's air.
  document.body.dataset.storyStage = 'playing';
  storyRun = (async () => {
    try { return await director.play(chapterId, params); }
    finally {
      stage.dispose(); overlay.dispose();
      delete root.dataset.storyPlaying;
      delete document.body.dataset.storyStage;
      clockDriver?.setActive(!root.hidden);
    }
  })();
  try {
    const result = await storyRun;
    if (result.outcome === 'completed' || result.outcome === 'skipped') {
      // GOAL_CHAIN_20261211: a chapter played to its end, or skipped, is a chapter read.
      app.noteStoryRead?.();
      document.querySelector('.int-rh2-story')?.setAttribute('data-new', 'false');
      // Cyber Gachapon: a chapter sealed for the first time pays one ticket into the save.
      if (result.outcome === 'completed') {
        try {
          const reward = app.claimGachaReward?.(`story:${chapterId}`, 1); // Owner 2026-11-11: one ticket per chapter
          if (reward?.granted) document.dispatchEvent(new CustomEvent('cm-fx', { detail: { kind: 'purchase', text: uiText('轉蛋券 +{n}', { n: reward.granted }) } }));
          // DIAMOND_ECONOMY_20261102: a chapter's first clear also pays diamonds.
          if (reward?.diamonds) document.dispatchEvent(new CustomEvent('cm-fx', { detail: { kind: 'purchase', text: uiText('鑽石 +{n}', { n: reward.diamonds }) } }));
        } catch { /* a reward never breaks the story */ }
      }
    }
    recoveryDiagnostics.record('STORY', { chapterId, source, stage: result.outcome });
    return result;
  } finally { storyRun = null; }
}
// The rift observation chart (Owner 2026-10-28): the badge and the System menu
// open the chapter map; a chapter starts from its node and the chart returns
// afterwards with the node's sigil lit. Refused while the ranch cannot lend its stage.
let storyMap = null;
function storyNodeSeen(node) {
  if (node.seenWith === 'opening') return true;
  if (node.chapterId === STORY_FIRST_CHAPTER_ID) return storyChapterOneSeen();
  return Boolean(node.seenKey) && settings.store.get()[node.seenKey] === true;
}
function stageClearedInSave(stageId) {
  if (!stageId) return false;
  try {
    const [z, s] = stageId.split('-').map(Number);
    return (app.getCampaignFrame().zones[z - 1]?.stages[s - 1]?.stars ?? 0) > 0;
  } catch { return false; }
}
async function replayBossStoryFromMap(stageId) {
  const partner = storyPartner(view?.storyStage?.getFrame?.() ?? null);
  if (!partner) return refuseForEgg(stageId);
  const cast = {
    tamer: app.getOpeningState()?.trainerName ?? '',
    partner: partner.name,
    partnerSpecies: speciesIndexOf(partner.resident.speciesId),
    creatureId: partner.resident.creatureId
  };
  const [z, s] = stageId.split('-').map(Number);
  const title = journeyText('stage.title', { zone: z, stage: s, name: journeyText(`zone.${z}`) });
  // Two scenes, as around the real fight: the name fade and the 6-6 rescue depend on which side of the win they are.
  const opening = await playZoneScenes(stageId, title, ['before', 'entrance'], cast, { musicGoesOn: true });
  return opening.outcome === 'completed' ? playZoneScenes(stageId, title, ['defeat', 'after'], cast) : opening;
}
async function openStoryMap({ chapterId = null, source = 'menu', onClosed = null } = {}) {
  if (storyRun || storyMap?.isBusy) return false;
  if (source !== 'qa' && refusedByGoal('STORY')) return false;
  const refusal = await storyStageReady();
  if (refusal) {
    recoveryDiagnostics.record('STORY', { source, stage: 'map-refused', reason: refusal });
    // Say why nothing opened: the menu entry used to answer a refusal with silence.
    requestArcadeFx(document.body, 'denied', storyRiftMapText('MAP_REFUSED', getLocale()));
    return false;
  }
  if (storyRun || storyMap?.isBusy) return false;
  const partner = storyPartner(view.storyStage.getFrame());
  storyMap?.dispose();
  storyMap = createStoryChapterMap({ locale: getLocale(), reducedMotion: prefersReducedMotion(), isSeen: storyNodeSeen,
    vnStateOf: node => storyVnStates().find(state => state.id === node.vnChapterId)?.state ?? 'locked',
    stageWon: stageClearedInSave,
    unlockNote: node => { const row = storyVnStates().find(state => state.id === node.vnChapterId); return row?.lock === 'stage' ? storyStageText('LINE_NEED_STAGE', getLocale(), { stage: row.stage }) : row?.previous ? journeyText('chapter.needPrev', { n: row.previous }) : null; },
    castPortrait: species => Number.isSafeInteger(species) ? { species } : null,
    partner: { name: partner?.name ?? '', portrait: partner?.portrait ?? null },
    guideForm: resolveGuideAppearance(settings.store.get().guideAppearance),
    closeKey: source === 'journey' ? 'MAP_CLOSE_JOURNEY' : 'MAP_CLOSE',
    onPlay: (next, node) => node?.vnChapterId === 'vn3-hub' ? openUnionHub({ source: 'map' }) : node?.vnChapterId ? playVnChapter(node.vnChapterId, { source: 'map' }) : playStoryChapter(next, { source: 'map' }),
    onReplayBoss: (stageId) => replayBossStoryFromMap(stageId),
    onClose: () => {
      recoveryDiagnostics.record('STORY', { source, stage: 'map-closed' });
      if (app) recordSessionScreenMounted(app.getScreen());
      onClosed?.();
    } });
  recoveryDiagnostics.record('STORY', { source, stage: 'map' });
  const opened = storyMap.open({ chapterId });
  if (opened) offerModeCards('STORY');
  if (opened && app) recordSessionScreenMounted(app.getScreen());
  return opened;
}
function closeStoryMap() {
  const wasOpen = Boolean(storyMap?.isOpen);
  storyMap?.dispose();
  storyMap = null;
  if (wasOpen && app) recordSessionScreenMounted(app.getScreen());
}

// Main chapters use the zone battles. Only optional sparring requests use runWaveRun.
function storyTheaterOptions() {
  return {
    ticker: pixiStage?.app?.ticker?.started ? pixiStage.app.ticker : null,
    locale: getLocale(), reducedMotion: prefersReducedMotion(), speciesName,
    motionPlates: currentQualityTier() !== 'saver',
    guideForm: resolveGuideAppearance(settings.store.get().guideAppearance),
    cue: name => playStoryVnCue(name, settings.audio.output('sfx')),
    output: () => settings.audio.output('sfx'),
    music: { inspect: () => music.inspect(), setScene: (...cue) => { storyScored = true; music.setScene(...cue); } }
  };
}

// Zone performances share the chapter theatre and its clock.
/** `musicGoesOn`: another scene follows at once, so a finished scene leaves its music playing for it. */
async function playZoneScenes(stageId, title, parts, params, { musicGoesOn = false } = {}) {
  if (refusedByLostStage()) return { outcome: 'aborted' };
  const layer = document.querySelector('.da-root, .cm-journey');
  const wasInert = layer?.inert;
  let followed = false;
  if (layer) layer.inert = true;
  clockDriver?.setActive(false);
  try {
    const director = vnRun = createStoryVnDirector(storyTheaterOptions());
    const part = parts[0];
    const scene = { id: stageId + ':' + part, stageId, part, title,
      // First entry already owns the plate and cast. Keep the boss entrance on
      // that stage, without adding a second introduction on retries.
      beats: storyStageSequence(stageId, parts).concat(
        part === 'before' && parts.length === 1 ? storyStageScene(stageId, 'entrance') ?? [] : []),
      afterIndex: parts.indexOf('after') > 0 ? parts.slice(0, parts.indexOf('after')).flatMap(name => storyStageScene(stageId, name)).length : null,
      afterFade: storySceneFade(stageId, 'after') };
    const result = await director.playScene(scene, { ...params, nameFade: storySceneFade(stageId, part) });
    if (result.outcome === 'invalid') console.warn('Invalid stage scene', scene.id, result.problems);
    followed = musicGoesOn && result.outcome === 'completed';
    return result;
  } catch (error) {
    console.warn('Journey scene unavailable', stageId, error);
    return { outcome: 'failed' };
  } finally {
    vnRun = null;
    if (layer) layer.inert = wasInert;
    if (storyScored && !followed) { storyScored = false; syncMusic(); }
    if (!dataArenaSession) clockDriver?.setActive(!root.hidden);
  }
}

/** Chapter 1 counts as seen on this device's flag or on the save's claim, so a cloud save carries it to any device. */
function storyChapterOneSeen() {
  if (settings.store.get().storyRiftChapter1Seen === true) return true;
  try { return (app?.getGachaClaimedRewards?.() ?? []).includes(storyVnRewardKey(STORY_FIRST_CHAPTER_ID)); } catch { return false; }
}
function storyVnStates() {
  let claimed = [];
  try { claimed = app?.getGachaClaimedRewards?.() ?? []; } catch { claimed = []; }
  const entryOpen = storyChapterOneSeen();
  // One main line (Owner 2026-12-19): a chapter also waits for the stage won just before it (data/storyMainLine.js).
  let won = new Set();
  try { won = new Set(app.getCampaignFrame().zones.flatMap(zone => zone.stages.filter(stage => stage.stars > 0).map(stage => `${zone.zone}-${stage.stage}`))); } catch { won = new Set(); }
  return storyVnChapterStates(claimed, { entryOpen, stageWon: stage => won.has(stage) });
}
/** Where this save stands on the one main line (data/storyMainLine.js). */
function mainLineNow() {
  const stars = {};
  try { for (const zone of app.getCampaignFrame().zones) for (const stage of zone.stages) stars[`${zone.zone}-${stage.stage}`] = stage.stars; } catch { /* no campaign yet: the line starts at its first step */ }
  return mainLineState({ stars, clearedStory: storyVnStates().filter(state => state.state === 'cleared').map(state => state.id),
    chapter1Seen: storyChapterOneSeen() });
}
async function playVnChapter(chapterId, { source = 'map', from = null, cast = null } = {}) {
  if (refusedByLostStage()) return { outcome: 'aborted', chapterId };
  if (vnRun || storyRun) return Object.freeze({ outcome: 'busy', chapterId });
  const chapter = STORY_VN_CHAPTERS[chapterId];
  if (!chapter || (chapter.request && source !== 'hub')) return Object.freeze({ outcome: 'refused', reason: 'UNKNOWN_CHAPTER', chapterId });
  if (storyVnStates().find(state => state.id === chapterId)?.state === 'locked') return Object.freeze({ outcome: 'refused', reason: 'CHAPTER_LOCKED', chapterId });
  if (!cast) {
    const partner = storyPartner(view?.storyStage?.getFrame?.() ?? null);
    if (!partner) return refuseForEgg(chapterId);
    cast = { tamer: app.getOpeningState()?.trainerName ?? '', partner: partner.name,
      partnerSpecies: speciesIndexOf(partner.resident.speciesId), creatureId: partner.resident.creatureId };
  }
  // A saved 6-6 star without the last reward means the finale is still available.
  // Selecting chapter 19 from either map replays the rescue without settling again.
  if (chapterId === 'vn3-c6' && source !== 'victory' && !from &&
      !(app.getGachaClaimedRewards?.() ?? []).includes(storyVnRewardKey(chapterId))) {
    const rescue = await playZoneScenes('6-6', journeyText('stage.title', { zone: 6, stage: 6, name: journeyText('zone.6') }), ['defeat', 'after'], cast);
    if (rescue.outcome !== 'completed') return rescue;
  }
  const director = createStoryVnDirector({
    ...storyTheaterOptions(),
    // WAVE_RUN_20261118: every story battle node is a run of waves (about three, the authored foes last).
    runBattle: request => runWaveRun({ mode: 'STORY', encounterId: request.encounterId ?? null, bossPresets: request.presetIndices,
      partnerInstanceId: cast.creatureId, signal: request.signal }),
    // The partner's name fades with the chapter, not with the save (data/storyMainLine.js).
    nameFade: storySceneFade('chapter' + chapter.mapNumber),
    boardItems: unionBoardItems,
    claim: id => {
      if (id === STORY_FIRST_CHAPTER_ID) {
        try { settings.store.set('storyRiftChapter1Seen', true); } catch { /* read-only store */ }
        document.querySelector('.int-rh2-story')?.setAttribute('data-new', 'false');
      }
      const key = storyVnRewardKey(id);
      const claimedBefore = (app.getGachaClaimedRewards?.() ?? []).includes(key);
      app.noteStoryRead?.();
      try {
        const reward = app.claimGachaReward?.(key, STORY_VN_CHAPTERS[id]?.reward?.tickets ?? 0);
        if (id === 'vn3-c6') saveBeforeReload();
        const lines = reward?.diamonds ? [uiText('鑽石 +{n}', { n: reward.diamonds })] : [];
        return { granted: reward?.granted ?? 0, claimedBefore, lines };
      } catch { return { granted: 0, claimedBefore, lines: [] }; }
    }
  });
  recoveryDiagnostics.record('STORY', { chapterId, source, stage: 'vn-start' });
  clockDriver?.setActive(false);
  document.body.dataset.storyStage = 'playing';
  root.dataset.storyPlaying = chapterId;
  vnRun = director;
  if (typeof setActionPortraitsSuspended === 'function') setActionPortraitsSuspended(root, true);
  if (app) recordSessionScreenMounted(app.getScreen());
  try {
    const result = await director.play(chapterId, { ...cast, from });
    recoveryDiagnostics.record('STORY', { chapterId, source, stage: `vn-${result.outcome}` });
    if (source !== 'victory' && result.reward?.granted) document.dispatchEvent(new CustomEvent('cm-fx', { detail: { kind: 'purchase', text: uiText('轉蛋券 +{n}', { n: result.reward.granted }) } }));
    return result;
  } finally {
    vnRun = null;
    if (storyScored) { storyScored = false; syncMusic(); }
    delete root.dataset.storyPlaying;
    delete document.body.dataset.storyStage;
    if (!root.hidden && typeof setActionPortraitsSuspended === 'function') setActionPortraitsSuspended(root, false);
    if (!dataArenaSession) clockDriver?.setActive(!root.hidden);
    if (app) recordSessionScreenMounted(app.getScreen());
    refreshStatusBar();
  }
}
// The Tamer Union hall (a walkable hub), open once the story has ended and Ai-chan is back at her counter. She
// hands out the side requests and the chapters to see again; after each one the player is back in the hall until they walk out.
function unionBoardItems() {
  const t = (key, params) => storyVnText(key, getLocale(), params) ?? key;
  return storyVnBoardRows(storyVnStates(), storyChapterOneSeen()).map(state => {
    const chapter = STORY_VN_CHAPTERS[state.id], main = !chapter.side;
    return {
      id: state.id, kind: main ? 'main' : 'request', state: state.state,
      tag: main ? `${t('BOARD_TAG_MAIN')} ${chapter.mapNumber}` : t('BOARD_TAG_REQ'),
      title: t(chapter.titleKey), sub: state.state === 'cleared' ? t('BOARD_CLEARED') : t(chapter.summaryKey),
      note: state.lock === 'stage' ? storyStageText('LINE_NEED_STAGE', getLocale(), { stage: state.stage }) : t('BOARD_LOCKED')
    };
  });
}
async function openUnionHub({ source = 'map' } = {}) {
  let result = null;
  for (let round = 0; round < 64; round += 1) {
    result = await playVnChapter('vn3-hub', { source });
    if (result?.outcome !== 'picked') return result;
    await playVnChapter(result.pick, { source: 'hub' });
  }
  return result;
}
async function waitForScreen(target, timeoutMs = 15000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (app.getScreen() === target && mountedScreen === target) return true;
    await new Promise(resolve => setTimeout(resolve, 120));
  }
  return false;
}
/** A story battle: the free battle against the chapter's presets; resolves {ok, won} once the result screen is left. */
async function runStoryBattle({ presetIndices, partnerInstanceId = null, signal = null }) {
  if (storyBattle) return { ok: false, reason: 'BATTLE_BUSY' };
  if (refusedByLostStage() || !pixiStage?.app.ticker.started) return { ok: false, reason: 'BATTLE_NOT_READY' };
  const previousStage = document.body.dataset.storyStage;
  delete document.body.dataset.storyStage;
  try {
    if (app.getScreen() !== CHAMPIONSHIP_SCREENS.BATTLE_SELECT) { if (app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME) app.leaveScreen(); app.openBattle(); }
    if (!(await waitForScreen(CHAMPIONSHIP_SCREENS.BATTLE_SELECT))) return { ok: false, reason: 'BATTLE_SELECT_NOT_READY' };
    const candidates = (await app.getBattlePartyCandidates(null)).filter(c => !c.admission || c.admission.ok);
    const lead = candidates.find(c => c.instanceId === partnerInstanceId) ?? candidates[0];
    if (!lead) return { ok: false, reason: 'TEAM_REQUIRED' };
    const party = await app.prepareStoryBattle(presetIndices, [lead.instanceId]);
    if (!party.ok) return party;
    const prepared = (await loadBattleRuntime())({ mode: 2, battleType: 0, playerIndividuals: party.individuals, rng: party.rngPreparation.rng,
      personalityPolicy: FREE_PRACTICE_PERSONALITY_POLICY, arenaHazards: await loadArenaHazards() });
    const finished = new Promise(resolve => { storyBattle = { resolve, outcome: null, seenResult: false }; });
    try { prepared.chooseFreeBattle({ presetIndices: party.presetIndices, arenaIndex: party.arenaIndex }); prepared.startMatch(); }
    catch (error) { prepared.dispose(); storyBattle = null; return { ok: false, reason: error?.message ?? 'BATTLE_NOT_READY' }; }
    const attemptId = `battle:${app.getBattleEconomyState().nextSequence}`;
    const entered = await enterPreparedBattle(prepared, attemptId, () => app.enterFreeBattle({ attemptId, playerInstanceIds: [lead.instanceId], rngPreparation: party.rngPreparation }));
    if (!entered?.ok) { storyBattle = null; return { ok: false, reason: entered?.reason ?? 'BATTLE_NOT_READY' }; }
    signal?.addEventListener?.('abort', () => storyBattle?.resolve({ ok: false, reason: 'STORY_ABORTED' }), { once: true });
    return await finished;
  } finally {
    storyBattle = null;
    if (app.getScreen() === CHAMPIONSHIP_SCREENS.BATTLE_SELECT) app.leaveScreen();
    await waitForScreen(CHAMPIONSHIP_SCREENS.RAISING_HOME, 8000);
    if (previousStage) document.body.dataset.storyStage = previousStage;
  }
}
// Follows the battle screens for a running story battle: the result screen records the
// outcome; leaving it (back to the battle menu or home) settles the battle.
function followStoryBattle() {
  if (!storyBattle) return;
  const screen = app.getScreen();
  if (screen === CHAMPIONSHIP_SCREENS.BATTLE_RESULT && !storyBattle.seenResult) {
    storyBattle.seenResult = true;
    try { storyBattle.outcome = battleRuntime?.outcome?.() ?? null; } catch { storyBattle.outcome = null; }
  } else if (storyBattle.seenResult && screen !== CHAMPIONSHIP_SCREENS.BATTLE_RESULT && screen !== CHAMPIONSHIP_SCREENS.BATTLE_FIELD) {
    const outcome = storyBattle.outcome;
    storyBattle.resolve({ ok: true, won: outcome?.winningTeam === 0, outcome });
  }
}
// ---- WAVE_RUN_20261118: story and challenge waves (Owner 2026-11-18) ----
// One run of waves over the existing auto battle: each wave is a fresh battle session through BATTLE_SELECT under a
// short banner; between waves the field stays with its drops (the run is saved there). Story waves go on by
// themselves; a challenge waits for 「帶著戰利品離場」 or 「繼續挑戰」. Resolves {ok, won} for the story director, or
// {ok:false, reason, abandon} when a wave could not be fought (the director offers retry or back).
let waveDriver = null, battleStandProjector = null, activeWaveController = null;
async function fightWaveRunWave(choose, { carrySkillCards = null } = {}) {
  if (refusedByLostStage() || !pixiStage?.app.ticker.started) return { ok: false, reason: 'BATTLE_NOT_READY' };
  const inPlace = Boolean(activeWaveController && app.getScreen() === CHAMPIONSHIP_SCREENS.BATTLE_FIELD && mountedScreen === CHAMPIONSHIP_SCREENS.BATTLE_FIELD);
  if (!inPlace) {
    if (app.getScreen() === CHAMPIONSHIP_SCREENS.BATTLE_FIELD || app.getScreen() === CHAMPIONSHIP_SCREENS.BATTLE_RESULT) app.exitBattle();
    if (app.getScreen() !== CHAMPIONSHIP_SCREENS.BATTLE_SELECT) { if (app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME) app.leaveScreen(); app.openBattle(); }
    if (!(await waitForScreen(CHAMPIONSHIP_SCREENS.BATTLE_SELECT))) return { ok: false, reason: 'BATTLE_SELECT_NOT_READY' };
  }
  const party = await app.prepareWaveBattle();
  if (!party.ok) return party;
  const prepared = (await loadBattleRuntime())({ mode: 2, battleType: 0, playerIndividuals: party.individuals, rng: party.rngPreparation.rng,
    personalityPolicy: FREE_PRACTICE_PERSONALITY_POLICY, arenaHazards: await loadArenaHazards(),
    ...(carrySkillCards ? { skillCards: carrySkillCards.hand, skillCardsPlayed: carrySkillCards.playedIds } : {}) });
  try { prepared.chooseFreeBattle({ presetIndices: party.presetIndices, arenaIndex: party.arenaIndex }); prepared.setFoeBoostPercent?.(party.foeBoostPercent); prepared.startMatch(); }
  catch (error) { prepared.dispose(); return { ok: false, reason: error?.message ?? 'BATTLE_NOT_READY' }; }
  const attemptId = `battle:${app.getBattleEconomyState().nextSequence}`;
  if (inPlace) {
    const entered = app.enterWaveBattle({ attemptId, playerInstanceIds: party.playerInstanceIds, rngPreparation: party.rngPreparation, stayInField: true });
    if (!entered?.ok) { prepared.dispose(); return { ok: false, reason: entered?.reason ?? 'BATTLE_NOT_READY' }; }
    const swapped = await activeWaveController.swapWave({ prepared, attemptId, choose });
    if (!swapped?.ok) { prepared.dispose(); return { ok: false, reason: swapped?.reason ?? 'BATTLE_NOT_READY' }; }
    return { ok: true, attemptId, wave: party.wave, boss: party.boss };
  }
  // The field reads this to mount its wave layer; the decision it sends resolves `choose`.
  waveDriver = { attemptId, resolve: choose };
  const entered = await enterPreparedBattle(prepared, attemptId, () => app.enterWaveBattle({ attemptId, playerInstanceIds: party.playerInstanceIds, rngPreparation: party.rngPreparation }));
  if (!entered?.ok) { waveDriver = null; return { ok: false, reason: entered?.reason ?? 'BATTLE_NOT_READY' }; }
  return { ok: true, attemptId, wave: party.wave, boss: party.boss };
}
async function runWaveRun({ mode, encounterId = null, bossPresets = [], waves = null, partnerInstanceId = null, partyIds = null, signal = null }) {
  if (waveDriver || storyBattle) return { ok: false, reason: 'BATTLE_BUSY' };
  const previousStage = document.body.dataset.storyStage;
  delete document.body.dataset.storyStage;
  const abandon = () => { const live = app.getWaveRun()?.run; if (live) { app.finishWaveRun('FAILED'); autosave?.request('wave-run'); } };
  try {
    let frame = app.getWaveRun();
    if (frame?.run && (frame.run.mode !== mode || (encounterId && frame.run.encounterId !== encounterId))) {
      // Another node's run was left open (a reload in the middle of it): close it as abandoned, paying its picks.
      if (mode === 'STORY') app.finishWaveRun('ABANDONED'); else return { ok: false, reason: 'WAVE_RUN_ACTIVE' };
      frame = app.getWaveRun();
    }
    if (!frame?.run) {
      const candidates = (await app.getBattlePartyCandidates(null)).filter(c => !c.admission || c.admission.ok);
      const lead = candidates.find(c => c.instanceId === partnerInstanceId) ?? candidates[0];
      const ids = partyIds ?? (mode === 'STORY' ? (lead ? [lead.instanceId] : []) : candidates.slice(0, 3).map(c => c.instanceId));
      if (!ids.length) return { ok: false, reason: 'TEAM_REQUIRED', abandon };
      const started = app.startWaveRun({ mode, encounterId, party: ids, bossPresets, waves });
      if (!started.ok) return { ...started, abandon };
    }
    let carrySkillCards = null;
    for (;;) {
      if (signal?.aborted) { app.finishWaveRun('ABANDONED'); return { ok: false, reason: 'STORY_ABORTED' }; }
      frame = app.getWaveRun();
      if (frame?.run?.status === 'REST') { const going = app.continueWaveRun(); if (!going.ok) return { ok: false, reason: going.reason, abandon }; frame = app.getWaveRun(); }
      const run = frame?.run;
      if (!run || run.status !== 'FIGHTING') return { ok: false, reason: 'NO_WAVE_TO_FIGHT', abandon };
      const foes = frame.foes;
      showWaveBanner(run.mode === 'STORY' && run.waves ? waveRunText('waveOf', { n: run.wave + 1, total: run.waves }) : waveRunText('wave', { n: run.wave + 1 }), { boss: Boolean(foes?.boss) });
      let choose = null;
      const decided = new Promise(resolve => { choose = resolve; });
      const onAbort = () => choose('ABORT');
      signal?.addEventListener?.('abort', onAbort, { once: true });
      const fought = await fightWaveRunWave(choose, { carrySkillCards });
      if (!fought.ok) { signal?.removeEventListener?.('abort', onAbort); return { ok: false, reason: fought.reason, abandon }; }
      const choice = await decided;
      signal?.removeEventListener?.('abort', onAbort);
      carrySkillCards = battleRuntime?.getSkillCardCarryState?.() ?? carrySkillCards;
      waveDriver = null;
      frame = app.getWaveRun();
      if (choice === 'ABORT') { if (frame?.run) app.finishWaveRun('ABANDONED'); return { ok: false, reason: 'STORY_ABORTED' }; }
      // Left the battle before it was judged: the wave is not lost, the run is abandoned (picks kept by the rule).
      if (choice === 'LEFT_FIELD') { if (frame?.run) app.finishWaveRun('ABANDONED'); autosave?.request('wave-run');
        return mode === 'STORY' ? { ok: false, reason: 'WAVE_LEFT' } : { ok: true, won: false, finished: app.getWaveRun()?.finished ?? null }; }
      // The run ended under the field (a lost wave): a story takes its lose branch.
      if (!frame?.run) return { ok: true, won: false, finished: frame?.finished ?? null };
      // Back from the rest: the run waits, saved (a challenge resumes from the Journey; the story asks retry or back).
      // (A story whose last wave was already won is finished as cleared: leaving the field then is not a failure.)
      if (choice === 'BACK' && !(frame.run.mode === 'STORY' && frame.run.status === 'CLEARED'))
        return mode === 'STORY' ? { ok: false, reason: 'WAVE_PAUSED', abandon } : { ok: true, paused: true };
      if (choice === 'LEAVE' || choice === 'FINISH') {
        const done = app.finishWaveRun(choice === 'LEAVE' ? 'LEAVE' : 'CLEARED');
        autosave?.request('wave-run');
        if (!done.ok) return { ok: false, reason: done.reason, abandon };
        const over = done.finished;
        showWaveBanner(`${waveRunText(`over.${over.status}`)}${over.bits ? ` +${over.bits}` : ''}`, { ms: 1800 });
        return { ok: true, won: true, finished: over };
      }
      if ((choice === 'NEXT' || choice === 'BACK') && frame.run.mode === 'STORY' && frame.run.status === 'CLEARED') {
        const done = app.finishWaveRun('CLEARED'); autosave?.request('wave-run');
        return done.ok ? { ok: true, won: true, finished: done.finished } : { ok: false, reason: done.reason, abandon };
      }
      // NEXT: the loop continues the run and fights the next wave.
    }
  } finally {
    waveDriver = null;
    if (app.getScreen() === CHAMPIONSHIP_SCREENS.BATTLE_FIELD || app.getScreen() === CHAMPIONSHIP_SCREENS.BATTLE_RESULT) app.exitBattle();
    if (mode === 'CHALLENGE') {
      // The challenge comes back to its own entry (the Journey's 挑戰模式), never the lobby.
      if (app.getScreen() !== CHAMPIONSHIP_SCREENS.BATTLE_SELECT) { if (app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME) app.leaveScreen(); app.openBattle(); }
      if (await waitForScreen(CHAMPIONSHIP_SCREENS.BATTLE_SELECT, 8000)) void openJourney({ tab: 'CHALLENGE' });
    } else {
      if (app.getScreen() === CHAMPIONSHIP_SCREENS.BATTLE_SELECT) app.leaveScreen();
      await waitForScreen(CHAMPIONSHIP_SCREENS.RAISING_HOME, 8000);
    }
    if (previousStage) document.body.dataset.storyStage = previousStage;
  }
}
// Loopback review only (?storyVnQa): play a chapter (optionally from a beat label), read its
// state, stop it, mark chapters cleared. Public hosts never bind it.
if (["localhost", "127.0.0.1", "[::1]", "::1"].includes(location.hostname) && new URLSearchParams(location.search).has("storyVnQa"))
  globalThis.__championshipStoryVnQa = {
    play: (chapterId, options = {}) => playVnChapter(chapterId, { source: 'qa', ...options }),
    hub: () => openUnionHub({ source: 'qa' }),
    spot: id => vnRun?.spot(id) ?? null,
    state: () => vnRun?.state() ?? null,
    stop: () => vnRun?.stop(),
    states: () => storyVnStates(),
    map: (chapterId = null) => openStoryMap({ chapterId, source: 'qa' }),
    claim: ids => ids.map(id => app.claimGachaReward(storyVnRewardKey(id), 0))
  };
document.addEventListener(STORY_CHAPTER_OPEN_EVENT, event => { openStoryMap({ chapterId: event.detail?.chapterId ?? STORY_FIRST_CHAPTER_ID, source: event.detail?.source ?? 'badge' }); });

// Online service (Owner 2026-10-28). One facade for the account panel, the
// friends drawer and the PvP lobbies. Offline first: without a configured cloud
// or a network every call is answered by the in-memory local simulation, so no
// storage key beyond the save appears; with Supabase configured the same calls
// go to the cloud and the auth session lives in the online session port.
const onlineConfig = resolveOnlineServiceConfig();
let cloudService = null, cloudAccountPanel = null, friendsDrawer = null, cloudRestorePending = false, pendingSpar = null, cloudBackup = null;
const ownTeamIds = candidates => (Array.isArray(candidates) ? candidates : []).filter(c => !c.admission || c.admission.ok).slice(0, 3).map(c => c.instanceId);
function onlineService() {
  if (cloudService) return cloudService;
  let sessionStorage = null;
  try { sessionStorage = createChampionshipOnlineSessionPort({ storage: window.localStorage }); } catch { sessionStorage = null; }
  cloudService = createChampionshipCloudService({ config: onlineConfig, sessionStorage, hooks: {
    preferredCode: () => { try { return futureSystems().social.getTamerCard({ trainerName: app.getOpeningState()?.trainerName ?? '' }).code; } catch { return null; } },
    tamerName: () => app.getOpeningState()?.trainerName ?? '',
    rankTitle: () => { const rank = app.getTamerRank?.(); return Number.isInteger(rank) ? tamerRankName(rank) : ''; },
    acePartner: () => { const first = projectRoster()[0]; return first ? { name: first.displayName ?? first.name ?? null, speciesIndex: first.identity?.recordIndex ?? null } : null; },
    ownDefenseCode: async () => { const ids = ownTeamIds(await app.getPasswordTeamCandidates()); if (!ids.length) return null; const made = await app.createTeamPassword(ids); return made?.ok ? made.password : null; },
    simulateGuestReply: async inviteCode => { const ids = ownTeamIds(await app.getBattlePartyCandidates(null)); if (!ids.length) return null; const reply = await app.prepareLinkBattle({ role: 'GUEST', inviteCode, instanceIds: ids }); return reply?.ok ? reply.replyCode : null; }
  } });
  // A guest's copy is kept under the save's own id. An older save gets it written first, but only at a moment an autosave may write too.
  const guestSaveText = () => { const text = localSaveText(); return saveIdOfText(text ?? '') || !safeSaveRoute() ? text : accountSaveText(); };
  if (onlineConfig.configured) cloudBackup = createCloudAutoBackup({ service: cloudService, getSaveText: () => cloudRestorePending ? null : cloudService.backsUp() === 'guest' ? guestSaveText() : localSaveText(),
    onAttention: reason => { if (reason === 'CONFLICT' && cloudService.backsUp() === 'guest') showGameToast(onlineText('guestCopyRestored'), 8000); else if (reason === 'CONFLICT') void showPlayedElsewhere(); else showGameToast(onlineText('reasonSIGNED_OUT'), 6000); } });
  return cloudService;
}
// ---- Paid goods (Owner 2026-12-21): the founder box (NT$199) and the full-land pack (NT$599) through ECPay (founderPurchase.js) ----
// ECPay sends the player back with ?purchase=<trade>; it only says "look now and wait a little".
const PURCHASE_RETURN = (() => {
  try {
    const url = new URL(location.href), trade = url.searchParams.get('purchase');
    if (trade === null) return null;
    url.searchParams.delete('purchase');
    history.replaceState(history.state, '', url.href);
    return PURCHASE_TRADE_NO.test(trade) ? trade : null;
  } catch { return null; }
})();
let founderPurchase = null, purchaseCheckedUser = null, purchaseWatch = null, purchaseReturnPending = PURCHASE_RETURN !== null;
/** The wait across a reload and the refund notices already shown: device notes, written by the one storage writer. */
const purchaseNotes = createChampionshipPurchaseNotesPort({
  storage: (() => { try { return globalThis.localStorage ?? null; } catch { return null; } })(),
  sessionStorage: (() => { try { return globalThis.sessionStorage ?? null; } catch { return null; } })() });
/** The sites the checkout function accepts (DEFAULT_ALLOWED_ORIGINS): the official site and its test copy. */
const PAYMENT_HOSTS = new Set(['cyberpartnergame.com', 'test.cyberpartnergame.com']);
/** Payments this page may take: production on those two sites only, ECPay's stage on this computer only. */
function openPayments() {
  const payments = onlineConfig.payments;
  if (payments?.open !== true) return null;
  if (payments.environment === 'production') return PAYMENT_HOSTS.has(location.hostname) ? payments : null;
  return isOriginalLoopbackLocation() ? payments : null;
}
function purchases() {
  founderPurchase ??= createFounderPurchase({ getPayments: openPayments, service: onlineService(), app, product: FOUNDER_PAID_PACK,
    goods: key => (key === FOUNDER_PAID_PACK.product ? founderGoods(FOUNDER_PAID_PACK)
      : key === LAND_FULL_PACK.product ? landGoods(LAND_FULL_PACK, app.getLandPack?.()) : null),
    confirm: showChoiceDialog, toast: showGameToast, save: saveBeforeReload, notes: purchaseNotes,
    // The goods arrive with the shop's own level-up burst and sound on their card (the page body off the shop).
    onDelivered: products => {
      autosave?.request('purchase');
      const card = products?.includes(LAND_FULL_PACK.product) ? '.cm-gacha__land-pack' : '.cm-gacha__founder-paid';
      requestArcadeFx(document.querySelector(`${card}:not([hidden])`) ?? document.body, 'levelup');
    },
    openAccount: () => openSettings(document.querySelector('.cm-toolbar__cell[data-menu-id="SYSTEM"]'), 'data') });
  return founderPurchase;
}
async function buyFounderPack() {
  if (!openPayments() || refusedByLostStage()) return;
  await purchases().buy(FOUNDER_PAID_PACK.product);
}
async function buyLandPack() {
  if (!openPayments() || refusedByLostStage()) return;
  await purchases().buy(LAND_FULL_PACK.product);
}
/** A wait for a paid order that a reload or a long battle cut short (kept two hours), picked up again quietly. */
function resumePurchaseWait() {
  const trade = openPayments() ? pendingPurchaseTrade(purchaseNotes) : null;
  if (trade) void purchases().collect({ waitForPaid: true, tradeNo: trade, quiet: true });
}
/** Opens the sale on the box and delivers what the account already paid for (on return, and on every sign-in). */
function startFounderSale() {
  const payments = openPayments();
  app?.setFounderSale?.(payments ? { priceTwd: FOUNDER_PAID_PACK.priceTwd, seller: payments.seller } : null);
  if (!payments) return;
  if (purchaseReturnPending) { purchaseReturnPending = false; void purchases().collect({ waitForPaid: true, tradeNo: PURCHASE_RETURN }); }
  else resumePurchaseWait();
  if (!purchaseWatch) document.addEventListener('visibilitychange', () => { if (!document.hidden) resumePurchaseWait(); });
  purchaseWatch ??= onlineService().subscribe(state => {
    const user = state.identity?.isAnonymous === false ? state.identity.userId : null;
    if (user && user !== purchaseCheckedUser) { purchaseCheckedUser = user; void purchases().collect(); }
  });
}
/** Where this save is kept, for the save details; null while accounts are not open. */
function cloudSaveLine() {
  if (!onlineConfig.configured) return null;
  const service = onlineService();
  const last = service.lastBackupOf(localSaveText());
  if (last) return onlineText('saveWhereCloud', { at: formatDateTime(last.at) });
  const kind = service.backsUp();
  return onlineText(kind === 'linked' ? 'saveWhereUnsynced' : kind === 'guest' ? 'saveWhereGuest' : 'syncLocalOnly');
}
/** The save text for an account action, with the save's own id stored first: the cloud copy is matched by that id. */
const accountSaveText = () => { try { app.ensureSaveReference?.(); } catch { /* the stored text stands */ } return localSaveText(); };
/**
 * What a transfer code hands over: the play of this very moment, saved first wherever an autosave may write. A save that
 * is there but cannot be read is not "no save": that would quietly hand over the older cloud copy.
 */
const transferSaveText = () => {
  if (!cloudRestorePending) try { safeSaveRoute()?.(); } catch { /* the stored text stands */ }
  const text = accountSaveText(), stored = text ? null : app.savePort.exportRecovery();
  if (stored?.text || stored?.error) throw Object.assign(new Error('SAVE_UNREADABLE'), { reason: 'SAVE_UNREADABLE' });
  return text;
};
/** The write itself. The account page also opens from the title's settings, where no save is open (a new device
 * typing a transfer code has nowhere else to do it): there the app holds the one-tab lock just for this write. */
async function adoptCloudSave(payload) {
  const adopted = await app.adoptExternalSaveAtTitle?.(payload) ?? Object.freeze({ ok: false, reason: 'RESTORE_UNAVAILABLE' });
  return adopted.reason === 'OTHER_TAB' ? Object.freeze({ ok: false, reason: uiText('另一個分頁正在遊玩。請先關閉該分頁，再繼續遊戲。') }) : adopted;
}
/** A cloud or transfer-code save replaces the stored text through the save port, then the page reloads to adopt it. */
async function restoreSaveFromCloud(payload) {
  const adopted = await adoptCloudSave(payload);
  if (!adopted.ok) return adopted;
  // PL-011: the reload opens the adopted save from the title, never the old session's screen.
  sessionCheckpoint?.clear();
  cloudRestorePending = true;
  recoveryDiagnostics.record('CLOUD_RESTORE', { revision: adopted.revision });
  setTimeout(() => location.reload(), 700);
  return adopted;
}
/** Phase 01 (2026-12-15): validate, confirm, and adopt a local JSON save backup file. */
async function importLocalBackupText(text) {
  const checked = app?.validateExternalSaveText?.(text) ?? Object.freeze({ ok: false, reason: 'IMPORT_UNAVAILABLE' });
  if (!checked.ok) {
    analyticsBridge?.noteSaveResult({ ok: false, reason: 'import', errorCode: 'IMPORT_INVALID' });
    return Object.freeze({ ok: false, key: 'BACKUP_IMPORT_INVALID' });
  }
  const choice = await showChoiceDialog({
    title: uiText('BACKUP_IMPORT_CONFIRM_TITLE'),
    message: uiText('BACKUP_IMPORT_CONFIRM_BODY'),
    actions: [
      { id: 'cancel', label: uiText('CANCEL'), tone: 'secondary' },
      { id: 'apply', label: uiText('BACKUP_IMPORT_CONFIRM_OK'), tone: 'danger' }
    ],
    cancelId: 'cancel'
  });
  if (choice !== 'apply') return Object.freeze({ ok: false, cancelled: true });
  const needsTitleLock = !app.getSession?.();
  if (needsTitleLock) {
    const locked = await app.savePort?.acquireSession?.();
    if (locked === false) {
      analyticsBridge?.noteSaveResult({ ok: false, reason: 'import', errorCode: 'LOCKED' });
      return Object.freeze({ ok: false, key: 'BACKUP_IMPORT_FAILED' });
    }
  }
  let adopted;
  try {
    adopted = app.adoptExternalSaveText?.(text) ?? Object.freeze({ ok: false, reason: 'RESTORE_UNAVAILABLE' });
  } finally {
    if (needsTitleLock) { try { await app.savePort?.releaseSession?.(); } catch {} }
  }
  if (!adopted.ok) {
    analyticsBridge?.noteSaveResult({ ok: false, reason: 'import', errorCode: 'SAVE_FAILED' });
    return Object.freeze({ ok: false, key: 'BACKUP_IMPORT_FAILED' });
  }
  sessionCheckpoint?.clear();
  cloudRestorePending = true;
  recoveryDiagnostics.record('BACKUP_IMPORT', { revision: adopted.revision });
  if (onlineConfig.configured) try { onlineService().forgetBaseline(); } catch { /* the import itself is done */ }
  analyticsBridge?.noteSaveResult({ ok: true, reason: 'import', bytes: new TextEncoder().encode(text).length });
  setTimeout(() => location.reload(), 700);
  return Object.freeze({ ok: true, key: 'BACKUP_IMPORT_SUCCESS' });
}
/** Phase 01 (2026-12-15): open the zero-PII anonymous playtest feedback dialog. */
/** 聯絡客服 (Owner 2026-12-24): what the player writes is mailed to the team, with the facts that help to find the problem. */
function openSupport() {
  return openSupportDialog({ facts: () => {
    let tamerCode = null;
    try { tamerCode = onlineService().state.account?.tamerCode ?? localTamerCode(); } catch { /* sent without one */ }
    return { tamerCode: String(tamerCode ?? ''), version: `${GAME_VERSION_LABEL} ${bundleName() ?? 'source'}`, locale: settings.store.get().locale, device: String(navigator.userAgent ?? '').slice(0, 200) };
  } });
}
/** 官方公告: its key is on the title and in the menu; a new one opens by itself once, after 進入遊戲. */
const newsPanel = createNewsPanel({ onContact: openSupport,
  notes: createChampionshipNewsPort({ storage: (() => { try { return globalThis.localStorage ?? null; } catch { return null; } })() }) });
function newsKey(className, words, open) {
  const key = document.createElement('button');
  key.type = 'button'; key.className = className; markNewsKey(key, words, newsText(words));
  key.addEventListener('click', () => { void open(); });
  return key;
}
/** The title's globe: each language under its own name, one tap changes it. */
async function chooseLanguage() {
  const current = settings.store.get().locale;
  const asked = showChoiceDialog({ title: uiText('顯示語言'), variant: 'language', cancelId: 'cancel', focusId: current,
    actions: LOCALE_CHOICES.map(({ value, name }) => ({ id: value, label: name, tone: value === current ? 'primary' : 'secondary' })) });
  for (const { value, lang } of LOCALE_CHOICES) document.querySelector(`dialog[data-variant="language"] [data-action="${value}"]`)?.setAttribute('lang', lang);
  const choice = await asked;
  if (LOCALE_CHOICES.some(({ value }) => value === choice)) settings.store.set('locale', choice);
}
/** Set by mountTitleNews: called once the title is entered, after the analytics question was answered. */
let openNewsOnEntry = null;
/** The title's top row: film (and install) on the left; language, 公告, 聯絡客服 on the right (Owner 2026-12-24). */
function mountTitleNews() {
  void loadStylesheet(new URL('./ui/news.css', import.meta.url).href).catch(() => {});
  const controls = titleScreen?.querySelector('.cm-title__controls');
  if (!controls) return;
  const mark = async () => { key.dataset.new = String(await newsPanel.hasNew()); };
  const key = newsKey('cm-title__news', 'newsKey', async () => { await newsPanel.open(); void mark(); });
  key.id = 'cm-title-news';
  const support = newsKey('cm-title__news cm-title__support', 'supportTitle', openSupport);
  support.id = 'cm-title-support';
  const language = document.createElement('button');
  language.type = 'button'; language.id = 'cm-title-language'; language.className = 'cm-title__news cm-title__language';
  language.addEventListener('click', () => { void chooseLanguage(); });
  const relabel = () => {
    markNewsKey(key, 'newsKey', newsText('newsKey')); markNewsKey(support, 'supportTitle', newsText('supportTitle')); markNewsKey(language, 'language', uiText('顯示語言'));
    for (const node of [key, support, language]) node.title = node.getAttribute('aria-label');
  };
  relabel(); onLocaleChange(relabel);
  controls.append(language, key, support); void mark();
  // A driven browser (the repository's page checks) presses the keys behind it, so it opens nothing by itself there.
  if (navigator.webdriver === true) return;
  const stillFits = () => !titleScreen.hidden && document.getElementById('cm-opening')?.hidden !== false && !isChoiceDialogOpen() && !document.querySelector('dialog[open]');
  openNewsOnEntry = () => { setTimeout(() => { if (stillFits()) void newsPanel.openIfNew({ stillFits }).then(mark); }, 450); };
}
const localSaveText = () => { try { return app.persistenceFacade().exportRecovery().text ?? null; } catch { return null; } };
/**
 * This device's own tamer code (futureSystemsPort), for a game with no cloud. With a cloud the server issues the code
 * (migration 005), so a made-up one is never shown as the player's: nobody could be found by it.
 */
const localTamerCode = () => { if (onlineConfig.configured) return null; try { return futureSystems().social.getTamerCard({ trainerName: app.getOpeningState()?.trainerName ?? '' }).code; } catch { return null; } };
// The System menu opens often: show the code only once the guest pass exists, so
// opening it never issues one (no new storage key).
const issuedTamerCode = () => { try { return typeof createChampionshipGuestIdentityPort({ storage: window.localStorage }).read().text === 'string' ? localTamerCode() : null; } catch { return null; } };
/** The 數碼通行證 panel's wiring (Owner 2026-10-29); one instance per host (settings, Tamer Info). */
function createPassportPanel() {
  return createOnlineAccountPanel({ service: onlineService(), confirm: showChoiceDialog, oauthProviders: onlineConfig.oauthProviders, closedProviders: onlineConfig.oauthProvidersClosed,
    emailSignIn: onlineConfig.emailSignIn, available: onlineConfig.configured || onlineConfig.rehearsal,
    standalone: isInstalledWebApp(), getSaveText: accountSaveText, getTransferText: transferSaveText, restoreSave: restoreSaveFromCloud, fallbackCode: localTamerCode,
    onProviderBound: provider => runBindReward(provider), downloadBackup: downloadLocalBackup });
}
function accountPanel() {
  cloudAccountPanel ??= createPassportPanel();
  return cloudAccountPanel;
}
/** 💾 The local save as a file, offered before a cloud copy replaces it. */
function downloadLocalBackup() {
  const text = localSaveText();
  if (!text) throw new Error('NO_LOCAL_SAVE');
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url; link.download = `championship-save-backup-${new Date().toISOString().slice(0, 10)}.json`; link.hidden = true;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// First-bind gift (Owner 2026-10-29): the cloud ledger decides, then the save is
// paid once (Bits + the save's paid marker in one write). The local simulation
// only previews the gift.
let bindRewardRunning = false;
async function runBindReward(provider) {
  if (bindRewardRunning) return Object.freeze({ ok: false, reason: 'BUSY' });
  // The gift opens with its own switch (bindRewardEnabled), separately from accounts.
  if (onlineConfig.configured && !onlineConfig.bindReward) return Object.freeze({ ok: false, reason: 'BIND_REWARD_UNAVAILABLE' });
  bindRewardRunning = true;
  try {
    const name = ONLINE_PROVIDER_NAMES[provider] ?? provider;
    if (app.getOnlineBindReward?.()) { await showChoiceDialog({ title: onlineText('rewardTitle'), titleIcon: 'gift', message: onlineText('rewardAlready'), actions: [{ id: 'ok', label: onlineText('close'), tone: 'primary' }], cancelId: 'ok' }); return Object.freeze({ ok: false, reason: 'BIND_REWARD_ALREADY_CLAIMED' }); }
    // The save's own fixed id, stored before it names this claim (Owner 2026-11-08).
    const saveId = app.ensureSaveReference?.();
    const out = await onlineService().claimBindReward({ saveRef: saveId ? await sha256Hex(saveId) : null });
    if (!out?.ok) {
      if (out?.reason === 'BIND_REWARD_ALREADY_CLAIMED') await showChoiceDialog({ title: onlineText('rewardTitle'), titleIcon: 'gift', message: onlineText('rewardAlready'), actions: [{ id: 'ok', label: onlineText('close'), tone: 'primary' }], cancelId: 'ok' });
      return out ?? Object.freeze({ ok: false });
    }
    if (out.preview) { await showBindRewardPopup({ showChoiceDialog, bits: out.rewardBits, provider: out.provider ?? provider, simulated: true, fx: requestArcadeFx }); return out; }
    const paid = app.claimOnlineBindReward({ provider: out.provider ?? provider, rewardBits: out.rewardBits });
    // Paid now, or this save already holds the gift: this device's claim is settled. Otherwise the next page asks again.
    if (paid?.ok || paid?.reason === 'BIND_REWARD_ALREADY_CLAIMED') onlineService().settleBindReward();
    if (!paid?.ok) {
      if (paid?.reason !== 'BIND_REWARD_ALREADY_CLAIMED') await showChoiceDialog({ title: onlineText('rewardTitle'), titleIcon: 'gift', message: onlineText('rewardSaveFailed', { reason: onlineReasonText(paid?.reason) }), actions: [{ id: 'ok', label: onlineText('close'), tone: 'primary' }], cancelId: 'ok' });
      return paid;
    }
    refreshStatusBar();
    recoveryDiagnostics.record('BIND_REWARD', { provider: name, credited: paid.credited });
    await showBindRewardPopup({ showChoiceDialog, bits: paid.credited, provider: out.provider ?? provider, simulated: false, fx: requestArcadeFx });
    return paid;
  } finally { bindRewardRunning = false; }
}

// First-bind gift recovery (Owner 2026-11-08): a claim this device sent may be in the ledger while no save was
// paid (the page closed mid-claim, or the local write was refused or failed). Once per page, after the session
// opens, the cloud service asks again only while this device's pending marker is set. Silent unless it pays;
// the marker is settled when the open save holds the gift, so each claim is paid at most once.
let bindRewardRecoveryTried = false;
async function recoverBindReward() {
  if (bindRewardRecoveryTried || bindRewardRunning || !onlineConfig.bindReward) return null;
  // One save slot per browser: an open save that already holds the gift settles whatever this device sent.
  if (app.getOnlineBindReward?.()) { bindRewardRecoveryTried = true; onlineService().settleBindReward(); return null; }
  const saveId = app.ensureSaveReference?.();
  if (!saveId) return null;
  bindRewardRecoveryTried = true;
  bindRewardRunning = true;
  try {
    const out = await onlineService().recoverBindReward({ saveRef: await sha256Hex(saveId) });
    if (!out?.ok || out.preview) return out;
    // Refused now (a battle, a hunt, a failed write): nothing changed, and the next page asks again.
    const paid = app.claimOnlineBindReward({ provider: out.provider, rewardBits: out.rewardBits });
    if (paid?.ok || paid?.reason === 'BIND_REWARD_ALREADY_CLAIMED') onlineService().settleBindReward();
    if (!paid?.ok) return paid;
    refreshStatusBar();
    recoveryDiagnostics.record('BIND_REWARD_RECOVERED', { provider: ONLINE_PROVIDER_NAMES[out.provider] ?? out.provider, credited: paid.credited, repeat: out.repeat === true });
    await showBindRewardPopup({ showChoiceDialog, bits: paid.credited, provider: out.provider, simulated: false, fx: requestArcadeFx });
    return paid;
  } catch (error) { console.warn(`CHAMPIONSHIP_BIND_REWARD_RECOVERY: ${error?.message ?? error}`); return null; }
  finally { bindRewardRunning = false; }
}

// OAuth return (Owner 2026-10-29): only with a configured cloud, and only when
// the provider sent the player back here; offline play never reaches this.
function readOnlineAuthReturn(locationLike = location) {
  const params = new URLSearchParams(locationLike.search);
  const hash = new URLSearchParams(String(locationLike.hash ?? '').replace(/^#/, ''));
  const provider = ONLINE_OAUTH_PROVIDERS.includes(params.get('cm_link')) ? params.get('cm_link') : null;
  const errorCode = params.get('error_code') ?? hash.get('error_code');
  const error = params.get('error') ?? hash.get('error');
  if (errorCode || error) return Object.freeze({ kind: 'error', provider, errorCode: errorCode ?? error, description: params.get('error_description') ?? hash.get('error_description') ?? '' });
  if (params.has('code') || hash.has('access_token')) return Object.freeze({ kind: 'session', provider });
  return null;
}
// Read once at start-up; handled before a save opens (finishAuthReturn).
const pendingOnlineAuthReturn = onlineConfig.configured ? readOnlineAuthReturn() : null;
let authReturnWork = null, bindRewardDue = null;
/** Finishes a sign-in that just came back, once per page and before any save opens. */
function finishAuthReturn() { authReturnWork ??= pendingOnlineAuthReturn ? handleOnlineAuthReturn(pendingOnlineAuthReturn) : Promise.resolve(); return authReturnWork; }
/** After the save opened: the first-bind gift (its own switch), or one this device still owes. */
function takeOnlineAuthReturn() { const provider = bindRewardDue; bindRewardDue = null; void (provider ? runBindReward(provider) : recoverBindReward()); }
async function handleOnlineAuthReturn(returned) {
  const name = ONLINE_PROVIDER_NAMES[returned.provider ?? 'google'] ?? returned.provider;
  try {
    const service = onlineService();
    // What this device knew before the return: the account it used, and whether it left to link a login itself.
    const before = service.state.account, linkStarted = service.takeLinkAttempt(returned.provider);
    const identity = returned.kind === 'error' ? null : await service.refreshIdentity();
    const clean = new URL(location.href);
    for (const key of ['code', 'state', 'error', 'error_code', 'error_description', 'cm_link']) clean.searchParams.delete(key);
    history.replaceState(history.state, '', `${clean.pathname}${clean.search}`);
    if (returned.kind === 'error') {
      const reason = authReturnReason(returned);
      // A signed-in player added a login that belongs to someone's other account: say so, never switch accounts for them.
      // The same when this device did not start the link (an address that only arrived): nothing signs in without a press.
      if (reason === 'IDENTITY_ALREADY_EXISTS' && (service.state.account?.linked === true || !linkStarted || !returned.provider)) {
        showGameToast(onlineText('providerFailed', { reason: onlineReasonText('IDENTITY_ALREADY_EXISTS') }), 6000); return;
      }
      // This Google account already has a tamer: sign in to it. The player chose the account a moment ago; asking again says nothing new.
      if (reason === 'IDENTITY_ALREADY_EXISTS') {
        const out = await service.signInWithProvider(returned.provider);
        if (out?.redirect) await new Promise(resolve => setTimeout(resolve, 10_000)); // the page is leaving
        return;
      }
      showGameToast(onlineText('providerFailed', { reason: onlineReasonText(reason) }), 6000);
      return;
    }
    if (identity?.isAnonymous !== false) return;
    // One account, one progress: a device that used a linked account and now holds another one asks before anything
    // is read or sent. Going back ends this session and keeps the old account as the one this device waits for.
    if (before?.linked === true && before.userId && identity.userId && before.userId !== identity.userId) {
      const names = (before.providers ?? []).map(id => ONLINE_PROVIDER_NAMES[id] ?? id).join(' / ');
      await choiceDialogFree(); // an open announcement must not answer for the player
      const choice = await showChoiceDialog({ title: onlineText('otherAccountTitle'), message: names ? onlineText('otherAccountBody', { before: names }) : onlineText('otherAccountBodyPlain'),
        actions: [{ id: 'back', label: onlineText('otherAccountBack'), tone: 'secondary' }, { id: 'use', label: onlineText('otherAccountUse'), tone: 'primary' }], cancelId: 'back', variant: 'other-account' });
      if (choice !== 'use') { await service.returnToAccount(before); showGameToast(onlineText('otherAccountBackDone'), 6000); return; }
    }
    if (!identity.bindRewardClaimed && onlineConfig.bindReward) bindRewardDue = returned.provider ?? identity.providers?.[0] ?? 'google';
    showGameToast(onlineText('signedInAs', { provider: name }), 4000);
  } catch (error) {
    console.warn(`CHAMPIONSHIP_AUTH_RETURN: ${error?.message ?? error}`);
    showGameToast(onlineText('providerFailed', { reason: onlineReasonText(error?.reason ?? 'NETWORK') }), 6000);
  }
}

// One account, one progress (Owner 2026-12-16): before a save opens, a linked device takes the account's newest
// progress. `claim` (the player goes on here) also moves the cloud copy one step, so a device left open elsewhere
// finds out at its next backup and stops. The cloud being away never keeps the player out.
let accountSaveWork = Promise.resolve();
function openAccountSave(options = {}) {
  const run = accountSaveWork.then(() => followAccountSave(options));
  accountSaveWork = run.catch(() => {});
  return run;
}
async function followAccountSave({ claim = false } = {}) {
  if (!onlineConfig.configured) return 'LOCAL';
  const service = onlineService();
  if (service.state.account?.linked !== true) return 'LOCAL';
  let found = null;
  try {
    found = await Promise.race([service.compareWithCloud(localSaveText()),
      new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error('NETWORK'), { reason: 'NETWORK' })), 9000))]);
    accountSessionEnded = false;
  } catch (error) {
    accountSessionEnded = error?.reason === 'SIGNED_OUT';
    showGameToast(onlineText(accountSessionEnded ? 'reasonSIGNED_OUT' : 'accountUnreachable'), 6000);
    return 'OFFLINE';
  }
  let { action } = found;
  if (action === 'ASK' || action === 'OTHER_GAME') {
    const remote = summarizeSaveText(found.cloud.payload ?? ''), local = summarizeSaveText(localSaveText() ?? '');
    await choiceDialogFree(); // an open announcement or support form must not answer for the player
    const choice = await chooseSaveSideDialog({ showChoiceDialog, doc: document, onBackup: downloadLocalBackup, local: local.valid ? local : null,
      remote: remote.valid ? remote : found.cloud.summary ?? null, remoteMeta: { updatedAt: found.cloud.updatedAt, deviceLabel: found.cloud.deviceLabel }, remoteKind: 'cloud' });
    if (choice === 'remote') action = 'CLOUD';
    else if (choice === 'local') { const kept = await service.backupNow(localSaveText(), { force: true }); return kept?.ok ? 'UPLOAD' : 'OFFLINE'; }
    // A signed-in device always plays the account's progress, so "not now" keeps this device's game and leaves the account.
    // Put off with play that never reached the cloud: backups stand still, so this page is not sent back to the same question.
    else { if (action === 'OTHER_GAME') { try { await service.signOut(); } catch { /* still this device's game */ } } else service.holdForChoice(found.cloud); return 'LATER'; }
  }
  if (action === 'CLOUD') {
    const adopted = await app.adoptExternalSaveAtTitle(found.cloud.payload);
    if (!adopted.ok) {
      console.warn(`CHAMPIONSHIP_ACCOUNT_SAVE: ${adopted.reason}`);
      // The account's copy could not be opened here (for one, it was saved by a newer version): this device's older
      // game must not start a backup that ends in "played elsewhere" and a reload, over and over.
      service.holdForChoice(found.cloud);
      showGameToast(adopted.reason === 'OTHER_TAB' ? uiText('另一個分頁正在遊玩。請先關閉該分頁，再繼續遊戲。')
        : adopted.reason === 'SAVE_SCHEMA_VERSION_UNSUPPORTED' ? onlineText('accountNewer') : onlineText('restoreFailed', { reason: onlineReasonText(adopted.reason) }), 9000);
      return 'FAILED';
    }
    service.adoptCloudBaseline(found.cloud);
    dropDeviceArenaProgress(arenaDevicePort());
    // PL-011: the adopted save never resumes into the old session's screen.
    sessionCheckpoint?.clear();
    recoveryDiagnostics.record('CLOUD_RESTORE', { revision: adopted.revision });
    showGameToast(onlineText('accountLoaded'), 4000);
  } else if (action === 'SAME') service.adoptCloudBaseline(found.cloud);
  if (action === 'UPLOAD' || (claim && action !== 'NONE')) void service.backupNow(localSaveText()).then(out => { if (out?.reason === 'CONFLICT') return showPlayedElsewhere(); }).catch(() => {});
  return action;
}
let playedElsewhere = false;
/** The account went on at another device: this page stops, and one key brings the newest progress here. */
async function showPlayedElsewhere() {
  if (playedElsewhere) return;
  playedElsewhere = true;
  for (;;) {
    const choice = await showChoiceDialog({ title: onlineText('elsewhereTitle'), message: onlineText('elsewhereBody'),
      actions: [{ id: 'here', label: onlineText('elsewhereHere'), tone: 'primary' }], cancelId: 'here' });
    if (choice) break;
    await new Promise(resolve => setTimeout(resolve, 1500)); // another dialog is open
  }
  // Nothing this old page still holds may be written over the newer progress.
  cloudRestorePending = true;
  location.reload();
}
let hiddenSince = null;
/** Coming back to a page left open: has the account been played somewhere else meanwhile? */
async function checkPlayedElsewhere() {
  if (document.visibilityState === 'hidden') { hiddenSince ??= Date.now(); return; }
  const away = hiddenSince === null ? 0 : Date.now() - hiddenSince; hiddenSince = null;
  if (away < 10_000 || !onlineConfig.configured || cloudRestorePending || !app?.getSession?.() || !titleScreen?.hidden || onlineService().state.account?.linked !== true) return;
  try { if (await onlineService().cloudMovedOn(localSaveText())) await showPlayedElsewhere(); }
  catch { /* no connection: the next backup finds out */ }
}
/** The title's own sign-in key, so a new device reaches the account's progress without starting a game first. */
let titleSignIn = null;
/** The account's session has ended (the server said so): the title offers the logins again. */
let accountSessionEnded = false;
function refreshTitleAccountKey() {
  if (!titleSignIn) return;
  const linked = onlineService().state.account?.linked === true, loadable = app.canContinue().loadable;
  // Signed in with no game anywhere: New Game must not be the only key, the game may still be on the old phone.
  titleSignIn.setHidden(linked && loadable && !accountSessionEnded); titleSignIn.offerTransfer(!loadable);
  titleSignIn.showProviders(!linked || accountSessionEnded);
}
function mountTitleAccountKey() {
  if (!onlineConfig.configured) return;
  titleSignIn = createTitleSignInKeys({ providers: onlineConfig.oauthProviders, closed: onlineConfig.oauthProvidersClosed, onProvider: async provider => {
    titleSignIn.setDisabled(true);
    try { const out = await onlineService().signInWithProvider(provider); if (!out?.ok) throw Object.assign(new Error(out?.reason), { reason: out?.reason }); }
    catch (error) { titleSignIn.setDisabled(false); showGameToast(onlineText('providerFailed', { reason: onlineReasonText(error?.reason ?? 'NETWORK') }), 6000); }
  }, onTransfer: key => openSettings(key, 'data') });
  if (!titleSignIn) return;
  onLocaleChange(titleSignIn.paint);
  // A page the browser kept from before the sign-in comes back usable.
  window.addEventListener('pageshow', event => { if (event.persisted) titleSignIn.setDisabled(false); });
  titleActions.append(titleSignIn.element); refreshTitleAccountKey();
}
/** A sign-in that returned to the title: the account's progress is in place before Continue is offered. */
let titleAccountTries = 0;
async function settleTitleSignIn() {
  // Also a signed-in device with no game to continue (the first try timed out, or the save was cleared): New Game
  // must never be the only key while the account's progress may be waiting in the cloud.
  const empty = onlineConfig.configured && onlineService().state.account?.linked === true && !app.canContinue().loadable;
  if (!pendingOnlineAuthReturn && !empty) return;
  newGameButton.disabled = continueButton.disabled = true;
  titleSignIn?.setDisabled(true);
  showGameToast(onlineText('accountLoading'), 9000);
  let outcome = null;
  try { await finishAuthReturn(); outcome = await openAccountSave(); }
  finally {
    if (!titleScreen.hidden) { newGameButton.disabled = false; refreshContinue(); }
    titleSignIn?.setDisabled(false);
    refreshTitleAccountKey();
  }
  if (outcome === 'OFFLINE' && !accountSessionEnded && !titleScreen.hidden && !app.canContinue().loadable && titleAccountTries++ < 5) setTimeout(() => { if (!titleScreen.hidden) void settleTitleSignIn(); }, 12_000);
}
/** A provider key from the menu strip or the panel: the passport's own flow, then the gift. */
function startProviderBind(provider) {
  return bindProviderFlow({ service: onlineService(), provider, confirm: showChoiceDialog, oauthProviders: onlineConfig.oauthProviders,
    say: (text, tone) => { if (tone === 'error') requestArcadeFx(document.body, 'denied', text); }, onProviderBound: runBindReward });
}

// 📸 Brag card (Owner 2026-10-29): the tamer licence as a shareable poster.
let bragRunning = false;
function speciesIdentityOf(speciesId) { try { return lookupSpeciesIdentity(productEntities, speciesId); } catch { return null; } }
// Owner 2026-11-10: the card names the partner's faction; a former free partner (attribute 4) shows the faction the
// taxonomy gave it (attr1 心輝 / attr2 裂隙 / attr3 黑鐵).
const CARD_FACTION_ATTRIBUTE = Object.freeze({ LUMEN: 1, RIFT: 2, IRON: 3 });
function cardAttributeIndex(identity, speciesId) {
  const index = identity?.attributeIndex ?? 0;
  if (index !== 4) return index;
  const id = speciesId ?? (Number.isInteger(identity?.recordIndex) ? `species-${identity.recordIndex}` : '');
  return CARD_FACTION_ATTRIBUTE[speciesTaxonomyForId(id)?.faction] ?? index;
}
function acePartnerForCard() {
  // The most evolved hatched partner, drawn as its own body (Owner 2026-11-12); the first partner otherwise.
  const speciesOf = entry => Number.isSafeInteger(entry.identity?.recordIndex) && entry.identity.recordIndex >= 8 ? `species-${String(entry.identity.recordIndex).padStart(3, '0')}` : null;
  const ranked = [...projectRoster()].sort((a, b) => (Number(Boolean(speciesOf(b))) - Number(Boolean(speciesOf(a)))) || ((b.identity?.generationIndex ?? 0) - (a.identity?.generationIndex ?? 0)));
  const pick = ranked[0];
  return pick ? { name: pick.displayName ?? null, attributeIndex: cardAttributeIndex(pick.identity, null), portraitSpecies: speciesOf(pick), role: 'ace' } : null;
}
async function bragCardInput({ winner = null, victory = null, preview = false } = {}) {
  const record = app.getTitleProgress?.().record ?? null;
  const rank = app.getTamerRank?.();
  const rankRule = Number.isInteger(rank) ? NATIVE_RAISING_LIFECYCLE_RULES.ranks[rank] : null;
  const shopFrame = app.getShopFrame?.() ?? null;
  const trainerName = app.getOpeningState()?.trainerName ?? '';
  let identity = null;
  if (preview) identity = onlineService().state.account;
  else try { identity = await onlineService().getIdentitySummary(); } catch { identity = null; }
  let tamerCode = identity?.tamerCode ?? null;
  if (!tamerCode) tamerCode = localTamerCode();
  return {
    tamerName: trainerName, rankName: Number.isInteger(rank) ? tamerRankName(rank) : null, licenseName: rankRule ? generationName(rankRule.generation) : null,
    winPercent: nativeBattleWinPercent(record), battles: record?.battles ?? null,
    dexPercent: tamerCompletionPercent(app.getDatabaseFrame?.().registeredCount ?? null, 216), bits: Number.isInteger(shopFrame?.bits) ? shopFrame.bits : null,
    tamerCode, roomCode: onlineService().state.activeRoom?.roomCode ?? null, playUrl: publicPlayUrl().display,
    partner: winner ?? acePartnerForCard(), victory,
    wornTitle: app.getTamerTitles().worn,
    frame: app.getBragCardFrame?.() ?? null
  };
}
function titleControls() {
  return {
    app, reduced: prefersReducedMotion,
    award(id) { return medalTitle(this, id, true, true); },
    async open(buildData = () => bragCardInput({ preview: true })) {
      await openTitles({ app, reduced: prefersReducedMotion, buildData });
      this.refresh?.();
    }
  };
}
async function openTamerBragCard({ trigger = null, titles = titleControls(), winner = null, victory = null } = {}) {
  if (bragRunning) return;
  bragRunning = true;
  try {
    await openBragCardPreview({ changeTitle: data => titles.open(data), trigger, showChoiceDialog, fx: requestArcadeFx, reducedMotion: prefersReducedMotion(), buildData: () => bragCardInput({ winner, victory }) });
  } catch (error) { console.warn(`CHAMPIONSHIP_BRAG_CARD: ${error?.message ?? error}`); }
  finally { bragRunning = false; }
}
/** The winning partner of the battle that just ended (the first of the player's team with art). */
function bragWinnerFrom(participants) {
  const roster = projectRoster();
  for (const participant of participants ?? []) {
    if (!participant?.speciesId) continue;
    const identity = speciesIdentityOf(participant.speciesId);
    const species = /species-\d{3}$/.exec(participant.speciesId)?.[0] ?? null;
    const member = roster.find(entry => entry.instanceId === participant.instanceId);
    if (species || identity) return { name: member?.displayName ?? identity?.speciesName ?? null, attributeIndex: cardAttributeIndex(identity, participant.speciesId), portraitSpecies: species, role: 'winner' };
  }
  return null;
}
/** The victory screen's 📸 key: the winning partner on the card, the match as its ribbon. */
/** The post-battle Sync EXP panel for a settled gain record (auto battle and Data Arena). */
function syncGainPanelFor(record, { portraits = true } = {}) {
  const nameOf = (id) => {
    const entry = app.resolveRaisingInstance(id), index = juicySpeciesIndex(entry?.speciesId);
    return entry?.displayName ? raisingDisplayName(entry) : (index === null ? id : speciesName(index));
  };
  const portraitOf = (id) => {
    const index = juicySpeciesIndex(app.resolveRaisingInstance(id)?.speciesId);
    return index === null ? null : { species: index };
  };
  const panel = buildSyncGainPanel({ gains: record.gains, nameOf, ...(portraits ? { portraitOf } : {}), reducedMotion: prefersReducedMotion(),
    cap: ['TITLE', 'CHAMPIONSHIP'].includes(record.kind) ? app.getSyncCap() : null });
  return { ...panel, kicker: syncText('panel.kicker'), title: syncText('panel.title') };
}

function battleResultBrag({ participants, matchTitle, titles }) {
  return { decorate: button => withUiIcon(button, 'camera'), label: socialText('bragButton'), shortLabel: socialText('bragShort'), onOpen: button => openTamerBragCard({ trigger: button, titles, winner: bragWinnerFrom(participants), victory: { matchTitle } }) };
}
const bragButton = (onClick) => {
  const button = document.createElement('button'); button.type = 'button';
  button.className = 'cm-brag-cta cm-arcade-key'; button.dataset.onlineAction = 'brag-card'; button.textContent = socialText('bragButton');
  withUiIcon(button, 'camera');
  button.addEventListener('click', () => { void onClick(button); });
  return button;
};

/** The System menu's foot (Owner 2026-10-29): the passport strip and the community dock. */
function systemMenuExtras(menuId, { close }) {
  if (menuId !== 'SYSTEM') return null;
  const block = document.createElement('section'); block.className = 'cm-toolbar__group cm-toolbar__community'; block.dataset.group = 'community';
  block.setAttribute('role', 'group'); block.setAttribute('aria-label', socialText('dockTitle'));
  const strip = createPassportStrip({ service: onlineService(), oauthProviders: onlineConfig.oauthProviders, closedProviders: onlineConfig.oauthProvidersClosed, available: onlineConfig.configured || onlineConfig.rehearsal, role: 'menuitem', fallbackCode: issuedTamerCode,
    onProvider: provider => { close(); void startProviderBind(provider); },
    onMore: () => { close(); openSettings(document.querySelector('.cm-toolbar__cell[data-menu-id="SYSTEM"]'), 'data'); } });
  const dock = createSocialLinkDock({ variant: 'menu', role: 'menuitem' });
  const news = document.createElement('div'); news.className = 'cm-news-keys';
  const menuKey = (className, words, open) => {
    const key = newsKey(className, words, () => { close(); return open(); });
    key.setAttribute('role', 'menuitem'); key.dataset.newsAction = words; return key;
  };
  news.append(menuKey('cm-news-key cm-arcade-key', 'newsKey', () => newsPanel.open()));
  // 聯絡客服 sits with 說明 and 設定, where it is seen as soon as the menu opens (Owner 2026-12-24).
  const systemKeys = document.querySelector('.cm-toolbar__menu .cm-toolbar__entry[data-entry-id="saveQuit"]')?.parentElement ?? null;
  const support = menuKey(systemKeys ? 'cm-toolbar__entry' : 'cm-news-key cm-arcade-key', 'supportTitle', openSupport);
  if (systemKeys) {
    markNewsKey(support, 'supportTitle', newsText('supportTitle'), { glyphClass: 'cm-toolbar__entry-glyph', labelClass: 'cm-toolbar__entry-label' });
    support.firstElementChild.dataset.placement = support.dataset.glyph = 'prefix'; systemKeys.append(support);
  } else news.append(support);
  block.append(news, strip.element, dock.element);
  return { element: block, dispose() { strip.dispose(); dock.dispose(); block.remove(); } };
}
async function setOwnDefenseTeam(chosen = null) {
  const candidates = withSyncLevel(await app.getPasswordTeamCandidates());
  const ids = chosen ?? ownTeamIds(candidates);
  if (!ids.length) return Object.freeze({ ok: false, reason: 'TEAM_REQUIRED' });
  const made = await app.createTeamPassword(ids);
  if (!made?.ok) return Object.freeze({ ok: false, reason: made?.reason ?? 'TEAM_REQUIRED' });
  const members = ids.map(id => candidates.find(c => c.instanceId === id)).filter(Boolean);
  const out = await onlineService().setDefenseTeam({ passwordCode: made.password, members: members.map(c => ({ instanceId: c.instanceId, name: c.displayName ?? null })) });
  return out?.ok === false ? out : Object.freeze({ ok: true, members });
}
/** A defense team registered on an older version may no longer be readable: the drawer says so before the player leaves it. */
async function defenseCodePlays(code) {
  const { decodeChampionshipPasswordTeam, championshipPasswordTeamAdmission } = await import('../battle/nativePasswordBattle.js');
  try { return championshipPasswordTeamAdmission(decodeChampionshipPasswordTeam(code)).ok === true; } catch { return false; }
}
/** 【⚔️ 友誼切磋】: the friend's defense code against our own team, as the existing password battle. */
async function startFriendSpar({ friend, defense, instanceIds = null, isCancelled = () => false }) {
  if (!await defenseCodePlays(defense?.passwordCode)) return Object.freeze({ ok: false, reason: 'DEFENSE_OUTDATED' });
  const ids = instanceIds ?? ownTeamIds(await app.getPasswordTeamCandidates());
  if (!ids.length) return Object.freeze({ ok: false, reason: 'TEAM_REQUIRED' });
  const made = await app.createTeamPassword(ids);
  if (!made?.ok) return Object.freeze({ ok: false, reason: made?.reason ?? 'TEAM_REQUIRED' });
  // The player closed the drawer while this was on its way: no battle opens over whatever they are doing now.
  if (isCancelled()) return Object.freeze({ ok: false, reason: 'CANCELLED' });
  clearActivePvpBattle();
  activePvpBattle = { kind: 'ASYNC_DEFENSE', opponentName: friend?.tamerName || friend?.tamerCode || onlineText('unknown'), simulated: Boolean(friend?.simulated) };
  pendingSpar = Object.freeze({ mode: 'PASSWORD_BATTLE', codes: [made.password, defense.passwordCode], autoStart: true, opponent: friend?.tamerName ?? null });
  try {
    if (app.getScreen() === CHAMPIONSHIP_SCREENS.BATTLE_SELECT) {
      await mountCurrentScreen();
      if (pendingSpar) { pendingSpar = null; clearActivePvpBattle(); return Object.freeze({ ok: false, reason: 'BATTLE_NOT_READY' }); }
    } else { if (app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME) app.leaveScreen(); app.openBattle(); }
  } catch (error) { pendingSpar = null; return Object.freeze({ ok: false, reason: error?.message ?? 'BATTLE_NOT_READY' }); }
  return Object.freeze({ ok: true });
}
function ensureFriendsDrawer() {
  friendsDrawer ??= createFriendsDrawer({ service: onlineService(), onSpar: startFriendSpar, onSetDefense: setOwnDefenseTeam,
    teamCandidates: async () => withSyncLevel(await app.getPasswordTeamCandidates()), onRequests: incoming => friendRequestWatch?.adopt(incoming) });
  return friendsDrawer;
}
// FRIENDS_20261219: a friend request waited unseen until its receiver happened to open the drawer. On the ranch the
// game looks now and then, puts the number on 選單 and 好友, and says who it is once. A device that never went
// online is not asked: looking would create a guest account for it.
let friendRequestWatch = null, friendsAccountWatched = false;
function watchFriendRequests() {
  if (!onlineConfig.configured) return;
  friendRequestWatch ??= createFriendRequestWatch({ service: onlineService(),
    isQuiet: () => app.getScreen() !== CHAMPIONSHIP_SCREENS.RAISING_HOME || app.hasRaisingPresentation() || app.getInteractiveTutorial?.()?.finished === false,
    onChange: count => toolbar?.setEntryNotice('friends', count),
    onNew: list => showGameToast(list.length === 1 ? onlineText('requestArrived', { name: friendLabel(list[0]) }) : onlineText('requestsWaiting', { n: list.length }), 4200) });
  if (!friendsAccountWatched) {
    friendsAccountWatched = true; let held = onlineService().state.account?.userId ?? null;
    // Signing out or into another account: the old one's cards, mark and last team leave with it.
    onlineService().subscribe(({ account }) => { const id = account?.userId ?? null; if (id === held) return; const had = held !== null; held = id; if (had) { friendRequestWatch.reset(); friendsDrawer?.forget(); } });
  }
  friendRequestWatch.start();
}
// UX_POLISH_20261208: lobby picker keys print "name Lv.N", so each candidate carries its Sync level.
const withSyncLevel = list => (Array.isArray(list) ? list : []).map(c => ({ ...c, level: app.getSyncLevel?.(c.instanceId)?.level ?? null }));
function onlineLobbies() {
  return Object.freeze({
    // Owner 2026-12-16: with accounts open, playing a friend is a room number and nothing else.
    roomOnly: onlineConfig.configured,
    // Owner 2026-12-17: with a room server set, 連線對戰 offers both the auto battle and the 3v3 arena.
    arena: Boolean(onlineConfig.arenaServer),
    room: (panel, { start }) => mountRoomLobby(panel, { service: onlineService(), codeLength: onlineConfig.roomCodeLength,
      start: async (prepared, meta = null) => {
        clearActivePvpBattle();
        if (meta?.session) {
          activePvpBattle = { kind: 'ROOM_SYNC', session: meta.session, roomCode: meta.state?.roomCode ?? '—', role: meta.state?.role ?? null, simulated: Boolean(meta.state?.simulated) };
        }
        const mine = activePvpBattle;
        await start(prepared);
        // The battle did not open here (the graphics are gone, say): the friend is told, instead of fighting on alone.
        if (mine && activePvpBattle === mine && ![CHAMPIONSHIP_SCREENS.BATTLE_FIELD, CHAMPIONSHIP_SCREENS.BATTLE_RESULT].includes(app.getScreen())) {
          void mine.session.giveUp()?.catch?.(() => {}); clearActivePvpBattle();
        }
      },
      onFriendSpar: onlineConfig.configured ? null : startFriendSpar,
      brag: { label: socialText('bragButton'), onOpen: button => openTamerBragCard({ trigger: button }) }, game: {
      candidates: async () => withSyncLevel(await app.getBattlePartyCandidates(null)),
      createInvite: (ids, options) => app.createLinkBattleInvite(ids, options),
      prepareGuest: (inviteCode, ids) => app.prepareLinkBattle({ role: 'GUEST', inviteCode, instanceIds: ids }),
      prepareHost: (inviteCode, replyCode, instanceIds) => app.prepareLinkBattle({ role: 'HOST', inviteCode, replyCode, instanceIds }) } }),
    quick: (panel, { start }) => mountQuickMatchLobby(panel, { service: onlineService(),
      start: async (codes, opponent = null) => {
        clearActivePvpBattle();
        activePvpBattle = { kind: 'ASYNC_DEFENSE', opponentName: opponent?.tamerName || opponent?.tamerCode || onlineText('unknown'), simulated: Boolean(opponent?.simulated) };
        return start(codes);
      },
      game: {
      candidates: async () => withSyncLevel(await app.getPasswordTeamCandidates()),
      createPassword: ids => app.createTeamPassword(ids) } })
  });
}
// Tamer Info's product blocks (Owner 2026-10-28/29): above the ROM field table the
// brag card and the friends / account keys. The full passport lives in Settings.
let tamerOnlineDisposers = [];
function disposeTamerOnline() { for (const dispose of tamerOnlineDisposers.splice(0)) { try { dispose(); } catch { /* already gone */ } } }
function renderTamerOnline(shell, titles) {
  disposeTamerOnline();
  shell.append(bragButton(button => openTamerBragCard({ trigger: button, titles })));
  const row = document.createElement('div'); row.className = 'cm-tamer-online';
  const friends = document.createElement('button'); friends.type = 'button'; friends.className = 'cm-online__button cm-online__button--primary'; friends.dataset.onlineAction = 'open-friends';
  setText(friends, 'TAMER_OPEN_FRIENDS'); friends.addEventListener('click', () => ensureFriendsDrawer().open());
  const account = document.createElement('button'); account.type = 'button'; account.className = 'cm-online__button'; account.dataset.onlineAction = 'open-account';
  setText(account, 'TAMER_OPEN_ACCOUNT'); account.addEventListener('click', () => openSettings(account, 'data'));
  row.append(withUiIcon(friends, 'friends'), withUiIcon(account, 'license')); shell.append(row);
  // TAMER_TALENTS_20261117: the tamer level and talent tree open in place under the profile; the ROM layout is untouched.
  const talents = document.createElement('button'); talents.type = 'button'; talents.className = 'cm-online__button'; talents.dataset.onlineAction = 'open-talents';
  talents.textContent = talentText('open'); talents.setAttribute('aria-expanded', 'false');
  const panel = createTamerTalentPanel({ frame: () => app.getTamerTalentFrame(), learn: id => app.learnTamerTalent(id), respec: () => app.respecTamerTalents(),
    // JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208: the partner on the ranch stands at the root of the talent web.
    partner: () => storyPartner(view?.storyStage?.getFrame?.() ?? null)?.portrait ?? null });
  panel.element.hidden = true;
  markFirstStepLock(talents, heldFeature('TALENTS'));
  talents.addEventListener('click', () => {
    if (refusedByGoal('TALENTS')) return;
    markFirstStepLock(talents, null);
    const open = panel.element.hidden; panel.render(); panel.element.hidden = !open; talents.setAttribute('aria-expanded', String(open));
    if (open) { panel.element.scrollIntoView?.({ block: 'start' }); offerModeCards('TALENTS'); }
  });
  const glyphs = [
    [talents, 'M4 17l6-7 5 2 5-7 M10 6v8 M6 10h8 M18 5h4 M20 3v4']
  ];
  for (const [button, shape] of glyphs) {
    const icon = svgElement('svg');
    icon.setAttribute('viewBox','0 0 24 24'); icon.setAttribute('aria-hidden','true');
    const stroke = document.createElementNS(icon.namespaceURI,'path');
    stroke.setAttribute('d',shape); icon.append(stroke); button.prepend(icon);
  }
  row.append(talents); shell.append(panel.element);
  tamerOnlineDisposers.push(() => panel.dispose());
}

// Owner 2026-10-28: guest identity, tamer cards and story chapters answer
// locally today (futureSystemsPort.js); an account backend replaces adapters.
let futurePorts = null;
function futureSystems() {
  if (!futurePorts) {
    let identityStore = null;
    try { identityStore = createChampionshipGuestIdentityPort({ storage: window.localStorage }); } catch { identityStore = null; }
    const auth = createAuthAndCloudSyncPort({ identityStore, cloudAdapter: onlineService().cloudAdapter() });
    futurePorts = Object.freeze({ auth, social: createSocialFriendPort({ auth, socialAdapter: onlineService().socialAdapter() }) });
  }
  return futurePorts;
}

async function startNewGame(names={}) {
  newGameButton.disabled = true;
  continueButton.disabled = true;
  try {
    const hadSave = app.inspectSave().present === true;
    const eggSpeciesIndex = Number.isInteger(names?.eggSpeciesIndex) ? names.eggSpeciesIndex : 0;
    const eggElement = OPENING_EGG_ELEMENTS[eggSpeciesIndex]?.key ?? null;
    await app.newGame(names);
    // PL-011: a checkpoint left by the replaced game must not resume into the new one.
    sessionCheckpoint?.clear();
    dropDeviceArenaProgress(arenaDevicePort());
    // newGame clears the previous save before the first write, so until the
    // page is next hidden there would be no save at all. Write the new game
    // once now, through the same port, so Continue always has something.
    try { app.save(); } catch (error) { console.warn(`CHAMPIONSHIP_NEW_GAME_SAVE: ${error.message}`); }
    analyticsBridge?.noteEggSelected({ eggElement, eggSpeciesIndex });
    analyticsBridge?.noteNewGame({ overwroteSave: hadSave, eggElement });
    // The guest pass the licence terminal promised: issued with the first save.
    try { futureSystems().auth.getSessionIdentity(); } catch (error) { console.warn(`CHAMPIONSHIP_GUEST_IDENTITY: ${error.message}`); }
    if(shouldOfferInteractiveTutorial(location))app.offerInteractiveTutorial();
    await openGameplay();
    // The player chose to start over: on a signed-in device the new game is the account's progress from here.
    if (onlineConfig.configured && onlineService().state.account?.linked === true) void onlineService().backupNow(localSaveText(), { force: true }).catch(() => {});
    else cloudBackup?.request();
    return true;
  } catch (error) {
    console.warn(error);
    newGameButton.disabled = false;
    if (titleSettingsButton) titleSettingsButton.hidden = false;
    refreshContinue();
    note(uiText("無法開始新遊戲：{reason}", { reason: uiText(error.message) }));
    return false;
  }
}

async function continueGame({ beforeFirstMount = null } = {}) {
  stopRanchTitlePreload();
  newGameButton.disabled = true;
  continueButton.disabled = true;
  try {
    if (onlineConfig.configured) { await finishAuthReturn(); await openAccountSave({ claim: true }); }
    const resumed = await app.continueGame();
    if (!resumed) {
      recoveryDiagnostics.record('CONTINUE_FAILED');
      note("That saved game could not be opened. Start a new game.");
      newGameButton.disabled = false;
      return;
    }
    await openGameplay({ beforeFirstMount });
    // Nothing may be written for a long while after Continue: a copy made elsewhere in time is asked for now.
    cloudBackup?.request();
    analyticsBridge?.noteContinue({ restoredBackup: analyticsRestoredBackup });
    analyticsRestoredBackup = false;
    // Owner 2026-11-04: a refused ranch layout no longer locks the save; say once what was tidied.
    const repair = app.takeRanchLoadRepair?.();
    if (repair) {
      recoveryDiagnostics.record('RANCH_REPAIRED', { error: { name: 'ChampionshipCageEditError', message: repair.code } });
      await showChoiceDialog({ title: uiText("牧場配置已自動整理"),
        message: repair.reset
          ? uiText("上次儲存的牧場配置無法讀取，已改回初始牧場。所有籠舍都收回倉庫，夥伴都在等候室，其他進度完整保留。")
          : uiText("上次儲存的牧場配置有 {n} 個籠舍無法放置，已收回倉庫；夥伴移到等候室，其他進度完整保留。", { n: repair.removed }),
        actions: [{ id: "ok", label: uiText("知道了"), tone: "primary" }], cancelId: "ok" });
    }
  } catch (error) {
    console.warn(error);
    newGameButton.disabled = false;
    refreshContinue();
    note(uiText("無法讀取存檔：{reason}", { reason: uiText(error.message) }));
    recoveryDiagnostics.record('CONTINUE_FAILED',{error});
  }
}

function refreshContinue() {
  let inspected = app.inspectSave(), restored = null;
  // PL-011: a damaged save comes back from the copy kept before its last write.
  if (!inspected.present && !inspected.newer && inspected.backup?.present) {
    restored = app.restoreSaveBackup?.() ?? null;
    if (restored?.ok) {
      analyticsRestoredBackup = true;
      sessionCheckpoint?.clear();
      console.info('CHAMPIONSHIP_SAVE_BACKUP_RESTORED', { revision: restored.revision, error: inspected.error });
      inspected = app.inspectSave();
    }
  }
  // `present` only means the JSON parsed. Ask whether the save will actually
  // open, so the button is never offered for a load that cannot succeed -- a
  // save written before a schema change is present and still unopenable.
  const { loadable, reason } = app.canContinue();
  continueButton.disabled = !loadable;
  continueButton.hidden=!loadable;
  refreshTitleAccountKey();
  // The title shows its settings key only when a save needs rescuing: the backup file is brought back there (Owner 2026-12-24).
  titleActions.toggleAttribute?.('data-save-trouble', Boolean((inspected.present && !loadable) || inspected.error || inspected.newer || restored?.ok));
  // With a save to go back to, Continue is the expected choice: it comes first
  // and carries the primary style. New Game follows and asks before replacing.
  if (loadable && titleActions.firstElementChild !== continueButton) titleActions.prepend(continueButton);
  if (!loadable && titleActions.firstElementChild !== newGameButton) titleActions.prepend(newGameButton);
  continueButton.classList.toggle("cm-button--primary", loadable);
  newGameButton.classList.toggle("cm-button--primary", !loadable);
  if (inspected.present && !loadable) {
    note(`A saved game was found but this build cannot open it: ${reason} Start a new game.`);
  } else if (inspected.present && restored?.ok) {
    note(uiText("存檔損毀，已從備份還原。"));
  } else if (inspected.present) {
    note(`Saved game found: ${starterName(inspected.save.creature.displayName)}.`);
  } else if (inspected.newer) {
    // PL-011: a save from a newer build is not damage: this page is out of date.
    note(uiText("存檔來自較新版本。請重新整理頁面。"));
  } else if (inspected.error) {
    // A malformed save must never block New Game.
    note("A saved game was found but could not be read. You can start a new game.");
  } else {
    note("");
  }
}

const titleSettingsButton = document.getElementById("cm-title-settings");

/**
 * After a language switch: relabel everything that outlives a screen (the
 * title, the status bar, the toolbar) and the screen that is showing, in
 * place. Nothing is remounted, so the page, its selection and its scroll stay.
 */
function relabelChrome() {
  const currentLang = document.documentElement.lang || "zh-Hant";
  document.title = getActiveGameTitle(currentLang);
  const eyebrow = titleScreen?.querySelector(".cm-title__eyebrow");
  const heading = titleScreen?.querySelector(".cm-title__name");
  if (eyebrow) {
    eyebrow.textContent = getTitleEyebrow(currentLang);
  }
  if (heading) {
    heading.lang = currentLang;
    heading.innerHTML = getTitleHeadingHtml(currentLang);
    heading.setAttribute("aria-label", getActiveGameTitle(currentLang));
  }
  retranslate(titleScreen);
  statusBar?.relabel?.();
  refreshStatusBar();
  toolbar?.relabel?.();
  if (view?.relabel) view.relabel();
  else retranslate(root);
}

// ---- Data Arena entry (OWNER_APPROVED_ADAPTATION 2026-10-15) ----------------
// Battle owns the entry; the existing arena temporarily borrows the shared
// stage. Its close callback restores the same menu and its keyboard focus.
/** The world map survival mode over the battle menu, like the Data Arena (worldMap/worldMapSession.js). */
let worldMapSession = null;
async function enterWorldMap() {
  if (worldMapSession || app.getScreen() !== CHAMPIONSHIP_SCREENS.BATTLE_SELECT) return;
  // GOAL_CHAIN_20261211: every way in stops here while a new player's goal still holds the world map.
  if (refusedByGoal('WORLD_MAP') || refusedByLostStage()) return;
  worldMapSession = "OPENING";
  stopRanchTitlePreload();
  clockDriver?.setActive(false);
  root.inert = true;
  const restore = () => {
    worldMapSession = null;
    root.hidden = false; root.inert = false;
    clockDriver?.setActive(true);
    if (app) recordSessionScreenMounted(app.getScreen());
    analyticsBridge?.refresh();
    syncMusic();
  };
  try {
    const [{ openWorldMap }, { worldTripPayout }, PIXI, names] = await Promise.all([import("../worldMap/worldMapSession.js"), import("../worldMap/worldExtraction.js"), loadPixiModule(),
      import("../worldMap/worldLayoutPlanner.js").then(module => new Map(module.ZONES.map(zone => [zone.mapId, zone.name])))]);
    const speciesKey = id => String(id ?? "").replace(/^championship:creature:/, "");
    worldMapSession = await openWorldMap({
      PIXI,
      // ?worldSoak=1 (QA): the phone check runs ten zones by itself and shows a table (worldSoak.js).
      soak: (() => { try { return new URLSearchParams(location.search).get("worldSoak") === "1"; } catch { return false; } })(),
      ensureStage: (host, signal) => ensureSharedPixiStage(host, signal),
      candidates: () => app.getRaisingInstances().map(entry => ({ instanceId: entry.instanceId, speciesId: speciesKey(entry.speciesId),
        name: (entry.displayName && raisingDisplayName(entry)) || (juicySpeciesIndex(entry.speciesId) === null ? speciesKey(entry.speciesId) : speciesName(juicySpeciesIndex(entry.speciesId))) })),
      profileOf: (instanceId) => app.getArenaPartnerProfile?.(instanceId) ?? null,
      // Sync Level and mood, counted once each (the core-loop contract); a learned burst form, or none.
      powerOf: (instanceId) => (app.getSyncArenaPower?.(instanceId) ?? 1) * (app.getMoodArenaPower?.(instanceId) ?? 1),
      burstOf: (instanceId) => app.getBattleBurstPlan?.(instanceId) ?? null,
      // WORLD_TAMER_LOOK_20261207: which of the 16 Townspeople walkers the player walks as, kept in the mode's record.
      tamerChoice: {
        current: () => app.getWorldSurvival().record.tamer ?? null,
        choose: (index) => { const chosen = app.setWorldTamer(index); if (chosen.ok) autosave.request(); else console.warn('WORLD_MAP_TAMER_FAILED', chosen.reason); return chosen; }
      },
      zoneName: (mapId) => uiText(names.get(mapId) ?? mapId),
      // WORLD_SIXTEEN_20261218: the player's seat among the trip's 16 entrants carries their own tamer name.
      playerName: () => app.getOpeningState?.()?.trainerName ?? '',
      locale: getLocale(),
      // Batches 2-3: what the trip takes along (the vigor drinks owned, the mode's own kit, the tamer's card hand) and
      // its one settlement through the game's own owners (WORLD_SURVIVAL_20261130).
      tripLoadout: partner => ({ bring: app.getWorldSurvival().bring, hand: app.getBattleSkillHand?.(2, { canBurst: Boolean(partner?.burst) }) ?? null, perks: app.getWorldTripPerks?.() ?? null }),
      // JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B: the pick screen's 超頻協議 key; the stake is spent as the trip starts.
      overclock: {
        frame: () => app.getOverclockFrame?.('WORLD') ?? null,
        start: () => { if (refusedByLostStage()) return { ok: false, reason: 'BATTLE_NOT_READY' }; const started = app.startOverclock('WORLD'); if (started.ok) autosave.request(); else showGameToast(journeyText(`reason.${started.reason}`)); return started; },
        clear: () => app.clearOverclock?.('WORLD'),
        text: (key, vars) => journeyText(key, vars)
      },
      onTripEnd: ({ summary, visited, danger, instanceId, tripId }) => {
        const paid = app.settleWorldSurvivalTrip({ instanceId, payout: worldTripPayout(summary), visited, danger, tripId });
        if (paid.ok) autosave.request(); else console.warn('WORLD_MAP_SETTLE_FAILED', paid.reason);
        if (paid.ok && paid.overclock) showGameToast(overclockLine(paid.overclock), 4200);
        return paid;
      },
      onExit: restore
    });
    root.hidden = true;
    analyticsBridge?.refresh();
    offerModeCards('WORLD_MAP');
  } catch (error) {
    console.warn("WORLD_MAP_OPEN_FAILED", error);
    restore();
  }
}

/** The arena's device key: its screen settings, and whatever an older build kept there. */
function arenaDevicePort() { try { return createChampionshipDataArenaPort({ storage: window.localStorage }); } catch { return null; } }
async function enterDataArena(dataArenaButton, { campaign = null, onCampaignResult = null, reopen = null, afterReturn = null, room = false } = {}) {
  stopRanchTitlePreload();
  if (dataArenaSession || app.getScreen() !== CHAMPIONSHIP_SCREENS.BATTLE_SELECT || !dataArenaButton?.isConnected) return;
  if (refusedByLostStage()) return;
  dataArenaButton.disabled = true;
  dataArenaSession = "OPENING";
  clockDriver?.setActive(false);
  root.inert = true;
  const arenaStartedAt = performance.now();
  const arenaBattleMode = campaign ? 'journey' : 'data_arena';
  const restoreBattle = () => {
    dataArenaSession = null;
    offerRankUp(); // a rise the arena paid (a win's sync EXP, a Journey stage) plays once the arena has gone
    root.hidden = false;
    root.inert = false;
    if (typeof setActionPortraitsSuspended === "function") setActionPortraitsSuspended(root, false);
    clockDriver?.setActive(true);
    dataArenaButton.disabled = false;
    if (app) recordSessionScreenMounted(app.getScreen());
    analyticsBridge?.refresh();
    autosave?.request('data-arena');
    syncMusic();
    dataArenaButton.focus({ preventScroll: true });
    if (reopen) queueMicrotask(async () => {
      await openJourney(reopen);
      if (journeyView && !vnRun && !dataArenaSession) await afterReturn?.();
    });
  };
  const recordPort = createArenaRecordPort({ device: arenaDevicePort(), getRecord: () => app.getArenaRecord?.() ?? null,
    setRecord: record => app.setArenaRecord?.(record) === true, onSaved: () => autosave?.request('data-arena-record') });
  // ?arenaQa=1 exposes read-only observation for browser QA; ?arenaSeed=N replays a match seed, on this computer only.
  const arenaParams = new URLSearchParams(location.search);
  const seedParam = loopbackSearchParams().get("arenaSeed") ?? "";
  try {
    const session = await openDataArena({
      ensureStage: (host, signal) => ensureSharedPixiStage(host, signal),
      audioBus: settings.audio, music, recordPort,
      reducedMotion: prefersReducedMotion(),
      resolutionCap: currentQuality().pixiResolutionCap,
      // The screen reads ?mode=, ?relay3v3= and ?moveSystem= from this address; a public one comes without them.
      href: arenaAddress(),
      qa: arenaParams.get("arenaQa") === "1",
      seed: /^\d{1,10}$/.test(seedParam) ? Number(seedParam) >>> 0 : null,
      // Only partners raised or lit in the Dex may enter (Owner 2026-11-02).
      progress: app.getDataArenaProgress?.() ?? null,
      // Awakening raising (2026-11-02): a relay entry from the ranch bursts into the form its partner learned.
      burstPlanOf: (instanceId) => app.getBattleBurstPlan?.(instanceId) ?? null,
      // Grade aura (Owner 2026-12-01): S gold, UR rainbow on the player's own partner.
      starOf: id=>app.getPartnerStar(id),
      gradeOf: (instanceId) => app.getPartnerAura?.(instanceId) ?? null,
      // Sync Level (Owner 2026-11-09): ranch partners fight at their level and earn Sync EXP.
      // Mood (Owner 2026-11-16) rides on the same multiplier: +-4 % at most.
      syncPowerOf: (instanceId) => (app.getSyncArenaPower?.(instanceId) ?? 1) * (app.getMoodArenaPower?.(instanceId) ?? 1),
      // 3v3 rules trial (RELAY_3V3_PB_TRIAL_20261130): the raising profile's walk factor (SPD, 1..1.08).
      arenaSpeedOf: (instanceId) => app.getArenaPartnerProfile?.(instanceId)?.speed ?? 1,
      // ...and its whole 3v3 profile (life, energy, melee, guard, ranged, speed; stage included).
      arenaProfileOf: (instanceId) => app.getArenaPartnerProfile?.(instanceId) ?? null,
      // ARENA_SPEED_RIVAL_20261201: the AI rival's own raising share, from the tamer rank (it no longer copies the player's).
      rivalRaisingOf: (full = false) => arenaRivalCompletion(app.getTamerRank?.() ?? 0, full),
      // ARENA_PERSONALITY_20261201: personalities for auto play; the AI follows the tamer rank (?arenaAi= pins a band for QA, on this computer only).
      personalityOf: (instanceId) => app.getPartnerPersonality?.(instanceId) ?? null,
      tamerRankOf: () => app.getTamerRank?.() ?? 0,
      aiDifficultyParam: isOriginalLoopbackLocation() ? arenaParams.get("arenaAi") : null,
      // Arena settlements only mark the save dirty; ask for the write now, so an iOS
      // process kill on the next screen keeps the match (2026-11-16).
      onSyncResult: (match) => {
        const granted = app.grantArenaSync?.(match) ?? null;
        autosave?.request('data-arena-sync');
        if (!campaign) {
          const outcome = match?.won === true || match?.winner === 0 ? 'win' : match?.draw ? 'draw' : 'loss';
          analyticsBridge?.noteBattleComplete({
            battleMode: 'data_arena',
            outcome,
            activeSeconds: Math.round((performance.now() - arenaStartedAt) / 1000)
          });
        }
        return granted;
      },
      syncPanelFor: (record) => syncGainPanelFor(record),
      campaign,
      onCampaignResult: typeof onCampaignResult === 'function' ? (result) => {
        const out = onCampaignResult(result);
        const won = result?.outcome === 'VICTORY'; // a harder gatekeeper gives no stars, so the stars cannot say it
        // The stage is paid by now: analytics never throws back into the arena (it would settle again).
        try {
          analyticsBridge?.noteBattleComplete({
            battleMode: 'journey',
            outcome: won ? 'win' : 'loss',
            activeSeconds: Math.round((performance.now() - arenaStartedAt) / 1000)
          });
        } catch (error) { console.warn('Journey analytics unavailable', error); }
        return out;
      } : null,
      // Online 3v3 by room number (ONLINE_ARENA_3V3_20261217): no account needed; hidden while no server is set.
      online: onlineConfig.arenaServer ? { server: onlineConfig.arenaServer, tamerName: app.getOpeningState?.()?.trainerName ?? '', enterRoom: room === true && !campaign,
        // One row per side in the match log, from a real visit to the official site only: our own checks play here too.
        onMatch: analyticsTraffic === 'public_player' ? told => { void sendArenaMatchReport(arenaMatchReport({ ...told, build: bundleName() }), report => onlineService().logArenaMatch(report)); } : null } : null,
      // Sponsor stake contracts (AWAKENING_OVERDRIVE_20261109): the one armed in the battle menu rides the next cup or relay.
      sponsor: { begin: (power) => { if (refusedByLostStage()) return null; const result = app.beginArenaSponsorContract?.(power) ?? null;
          showSponsorNotice(result?.ok ? result : null, result?.ok ? null : app.takeSponsorRefusal?.() ?? null); return result; },
        settle: (stats) => { const settled = app.settleArenaSponsorContract?.(stats) ?? null; autosave?.request('data-arena-sponsor'); return settled; } },
      onExit: restoreBattle,
      // Cyber Gachapon: a manual-battle win settles like an AI win (tickets, and an armed beacon), into the one save.
      onVictory: ({ tournament, partyIds }) => { const won = app?.settleDataArenaWin?.({ tournament, partyIds }); autosave?.request('data-arena-win'); return won; }
    });
    dataArenaSession = session;
    root.hidden = true;
    analyticsBridge?.noteBattleStart({ battleMode: arenaBattleMode });
    analyticsBridge?.refresh();
    if (typeof setActionPortraitsSuspended === "function") setActionPortraitsSuspended(root, true);
    sessionCheckpoint?.write({ screen: "DATA_ARENA", substate: null }, { force: true });
  } catch (error) {
    console.warn("DATA_ARENA_OPEN_FAILED", error);
    restoreBattle();
    await showChoiceDialog({ title: battleMenuLabels().menu, message: uiText('對戰準備失敗，請再試一次。'),
      actions: [{ id: 'close', label: uiText('返回') }], cancelId: 'close' });
  }
}

function ensureSessionHistoryGuard() {
  if (!titleScreen || !titleScreen.hidden) return;
  try {
    // The settings panel owns the top history entry while it is open ({ cmSettings: true }, settingsPanel.js).
    // A guard pushed over it (a language change remounts the screen) copied that flag and survived the panel's
    // own back(), so the entry the panel left behind still read as "settings open".
    if (document.querySelector("dialog.cm-settings[open]")) return;
    const { cmSettings: _settingsEntry, ...state } = window.history.state ?? {};
    if (state.championshipSessionGuard !== true) window.history.pushState({ ...state, championshipSessionGuard: true }, "");
  } catch {}
}

function analyticsView() {
  if (!titleScreen || !titleScreen.hidden) return 'TITLE';
  if (dataArenaSession && dataArenaSession !== 'OPENING') return 'V_DATA_ARENA';
  if (worldMapSession && worldMapSession !== 'OPENING') return 'V_WORLD_MAP';
  if (vnRun || storyRun || storyMap?.isOpen) return 'V_STORY';
  if (journeyView && journeyView !== 'OPENING') return 'V_JOURNEY';
  if (document.querySelector('dialog.cm-settings[open]')) return 'V_SETTINGS';
  return app?.getScreen?.() ?? 'TITLE';
}
/** The referring site's origin, or '' for none or this site: never its path or query. */
function analyticsReferrer() {
  try { const from = new URL(document.referrer); return from.origin === location.origin ? '' : `${from.origin}/`; } catch { return ''; }
}
function resolveNativeBattleMode(runtime) {
  if (app?.getActiveWaveRun?.()) return 'wave';
  if (app?.getLastTowerResult?.() || app?.getActiveTowerFloor?.()) return 'tower';
  const kind = String(runtime?.getChosenMatch?.()?.kind ?? runtime?.getSettlementResult?.()?.battleType ?? '').toLowerCase();
  if (kind.includes('champ')) return 'championship';
  if (kind.includes('title')) return 'title';
  if (kind.includes('practice')) return 'practice';
  if (kind.includes('password')) return 'password';
  if (kind.includes('link')) return 'link';
  if (kind.includes('free')) return 'free';
  return 'championship';
}
function startPlayerAnalytics() {
  const measured = ['internal', 'friends_playtest', 'public_player'].includes(analyticsTraffic);
  if (analyticsBridge || !app || !(analyticsDebug || (analyticsConfig.configured && measured))) return;
  const transports = [];
  if (!analyticsDebug) {
    if (analyticsConfig.ga4Configured) {
      try {
        transports.push(createGa4Transport({
          measurementId: analyticsConfig.ga4MeasurementId,
          pageLocation: `${location.origin}${location.pathname}${analyticsTouchQuery(analyticsFirstTouch)}`,
          pageReferrer: analyticsReferrer(),
          debug: analyticsDebugView,
          cookiePath: location.pathname.replace(/[^/]*$/, '') || '/'
        }));
      } catch (error) { console.warn('CHAMPIONSHIP_ANALYTICS_GA4_UNAVAILABLE', error?.message); }
    }
    if (analyticsConfig.supabaseTelemetryEnabled && onlineConfig.telemetryConfigured) {
      try {
        let outboxPort = null;
        try { outboxPort = createChampionshipAnalyticsOutboxPort({ storage: window.localStorage }); } catch { outboxPort = null; }
        transports.push(createSupabaseTelemetryTransport({
          supabaseUrl: onlineConfig.telemetryUrl,
          supabaseAnonKey: onlineConfig.telemetryAnonKey,
          outboxPort
        }));
      } catch (error) { console.warn('CHAMPIONSHIP_ANALYTICS_SUPABASE_UNAVAILABLE', error?.message); }
    }
    if (transports.length > 0) analyticsTransport = createCompositeAnalyticsTransport(transports);
  }
  if (!analyticsDebug && !analyticsTransport) return;
  const buildId = bundleName() ?? 'source';
  try {
    analyticsBridge = createPlayerAnalyticsBridge({
      app,
      consent: analyticsConsent,
      currentView: analyticsView,
      lessonOf: tutorialGuideLesson,
      traffic: analyticsTraffic,
      configured: analyticsConfig.configured,
      debug: analyticsDebug,
      build: buildId,
      locale: () => settings.store.get().locale,
      displayMode: () => isInstalledWebApp(window) ? 'standalone' : 'browser',
      viewportWidth: () => window.innerWidth,
      origin: location.origin,
      pathname: location.pathname,
      firstTouch: analyticsFirstTouch,
      heartbeatMs: analyticsConfig.heartbeatSeconds * 1000,
      sessionTimeoutMs: analyticsConfig.sessionTimeoutSeconds * 1000,
      sink: analyticsDebugSink?.sink ?? (event => analyticsTransport?.send(event)),
      onFlush: options => { void analyticsTransport?.flush(options); }
    });
  } catch (error) { console.warn('CHAMPIONSHIP_ANALYTICS_UNAVAILABLE', error?.message); analyticsBridge = null; }
  if (analyticsTransport) {
    let lastId = analyticsConsent.read().analyticsId;
    analyticsConsent.subscribe(record => {
      if (analyticsConsent.analyticsGranted()) analyticsTransport.resume();
      else analyticsTransport.revoke();
      if (lastId && record.analyticsId && record.analyticsId !== lastId) analyticsTransport.resetClient();
      lastId = record.analyticsId;
    });
    if (analyticsConsent.decided() && !analyticsConsent.analyticsGranted()) analyticsTransport.revoke();
  }
  if (analyticsDebugSink) {
    window.__CHAMPIONSHIP_ANALYTICS_DEBUG__ = Object.freeze({
      events: analyticsDebugSink.events,
      feedbacks: () => Object.freeze([...analyticsDebugFeedbacks]),
      inspect: () => analyticsBridge?.inspect() ?? null,
      consent: () => analyticsConsent.read(),
      exportJson: () => JSON.stringify({ events: analyticsDebugSink.events(), feedbacks: analyticsDebugFeedbacks }, null, 2)
    });
  }
}
function analyticsNeedsConsent() { return Boolean(analyticsBridge) && !analyticsConsent.decided(); }
function applyAnalyticsDecision(granted, surface) {
  if (granted) {
    analyticsConsent.grantAnalytics({ hasExistingSave: app?.inspectSave?.()?.present === true, firstTouch: analyticsFirstTouch });
    analyticsBridge?.noteConsentGranted(surface);
  } else {
    analyticsConsent.denyAnalytics();
  }
}
async function askAnalyticsConsent() {
  let granted = null;
  try { granted = await promptAnalyticsConsent({ ask: showChoiceDialog }); } catch { granted = null; }
  if (granted !== null) applyAnalyticsDecision(granted, 'entry_prompt');
}

function recordSessionScreenMounted(target) {
  const activeScreen = dataArenaSession && dataArenaSession !== "OPENING" ? "DATA_ARENA" : target;
  const gateId = activeScreen === CHAMPIONSHIP_SCREENS.HUNT_LOADOUT || activeScreen === CHAMPIONSHIP_SCREENS.HUNT_FIELD
    ? (expeditionSource?.getFrame?.()?.selectedGateId
      ?? app?.getConfirmedGate?.()?.gateId
      ?? app?.getHuntRuntime()?.world?.gateId
      ?? app?.getSelectedGateId?.()
      ?? null)
    : null;
  const overlay = (vnRun || storyRun || storyMap?.isOpen) ? "story"
    : (journeyView && journeyView !== "OPENING") ? "journey"
    : null;
  const substate = (gateId || overlay)
    ? { ...(gateId ? { gateId } : {}), ...(overlay ? { overlay } : {}) }
    : null;
  sessionCheckpoint?.write({
    screen: activeScreen,
    substate
  });
  ensureSessionHistoryGuard();
  analyticsBridge?.refresh();
}

function handleSessionPopState() {
  if (!titleScreen || !titleScreen.hidden || !app) return;
  if (document.querySelector("dialog.cm-settings[open]") || isChoiceDialogOpen()) return;
  // Only a pop that used up the guard entry is the player's Back. One that lands on the guard removed an
  // entry above it: the settings panel taking back its own entry as it closes. Treating that as Back threw
  // the player from the tamer profile to the ranch whenever 帳號與雲端同步 was closed (2026-11-17).
  if (window.history.state?.championshipSessionGuard === true) return;
  if (dataArenaSession && typeof dataArenaSession.close === "function") {
    void dataArenaSession.close();
    ensureSessionHistoryGuard();
    return;
  }
  const screen = app.getScreen();
  if (screen && screen !== CHAMPIONSHIP_SCREENS.RAISING_HOME
    && screen !== CHAMPIONSHIP_SCREENS.HUNT_FIELD
    && screen !== CHAMPIONSHIP_SCREENS.BATTLE_FIELD
    && screen !== CHAMPIONSHIP_SCREENS.HUNT_RESULT
    && screen !== CHAMPIONSHIP_SCREENS.BATTLE_RESULT) {
    if ([CHAMPIONSHIP_SCREENS.SHOP, CHAMPIONSHIP_SCREENS.DATABASE, CHAMPIONSHIP_SCREENS.CAGE_EDIT,
      CHAMPIONSHIP_SCREENS.GATE_SELECT, CHAMPIONSHIP_SCREENS.HUNT_LOADOUT].includes(screen)) {
      expeditionSource?.intents?.leaveScreen?.();
    } else {
      app.leaveScreen?.();
    }
  }
  ensureSessionHistoryGuard();
}

function boot() {
  mountWebAppInstall(titleScreen);
  // Title labels that the language setting can change.
  setText(loginButton, "ENTER_GAME");
  setText(newGameButton, "開始新遊戲");
  setText(continueButton, "繼續遊戲");
  if (titleSettingsButton) {
    setLabel(titleSettingsButton, "aria-label", "設定");
    setLabel(titleSettingsButton, "title", "設定");
    titleSettingsButton.addEventListener("click", () => openSettings(titleSettingsButton));
    // The page ships the gear hidden, like the disabled LOGIN button: on a slow
    // link it would otherwise show (and ignore taps) until this module loads.
    titleSettingsButton.hidden = false;
  }
  relabelChrome();
  onLocaleChange(() => { relabelChrome(); if (friendsDrawer && !friendsDrawer.isOpen) { friendsDrawer.dispose(); friendsDrawer = null; } syncTitleArt(); updateRanchTitlePreloadStatus(); });
  try {
    app = createChampionshipStandaloneApp({
      playtestPolicy: FRIENDS_PLAYTEST_POLICY,
      // Owner 2026-11-04: diamonds and the hex land stay when the friends playtest is switched off.
      productEconomy: true,
      storage: window.localStorage,
      // Owner 2026-10-28: moods, stroll finds and greetings on the ranch. A QA
      // harness that must observe an unchanged inventory (the friends playtest
      // gate's swipe check) sets globalThis.__CHAMPIONSHIP_PARTNER_LIFE__ = false
      // before this script runs; players never see that switch.
      partnerLife: globalThis.__CHAMPIONSHIP_PARTNER_LIFE__ !== false,
      huntExpansionLoader: loadHuntExpansionReview,
      huntInstinctOverride: HUNT_INSTINCT_QA,
      huntWeatherSource,
      catalog: productEntities,
      cages: RAISING_CAGES,
      // Owner 2026-11-02: the ranch runs on the device's local time (no fast-forward, a night nap 22:00-07:00,
      // up to twelve hours of growth while closed); ?clock=native keeps the original fast clock, on this computer only.
      clockPolicy: isOriginalLoopbackLocation() && new URLSearchParams(location.search).get("clock") === "native" ? "NATIVE" : "REALTIME_V1"
    });
    setInterval(syncDayPeriod, 15000);
    document.addEventListener("visibilitychange", syncDayPeriod);
  } catch (error) {
    console.warn(error);
    note(`Championship 2026 could not start: ${error.message}`);
    window.dispatchEvent(new Event("championship:boot-error"));
    newGameButton.disabled = true;
    continueButton.disabled = true;
    return;
  }

  loginButton.addEventListener('click',()=>{
    const enter=()=>{loginButton.hidden=true;titleActions.hidden=false;refreshContinue();(continueButton.disabled?newGameButton:continueButton).focus({preventScroll:true});openNewsOnEntry?.();};
    loginButton.disabled=true;
    // Owner 2026-12-25: nobody starts their first game inside a chat app's browser without knowing that it stays there.
    const kept=app.inspectSave(),here=kept.present||kept.newer||kept.error?Promise.resolve(true):askForOwnBrowser({ask:showChoiceDialog,say:note}).catch(()=>true);
    void here.then(async stays=>{if(!stays)return;if(analyticsNeedsConsent())await askAnalyticsConsent();enter();}).finally(()=>{loginButton.disabled=false;if(!loginButton.hidden)loginButton.focus({preventScroll:true});});
  });
  newGameButton.addEventListener("click", async () => {
    stopRanchTitlePreload();
    // The opening ends by replacing whatever is stored, so a player who
    // already has a game is asked first, while nothing has changed yet.
    const inspected = app.inspectSave();
    if (!inspected.newer && !inspected.error && onlineConfig.configured && onlineService().state.account?.linked === true) {
      const choice = await showChoiceDialog({ title: uiText("要開始新遊戲嗎？"), message: onlineText('newGameReplacesAccount'),
        actions: [{ id: "cancel", label: uiText("取消"), tone: "secondary" }, { id: "new", label: uiText("開始新遊戲"), tone: "danger" }], cancelId: "cancel" });
      if (choice !== "new") return;
    } else if (inspected.present) {
      const name = starterName(inspected.save?.creature?.displayName ?? "");
      const choice = await showChoiceDialog({
        title: uiText("要開始新遊戲嗎？"),
        message: name
          ? uiText("目前存檔「{name}」會在完成開場命名後被新遊戲取代，而且無法復原。想接著玩請選「繼續遊戲」。", { name })
          : uiText("目前的存檔會在完成開場命名後被新遊戲取代，而且無法復原。想接著玩請選「繼續遊戲」。"),
        actions: [
          { id: "cancel", label: uiText("取消"), tone: "secondary" },
          { id: "new", label: uiText("開始新遊戲"), tone: "danger" }
        ],
        cancelId: "cancel"
      });
      if (choice !== "new") return;
    } else if (inspected.newer || inspected.error) {
      // PL-011: an unreadable save is still the player's; it is never replaced without asking.
      const choice = await showChoiceDialog({
        title: uiText("要開始新遊戲嗎？"),
        message: inspected.newer ? uiText("存檔來自較新版本，請先重新整理頁面。開始新遊戲會取代它，無法復原。")
          : uiText("存檔無法讀取。開始新遊戲會取代它，無法復原。"),
        actions: [
          { id: "cancel", label: uiText("取消"), tone: "secondary" },
          { id: "new", label: uiText("開始新遊戲"), tone: "danger" }
        ],
        cancelId: "cancel"
      });
      if (choice !== "new") return;
    }
    titleActions.hidden=true;note('');if(titleSettingsButton)titleSettingsButton.hidden=true;openingPresentation.begin();
  });
  continueButton.addEventListener("click", () => { void continueGame(); });
  installHomeEntries();
  refreshContinue();
  mountTitleAccountKey();
  mountTitleNews();
  if (onlineConfig.configured) document.addEventListener("visibilitychange", () => { void checkPlayedElsewhere(); });
  loginButton.disabled=false;
  openingFilm=createOpeningFilm({title:titleScreen,controls:titleScreen.querySelector('.cm-title__controls'),
    login:loginButton,menu:titleActions,opening:document.getElementById('cm-opening'),
    getPreferences:()=>settings.store.get(),onActiveChange:()=>{syncMusic();syncTitleArt();},onBufferChange:syncTitleArt});
  settings.store.subscribe(()=>openingFilm.sync());
  const activeCheckpoint = isMobileOrInstalledWebApp(window) ? sessionCheckpoint?.read() : null;
  const shouldAutoResume = Boolean(activeCheckpoint && Number.isFinite(activeCheckpoint.updatedAtMs)
    && Date.now() - activeCheckpoint.updatedAtMs <= CHAMPIONSHIP_SESSION_CHECKPOINT_TTL_MS
    && app.canContinue().loadable);
  if (!shouldAutoResume) {
    if (titleScreen) titleScreen.hidden = false;
    openingFilm.start();
    syncTitleArt();
  }
  startPlayerAnalytics();
  analyticsBridge?.noteOpen({ entry: shouldAutoResume ? 'auto_resume' : 'title' });
  analyticsBridge?.refresh();
  window.dispatchEvent(new Event("championship:ready"));
  if (!shouldAutoResume) {
    scheduleRanchTitlePreload();
    syncMusic();
  }
  window.addEventListener("popstate", handleSessionPopState);
  // Refresh the active session checkpoint periodically so long battles, cups,
  // or menu sessions on iPhone never outlive the checkpoint TTL before a reload.
  setInterval(() => {
    if (app && titleScreen?.hidden && document.visibilityState !== "hidden") {
      recordSessionScreenMounted(app.getScreen());
    }
  }, 30000);
  // Background/unload resets elapsed measurement, and now also writes the
  // session: the Raising Home SAVE button was removed on 2026-09-16, so leaving
  // the page is what commits it. Save & Quit still commits explicitly.
  window.addEventListener("pagehide", () => {
    stopRanchTitlePreload();
    clockDriver?.reset();
    if (app && titleScreen?.hidden) recordSessionScreenMounted(app.getScreen());
    autosaveOnHide();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      stopRanchTitlePreload();
      if (app && titleScreen?.hidden) recordSessionScreenMounted(app.getScreen());
      autosaveOnHide();
    }
  });

  // iOS / Mobile & Standalone Web App Silent Reload Auto-Resume:
  // If the OS jetsam-reloaded the Web App or mobile browser tab while the player
  // was in an active session (without Save & Quit), automatically restore the saved
  // session and active screen (or safe fallback landing screen for mid-Hunt / mid-Battle / Data Arena).
  if (!shouldAutoResume) void settleTitleSignIn();
  if (shouldAutoResume) {
    recoveryDiagnostics.record("AUTO_RESUME", { target: activeCheckpoint.screen });
    void (async () => {
      try {
        titleScreen.hidden = true;
        openingFilm?.sync?.();
        const resumeScreen = activeCheckpoint.screen;
        const resumeOverlay = activeCheckpoint.substate?.overlay ?? null;
        const huntResume = (resumeScreen === CHAMPIONSHIP_SCREENS.HUNT_LOADOUT || resumeScreen === CHAMPIONSHIP_SCREENS.HUNT_FIELD)
          && activeCheckpoint.substate?.gateId;
        // Route before the first mount (2026-11-16): a reload after an iOS memory kill
        // used to build the whole 3D ranch and tear it down again for the battle menu.
        await continueGame({ beforeFirstMount: () => {
          if (resumeScreen === CHAMPIONSHIP_SCREENS.GATE_SELECT
            || resumeScreen === CHAMPIONSHIP_SCREENS.HUNT_LOADOUT
            || resumeScreen === CHAMPIONSHIP_SCREENS.HUNT_FIELD) {
            expeditionSource?.intents?.openGate?.();
          } else if (resumeScreen === CHAMPIONSHIP_SCREENS.SHOP) {
            expeditionSource?.intents?.openShop?.();
          } else if (resumeScreen === CHAMPIONSHIP_SCREENS.DATABASE) {
            expeditionSource?.intents?.openDatabase?.();
          } else if (resumeScreen === CHAMPIONSHIP_SCREENS.CAGE_EDIT) {
            expeditionSource?.intents?.openCageEdit?.();
          } else if (resumeScreen === CHAMPIONSHIP_SCREENS.BATTLE_SELECT
            || resumeScreen === CHAMPIONSHIP_SCREENS.BATTLE_FIELD
            || resumeScreen === CHAMPIONSHIP_SCREENS.BATTLE_RESULT
            || resumeScreen === "DATA_ARENA") {
            app.openBattle?.();
          } else if (resumeScreen === CHAMPIONSHIP_SCREENS.CHAMPIONSHIP) {
            app.openBattle?.();
            app.openChampionship?.();
          } else if (resumeScreen === CHAMPIONSHIP_SCREENS.PARTNER_LIST) {
            app.openPartnerList?.();
          } else if (resumeScreen === CHAMPIONSHIP_SCREENS.SCHEDULE) {
            app.openSchedule?.();
          } else if (resumeScreen === CHAMPIONSHIP_SCREENS.MEDALS) {
            app.openMedals?.();
          } else if (resumeScreen === CHAMPIONSHIP_SCREENS.TAMER_INFO) {
            app.openTamerInfo?.();
          } else if (resumeScreen === CHAMPIONSHIP_SCREENS.HELP) {
            app.openHelp?.();
          }
        } });
        if (huntResume) {
          expeditionSource?.intents?.selectGate?.(activeCheckpoint.substate.gateId);
          await expeditionSource?.intents?.confirmGate?.();
        } else if (resumeOverlay === "story" && app.getScreen() === CHAMPIONSHIP_SCREENS.RAISING_HOME) {
          void openStoryMap({ source: "resume" });
        } else if (resumeOverlay === "journey" && app.getScreen() === CHAMPIONSHIP_SCREENS.BATTLE_SELECT) {
          void openJourney();
        }
        // Any other screen (including RAISING_HOME and HUNT_RESULT) safely remains
        // on RAISING_HOME (opened by continueGame() above), never dropping to Title.
      } catch (err) {
        console.warn("CHAMPIONSHIP_STANDALONE_AUTO_RESUME_FALLBACK", err);
        titleScreen.hidden = false;
        openingFilm?.start?.();
        syncTitleArt();
      }
    })();
  }
}

// Polished cages (2026-10-19) carry walkability that matches their art; applied
// before the ranch is built, on the public playtest.
if (MAP_POLISH_PUBLIC) {
  try {
    const [{ applyRaisingGroundReview }, review] = await Promise.all([import("../raising/raisingGroundReview.js"),
      import("../../data/championship/catalogs/raising-ground.review-20261019.json", { with: { type: "json" } })]);
    applyRaisingGroundReview(review.default);
  } catch (error) { console.warn(`CHAMPIONSHIP_CAGE_WALKABILITY_REVIEW_FALLBACK: ${error.message}`); }
}
boot();

export { adaptFeedback };

