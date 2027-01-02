import { heldTitles, shownTitle, bossTierHoldings } from "../contracts/tamerTitles.js";
import { MAIN_LINE_LAST_REWARD } from "../data/storyMainLine.js";
import {readRaisingGroundSupport} from './raisingGroundSupport.js';
import {habitatMatch,speciesTaxonomy} from '../contracts/speciesTaxonomy.js';
import {GACHA_CHIPS,GACHA_METALS,GACHA_GOODS,GACHA_PITY_MAX,GACHA_MACHINES,GACHA_BLOODLINES,getGachaChip,getGachaMetal,getGachaGoods,gachaRarityRank,
  grantGachaWelcome,grantGachaTickets,grantWinTickets,GACHA_STACK_CAP,pullCyberGacha,claimGachaPity,autoFillSynthesizer,synthesizeGachaMetal,applyGachaBoost,metalUseEffect,
  inscribesBloodline,catalystRarityForGeneration,spendGachaItem,fuseGachaShards,shardFusionTarget,GACHA_SHARD_FUSION_COST,settleGachaBattleWin,takeArmedHuntChips,gachaBloodlineOf,claimGachaReward} from '../gacha/cyberGacha.js';
import { grantFriendsPlaytestCoins, migrateFriendsPlaytestDiamonds, normalizeFriendsPlaytestState, purchaseTestRanchRow, grantTestRanchRows, creditTestDiamonds, productDiamondWallet } from './friendsPlaytestPolicy.js';
import {recordGachaClaims,automationForgePlan,forgeAutomationItem,deployAutomationCore,tickAutomationRuns,settleRanchAutomation,
  setGachaBondCarry,claimGachaBundle,grantGachaAutomation} from '../gacha/cyberGacha.js';
import {AUTOMATION_ITEMS,AUTOMATION_RECIPES,AUTOMATION_RULES,getAutomationItem,cageAutomation,royalTotal,autoFeedAffection,royalSleepBonus,
  coreModules,FOUNDER_FRAME_ART,FOUNDER_PACK_ART,LAND_PACK_ART} from '../gacha/ranchAutomation.js';
import {AUTO_CARE_RULES,createCleanerBot,stepCleanerBot,cleanerCuriosity,stepCleanerRider,createFeederTower,stepFeederTower,machineHome} from '../raising/autoCareMachines.js';
import {LAND_EXPANSION,DIAMOND_REWARDS,FOUNDER_PACK,FOUNDER_PAID_PACK,founderFreeClaimed,founderFrameHeld,founderPaidHeld,LAND_FULL_PACK,diamondRewardKey,dueDiamondMilestones,landExpansionTier,landExpansionPrice,
  founderPackUnlocked} from '../gacha/diamondRewards.js';
import { planOnlineBindReward } from './onlineBindRewardPolicy.js';
import {GACHA_PERSONALITY_CHOICES,GACHA_TICKET_PRIZE,getGachaBitsBag,disarmGachaItem,useGachaChipNow,huntMinutesToSeconds} from '../gacha/cyberGacha.js';
import {imprintGachaScroll,engraveGachaScroll,engravedSkillsOf} from '../gacha/cyberGacha.js';
import {SKILL_SCROLLS,getSkillScroll} from '../gacha/skillScrolls.js';
import {getGachaSupplyPack,getGachaTicketPrize,gachaChipEffectLines,gachaMetalEffectLines,shardTierSmeltPlan,smeltGachaShardTier,
  GACHA_TIER_SMELT,GACHA_TIER_SMELT_COST} from '../gacha/cyberGacha.js';
import {resolveGachaEffect,evolutionRouteGaps,beaconBattleWords,SHARD_CATALYST_WAIVER} from '../gacha/gachaItemExecutor.js';
import {beginNativeRaisingEvolution} from '../raising/nativeRaisingActor.js';
import {productRebirth,PRODUCT_GROWTH_RULES,classifyCollapseState,isNewPlayerProtected,recoveredPartnerProfile} from '../raising/productGrowthPolicy.js';
import {growthBranchHistoryIndex} from '../contracts/productGrowthRules.js';
import {constructNativeIndividualForm} from '../raising/nativeIndividualEvolution.js';
import {normalizeBurstEvolution,createBurstEvolutionState,withBurstMigrated,legacyBurstMigration,unlockBurstForms,
  burstUnlocksOf,burstFormsFor,evaluateBurstConditions,preferBurstForm,preferredBurstForm,burstPlanFor,burstTierForRank,burstFormTier,
  AWAKENING_RULES,partnerAwakenings,awakeningFocus,awakeningTargetOf,awakeningAppearanceOf,transcendStarsOf,feedAwakeningEnergy,
  addTranscendStar,setAwakeningTarget,setAwakeningAppearance,clearAwakeningShown,learnAwakening,awakeningDisplayFor,awakeningItemEnergy} from '../contracts/productBurstEvolution.js';
import {overdriveOf,withOverdrive,awakeningSeedOf,withAwakeningSeed,sponsorContractOf,sponsorEscrowOf,withSponsorContract,withSponsorEscrow,sponsorContractsSignedOn,withSponsorSigned,
  BURST_CONDITION_IDS,BURST_CONDITION_FIELDS} from '../contracts/productBurstEvolution.js';
import {OVERDRIVE_RULES,overdriveHeatAt,overdriveCooling,resolveOverdriveTraining,instinctNoise,
  SPONSOR_CONTRACTS,SPONSOR_STAKES,sponsorContract,validSponsorStake,settleSponsorContract,WILD_INSTINCT_BLOODLINES,wildInstinct,
  settleWildInstincts,ownPointCondition,sponsorOdds,SPONSOR_STAKE_CAPS,SPONSOR_DAILY_LIMIT,SPONSOR_ODDS} from '../contracts/productAwakeningOverdrive.js';
import {localDayNumber} from '../time/realtimeClock.js';
import {spreadHuntActors} from '../hunt/capture/productHuntSpawnSpread.js';
import {applyProductTrainingGains} from '../raising/nativeRaisingTraining.js';
import {normalizeCyberGacha,inscribeGachaBloodline,grantGachaMetal} from '../gacha/cyberGacha.js';
import {keepTrainingClock,REALTIME_TRAINING_POLICY,recommendedCages,TRAINING_KIND_OF_CONDITION} from '../raising/productTrainingPolicy.js';
import {normalizeSyncLevels,createSyncLevelState,syncOf,syncCapForRank,syncBattleExp,grantSyncExp,reconcileSyncRebirth,
  boostSyncNativeProfile,restoreSyncNativeProfile,syncArenaPower,SYNC_LEVEL_MAX,partnerGradeOf,recordPartnerGrade,fuseSyncPartners,learnedArenaMoveOf,recordLearnedArenaMove,equippedPassiveSkillIIOf,writePassiveSkillII,evolutionLevelShort,grantStarPoints,STAR_MAX,isPartnerLocked,setPartnerLocked,isFirstPartnerRetired,markFirstPartnerRetired} from '../contracts/productSyncLevel.js';
import {arenaMoveRecordIndex} from '../contracts/productArenaMoves.js';
import {arenaPartnerProfile} from '../contracts/productArenaProfile.js';
import {rollPartnerGrade,applyGradeHeadStart,fusionLineMultiplier,fusionLineRelation,isSameLineFusion,FUSION_MAX_FODDER,FUSION_WARN_LEVEL,fusionInheritance,gradeBeatsAll} from '../contracts/productLineFusion.js';
import {applyPartnerStatRules,partnerTrainingPoints,trainingBattleProfile,trainedBattleStats} from '../contracts/productPartnerStats.js';
import {normalizeTamerTalents,createTamerTalentState,tamerTalentPoints,talentValue,grantTamerExp,tamerCaptureExp,tamerBattleExp,tamerDailyExp,TAMER_EXP,
  learnTalent,talentRefusal,tamerUnifiedRank,chooseKeystone,keystoneRefusal,hasKeystone,KEYSTONE_RULES,talentChance,feedTamerCrystals,tamerExpToMax,tamerLevelRank,tamerLevelForRank,TAMER_LEVEL_RANK_MAX,respecTalents,talentRespecCost,talentSpent,talentSpentInLine,talentOpen,commanderCappedTalents,
  TALENT_NODES,TALENT_KEYSTONES,TALENT_LINES,TALENT_TREE_POINTS,TALENT_TIER_GATE,TALENT_KEYSTONE_GATE,TALENT_KEYSTONE_COST,tamerExpRequired,TAMER_LEVEL_MAX,
  feedTamerOverdrive,tamerOverdriveToMax,tamerOverdriveRequired,TAMER_OVERDRIVE_MAX,TALENT_PRESET_SLOTS,talentPresetLock,talentPresetRefusal,
  switchTalentPreset,talentPresetBuild,talentBuildLine,activeTalentPreset}
  from '../contracts/productTamerTalents.js';
import {OVERCLOCK_RULES,startOverclock,overclockWinPay,overclockFrame,overclockWorldWon,buyWorkshopOffer,workshopFrame} from '../contracts/productCrystalWorkshop.js';
import {ownedSkillCards,nextSkillCard,skillCardHandSize,drawSkillHand} from '../contracts/productTamerSkillCards.js';
import {createWaveRun,normalizeWaveRun,waveFoes,recordWaveResult,continueWaveRun as continueWaveRunRule,collectWaveDrop as collectWaveDropRule,
  waveLoot,markWaveDropsSettled,finishWaveRun,waveSyncBonusPercent,WAVE_RUN_RULES,WAVE_RUN_FINAL} from '../contracts/productWaveRun.js';
import {normalizeArenaRecord,normalizeEvolutionPins,pinnedEvolutionBranch,toggleEvolutionPin} from '../contracts/productArenaRecord.js';
import {normalizeWorldSurvival,createWorldSurvival,settleWorldSurvival,worldSurvivalBring,chooseWorldSurvivalTamer,WORLD_SURVIVAL_SUPPLY} from '../contracts/productWorldSurvival.js';
import {normalizeTamerSupplies,createTamerSupplies,SUPPLEMENTS,getSupplement,supplyOwned,supplyPurchase,spendSupply,addSupply,applyRecoverySupply,
  startRanchSupply,ranchSupplyActive,ranchSupplyGrowthPercent,ranchSupplyNightCalm,armSupply,disarmSupply,armedSupplies,supplyBattleProfile,
  supplySyncExpPercent,settleArmedSupplies,armedSupplyItems,supplyDiscount,supplyValue,scavengeSupply,SUPPLY_BATTLE_SLOTS,
  supplyOnShelf,setHuntLure,takeHuntLure,extractSupplies} from '../contracts/productSupplements.js';
import {normalizeJourney,createJourneyState,TOWER_FLOORS,towerBand,towerOpponents,towerOpponentSpecies,towerRewards,towerNextFloor,
  clearTowerFloor,patrolStatus,claimPatrol,quickPatrol,nextJourneyClock} from '../contracts/productJourney.js';
import {TACTIC_PRACTICE_CRYSTALS,TACTIC_PRACTICE_CLEAR_CRYSTALS,tacticPracticeBoutCrystals,tacticPracticeCleared,createTacticPracticeSeries,tacticPracticeNextBout,recordTacticPracticeBout} from '../contracts/productTacticPractice.js';
import {battleStyleOfProfile} from '../contracts/productBattleStyle.js';
import {CAMPAIGN_ZONES,CAMPAIGN_STAGES,CAMPAIGN_ZONE_CHEST,campaignMechanic,campaignRivals,campaignStars,campaignRewards,recordCampaignStage,sweepCampaignStage,
  CAMPAIGN_TIERS,bossTierBest,bossTierOpen,bossTierPrize,recordBossTier,gatekeepersDown,
  sweepsLeft,stageOpen,stageIntroduced, starsOf,zoneStars,totalStars} from '../contracts/productCampaign.js';
import {ranchPositionAfterLayout} from '../raising/ranchLayoutPositions.js';
import {assertPlayableProductSaveData,PRODUCT_RAISING_LIFECYCLE_RULES,productPartnerG} from '../contracts/productSpeciesData.js';
import {selectNativeRaisingEvolutionChoice} from '../raising/nativeRaisingActor.js';
import {getProductExtension,requirePlayableProductExtension} from '../contracts/productSpeciesExtensions.js';
import {removeCollectedDiscoveries,RANCH_DISCOVERY_REWARDS} from '../raising/ranchDiscoveries.js';
import {actorInConnectedRanchRegion} from '../raising/ranchExplorationWalk.js';
import {PARTNER_LIFE_RULES,PARTNER_MOODS,PARTNER_MOOD_TIERS,STROLL_REWARDS,PARTNER_MOOD_MOMENT_MS,partnerMoodScore,partnerMoodForTier,moodBattleProfile,cappedMoodTier,moodArenaPower,partnerHabitatFit,partnerMood,partnerAffectionHearts,partnerTypeBits,partnerPeerRelation,
  strollFindChance,rollStrollFind,strollIntervalFrames,strollDayKey,appendStrollEntry,canStrollFind,canGreet,canTapAffection,recordTap,strollLogName,strollPairKey,renameStrollLogPartners,
  pendingStrollEntries,claimStrollEntries,greetingGapFrames,strollRoomLeft} from '../raising/ranchPartnerLife.js';
import {localizeSpeciesCodes,raisingDisplayName,speciesNameForId,tamerRankName} from '../text/zhHant.js';
import {holdNativeRaisingActorForGreeting} from '../raising/nativeRaisingActor.js';
import {nativeRaisingPeerStopDistanceQ12} from '../raising/nativeRaisingMovement.js';
import { panHuntPresentationCamera } from "../hunt/huntPresentationBinding.js";
import {tutorialHuntStep,TUTORIAL_GATE} from './interactiveTutorialHuntSteps.js';
import {tutorialReached,tutorialOwnPartner,graduateTutorialRequest} from './tutorialGraduation.js';
import {createFirstSteps,normalizeFirstSteps,recordFirstStep,claimFirstStep,firstStepFrame,firstStepLock,firstStepLocks,modeCardsDue,markModeCardsShown,
  firstHintDue,markFirstHintShown,FIRST_HINT_FOOD_FRESHNESS,FIRST_STEP_GOALS} from '../contracts/productFirstSteps.js';
import {tutorialBattleStep} from './interactiveTutorialBattleSteps.js';
// Championship Modern -- standalone application core.
//
// Owns the standalone game lifecycle: New Game, Continue, interaction, save,
// and restore-after-reload. Deliberately DOM-free so the whole loop is testable
// without a browser; main.js is the thin browser shell on top of it.
//
// The only durable write is the standalone Championship 2026 save key.

import { createChampionshipR2Session } from "../r2/createChampionshipR2Session.js";
import { createChampionshipSavePortR2 } from "../kernel/ChampionshipSavePortR2.js";
import {
  deserializeRaisingHomeSaveR2,
  restoreRaisingHomeSnapshotR2,
  stageRaisingResidentRelease,
  stageRaisingResidentReturn
} from "../raising/raisingHomePersistenceR2.js";
import { RAISING_HOME_COMMANDS } from "../raising/raisingHomeDefinition.js";
import {
  assignCreatureToCage,
  createRaisingProductionState,
  normalizeRaisingProductionState,
  recordCareInteraction,
  recordCapturedCardCreature,
  recordNativeGiftCreature,
  releaseRaisingMembership,
  normalizeProductGivenName,
  renameEnclosedCreature
} from "./championshipRaisingProduction.js";
import { deserializeChampionshipModernSave, normalizeBattleTactics, BATTLE_TACTIC_DEFAULT, createChampionshipSaveId } from "./championshipStandaloneSave.js";
import { BATTLE_PERSONALITY_POLICY_PROFILE } from "./battleRosterSource.js";
import { normalizePartnerTendencies, tendencyToTactic, tendencyForCageEcology, PARTNER_TENDENCY_KINDS } from "../contracts/productPartnerTendency.js";
import { ranchEcologyType } from "../cage/ranchEcology.js";
import { createChampionshipPersistentSavePort } from "./ChampionshipPersistentSavePort.js";
import {normalizeNativeIndividualProfile} from '../raising/nativeIndividualProfile.js';
import { selectPhase1FirstCreature } from "./phase1ProductCreatures.js";
import { CHAMPIONSHIP_SCREENS, createChampionshipScreenStack } from "./championshipScreenStack.js";
import { getChampionshipGate, getChampionshipGateByBiome, listChampionshipGates } from "../gate/gateCatalog.js";
import { gateAdmission, isGateUnlocked } from "../gate/gateAdmission.js";
import { createHuntWorld } from "../hunt/huntWorld.js";
import { applyNativeHuntReturn } from "../hunt/capture/nativeHuntHistory.js";
import { productHuntCatalogForBiome, resolveProductHuntPoolSources, nativeHuntSpeciesByIndex } from "../hunt/capture/nativeHuntSources.js";
import { nativeHuntBiomeIndexForGate } from "../hunt/capture/nativeHuntSceneSources.js";
import { nativeIndividualProfile, projectNativeIndividualStats } from "../raising/nativeIndividualProfile.js";
import { createNativeRaisingStarter } from "../raising/nativeRaisingStarter.js";
import {createNativeHuntIndividual} from '../hunt/capture/nativeHuntIndividual.js';
import {createNativeRaisingMessages,normalizeNativeRaisingMessages,selectNativeMorningMessages,enqueueNativeRaisingMessage,
  ageNativeRaisingMessages,openNativeRaisingMessage,closeNativeRaisingMessage,nativeRaisingMessageEffect} from '../raising/nativeRaisingMessages.js';
import {normalizeNativeOpening} from './nativeOpeningState.js';
import {deepFreeze,partnerLookOf} from '../contracts/championshipContracts.js';
import {interactiveTutorialInProgress, sameInteractiveTutorialCheckpoint} from './interactiveTutorialCheckpoint.js';
import {initializeNativeTutorialRaisingActor,requestNativeTutorialHatch,stepNativeTutorialRaisingActor,restoreNativeTutorialHatchedActor,tutorialRaisingIdle,tutorialRaisingPosition as placeNativeTutorialRaisingActor,tutorialRaisingCondition,tutorialRaisingSleep,tutorialRaisingFeed,tutorialRaisingTreat,tutorialRaisingCarry,tutorialRaisingRelease,tutorialRaisingTraining,tutorialRaisingStatus} from '../raising/nativeTutorialRaisingActor.js';
import {tutorialRaisingStep,TUTORIAL_RAISING_STEPS} from './interactiveTutorialRaisingSteps.js';
import {TUTORIAL_STEP_COUNT,createTutorialCursor, tutorialFinished, tutorialStepAt, advanceTutorial as advanceTutorialStep,
  skipTutorial as skipTutorialCursor} from './nativeTutorialProgression.js';
import {tutorialLine, tutorialPrompt} from '../text/tutorialMessages.zhHant.js';
import { uiText } from '../text/uiText.js';
import { buildPartnerEvolutionCompass, buildPartnerIdentityCard } from './partnerEvolutionCompass.js';
import { formatEvolutionCausalLine } from '../raising/productOpenEvolution.js';
import {callPartnerToCageProp,ranchCagePropUseOf} from '../raising/ranchCagePropUse.js';
import {nativeTreatmentAdmission} from '../raising/nativeRaisingTreatment.js';
import {treatNativeRaisingActor,notifyNativeRaisingResidentAdded,beginNativeRaisingCarry,releaseNativeRaisingCarry,cancelNativeRaisingCarry,beginNativeRaisingStroke,releaseNativeRaisingStroke,touchNativeRaisingActor} from '../raising/nativeRaisingActor.js';
import {classifyNativeRaisingHand,stepNativeRaisingStrokeInput,nativeRaisingHandAdmission} from '../raising/nativeRaisingHand.js';
import {createNativeRaisingActor,initializeNativeRaisingActor,interruptNativeRaisingFeeding,removeNativeRaisingFoodTarget,projectNativeRaisingActor,stepNativeRaisingActor,stepNativeRaisingAgeClock,touchNativeRaisingEgg,wakeNativeRaisingActor,startNativeRaisingMorning,requestNativeRaisingSequence,stepNativeRaisingEvolution,enterNativeRaisingCage,beginNativeRaisingNap,nativeRaisingActorCanRest,settleNativeRaisingActorRest} from "../raising/nativeRaisingActor.js";
import {CLOCK_POLICIES,CLOCK_POLICY_NATIVE,CLOCK_POLICY_REALTIME,REALTIME_FOOD_UNITS_PER_SECOND,REALTIME_WAKE_SECONDS,REALTIME_DISTURBANCE,isNightNap,realtimeAwaySeconds,
  realtimeAgeRate,realtimeClockAdvance,realtimeDayPeriod,realtimeHungerScale,takeAgeUnits,REALTIME_RECOVERY_CAGES,REALTIME_RECOVERY_TICKS_PER_SECOND,
  realtimeRecoveryEffect,realtimeRecoveryTp,realtimeFoodAwayAmount} from '../time/realtimeClock.js';
import {settleRealtimeAwayTime} from '../raising/realtimeAwayTime.js';
import {monthlyCalendarFor,monthlyCalendarMatches} from '../time/monthlyCalendar.js';
import {selectWeeklyEligibleMatches,projectWeeklyRaisingCalendar} from '../time/weeklyTitleSchedule.js';
import {applyNativeRaisingCondition} from '../raising/nativeRaisingCare.js';
// The ranch ground for either layout: the original board, or (expansion
// prototype) the same ring continued into its annex.
import {createRanchRaisingGround as createNativeRaisingGround,ranchRaisingSpawnPosition as nativeRaisingSpawnPosition,
  ranchRaisingEntryPosition as nativeRaisingEntryPosition,alignRanchRaisingPosition} from "../raising/nativeRaisingRanchRing.js";
import {createNativeRaisingFood,stepNativeRaisingFood,foodVisualQuarter,nativeRaisingFeast,reconcileNativeFoodReservations,spoilNativeRaisingFoods} from "../raising/nativeRaisingFood.js";
import {separateNativeRaisingGroundActors} from '../raising/nativeGroundSpacing.js';
import {stepRanchConveyor} from '../raising/ranchConveyor.js';
import {NATIVE_RANCH_SLOTS} from '../raising/ranchActorSlots.js';
import {PRODUCT_RANCH_GRID,PRODUCT_WAITING_ROOM_SLOT,productGridCell,productPlacementCells,repairProductRanchPlacements} from '../cage/productRanchGrid.js';
import {ownedModuleCount} from '../cage/cageInventory.js';
import {WAITING_ROOM_MODULE} from '../cage/nativeRanchLayout.js';
import {normalizeNativeRaisingHome,nativeRaisingRebuiltListOrder} from "../raising/nativeRaisingHomeState.js";
import {allocateNativeRaisingWaste} from '../raising/nativeRaisingWaste.js';
import {projectNativeRaisingCalendar} from '../raising/nativeRaisingCalendar.js';
import {createNativeTitleProgress,emptyNativeTitleProgress,normalizeNativeTitleProgress,
  toggleNativeTitleRegistration,toggleNativeChampionshipRegistration,resolveNativeTitleResult,applyNativeBattleRecord,
  championshipEntryKey,championshipUnlockProgress,openChampionshipByTitles,WORLD_TOURNAMENT_OPEN} from '../battle/nativeTitleProgression.js';
import {settleNativeRaisingCage,nativeCageConditionEffects} from '../raising/nativeRaisingOvernight.js';
import { maxGFromInventory } from "../hunt/capture/memoryCardCapacity.js";
import { createHuntInventory } from "../hunt/loadout/huntInventory.js";
import { createHuntLoadout } from "../hunt/loadout/huntLoadoutRuntime.js";
import { HUNT_STARTING_INVENTORY, getHuntCatalogItem } from "../hunt/loadout/huntEquipmentCatalog.js";
import {
  applyMappedHuntInventoryFromShop,
  createShopRuntime
} from "../shop/shopRuntime.js";
import { projectDatabase } from "../database/databaseRuntime.js";
import { getDatabaseSlot } from "../database/databaseCatalog.js";
import {getDatabaseIllustration} from '../database/databaseIllustrations.js';
import { registerNativeBookSpecies, retainOwnedBookSpecies } from "../database/nativeBookRegistration.js";
import {getShopRecord,BITS_WALLET_CAP,RAISING_TOOL_SHOP_RECORDS} from '../shop/shopCatalog.js';
import { createCageEditRuntime } from "../cage/cageEditRuntime.js";
import { normalizeTamerRank, slotCountForTamerRank, listCageDefinitions } from "../cage/cageCatalog.js";
import { getCageDefinitionByModuleId, getGachaCageDefinitionByEdition } from "../cage/productCageCatalog.js";
import { validateRanchLayout } from '../cage/ranchExpansion.js';
import { getMatchRecord, resolveMatchList, titleMatchTerms } from "../battle/battleMatchSelection.js";
import { BATTLE_OUTCOME_TEAM_ZERO_AHEAD, BATTLE_OUTCOME_TEAM_ONE_AHEAD } from "../battle/battleOutcome.js";
import { NATIVE_CHAMPIONSHIP_CATEGORIES, CHAMPIONSHIP_ARENA_INDEX, createNativeChampionshipRun,
  normalizeNativeChampionshipRun, recordNativeChampionshipRound, nativeChampionshipContinues,
  nativeChampionshipFinalRound, nativeChampionshipPayable, selectNativeChampionshipOpponent } from "../battle/nativeChampionshipRounds.js";
import {generateNativeFreeBattleMenu,listNativeFreeBattleMatches,FREE_BATTLE_ARENAS,freeBattlePreset} from '../battle/nativeFreeBattle.js';
import { DAY_END_MINUTES, projectWorldClockDisplay } from "../time/championshipWorldClock.js";
import { NATIVE_CLOCK_CADENCE } from "./championshipClockDriver.js";
import { createClockChannelRng, restoreChannelRng } from "../battle/battleRngChannel.js";
import { createNativeHuntPersistentState, projectNativeHuntPersistentSave,
  restoreNativeHuntPersistentSave } from "../hunt/capture/nativeHuntPersistentState.js";
import {
  createRaisingInstanceIdentityState,
  normalizeRaisingInstanceIdentityState,
  listRaisingInstances,
  resolveRaisingInstance,
  allocateRaisingInstanceIdentity
} from "../raising/raisingInstanceIdentity.js";
import {
  createBattleEconomyState,
  normalizeBattleEconomyState,
  nextBattleAttemptId,
  beginBattleAttempt,
  settleBattleAttempt,
  abandonBattleAttempt
} from "../battle/battleEconomyTransaction.js";

export const STANDALONE_SESSION_ID = "championship-modern-home";
export const STANDALONE_SLOT_ID = "raising-home";

// Copy for the standalone build. The R2 defaults say "in memory ... this page
// session", which is true of the research port and false here: this save
// survives a reload.
export const STANDALONE_SAVE_PHASE_COPY = Object.freeze({
  DIRTY: "Unsaved changes. Save to keep them after you close the game.",
  CLEAN: "Your saved game matches what is on screen.",
  SAVED: "Saved. This game will still be here after you close and reopen it.",
  RESTORED: "Restored from your saved game.",
  RECOVERED: "Recovered your last good saved game.",
  DISPOSED: "This session is closed."
});
export const STANDALONE_SAVE_UNAVAILABLE_COPY = "Save status is unavailable.";

/** The six persistent stats an evolution panel rolls, before -> after (display only). */
export function evolutionStatChange(before, after) {
  try {
    const a = projectNativeIndividualStats(before), b = projectNativeIndividualStats(after);
    return Object.freeze([['hp', 'maxHp'], ['tp', 'maxTp'], ['attack', 'attack'], ['defense', 'defense'], ['wisdom', 'wisdom'], ['speed', 'speed']]
      .map(([key, field]) => Object.freeze({key, before: a[field] | 0, after: b[field] | 0})));
  } catch { return null; }
}

// Owner 2026-11-10: a real-time hunt lasts one real minute; chrono cartridges add the rest.
export const REALTIME_HUNT_BASE_MINUTES = 144;

// RANCH_CROWD_20261206: in real time the world clock follows the device (syncRealtimeClock), so the page clock
// may drop ranch frames on a slow device instead of catching every one up: catching up made each slow frame
// slower still until the ranch stopped (1-2 fps with 22 partners). Under 15 fps the ranch walks slower instead.
// The native clock (non-realtime) stays frame-exact.
export const REALTIME_CATCHUP_FRAMES = 4;

export function createChampionshipStandaloneApp({
  storage,
  playtestPolicy = null,
  // Owner 2026-11-04: the product economy -- the diamond wallet, the 10 x 10 hex land and its diamond
  // rows -- stands apart from the friends playtest (which only adds its grant and opens everything).
  // The public entry turns it on; the default app keeps the original economy and grid.
  productEconomy = false,
  locks = globalThis.window?.navigator?.locks,
  catalog,
  cages = [],
  sessionId = STANDALONE_SESSION_ID,
  // The save's own fixed id (Owner 2026-11-08); tests pass a deterministic maker.
  newSaveId = createChampionshipSaveId,
  slotId = STANDALONE_SLOT_ID,
  huntStartingInventory = HUNT_STARTING_INVENTORY,
  huntCaptureReplay = null,
  // Local review only: async (gate) => expansion catalogue or null.
  huntExpansionLoader = null,
  // Local review only (?huntInstinctQa, HUNT_INSTINCT_VFX_20261110): (index) => an instinct id that replaces the roll.
  huntInstinctOverride = null,
  // HUNT_SPAWN_SPREAD_20261110: false keeps the native entry positions (a test that scripts one partner's path).
  huntSpawnSpread = true,
  // HUNT_HERDS_20261117: false keeps the native head count (the tutorial hunt, capture replays and parity tests never herd).
  huntHerds = true,
  // HUNT_WEATHER_20261223: (biomeId, nowMs) => the sky over a map (hunt/huntWeather.js). Null: no weather anywhere.
  huntWeatherSource = null,
  // Null means the built-in one, fetched when a hunt starts. Its subtree is
  // the field controls, the wild actors and their tables, which nothing before
  // the field reads. A caller that supplies its own factory never fetches it.
  huntRuntimeFactory = null,
  rngClock = () => {
    const date = new Date();
    return { hour: date.getHours(), minute: date.getMinutes(), second: date.getSeconds() };
  },
  now = () => new Date().toISOString(),
  deviceBirthday = () => null,
  // Owner 2026-10-28 partner life (moods, stroll finds, greetings). The product
  // shell turns it on; harnesses keep the original frame-for-frame behaviour.
  partnerLife = false,
  // OWNER_APPROVED_ADAPTATION 2026-11-02: the product shell runs the ranch on the device's local time
  // (REALTIME_V1); harnesses keep the native fast clock (time/realtimeClock.js).
  clockPolicy = CLOCK_POLICY_NATIVE,
  // Cyber Gachapon draws (product randomness, not the ROM channel sequence).
  gachaRandom = Math.random,
  // Harness seam: a fixed ranch capacity in G for flows that test the 16 native slots (null = rank + land).
  ranchCapacityOverrideG = null
} = {}) {
  if (!catalog) throw new TypeError("Championship standalone app requires a product entities catalog");
  const savePort = createChampionshipPersistentSavePort({ storage, now, locks });

  const cageIds = cages.map((cage) => cage.cageId);
  if (!CLOCK_POLICIES.includes(clockPolicy)) throw new TypeError("CHAMPIONSHIP_CLOCK_POLICY_UNKNOWN");
  const realtime = clockPolicy === CLOCK_POLICY_REALTIME;
  // Real time: when the clock last matched the device, fractional age per partner, and who is awake at night.
  let realtimeLastMs = null, realtimeSyncAt = -Infinity, huntRealtime = null;
  // FOOD_SPOILS_REALTIME_20261211, RANCH_AWAY_TIME_20261218: the real time of the last ranch frame (or of the save,
  // after loading). The time since then is what the food and the partners catch up.
  let ranchFrameMs = null;
  const realtimeAge = new Map(), realtimeWake = new Map();
  const realNowMs = () => { const ms = Date.parse(now()); return Number.isFinite(ms) ? ms : Date.now(); };
  // The original clock runs 02:00-23:59 and its field lighting is undefined at 00:xx/01:xx (negative trig index).
  // The real-time clock does reach those hours, where every hunt entry threw and the loadout's Start did nothing;
  // a hunt then uses the earliest defined night hour, 02:00. The native clock never gets there and is unchanged.
  const huntSceneClock = clock => realtime && clock.clockMinutes < 120 ? { ...clock, clockMinutes: 120 } : clock;
  // HUNT_WEATHER_20261223: the sky is read when the map screen opens. What the player sees there is what the hunt gets.
  let gateSkyMs = null;
  const gateWeather = biomeId => tutorialBaseline || typeof huntWeatherSource !== "function" ? null : huntWeatherSource(biomeId, gateSkyMs ?? realNowMs()) ?? null;
  let session = null;
  let creature = null;
  let revision = 0;
  let interactionCount = 0;
  // Production Raising state. Owned here, never by the frozen R2 reducer.
  let raising = null;
  let selectedCreatureId = null;
  const raisingActors = new Map();
  // The last actor of every partner: a battle or a land edit builds the partner anew, its training clock goes on.
  const trainingClocks = new Map();
  let raisingHand=null;
  let raisingGround=null;
  let raisingFoods=[];
  let raisingWaste=[];
  let automationPatrolFrames=0;
  let raisingDayTransition=null;
  let raisingDayConfirmation=false;
  let raisingLifecycleMessage=null;
  let raisingEvolutionRate=1;
  const raisingDirtySignals=new Map();
  let raisingPoolSlots={};
  const raisingListeners = new Set();
  let raisingAgeRemainder = 0;
  let instanceIdentity = null;
  let battleEconomy = createBattleEconomyState();
  let battleTransactionActive = false;
  let battlePartyIds = null;
  const arenaBattleCountedAttempts = new Set();
  // Party admission, slot rules and owned-creature building are only read while
  // the player is picking a team at the battle menu. Fetched then, cached after,
  // and warmed in the background by main.js once any screen is up.
  let battlePartyModule = null;
  const loadBattleParty = async () =>
    (battlePartyModule ??= await import("../battle/battleParty.js"));
  let passwordBattleModule = null;
  const loadPasswordBattle = async () =>
    (passwordBattleModule ??= await import("../battle/nativePasswordBattle.js"));
  let linkBattleModule = null;
  const loadLinkBattle = async () =>
    (linkBattleModule ??= await import("../battle/nativeLinkBattle.js"));
  // The attempt a tournament round is being fought under, if any. A round is an
  // ordinary battle; what differs is that its verdict belongs to the run, and
  // the title result waits for the whole run rather than reading one round.
  let championshipAttemptId = null;
  // CUP_PRIZE_20261224: the battle just judged was a cup round, so leaving its result goes back to the cup's page.
  let cupRoundJudged = false;
  let championshipOpenedBy = null;
  const battleRngPreparations = new WeakMap();
  let huntCommitActive = false;
  // One application-owned sequence. Expedition resets never replace it.
  // Legacy saves lack history: initialize on the first native RNG use only.
  let gameplayRng = null;
  // Durable history belongs to the same application as RNG and Raising. It is
  // independent of the transient expedition and never reconstructed from art.
  let huntPersistentState = null;

  function gameplayRngSnapshot() {
    return gameplayRng ? { version: 1, ...gameplayRng.snapshot() } : null;
  }

  function nextGameplayRandom(channel) {
    requireSession();
    if (huntCommitActive) throw new Error("CHAMPIONSHIP_RNG_WHILE_HUNT_COMMIT_ACTIVE");
    // Validate before even reading the clock, so rejected requests do not
    // initialize or mutate the durable sequence.
    if (!Number.isInteger(channel) || channel < 0 || channel >= 217) {
      throw new RangeError("CHAMPIONSHIP_RNG_CHANNEL_OUT_OF_RANGE");
    }
    if (!gameplayRng) gameplayRng = createClockChannelRng(rngClock());
    const value = gameplayRng.next(channel);
    savePort.markDirty();
    return value;
  }

  // Expedition state stays session-scoped. Original history/modifiers above
  // have their own verified durable projection; Gate choice, field positions
  // and live individuals do not survive a reload.
  const screens = createChampionshipScreenStack({ initial: CHAMPIONSHIP_SCREENS.RAISING_HOME });
  let selectedGateId = null;
  let confirmedGateId = null;
  // HUNT_WEATHER_20261223: the sky the player set out under, and the one over the running hunt. Never saved.
  let confirmedWeather = null, fieldSky = null;
  let huntRuntime = null;
  // Wild instinct of this hunt's wild partners by wildId (AWAKENING_OVERDRIVE_20261109); cleared at the Home commit.
  let huntInstincts = new Map(), huntGrades = new Map(), lastHuntGradeLure = false;
  /**
   * JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B: what the hunter talents do on the field. 繩索保養 and 穩手 are
   * shares; 連獵 (keystone) adds its seconds for each same-species capture inside its window.
   */
  function huntFieldTalents(){
    const chainHunt=hasKeystone(talentState(),'hunter.chainHunt');
    return Object.freeze({ropeWearPercent:talent('ropeWearPercent'),paralysisPercent:talent('paralysisPercent'),
      ...(chainHunt?{chainHunt:KEYSTONE_RULES.chainHunt,onChainCapture:()=>addHuntSeconds(KEYSTONE_RULES.chainHunt.bonusSeconds)}:{})});
  }
  /** More hunt time, as the chrono cartridge gives it: real seconds turned into hunt minutes. */
  function addHuntSeconds(seconds){
    const minutes=Math.round(seconds*REALTIME_HUNT_BASE_MINUTES/60);
    if(huntRealtime)huntRealtime.limitMinutes+=minutes;
    if(huntDeadlineMinute!==null)huntDeadlineMinute=Math.min(huntDeadlineMinute+minutes,DAY_END_MINUTES);
    publishScreens();
  }
  let huntDeadlineMinute = null;
  let huntEntryError = null;
  // The Shop owns the inventory; the loadout only reads it.
  let huntInventory = null;
  let huntLoadout = null;
  let shop = null;
  let friendsPlaytest = null;
  // Owner 2026-11-04: what the last Continue repaired in a refused ranch layout (null when nothing).
  let ranchLoadRepair = null;
  /**
   * The cage editor for a saved layout. A layout the editor refuses (a full ranch saved on 2026-11-04
   * was refused with ChampionshipCageEditError and locked the whole save) is repaired rather than
   * refusing Continue. The editor is opened and its frame built, so the ownership check runs here too:
   * copies placed beyond the copies owned go back to storage (saved order kept), then the largest
   * valid hex world in the saved order, else the starting ranch. Every cage stays owned; partners
   * whose cage is gone move to the waiting room as on any load.
   */
  function loadCageEditor(snapshot) {
    ranchLoadRepair = null;
    const open = value => {
      const editor = createCageEditRuntime({ snapshot: value, publicTestGrid: productLand, initialTamerRank: tamerRank() });
      editor.getFrame(...cageEditArgs());
      return editor;
    };
    try { return open(snapshot); }
    catch (error) {
      const code = typeof error?.message === 'string' ? error.message : 'UNKNOWN';
      if (error?.name !== 'ChampionshipCageEditError' && !/RANCH|CAGE/.test(code)) throw error;
      console.warn('CHAMPIONSHIP_RANCH_LAYOUT_REPAIRED', code);
      if (snapshot?.layoutVersion === PRODUCT_RANCH_GRID && Array.isArray(snapshot.placements)) {
        // Copies beyond what is owned (bought copies plus royal editions) first, then the cell rules.
        const [stock] = cageEditArgs(), placedOf = new Map();
        const owned = snapshot.placements.filter(entry => {
          // A royal cage with no room for its own map goes back first, so no bought cage is returned in its place.
          const royalMap = getGachaCageDefinitionByEdition(cyberGacha?.editions?.[entry?.instanceId]);
          if (royalMap && royalMap.moduleId !== entry.moduleId) return false;
          const placed = (placedOf.get(entry?.moduleId) ?? 0) + 1;
          placedOf.set(entry?.moduleId, placed);
          return entry?.moduleId === WAITING_ROOM_MODULE || placed <= ownedModuleCount(entry?.moduleId, stock);
        });
        const repair = repairProductRanchPlacements(owned);
        try {
          const editor = open({ ...snapshot, placements: repair.placements });
          ranchLoadRepair = Object.freeze({ code, removed: snapshot.placements.length - repair.placements.length, reset: false });
          return editor;
        } catch { /* fall through to the starting ranch */ }
      }
      ranchLoadRepair = Object.freeze({ code, removed: Array.isArray(snapshot?.placements) ? snapshot.placements.length : 0, reset: true });
      return createCageEditRuntime({ initializeOriginal: true, publicTestGrid: productLand, initialTamerRank: tamerRank() });
    }
  }
  const productLand = productEconomy === true || playtestPolicy?.enabled === true;
  // Owner 2026-10-29: the save's record of a paid first-bind reward (onlineBindRewardPolicy.js).
  let onlineBindReward = null;
  let lastShopReceipt = null;
  let lastGachaResult = null;
  let lastBattleGachaDrop = null;
  let lastHuntGachaBoosts = Object.freeze([]);
  let lastHuntRareLure = null;
  let gachaSerial = 0;
  let selectedDatabaseSpeciesIndex = null;
  let cageEdit = null;
  // Original PlayerData +0xAE8. Title matches write it; until battle exists this
  // is a PRODUCT_AUTHORED seam (setTamerRank), same shape as creditBits.
  let tamerRankValue = 0;
  // RANK_UP_CEREMONY_20261216: the one rank the player has been shown. Not saved: a load starts from the rank
  // it finds, so only a rise earned in this sitting is presented.
  let rankShown = null;
  const rankListeners = new Set();
  let battleBadgesValue = [];
  let wornTitle = null, wornFrame = null;

  function saveAppearance(nextTitle, nextFrame) {
    if (!session || tutorialBaseline || battleTransactionActive || battleEconomy.active || huntCommitActive)
      return { ok: false };
    const before = [wornTitle, wornFrame];
    wornTitle = nextTitle;
    wornFrame = nextFrame;
    try {
      if (flushJourneySave()) return { ok: true };
    } catch {
      savePort.discardPendingWrite();
    }
    [wornTitle, wornFrame] = before;
    return { ok: false, reason: "SAVE_FAILED" };
  }
  let nativeTitles=emptyNativeTitleProgress();
  // The tournament in progress, or null. Carried through save so a round
  // boundary is not a place the player can lose a run by closing the tab.
  let championshipRun=null;
  // REWARD_LOOPHOLES_20261221: the Championship (category 0) is won at stage 2 and the World (1) at stage 3;
  // a category won before owes no prize.
  function championshipPrizeOwed(category){return (nativeTitles?.championship.stage??0)<category+2;}
  let freeBattleMenu=null;
  // Retain pre-update plans on save round trips; live battles only read training and personality.
  let battleTactics={};
  let trainingTendencies={};
  // BATTLE_PERSONALITY_20261201 (Owner 2026-12-01: 「這些要影響一般對戰」, real-time clock): a partner with no plan of its
  // own fights by its personality, through the original's own table (battleRosterSource BATTLE_PERSONALITY_POLICY_PROFILE:
  // 任性 急躁 大膽 special first, 悠閒 冷靜 support first, the rest normal).
  // an explicit ranch drill can shape the AI before a match.
  function personalityBattlePlan(instanceId){
    const p=raisingNativeProfile(instanceId)?.fields?.['018'];
    return Number.isInteger(p)&&p>=0&&p<BATTLE_PERSONALITY_POLICY_PROFILE.length?BATTLE_PERSONALITY_POLICY_PROFILE[p]:BATTLE_TACTIC_DEFAULT;
  }
  function effectiveBattleTactic(instanceId){
    const habit = trainingTendencies[instanceId];
    const training = !realtime || habit?.source === 'RANCH_DRILL' ? tendencyToTactic(habit) : null;
    return training ?? (realtime ? personalityBattlePlan(instanceId) : BATTLE_TACTIC_DEFAULT);
  }
  function shapePartnerTendencyFromCage(instanceId,cageDefinitionIndex){
    const current=trainingTendencies[instanceId];
    // Respect an explicit ranch drill chosen by the player; cage habits only guide partners without a manual drill.
    if(current?.source==='RANCH_DRILL')return;
    const ecology=ranchEcologyType(cageDefinitionIndex);
    const kind=tendencyForCageEcology(ecology);
    if(!kind)return;
    if(current?.kind===kind&&current?.source==='CAGE_ECO'&&current?.cageEcology===ecology)return;
    trainingTendencies=normalizePartnerTendencies({...trainingTendencies,[instanceId]:{kind,source:'CAGE_ECO',cageEcology:ecology}});
    savePort.markDirty();
  }
  // OWNER_APPROVED_ADAPTATION 2026-10-29: Cyber Gachapon (tickets, chips, metals, bloodlines).
  let cyberGacha=null;
  // A catalyst evolution holds its metal in memory and spends it when the new
  // form is written, so both reach the save together (2026-11-08,
  // docs/reports/ranch-load-2026-11-08/). Spending at the start saved the item
  // loss while the running evolution lived only in memory: a reload or return
  // to title mid-evolution kept the loss and dropped the evolution. Nothing new
  // is saved: an interrupted evolution leaves partner and metal as they were.
  let catalystReservation=null;
  // The open save's fixed id. An older save is given one in memory when opened (Continue stays
  // read-only); every later write carries it, and ensureSaveReference writes it before a claim uses it.
  let saveId=null,saveIdStored=false;
  // Rebirth has the same shape (2026-11-08 system sweep): the cycle count used
  // to be written when the animation started while the egg only appeared at its
  // end, so any save in between kept "cycle +1, still 成熟期" and the partner
  // could be reborn again. The new count is held here and written with the egg.
  let rebirthReservation=null;
  // DIAMOND_ECONOMY_20261102: royal cages placed in the facility draft (instanceId -> edition),
  // the royal card picked in the tray, the last automation events and diamond rewards for the UI.
  let draftRoyalEditions=null;
  let pendingRoyalEdition=null;
  let automationEvents=[];
  let automationSerial=0;
  // AUTO_CARE_3D_20261103: the deployed machines on the current ground (never saved: the save keeps only
  // each machine's seconds left), the robots leaving after their hour, and the run clock's carry.
  let autoCare={ground:null,cleaners:new Map(),feeders:new Map(),retiring:[],runCarry:0,saveCarry:0,wasteKeys:new WeakMap(),wasteSerial:0};
  let lastDiamondRewards=Object.freeze([]);
  // Owner 2026-12-21: the founder box on sale where payments are open (main.js sets it); null = the sold boxes stay hidden.
  let founderSale=null;
  let lastLandExpansion=null;
  // OWNER_APPROVED_ADAPTATION 2026-11-02: burst evolution unlocks per partner (STAGE_REDESIGN_BURST_20261102).
  let burstEvolution=null;
  // OWNER_APPROVED_ADAPTATION 2026-11-09: Sync Level per partner (BATTLE_MODE_PRISM_AND_JOURNEY_20261109).
  let syncLevels=null,lastSyncGains=null;
  // TAMER_TALENTS_20261117: the tamer level, its EXP and where the talent points were spent.
  let tamerTalents=null,lastTamerGain=null;
  // SUPPLEMENTS_20261118: the supplement bag (progression.tamerSupplies).
  let tamerSupplies=null;
  // WAVE_RUN_20261118: the story or challenge run between waves (progression.waveRun), the wave battle being fought,
  // and the last finished run for the screen that reports it.
  let waveRun=null,pendingWave=null,lastWaveFinish=null,waveRunSerial=0;
  // WORLD_SURVIVAL_20261130: what the world map mode keeps between trips (progression.worldSurvival). A trip in
  // progress is never saved.
  let worldSurvival=null;
  // 2026-12-17: the Data Arena's own record and the evolution goals (progression.arenaRecord, .evolutionPins), in the save so they follow the account.
  let arenaRecord=null,evolutionPins=null;
  // FIRST_STEPS_20261211: a new game's goal line (progression.firstSteps); null in an older game, which shows none.
  // `tutorialGraduationNotice` is what the guided session just handed over, read once by the screen that shows it.
  let firstSteps=null,tutorialGraduationNotice=null;
  // 拾荒: what the last hunt's end turned up, for the hunt end gate and the Hunt Result (not saved; the bag is).
  let lastHuntScavenge=null;
  // OWNER_APPROVED_ADAPTATION 2026-11-10: Journey (tower and patrol pod).
  let journey=null,pendingTower=null,lastTowerResult=null,pendingCampaign=null;
  // Journey practice series (TACTIC_PRACTICE_LOOP_20261116): session memory only, never saved.
  let tacticPractice=null,tacticPracticeRound=0,pendingSpar=null,lastSparResult=null;
  let nativeMessages=createNativeRaisingMessages();
  let nativeOpening=null;
  // Immutable rollback data, never another live session/store or storage key.
  let tutorialBaseline=null;
  // TUTORIAL_GRADUATION_20261211: the new game with the guided session's results written in. Set while the session
  // is being left (finished or exited); the save boundary applies it in place of the untouched new game.
  let tutorialExitRequest=null,tutorialExitReached=null,tutorialHatchedFor=null,tutorialHatchedProfile=null;
  let tutorialPendingOpening=null;
  let tutorialTransitionActive=false;
  let tutorialCommitActive=false;
  let tutorialOfferEligible=false;
  let tutorialHuntCandidate=null;
  let tutorialBattleCandidate=null;
  let registeredSpeciesValue = Object.freeze([]);
  // Snapshot of the last enclosed wild, for Hunt Result. Session-scoped: the
  // durable write is the raising.collection entry, not this screen payload.
  let huntResult = null;
  // Phase 01 read-only milestone observers (zero state/RNG/save mutation).
  const milestoneListeners = new Set();
  const notifyMilestone = (event) => {
    if (!milestoneListeners.size || !event) return;
    const frozen = Object.freeze({ ...event });
    for (const listener of [...milestoneListeners]) { try { listener(frozen); } catch {} }
  };
  const screenListeners = new Set();
  const shopListeners = new Set();
  let shopRuntimeUnsubscribe = null;

  function speciesDisplayName(speciesId) {
    const slug = String(speciesId ?? "").split(":").pop() || "creature";
    return slug.replace(/-/g, " ").toUpperCase();
  }

  function publishScreens() {
    syncUnlockRank();
    if(screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME)cancelRaisingHand();
    for (const listener of [...screenListeners]) {
      try { listener(screens.current()); } catch { /* observers never break navigation */ }
    }
  }

  /** Drop every expedition choice and leave the player at Raising Home. */
  function resetExpedition() {
    tutorialBattleCandidate?.runtime.dispose();tutorialBattleCandidate=null;
    tutorialHuntCandidate=null;
    huntRuntime = null;
    huntDeadlineMinute = null; huntRealtime = null;
    huntEntryError = null;
    huntLoadout = null;
    huntResult = null;
    selectedGateId = null;
    confirmedGateId = null;
    if (screens.canExit()) screens.exit();
    else while (screens.canGoBack()) screens.back();
  }

  function requireShop() {
    if (!shop) throw new Error("CHAMPIONSHIP_SHOP_NOT_OPEN");
    return shop;
  }

  function bindShopRuntime() {
    shopRuntimeUnsubscribe?.();
    shopRuntimeUnsubscribe = shop.subscribe(() => {
      for (const listener of [...shopListeners]) {
        try { listener(shop.getFrame()); } catch { /* observers never break the shop */ }
      }
    });
  }

  function shopCageOwned() {
    const stock=shop?.toSave() ?? [];
    // Owner 2026-11-03: a royal cage (bag or placed) is a copy of its own module, counted from the gachapon.
    const royal=royalCageCopies();
    if(!royal.size)return stock;
    return Array.isArray(stock)?{cageOwned:stock,gachaCages:Object.fromEntries(royal)}:{...stock,gachaCages:Object.fromEntries(royal)};
  }

  /**
   * TAMER_RANK_UNIFIED_20261216 (Owner: 「那些階級可以整合在一起嗎…直接變成一套系統」): the game has ONE tamer rank.
   * It is the rank the tamer's level stands for (5 levels a rank) or the one the title matches gave, whichever is
   * higher, and every reader takes it from here: the shop, the hunt gates and tools, the title entry tiers, the
   * growth licence, the ranch capacity and slots, the Sync and commander caps, the talent points, the card hand,
   * the arena rivals and the rank diamonds. `tamerRankValue` is only the original title counter (PlayerData
   * +0xAE8): the title result routine reads and writes it, the save keeps it, nothing shows it.
   */
  function tamerRank() {
    // Reads the tamer's level without creating the talent record: a save from before talents stays as it was.
    return tutorialBaseline ? tamerRankValue : tamerUnifiedRank(tamerRankValue, tamerTalents?.level ?? 1);
  }
  const unlockRank = tamerRank;
  /** Tamer EXP is paid in many places; before anything is shown the shop and the hunt bag learn a rank it opened. */
  function syncUnlockRank() {
    if (shop && huntInventory && huntInventory.getProgressionContext().tamerRank !== unlockRank()) applyProgression();
  }

  function progressionContext() {
    // 殺價 (TAMER_TALENTS_T4_20261118): the shop charges and shows its Bits prices at this share (-3 % a rank).
    return { tamerRank: unlockRank(), battleBadges: [...battleBadgesValue],feeWaiver:nativeTitles.feeWaiver, playtestUnlocks: playtestPolicy?.enabled === true && playtestPolicy.huntOpen,
      bitsPricePercent: 100 + talent('shopBitsPercent') };
  }

  function applyProgression() {
    const progression = progressionContext();
    shop?.setProgression(progression);
    huntInventory?.setProgression(progression);
  }

  function cageEditArgs() {
    return [shopCageOwned(), tamerRank()];
  }

  // The grant changes the saved layout version, so the ground is rebuilt from
  // the committed layout exactly as a confirmed edit rebuilds it.
  function changeRanchExpansion(change) {
    if (screens.current() !== CHAMPIONSHIP_SCREENS.CAGE_EDIT) throw new Error("CHAMPIONSHIP_CAGE_EDIT_NOT_ACTIVE");
    const editor = requireCageEdit();
    const before = JSON.stringify(editor.toSave());
    storeNativeRaisingPositions(); storeNativeRaisingHome();
    const frame = change(editor);
    if (JSON.stringify(editor.toSave()) !== before) {
      raisingActors.clear(); initializeNativeRaisingHome(); savePort.markDirty();
    }
    publishScreens();
    return frame;
  }

  function requireCageEdit() {
    if (!cageEdit) throw new Error("CHAMPIONSHIP_CAGE_EDIT_NOT_OPEN");
    return cageEdit;
  }

  function openShopAndHunt({ shopSnapshot = null, newSave = false } = {}) {
    lastShopReceipt = null;
    const progression = progressionContext();
    if (shopSnapshot) {
      // Continue: Shop snapshot is the inventory authority. Hunt starts empty
      // and receives only the mapped SKUs the Shop currently owns.
      huntInventory = createHuntInventory({ entries: [], ...progression });
      shop = createShopRuntime({ allowRepeatedCages:playtestPolicy?.enabled===true, allItemsVisible: playtestPolicy?.enabled === true && playtestPolicy.shopOpen, huntInventory, snapshot: shopSnapshot, progression });
      applyMappedHuntInventoryFromShop(shop, huntInventory);
    } else {
      huntInventory = createHuntInventory({ entries: huntStartingInventory, ...progression });
      // Custom starting inventories are a controlled fixture seam. Seed the
      // same Shop authority that purchases, consumption and saves will use.
      shop = createShopRuntime({ allowRepeatedCages:playtestPolicy?.enabled===true, allItemsVisible: playtestPolicy?.enabled === true && playtestPolicy.shopOpen, huntInventory, progression, initialHuntInventory:huntInventory });
    }
    const grant = newSave ? grantFriendsPlaytestCoins(shop.getBits(), friendsPlaytest, shop.getFrame().bitsCap, playtestPolicy) : {bits:shop.getBits(),state:friendsPlaytest,granted:0};
    if (grant.granted) shop.applyBitsTransaction({expectedBits:shop.getBits(),bits:grant.bits});
    // Owner 2026-11-04: with the product economy every save has the diamond wallet; the playtest grant only fills it.
    friendsPlaytest = productEconomy ? productDiamondWallet(grant.state) : grant.state;
    if (grant.granted) savePort.markDirty();
    bindShopRuntime();
  }

  function requireLoadout() {
    if (!huntLoadout) throw new Error("CHAMPIONSHIP_HUNT_LOADOUT_NOT_ACTIVE");
    return huntLoadout;
  }

  function requireSession() {
    if (!session) throw new Error("CHAMPIONSHIP_SESSION_NOT_OPEN");
    return session;
  }

  /** Seed a fresh in-memory R2 port with a restored snapshot, so the existing
   *  coordinator restore path -- savePort.readSnapshot() -> initialSnapshot --
   *  does the rehydration instead of a second, parallel one. */
  function seededRealmPort(restoredSnapshot) {
    const port = createChampionshipSavePortR2();
    port.issueWriterToken();
    const seeded = port.requestWrite({
      requestId: `${sessionId}:restore`,
      expectedRevision: 0,
      slotId,
      snapshot: restoredSnapshot
    });
    if (!seeded.accepted) throw new Error(`CHAMPIONSHIP_RESTORE_SEED_FAILED: ${seeded.code}`);
    return port;
  }

  async function openSession(realmPort) {
    const opened = createChampionshipR2Session({
      sessionId,
      raisingSavePort: realmPort,
      raisingSaveSlotId: slotId
    });
    await opened.open();
    session = opened;
    return opened;
  }

  /** Shared by dispatch() and endDay() so neither depends on `this`. */
  function dispatchRaisingHomeCommand(command) {
    if(tutorialBaseline)return Object.freeze({accepted:false,code:"INTERACTIVE_TUTORIAL_ACTIVE"});
    if (huntCommitActive) return Object.freeze({ accepted: false, code: "HUNT_HOME_COMMIT_ACTIVE" });
    const active = requireSession();
    const snapshot = active.getRaisingHomeSnapshot();
    const publication = active.dispatchRaisingHome({
      ...command,
      commandId: command.commandId ?? `${sessionId}:${command.type}:${interactionCount + 1}`,
      expectedRevision: command.expectedRevision ?? snapshot.revision
    });
    if (publication?.accepted) interactionCount += 1;
    return publication;
  }

  function instanceSources() {
    const residents = session?.getRaisingHomeSnapshot().residents ?? [];
    return {
      creature: residents.some((entry) => entry.residentId === creature?.creatureId) ? creature : null,
      residents,
      collection: raising?.collection ?? [],
      assignments: raising?.assignments ?? {},
      interactions: raising?.interactions ?? {}
    };
  }

  // listRaisingInstances answers by deep-cloning every source, revalidating each
  // individual's hundred-odd ROM words twice and freezing the result, and the
  // raising frame advance asks it for the roster on every frame. Profiled in the
  // enclosure on a throttled phone that was about a fifth of the main thread
  // with a single resident, and it grows with the collection.
  //
  // Every source here is immutable: a change replaces the object rather than
  // writing into it, and the results are deep-frozen, so when all five are the
  // same objects as last time the answer cannot have changed. Any new reference
  // recomputes, so this sees a change exactly when the old code did -- it only
  // stops redoing the work on data that did not move.
  //
  // Only the frame advance uses this. The public roster readers keep calling
  // listRaisingInstances directly: they hand the array outward, and callers
  // there are entitled to a fresh one.
  //
  // Every caller gets its own copy. Both frame-advance callers sort the list in
  // place, which was harmless while each call built a new array and corrupts a
  // shared one: caching without the copy fails the enclosure carry gate. The
  // copy is sixteen strings; the work being skipped is the clone and the
  // revalidation.
  let instanceListCache = null;
  // RANCH_CROWD_20261206: the roster itself is cached the same way. listRaisingInstances returns a deep-frozen
  // array of frozen entries, so sharing it is safe; the ranch's per-frame readers (exploration frame, glance,
  // used G) read it, and getRaisingInstances hands out a fresh array of the same frozen entries.
  function cachedRaisingInstances() {
    const sources = instanceSources();
    const cached = instanceListCache;
    if (cached
      && cached.creature === sources.creature
      && cached.residents === sources.residents
      && cached.collection === sources.collection
      && cached.assignments === sources.assignments
      && cached.interactions === sources.interactions) return cached.list;
    const list = listRaisingInstances(sources);
    instanceListCache = { ...sources, list, entries: list.map((entry) => entry.instanceId) };
    return list;
  }
  function currentInstanceIds() {
    cachedRaisingInstances();
    return instanceListCache.entries.slice();
  }

  // PARTNER_STATS_BUDGET_20261201 (real-time ranch, outside the tutorial): a partner's grade lifts its bounds and its
  // training is held to 100 points (contracts/productPartnerStats.js). Reads see the rule at once; writes store it.
  const partnerStatRulesOn=()=>realtime&&!tutorialBaseline;
  const partnerStatCache=new WeakMap();
  let partnerGradeState=undefined,partnerGradeKeys=new Map();
  function partnerGradeEntry(instanceId){
    if(partnerGradeState!==syncLevels){partnerGradeState=syncLevels;partnerGradeKeys=new Map();}
    if(!partnerGradeKeys.has(instanceId)){const grade=partnerGradeOf(syncLevels,instanceId);
      partnerGradeKeys.set(instanceId,{grade,key:grade?`${grade.grade}:${grade.q.join(',')}`:''});}
    return partnerGradeKeys.get(instanceId);
  }
  function partnerStatProfile(instanceId,profile){
    if(!profile||!partnerStatRulesOn())return profile;
    const {grade,key}=partnerGradeEntry(instanceId),cached=partnerStatCache.get(profile);
    if(cached&&cached.key===key)return cached.profile;
    const ruled=applyPartnerStatRules(profile,grade),out=ruled===profile?profile:normalizeNativeIndividualProfile(ruled);
    partnerStatCache.set(profile,{key,profile:out});partnerStatCache.set(out,{key,profile:out});
    return out;
  }
  function raisingNativeProfile(instanceId) {
    if(instanceId===creature?.creatureId && raising?.assignments[instanceId]) return partnerStatProfile(instanceId,creature.nativeProfile ?? null);
    return partnerStatProfile(instanceId,raising?.collection.find(entry=>entry.instanceId===instanceId)?.nativeProfile ?? null);
  }
  /** Store the stat rules on every partner (a loaded save, or after grades change); only changed records are written. */
  function applyPartnerStatRulesToAll(){
    if(!partnerStatRulesOn()||!raising)return;
    const ids=[...(creature?.creatureId&&raising.assignments?.[creature.creatureId]?[creature.creatureId]:[]),...raising.collection.map(entry=>entry.instanceId)];
    for(const id of ids){
      const raw=id===creature?.creatureId?creature?.nativeProfile:raising.collection.find(entry=>entry.instanceId===id)?.nativeProfile;
      if(!raw)continue;
      const ruled=partnerStatProfile(id,raw);
      if(ruled!==raw)writeRaisingNativeProfile(id,ruled);
    }
  }

  // RANCH_CROWD_20261206: while one clock tick advances several native frames the publication waits until
  // the tick ends (the presentation draws once per tick anyway). An evolution start publishes at once.
  let publishHold=0,publishPending=false,publishNow=false,tickLandBonusG=null;
  function publishRaising() {
    syncUnlockRank();
    // A realtime tick publishes once after its frames (advanceNaturalClock); an evolution start goes out at once.
    if(publishHold>0&&!publishNow){publishPending=true;return;}
    publishPending=false;
    for(const listener of [...raisingListeners])try {listener();} catch { /* observers cannot change native state */ }
  }

  function writeRaisingNativeProfile(instanceId,profile,{markDirty=true}={}) {
    profile=partnerStatProfile(instanceId,profile);
    registeredSpeciesValue = registerNativeBookSpecies(registeredSpeciesValue, profile.fields["000"]);
    const speciesId=`species-${String(profile.fields["000"]).padStart(3,"0")}`;
    if(instanceId===creature?.creatureId) creature=Object.freeze({...creature,speciesId,nativeProfile:profile});
    else raising=Object.freeze({...raising,collection:Object.freeze(raising.collection.map(entry=>entry.instanceId===instanceId
      ? Object.freeze({...entry,speciesId,nativeProfile:profile}) : entry))});
    if(markDirty)savePort.markDirty();
  }

  /** Cage instances that are currently a partner's home (live actors and saved assignments). */
  function ranchResidentInstances() {
    const homes=new Set(Object.values(raising?.nativeHome?.cageAssignments??{}));
    for(const actor of raisingActors.values())if(actor.cageInstanceId)homes.add(actor.cageInstanceId);
    return homes;
  }

  function nativeRaisingActor(instanceId) {
    const profile=raisingNativeProfile(instanceId);
    if(!profile)return null;
    let actor=raisingActors.get(instanceId);
    if(!actor || actor.speciesIndex!==profile.fields["000"]) {
      const slot=raisingPoolSlots[instanceId]??listRaisingInstances(instanceSources()).findIndex(entry=>entry.instanceId===instanceId);
      actor=keepTrainingClock(createNativeRaisingActor(profile,slot),trainingClocks.get(instanceId));raisingActors.set(instanceId,actor);trainingClocks.set(instanceId,actor);
    }
    return actor;
  }

  function storeNativeRaisingHome() {
    if(tutorialBaseline||!raisingGround)return;
    const foods=raisingFoods.filter(f=>f.present&&raisingGround.origin(f.cageInstanceId??f.cageDefinitionIndex)).map(f=>{
      const origin=raisingGround.origin(f.cageInstanceId??f.cageDefinitionIndex);
      return {slot:f.slot,cageDefinitionIndex:f.cageDefinitionIndex,...(f.cageInstanceId?{cageInstanceId:f.cageInstanceId}:{}),localPositionQ12:f.positionQ12.map((n,i)=>n-origin[i]*4096),
        protein:f.protein,...(f.kind>=2?{kind:f.kind}:{}),remaining:f.remaining,freshness:f.freshness};
    });
    const waste=raisingWaste.filter(w=>w.present&&raisingGround.origin(w.cageInstanceId??w.cageDefinitionIndex)).map(w=>{
      const origin=raisingGround.origin(w.cageInstanceId??w.cageDefinitionIndex);return {slot:w.slot,speciesIndex:w.speciesIndex,cageDefinitionIndex:w.cageDefinitionIndex,...(w.cageInstanceId?{cageInstanceId:w.cageInstanceId}:{}),
        localPositionQ12:w.positionQ12.map((n,i)=>n-origin[i]*4096)};});
    raising=Object.freeze({...raising,nativeHome:normalizeNativeRaisingHome({version:1,poolSlots:raisingPoolSlots,foods,waste,
      ...(raising.nativeHome?.discoveries?{discoveries:raising.nativeHome.discoveries}:{}),
      ...(raising.nativeHome?.strollLog?{strollLog:raising.nativeHome.strollLog}:{}),
      cageAssignments:Object.fromEntries([...raisingActors].filter(([,a])=>a.cageInstanceId).map(([id,a])=>[id,a.cageInstanceId])),
      evolutionBranches:raising.nativeHome?.evolutionBranches??[],
      ...(raising.nativeHome?.productEvolutionBranches?{productEvolutionBranches:raising.nativeHome.productEvolutionBranches}:{}),
      ...(raising.nativeHome?.discoveredEvolutionRoutes?{discoveredEvolutionRoutes:raising.nativeHome.discoveredEvolutionRoutes}:{}),
      ...(raising.nativeHome?.pendingOvernightMinutes!==undefined?{pendingOvernightMinutes:raising.nativeHome.pendingOvernightMinutes}:{})})});
  }

  // Owner 2026-12-15: the timed discovery (one find every 2 hours for the whole ranch, with or
  // without passages) is retired. The journal holds only what partners find when they stroll and
  // meet in a connected region (below). Finds an older save still holds in nativeHome.discoveries
  // stay there and 收下發現 pays them; nothing adds to them.

  // Partner life (OWNER_APPROVED_ADAPTATION 2026-10-28). A stroll now and then
  // turns up an item, partners who meet in one connected area greet each other
  // and find twice as much, and a tap reads the partner's mood from its own
  // fields. A find is saved to nativeHome.strollLog as waiting and paid into the
  // Shop inventory by 收下發現, together with the discoveries (Owner 2026-11-03).
  const partnerLifeState={strollFrames:new Map(),nextFindAt:new Map(),greetings:[],pairsSeen:new Map(),events:[],eventSeq:0,quietFrames:0,greetingGap:null};
  const partnerLifeListeners=new Set();
  // Product draws only: the native gameplay stream is never consumed here.
  let partnerLifeSeed=(Date.now()^0x5bd1e995)>>>0;
  function partnerLifeRandom(){
    partnerLifeSeed=(partnerLifeSeed+0x6d2b79f5)>>>0;let t=partnerLifeSeed;
    t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;
  }
  // The player's nickname, else the catalog name; never the internal species code.
  function partnerName(id){
    const entry=resolveRaisingInstance(instanceSources(),id);
    return strollLogName(entry?localizeSpeciesCodes(raisingDisplayName(entry)):null);
  }
  function collapseReadingOf(id,actor=nativeRaisingActor(id),profile=raisingNativeProfile(id)){
    if(!actor||!profile||actor.speciesIndex<8||(profile.fields['13c']|0)!==1)return null;
    const species=nativeHuntSpeciesByIndex(actor.speciesIndex);
    const ageRate=realtime?realtimeAgeRate(species.generation):null;
    return classifyCollapseState(profile,{state:actor.state,ageRate});
  }
  // How many G the ranch lacks for this partner's next form, as it stands now: a release or a land step shows at once.
  // The partner card reads this often and the land frame is costly to build, so the ranch total is kept half a second.
  let evolutionRoom=null;
  function ranchEvolutionShortG(actor){
    const now=Date.now();
    if(!evolutionRoom||now<evolutionRoom.at||now-evolutionRoom.at>=500){
      const rank=playtestPolicy?.enabled===true?9:Math.min(9,Math.max(0,tamerRank()|0));
      const used=currentInstanceIds().reduce((sum,other)=>sum+productPartnerG(raisingNativeProfile(other).fields['000']),0);
      evolutionRoom={at:now,over:used-PRODUCT_GROWTH_RULES.ranks[rank].capacity-ranchLandBonusG()};
    }
    return evolutionRoom.over+(actor.capacityStep??0);
  }
  function partnerReading(id,actor=nativeRaisingActor(id)){
    const profile=raisingNativeProfile(id);if(!actor||!profile||actor.speciesIndex<8)return null;
    const fields=profile.fields,maxHp=Number(fields['058'])||0,home=actor.cageInstanceId??actor.cageDefinitionIndex;
    const dirty=Boolean(actor.growthFields?.['408'])||raisingWaste.some(w=>w.present&&(w.cageInstanceId??w.cageDefinitionIndex)===home);
    // A clean race habitat (Owner 2026-10-29) is a cozy home: the partner's mood lifts and its finds grow.
    const raceHabitat=habitatMatch(actor.speciesIndex,actor.cageDefinitionIndex);
    const native=partnerHabitatFit({speciesIndex:actor.speciesIndex,cageDefinitionIndex:actor.cageDefinitionIndex,dirty,
      hpRatio:maxHp>0?(Number(fields['050'])||0)/maxHp:1});
    const habitat=raceHabitat&&!dirty?'cozy':native;
    // Owner 2026-11-16: one mood score from the same fields, needs and recent moments.
    const since=Date.now()-PARTNER_MOOD_MOMENT_MS,moments=[];
    for(const e of partnerLifeState.events){
      if(!(e.at>=since))continue;
      if(e.kind==='greeting'&&(e.a===id||e.b===id))moments.push('greeted');
      else if(e.kind==='find'&&(e.entry?.partnerId===id||e.entry?.partnerB===id))moments.push('found');
      else if(e.kind==='disturbed'&&e.partnerId===id)moments.push('disturbed');
    }
    const moodScore=partnerMoodScore({fields,growth:actor.growthFields??{},state:actor.state,habitat,dirty,moments,soothePercent:-talent('moodDecayPercent')}); // 安撫
    const mood=partnerMoodForTier(partnerMood({fields,growth:actor.growthFields??{},state:actor.state,statusMusic:actor.statusMusic,habitat}),moodScore.tier);
    const collapse=collapseReadingOf(id,actor,profile);
    return Object.freeze({mood,icon:PARTNER_MOODS[mood].icon,habitat,raceHabitat,hearts:partnerAffectionHearts(fields),
      moodScore:moodScore.score,moodTier:moodScore.tier,moodReasons:moodScore.reasons,
      affection:Math.max(0,Math.min(100,Number(fields['020'])||0)),greeting:partnerLifeState.greetings.some(g=>g.a===id||g.b===id),
      // Owner 2026-11-04: its next form would overfill the ranch (every partner counts, whatever its cage), and by how much.
      crowded:Boolean(actor.capacityBlocked)&&ranchEvolutionShortG(actor)>0,crowdedG:actor.capacityBlocked?ranchEvolutionShortG(actor):0,
      rankBlocked:Boolean(actor.rankBlocked),
      collapse,
      star:syncOf(syncLevels,id).star, // R3: the star emblem on the ranch card
      starCapped:Boolean(syncOf(syncLevels,id).capped),
      fusionCount:fusionFodderCountOf(id),
      // R2: its conditions already choose a next form, but its Sync Level is under the stage's gate.
      evolveLevel:actor.levelBlocked?evolutionLevelNeed(id,fields['000']):null});
  }
  function fusionFodderCountOf(baseId){
    const baseSpecies=fusionSpeciesOf(baseId);
    if(baseSpecies===null)return 0;
    let count=0;
    for(const entry of cachedRaisingInstances()){
      if(entry.instanceId===baseId)continue;
      if(fusionHomeFodderRefusal(entry.instanceId)!==null)continue;
      if(isSameLineFusion(baseSpecies,fusionSpeciesOf(entry.instanceId),fusionAncestors))count+=1;
    }
    return count;
  }
  /** R2: `{need, level}` while this partner is too low to evolve out of its stage (null in the playtest and above the gate). */
  function evolutionLevelNeed(instanceId,speciesIndex){
    if(playtestPolicy?.enabled===true||!Number.isInteger(speciesIndex))return null;
    return evolutionLevelShort(nativeHuntSpeciesByIndex(speciesIndex).generation,syncLevelOf(instanceId).level);
  }
  function partnerRegion(actor){
    const nav=raisingGround?.navigation,home=`cage:${actor.cageInstanceId??actor.cageDefinitionIndex}`;
    if(!nav?.ownerAt||!actor.positionQ12)return home;
    const owner=nav.ownerAt([actor.positionQ12[0]>>12,actor.positionQ12[1]>>12]);
    const region=owner?nav.regionOf(owner.ownerIndex):null;
    return region===null||region===undefined?home:`region:${region}`;
  }
  function emitPartnerLife(event){
    const row=Object.freeze({...event,seq:++partnerLifeState.eventSeq,at:Date.now()});
    partnerLifeState.events.push(row);if(partnerLifeState.events.length>24)partnerLifeState.events.splice(0,partnerLifeState.events.length-24);
    for(const listener of [...partnerLifeListeners])try{listener(row);}catch{/* observers never change partner life */}
    return row;
  }
  // Owner 2026-11-03: a find is written to the saved log as waiting (claimed:false); 收下發現
  // (collectRanchDiscoveries) pays it into the same Shop inventory the toolbar and the bag read.
  // A slot already full refuses the find, so nothing waits that could never be paid.
  function grantStrollDiscoveryReward({partnerId,partnerB=null,relation=null,reward,quantity=1,cage=null,calendar}){
    if(!session||tutorialBaseline||!raising?.nativeHome||battleTransactionActive||huntCommitActive)return {ok:false,reason:'UNAVAILABLE'};
    const spec=STROLL_REWARDS[reward];
    if(!spec||!Number.isInteger(quantity)||quantity<1||quantity>2||!calendar)return {ok:false,reason:'INVALID_REWARD'};
    storeNativeRaisingPositions();storeNativeRaisingHome();
    const listing=spec.record===undefined?null:requireShop().getFrame().listings?.find(row=>row.shopRecordIndex===spec.record)??null;
    const room=spec.bits?(requireShop().getBits()<BITS_WALLET_CAP?quantity:0):listing?Math.min(quantity,Math.max(0,listing.maxOwned-listing.owned)):quantity;
    if(!room)return {ok:false,reason:'INVENTORY_FULL'};
    const at=Date.now(),dayKey=strollDayKey(calendar);
    const strollLog=appendStrollEntry(raising.nativeHome.strollLog,{kind:partnerB?'greeting':'find',reward,quantity:room,partnerId,
      partnerName:partnerName(partnerId),cage:Number.isInteger(cage)?cage:null,season:calendar.season,day:calendar.day,minute:calendar.minute,
      ...(partnerB?{partnerB,partnerBName:partnerName(partnerB),relation}:{}),claimed:false},{dayKey,at});
    // Never announce the previous find or save a new revision when all slots are pending.
    if(strollLog===raising.nativeHome.strollLog)return {ok:false,reason:'JOURNAL_FULL'};
    const nextRaising=Object.freeze({...raising,nativeHome:normalizeNativeRaisingHome({...raising.nativeHome,strollLog})});
    const status=savePort.save({...liveSaveRequest(revision+1),raising:nextRaising});
    if(status.phase!=='SAVED'){savePort.discardPendingWrite();return {ok:false,reason:'SAVE_FAILED'};}
    raising=nextRaising;revision++;
    const entry=strollLog.entries.at(-1),owned=listing?.owned??null;
    emitPartnerLife({kind:'find',entry,tool:spec.tool,owned,pending:true});
    publishRaising();
    return {ok:true,entry,tool:spec.tool,owned,pending:true};
  }
  /** Is this partner out of its own cage (walking a passage or in a neighbour's cage)? */
  function partnerOffHome(actor){
    if(actor.explorationRoute?.length)return true;
    const nav=raisingGround?.navigation;if(!nav?.ownerAt||!actor.positionQ12)return false;
    const owner=nav.ownerAt([actor.positionQ12[0]>>12,actor.positionQ12[1]>>12]);if(!owner)return false;
    const placement=raisingGround.placements?.find(p=>p.ownerIndex===owner.ownerIndex);
    if(!placement)return false;
    return actor.cageInstanceId?placement.instanceId!==actor.cageInstanceId:placement.definitionIndex!==actor.cageDefinitionIndex;
  }
  function partnerCanMeet(actor){
    return actor.speciesIndex>=8&&!actor.detached&&Boolean(actor.positionQ12)&&!actor.evolution&&!(actor.greetingHold>0)
      &&(actor.state===1||(actor.state===2&&actor.foodSlot===null&&actor.mode===0))&&!actor.explorationVisit;
  }
  function partnerSpecies(actor){
    const species=nativeHuntSpeciesByIndex(actor.speciesIndex);
    return {speciesIndex:actor.speciesIndex,typeBits:partnerTypeBits(actor.speciesIndex),attribute:species?.attribute};
  }
  function stepPartnerLife(before,strollers){
    if(!partnerLife||tutorialBaseline||!raisingGround||!raising?.nativeHome||raisingHand||raisingDayTransition
      ||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME)return;
    const calendar={season:before.season,day:before.dayOfSeason,minute:before.clockMinutes},dayKey=strollDayKey(calendar),at=Date.now();
    // A greeting ends after its hold and pays the pair one doubled find.
    for(const greeting of partnerLifeState.greetings)greeting.frames--;
    const finished=partnerLifeState.greetings.filter(g=>g.frames<=0);
    partnerLifeState.greetings=partnerLifeState.greetings.filter(g=>g.frames>0);
    for(const greeting of finished){
      const actor=nativeRaisingActor(greeting.a),find=rollStrollFind(partnerLifeRandom(),actor?.cageDefinitionIndex??null,{greeting:true});
      grantStrollDiscoveryReward({partnerId:greeting.a,partnerB:greeting.b,relation:greeting.relation,reward:find.kind,quantity:find.quantity,
        cage:actor?.cageDefinitionIndex??null,calendar});
    }
    // Owner 2026-11-03: partners only stroll -- and so only meet or find things -- when their OWN
    // cage belongs to a connected region with an open passage; partners in isolated cages still
    // wander around freely inside their room, without triggering strolling item discoveries.
    if(!(raisingGround?.navigation?.connections?.length>0))return;
    const free=[...raisingActors].filter(([,actor])=>partnerCanMeet(actor)&&actorInConnectedRanchRegion(actor,raisingGround));
    partnerLifeState.quietFrames++;
    partnerLifeState.greetingGap??=greetingGapFrames(partnerLifeRandom());
    if(partnerLifeState.quietFrames>=partnerLifeState.greetingGap)meet:for(let i=0;i<free.length;i++)for(let j=i+1;j<free.length;j++){
      const [idA,a]=free[i],[idB,b]=free[j];
      // A real meeting on the way: at least one of the two is out walking, off its own cage.
      if(!partnerOffHome(a)&&!partnerOffHome(b))continue;
      const radius=Math.max(nativeRaisingPeerStopDistanceQ12(a)??0,nativeRaisingPeerStopDistanceQ12(b)??0)/4096+8;
      const dx=(a.positionQ12[0]-b.positionQ12[0])/4096,dy=(a.positionQ12[1]-b.positionQ12[1])/4096;
      if(dx*dx+dy*dy>radius*radius||partnerRegion(a)!==partnerRegion(b))continue;
      const key=strollPairKey(idA,idB),seen=partnerLifeState.pairsSeen.get(key);
      // A greeting in progress holds its journal place until it is paid (review 2026-12-21).
      if((seen!==undefined&&at-seen<PARTNER_LIFE_RULES.pairCooldownMs)||!canGreet(raising.nativeHome.strollLog,dayKey,idA,idB,at)
        ||strollRoomLeft(raising.nativeHome.strollLog)<=partnerLifeState.greetings.length)continue;
      partnerLifeState.pairsSeen.set(key,at);
      if(!holdNativeRaisingActorForGreeting(a,b.positionQ12,PARTNER_LIFE_RULES.greetingFrames))continue;
      if(!holdNativeRaisingActorForGreeting(b,a.positionQ12,PARTNER_LIFE_RULES.greetingFrames)){a.greetingHold=0;continue;}
      const relation=partnerPeerRelation(partnerSpecies(a),partnerSpecies(b));
      partnerLifeState.greetings.push({a:idA,b:idB,relation,frames:PARTNER_LIFE_RULES.greetingFrames});
      partnerLifeState.quietFrames=0;partnerLifeState.greetingGap=greetingGapFrames(partnerLifeRandom());
      emitPartnerLife({kind:'greeting',a:idA,b:idB,relation});
      break meet;
    }
    // Solo strolls: each partner keeps its own interval of walking time.
    for(const [id,actor] of free){
      if(!strollers.has(id)||actor.greetingHold>0)continue;
      let next=partnerLifeState.nextFindAt.get(id);
      if(next===undefined){next=strollIntervalFrames(partnerLifeRandom());partnerLifeState.nextFindAt.set(id,next);}
      const walked=(partnerLifeState.strollFrames.get(id)??0)+1;
      if(walked<next){partnerLifeState.strollFrames.set(id,walked);continue;}
      partnerLifeState.strollFrames.set(id,0);partnerLifeState.nextFindAt.set(id,strollIntervalFrames(partnerLifeRandom()));
      if(!canStrollFind(raising.nativeHome.strollLog,dayKey)||strollRoomLeft(raising.nativeHome.strollLog)<=partnerLifeState.greetings.length)continue;
      const reading=partnerReading(id,actor);
      if(!reading||partnerLifeRandom()>=strollFindChance(reading.habitat,reading.mood,{raceHabitat:Boolean(reading.raceHabitat)}))continue;
      const find=rollStrollFind(partnerLifeRandom(),actor.cageDefinitionIndex);
      // 散步好運 (TAMER_TALENTS_T4_20261118): 10 % a rank that a solo find brings one more (a find is at most two).
      const luck=talent('strollExtraPercent'),extra=luck>0&&find.quantity<2&&partnerLifeRandom()*100<luck?1:0;
      grantStrollDiscoveryReward({partnerId:id,reward:find.kind,quantity:find.quantity+extra,cage:actor.cageDefinitionIndex,calendar});
      break;
    }
  }

  function storeNativeRaisingPositions() {
    if(tutorialBaseline||!raisingGround)return;
    for(const [id,actor] of raisingActors) {
      const current=raisingNativeProfile(id),origin=raisingGround.origin(actor.cageInstanceId??actor.cageDefinitionIndex);
      if(!current||!origin||!actor.positionQ12)continue;
      const x=((actor.positionQ12[0]-origin[0]*4096)>>12)>>>0,y=((actor.positionQ12[1]-origin[1]*4096)>>12)>>>0;
      if(current.fields["014"]!==actor.cageDefinitionIndex||current.fields["1c0"]!==x||current.fields["1c4"]!==y) {
        const next=structuredClone(current);next.fields["014"]=actor.cageDefinitionIndex;next.fields["1c0"]=x;next.fields["1c4"]=y;
        writeRaisingNativeProfile(id,next);
      }
    }
  }

  function initializeNativeRaisingHome({tutorialBoundary=false,restoreLayoutPositions=false}={}) {
    raisingGround=createNativeRaisingGround({...cageEdit.toSave(),unlockedCount:slotCountForTamerRank(tamerRank())});
    raisingFoods=[];raisingWaste=[];raisingDayTransition=null;raisingDayConfirmation=false;raisingLifecycleMessage=null;raisingDirtySignals.clear();raisingPoolSlots={...raising?.nativeHome?.poolSlots};
    if(!raisingGround)return;
    for(const f of raising.nativeHome?.foods??[]) {
      const origin=raisingGround.origin(f.cageInstanceId??f.cageDefinitionIndex);
      if(origin)raisingFoods.push(createNativeRaisingFood({...f,cageInstanceId:f.cageInstanceId??raisingGround.placement(f.cageDefinitionIndex)?.instanceId,positionQ12:f.localPositionQ12.map((n,i)=>n+origin[i]*4096),restored:true}));
    }
    for(const w of raising.nativeHome?.waste??[]){const origin=raisingGround.origin(w.cageInstanceId??w.cageDefinitionIndex);
      if(!origin)continue;
      const positionQ12=w.localPositionQ12.map((n,i)=>n+origin[i]*4096);
      raisingWaste.push({...w,cageInstanceId:w.cageInstanceId??cageInstanceAt(positionQ12)??raisingGround.placement(w.cageDefinitionIndex)?.instanceId,present:true,positionQ12});}
    // Owner 2026-11-03: an auto-clean cage never keeps droppings from before it was cleaned, or from an older save.
    sweepAllAutomatedCages();
    if(restoreInteractiveTutorialActor()) {storeNativeRaisingHome();return;}
    if(raising.nativeHome?.pendingOvernightMinutes!==undefined&&!tutorialBoundary)settleRaisingOvernight();
    else synchronizeNativeRaisingActors(tutorialBoundary||restoreLayoutPositions?{
      restorePositions:true,initializationRng:restoreChannelRng(gameplayRngSnapshot())
    }:{});
    storeNativeRaisingHome();
  }

  function spawnRaisingWaste(definition,speciesIndex,positionQ12,cageInstanceId=null) {
    // DIAMOND_ECONOMY_20261102: a royal cage clears it at once (the partner still counts it as done). A deployed
    // cleaning robot (AUTO_CARE_3D_20261103) drives over and sweeps it up instead.
    if(cageInstanceId&&cyberGacha&&cageAutomation(cyberGacha,cageInstanceId).royal){autoCleanWaste(cageInstanceId,positionQ12);return true;}
    const waste=allocateNativeRaisingWaste(raisingWaste,{speciesIndex,cageDefinitionIndex:definition,positionQ12});
    if(!waste)return false;if(cageInstanceId)waste.cageInstanceId=cageInstanceId;raisingWaste=raisingWaste.filter(w=>w.present);raisingWaste.push(waste);
    raisingDirtySignals.set(cageInstanceId??definition,{dirtyAdded:true});savePort.markDirty();return true;
  }

  function settleRaisingOvernight() {
    const remaining=raising?.nativeHome?.pendingOvernightMinutes;
    if(!raisingGround||remaining===undefined)return;
    // 02083358 constructs all actors (including their new positions) before
    // 02083910 settles daylight and night. Cage pool record order is distinct
    // from screen slot order: the original start is definitions 35, 0, 1, 15.
    const rng={next:nextGameplayRandom};
    raisingHand=null;raisingActors.clear();synchronizeNativeRaisingActors({deferActivity:true});
    for(const food of raisingFoods){food.occupants.fill(null);food.positionQ12[2]=0;}
    for(const [minutes,night] of [[remaining,false],[540,true]]) {
      for(const placement of raisingGround.placements){
        const definition=placement.definitionIndex,owner=placement.instanceId??definition;
        const entries=nativeRaisingRebuiltListOrder([...raisingActors].filter(([,actor])=>(actor.cageInstanceId??actor.cageDefinitionIndex)===owner).sort((a,b)=>a[1].poolSlot-b[1].poolSlot));
        const foods=nativeRaisingRebuiltListOrder(raisingFoods.filter(f=>f.present&&(f.cageInstanceId??f.cageDefinitionIndex)===owner).sort((a,b)=>a.slot-b.slot));
        const result=settleNativeRaisingCage(entries.map(([id])=>raisingNativeProfile(id)),{
          definition,minutes,night,foods,wasteCount:raisingWaste.filter(w=>w.present&&(w.cageInstanceId??w.cageDefinitionIndex)===owner).length,rng,
          effects:nativeCageConditionEffects(definition,requireSession().getRaisingHomeSnapshot().season),
          spawnWaste:species=>spawnRaisingWaste(definition,species,nativeRaisingSpawnPosition(raisingGround,owner,rng),placement.instanceId)});
        entries.forEach(([id],i)=>writeRaisingNativeProfile(id,result.profiles[i]));foods.forEach((food,i)=>Object.assign(food,result.foods[i]));
      }
    }
    for(const [id,actor] of [...raisingActors].sort((a,b)=>a[1].poolSlot-b[1].poolSlot)) {
      const profile=raisingNativeProfile(id);if(!profile)continue;
      const next=startNativeRaisingMorning(actor,profile,rng);if(next!==profile)writeRaisingNativeProfile(id,next);
    }
    const {pendingOvernightMinutes,...completedHome}=raising.nativeHome;
    raising=Object.freeze({...raising,nativeHome:normalizeNativeRaisingHome(completedHome)});
    raisingAgeRemainder=0;storeNativeRaisingHome();
  }

  function synchronizeNativeRaisingActors({deferActivity=false,restorePositions=false,initializationRng=null}={}) {
    if(!raisingGround)return;
    const ids=currentInstanceIds(),live=new Set(ids);
    for(const id of Object.keys(raisingPoolSlots))if(!live.has(id)) {
      const actor=raisingActors.get(id);if(actor)interruptNativeRaisingFeeding(actor,raisingFoods,{next:nextGameplayRandom});
      delete raisingPoolSlots[id];raisingActors.delete(id);trainingClocks.delete(id);
    }
    for(const id of ids.sort((a,b)=>(raisingPoolSlots[a]??Number.MAX_SAFE_INTEGER)-(raisingPoolSlots[b]??Number.MAX_SAFE_INTEGER))) {
      let profile=raisingNativeProfile(id);if(!profile)continue;
      if(raisingPoolSlots[id]===undefined) {
        const used=new Set(Object.values(raisingPoolSlots));
        let slot=0;while(used.has(slot))slot++;
        if(!productLand&&slot>=NATIVE_RANCH_SLOTS)throw new Error("NATIVE_RAISING_POOL_FULL");
        raisingPoolSlots[id]=slot;
      }
      const actor=nativeRaisingActor(id);if(actor.positionQ12)continue;
      let definition=profile.fields["014"];
      const savedOwner=raising.nativeHome?.cageAssignments?.[id];
      let placement=raisingGround.placement(savedOwner??definition);
      if(!placement) {
        profile=structuredClone(profile);profile.fields["014"]=35;profile.fields["1c0"]=0;profile.fields["1c4"]=0;
        definition=35;placement=raisingGround.placement(35);writeRaisingNativeProfile(id,profile);
      }
      actor.cageInstanceId=placement.instanceId;
      const origin=raisingGround.origin(placement.instanceId??definition),rng=initializationRng??{next:nextGameplayRandom};
      const position=[(profile.fields["1c0"]|0)*4096+origin[0]*4096,(profile.fields["1c4"]|0)*4096+origin[1]*4096,0];
      // Initialize the per-slot RNG fields before the original source-grid
      // spawn. Hatch keeps the same body; adults entering Home select a point.
      actor.poolSlot=raisingPoolSlots[id];
      initializeNativeRaisingActor(actor,profile,position,definition,rng,
        !restorePositions&&(actor.speciesIndex>=8||(profile.fields["1c0"]===0&&profile.fields["1c4"]===0))
          ? ()=>actor.speciesIndex>=8?nativeRaisingEntryPosition(raisingGround,placement.instanceId??definition,rng,actor.poolSlot)
            :nativeRaisingSpawnPosition(raisingGround,placement.instanceId??definition,rng):null,{deferActivity,
              onJoin:()=>notifyNativeRaisingResidentAdded(actor,raisingActors.values(),rng)});
      const aligned=alignRanchRaisingPosition(raisingGround,actor.positionQ12,placement.instanceId??definition);
      if(aligned!==actor.positionQ12){actor.positionQ12=aligned;actor.destinationQ12=[...aligned];}
    }
  }

  function advanceNativeRaising(frames,before) {
    synchronizeNativeRaisingActors();
    // Real time: each partner ages at its stage's pace and the night is a nap (time/realtimeClock.js).
    const nowMs=realtime?realNowMs():0,night=realtime&&isNightNap(before.clockMinutes);
    // Training and care move the awakening conditions; refresh the ranch signs about once a second of play.
    burstCheckFrames+=frames;if(burstCheckFrames>=60){burstCheckFrames=0;refreshAwakeningSigns();}
    const ids=currentInstanceIds();
    // RANCH_CROWD_20261206: the land cannot change inside one advance; reading it per partner per frame rebuilt
    // and deep-froze the whole cage edit frame each time (a third of the ranch's time with 22 partners).
    const landBonusG=tickLandBonusG??ranchLandBonusG();
    let priorMinutes=0,changed=false;
    for(let frame=1;frame<=frames;frame++) {
      advanceRaisingHand();
      const minutes=realtime?0:Math.floor((before.clockUnits+before.clockSubunits/1000+frame*NATIVE_CLOCK_CADENCE.elapsedUnitsPerFrame)/NATIVE_CLOCK_CADENCE.trainingDivisor);
      const age=realtime?{ageDelta:takeAgeUnits(realtimeAge,'food',REALTIME_FOOD_UNITS_PER_SECOND/60)}:stepNativeRaisingAgeClock(raisingAgeRemainder,minutes-priorMinutes);
      if(!realtime){priorMinutes=minutes;raisingAgeRemainder=age.remainder;}
      const signals=new Map();
      for(const food of raisingFoods) {
        const wasFresh=food.present&&food.freshness>0;
        const result=stepNativeRaisingFood(food,age.ageDelta);
        if(wasFresh&&food.freshness<=0)raisingDirtySignals.set(food.cageInstanceId??food.cageDefinitionIndex,{dirtyAdded:true});
        if(result.search||result.landed){const previous=signals.get(food.cageInstanceId??food.cageDefinitionIndex)??{};
          signals.set(food.cageInstanceId??food.cageDefinitionIndex,{search:previous.search||result.search,landed:previous.landed||result.landed});}
      }
      reconcileNativeFoodReservations(raisingActors.values(),raisingFoods);
      // RANCH_CROWD_20261206: each partner read every other partner's profile and cage mates every frame (a list
      // search per read: cubic in the partner count). This frame's reads come from one map; a partner's own entry
      // is dropped after its step so later partners see its new profile, exactly as the direct reads did.
      const frameProfiles=new Map(),profileOf=key=>{if(!frameProfiles.has(key))frameProfiles.set(key,raisingNativeProfile(key));return frameProfiles.get(key);};
      // One slot-ordered list of live references for activity, exploration and lane yielding.
      const frameActors=[...raisingActors].sort((a,b)=>a[1].poolSlot-b[1].poolSlot);
      const peers=frameActors.map(([,actor])=>actor),cageMates=new Map(),strollers=new Set();
      for(const entry of frameActors){if(entry[1].detached)continue;
        const home=entry[1].cageInstanceId??entry[1].cageDefinitionIndex;if(!cageMates.has(home))cageMates.set(home,[]);cageMates.get(home).push(entry);}
      for(const id of ids.sort((a,b)=>raisingPoolSlots[a]-raisingPoolSlots[b])) {
        const actor=nativeRaisingActor(id);
        if(!actor)continue;
        frameProfiles.delete(id);
        // A partner created this frame is not in the grouping yet: read its cage mates directly, as before.
        const grouped=cageMates.get(actor.cageInstanceId??actor.cageDefinitionIndex);
        const residents=grouped?.some(([key,other])=>key===id&&other===actor)?grouped
          :[...raisingActors].filter(([,other])=>!other.detached&&(other.cageInstanceId??other.cageDefinitionIndex)===(actor.cageInstanceId??actor.cageDefinitionIndex)).sort((a,b)=>a[1].poolSlot-b[1].poolSlot);
        let ageDelta=age.ageDelta;
        if(realtime){
          ageDelta=takeAgeUnits(realtimeAge,id,realtimeAgeRate(nativeHuntSpeciesByIndex(actor.speciesIndex).generation,{starterEgg:isStarterEgg(id,raisingNativeProfile(id))})/60);
          if(night&&!((realtimeWake.get(id)??0)>nowMs)){
            const napped=beginNativeRaisingNap(actor,raisingNativeProfile(id),{next:nextGameplayRandom});
            if(napped){writeRaisingNativeProfile(id,napped);changed=true;}
          }
        }
        const result=stepNativeRaisingActor(actor,raisingNativeProfile(id),{ageDelta,rng:{next:nextGameplayRandom},
          feeding:raisingGround?{ground:raisingGround,foods:raisingFoods,signals,actors:peers,ranchAvoidance:productLand}:null,
          // The playtest lifts the rank's evolution ceiling and cage capacity (Owner 2026-11-04).
          lifecycle:raisingGround?{rank:playtestPolicy?.enabled===true?9:Math.min(9,tamerRank()),minute:before.clockMinutes+minutes,season:before.season,
            training:realtime?REALTIME_TRAINING_POLICY:null,trainingBonus:royalTrainingBonus(actor),capacityBonusG:landBonusG,
            hungerScale:realtime?realtimeHungerScale:null, // 成熟期 and later get hungry twice as fast (Owner 2026-12-11)
            // ROADMAP_R2_20261118: evolution also asks for the partner's Sync Level; the playtest lifts it like the licence.
            // Read only when an evolution is really asked (a function, not a value: this context is built every step).
            syncLevel:playtestPolicy?.enabled===true?null:()=>syncLevelOf(id).level,
            // Open Blind-Box Evolution v1 (2026-11-21): active in live realtime ranch, off in native/tutorial baseline.
            openEvolution:realtime&&!tutorialBaseline?{enabled:true,registeredSpecies:()=>registeredSpeciesValue}:null,
            // Batch 1 (2026-12-27): live realtime ranch enables hunger-collapse rescue, cage 28 stabilization,
            // safe lifetime wait on capacity/rank blocks, and New-Player Protection (egg rebirth instead of vanish).
            productCollapsePolicy:realtime&&!tutorialBaseline?{
              safeLifetimeWait:true,
              newPlayerProtected:isFirstPartner(id)||isNewPlayerProtected({tamerRank:playtestPolicy?.enabled===true?9:tamerRank(),partnerCount:ids.length})
            }:null,
            overdrive:realtime?training=>{countFirstStep('train');shapePartnerTendencyFromCage(id,actor.cageDefinitionIndex);return overdriveTraining(id,training);}:null,
            cageEffects:realtime&&REALTIME_RECOVERY_CAGES.includes(actor.cageDefinitionIndex)?[]:undefined,
            // The breeder talent 精心照料: +4 % training growth a rank.
            growthBonusPercent:talent('growthPercent')+(realtime?ranchSupplyGrowthPercent(tamerSupplies,realNowMs(),talent('supplementPercent')):0), // + 成長粉 while it runs (藥膳 makes it stronger)
            onJoin:()=>notifyNativeRaisingResidentAdded(actor,[...raisingActors.values()].filter(a=>!a.detached),{next:nextGameplayRandom}),
            getResidents:()=>[...raisingActors].filter(([,a])=>!a.detached&&(a.cageInstanceId??a.cageDefinitionIndex)===(actor.cageInstanceId??actor.cageDefinitionIndex)).sort((a,b)=>a[1].poolSlot-b[1].poolSlot).map(([key])=>raisingNativeProfile(key)),
            roster:[actor.speciesIndex,...ids.filter(other=>other!==id).map(other=>profileOf(other).fields['000'])],
            residents:residents.map(([other])=>other===id?raisingNativeProfile(other):profileOf(other)),wasteCount:raisingWaste.filter(w=>w.present&&(w.cageInstanceId??w.cageDefinitionIndex)===(actor.cageInstanceId??actor.cageDefinitionIndex)).length,
            rottenFoodCount:raisingFoods.filter(f=>f.present&&(f.cageInstanceId??f.cageDefinitionIndex)===(actor.cageInstanceId??actor.cageDefinitionIndex)&&f.freshness<=0).length,
            ...raisingDirtySignals.get(actor.cageInstanceId??actor.cageDefinitionIndex),spawnWaste:(species,position)=>spawnRaisingWaste(actor.cageDefinitionIndex,species,position,actor.cageInstanceId)}:null});
        if(result.strollProgress)strollers.add(id);
        // A rebirth counts once its egg is written, as the player's own does (rebirthReservation): closing the game
        // during the show can neither count it twice nor cut the level early.
        let settled=result.profile;
        if(result.evolutionStarted&&actor.evolution.target>=0&&actor.evolution.target<8){
          rebirthReservation=Object.freeze({instanceId:id,cycles:settled.narrowFields['03c']});
          settled=structuredClone(settled);settled.narrowFields['03c']=raisingNativeProfile(id).narrowFields['03c'];
        }
        if(result.changed) {writeRaisingNativeProfile(id,settled);changed=true;}
        // Owner 2026-11-03: a partner fresh out of its egg stays up a while before any night nap.
        if(result.hatched)realtimeWake.set(id,realNowMs()+REALTIME_WAKE_SECONDS*1000);
      if(result.hatched)notifyMilestone({type:'hatch',inTutorial:false});
        // DIAMOND_ECONOMY_20261102: a royal cage feeds a hungry partner and speeds up its sleep (a deployed
        // feeding tower throws meat instead: stepAutoCare).
        if(autoFeedRaisingPartner(id,actor))changed=true;
        if(royalSleepStep(id,actor,ageDelta))changed=true;
        if(realtime&&realtimeRecoveryStep(id,actor,before.season))changed=true;
        if(result.landed){storeNativeRaisingPositions();savePort.markDirty();}
        if(result.evolutionStarted){publishNow=true;try{publishRaising();}finally{publishNow=false;}return;}
        frameProfiles.delete(id);
      }
      reconcileNativeFoodReservations(raisingActors.values(),raisingFoods);
      // A ride or a nudge moves a partner as walking does: the field reads its place every frame, so nothing is published for it.
      if(raisingGround)for(const actor of raisingActors.values())stepRanchConveyor(actor,raisingGround);
      if(raisingGround)separateNativeRaisingGroundActors(raisingActors.values(),raisingGround);
      if(stepAutoCare(1/60))changed=true;
      raisingDirtySignals.clear();
      if(++automationPatrolFrames>=60){automationPatrolFrames=0;if(sweepAllAutomatedCages())changed=true;}
      stepPartnerLife(before,strollers);
    }
    if(raisingGround)storeNativeRaisingHome();
    if(changed)publishRaising();
  }

  // ---- Real-time clock (OWNER_APPROVED_ADAPTATION 2026-11-02; time/realtimeClock.js) ----
  /** Move the world clock to the device's local time (whole real days, then the minute). Returns minutes moved. */
  function syncRealtimeClock(nowMs=realNowMs(),{rollForward=false}={}){
    if(!realtime||!session||tutorialBaseline||huntCommitActive)return 0;
    const active=requireSession(),before=active.getRaisingHomeSnapshot();
    // A device clock set back: the world clock waits for it to catch up.
    if(realtimeLastMs!==null&&nowMs<realtimeLastMs)return 0;
    const advance=realtimeClockAdvance({clockMinutes:before.clockMinutes,lastMs:realtimeLastMs??nowMs,nowMs,rollForward});
    realtimeLastMs=nowMs;
    // WEEKLY_SEASON_20261110 (Owner 2026-11-10): one real week per season, one month per championship year
    // (time/monthlyCalendar.js). The season and day follow the device date, also for a save from the old clock.
    const target=monthlyCalendarFor(nowMs),realign=Boolean(target)&&!monthlyCalendarMatches(before,target);
    if(advance<=0&&!realign)return 0;
    const minutes=Math.max(0,advance);
    active.advanceRaisingClock({units:minutes*400,divisor:400,clearElapsed:true,expectedClockRevision:before.clockRevision,
      ...(target?{calendar:{year:target.year,season:target.season,dayOfSeason:target.dayOfSeason}}:{})});
    const after=active.getRaisingHomeSnapshot();
    if(after.season!==before.season||after.dayOfSeason!==before.dayOfSeason)rebuildFreeBattleMenu();
    nativeMessages=ageNativeRaisingMessages(nativeMessages,minutes);
    const start=before.clockMinutes,end=start+minutes;
    // 07:00 opens the day's messages and entry check; each new hour every partner may check its evolution again.
    if(Math.floor((end-420)/1440)>Math.floor((start-420)/1440))nativeMessages=normalizeNativeRaisingMessages({...nativeMessages,entryChecked:false,morningPending:true});
    if(Math.floor(end/60)>Math.floor(start/60))for(const actor of raisingActors.values())actor.evolutionChecked=false;
    savePort.markDirty();
    return minutes;
  }
  /**
   * The ranch runs only on its own screen, so the time since its last frame (the game closed, in the background,
   * another screen, a hunt) is caught up here. `loaded`: the save was just restored, its partners are all standing.
   */
  function catchUpRanch(nowMs,{loaded=false}={}){
    const last=ranchFrameMs;ranchFrameMs=nowMs;
    if(last===null||tutorialBaseline)return;
    catchUpRaisingFood(nowMs-last);
    catchUpPartners(realtimeAwaySeconds(last,nowMs),nowMs,{loaded});
  }
  /**
   * FOOD_SPOILS_REALTIME_20261211 (Owner 2026-12-11 「A」): food left out spoils on real time, at most twelve hours at
   * a time.
   */
  function catchUpRaisingFood(awayMs){
    if(!raisingFoods.length)return;
    const amount=realtimeFoodAwayAmount(awayMs);if(!(amount>0))return;
    const units=takeAgeUnits(realtimeAge,'food',amount,Infinity);
    for(const food of spoilNativeRaisingFoods(raisingFoods,units))raisingDirtySignals.set(food.cageInstanceId??food.cageDefinitionIndex,{dirtyAdded:true});
    if(units>0)savePort.markDirty();
  }
  /**
   * RANCH_AWAY_TIME_20261218 (Owner 2026-12-18): growth, sleep, recovery and gentle hunger for the time the ranch did
   * not run (raising/realtimeAwayTime.js). After loading, a partner whose sleep is not over goes on with that sleep:
   * every opening used to start it again, so partners closed asleep at night were still asleep in the afternoon.
   */
  function catchUpPartners(seconds,nowMs,{loaded=false}={}){
    if(!(seconds>0)&&!loaded)return;
    // A partner that joined while the ranch was away gets its place first.
    if(!loaded)synchronizeNativeRaisingActors();
    const season=requireSession().getRaisingHomeSnapshot().season,rng={next:nextGameplayRandom};
    let changed=false;
    for(const id of partnerIds()){
      const profile=partnerProfile(id);if(!profile)continue;
      const actor=raisingActors.get(id)??null,index=profile.fields['000'];
      const rate=realtimeAgeRate(index<8?0:nativeHuntSpeciesByIndex(index).generation,{starterEgg:isStarterEgg(id,profile)});
      const free=nativeRaisingActorCanRest(actor)&&profile.fields['13c']===0&&!((realtimeWake.get(id)??0)>nowMs);
      const away=settleRealtimeAwayTime(profile,{seconds,nowMs,rate,units:takeAgeUnits(realtimeAge,id,rate*seconds,Infinity),
        cage:actor?.cageDefinitionIndex??profile.fields['014'],season,canSleep:free,poolSlot:actor?.poolSlot??0,rng});
      // After loading nothing is dirty yet: an unsaved catch-up is simply worked out again from the same save.
      if(away.profile!==profile){writeRaisingNativeProfile(id,away.profile,{markDirty:!loaded});changed=true;}
      if(free&&settleNativeRaisingActorRest(actor,away.asleep,raisingFoods,rng))changed=true;
    }
    if(changed&&!loaded)publishRaising();
  }
  /**
   * At night a touch, feeding or treatment wakes a partner for ten minutes. Handling a sleeping partner awake
   * (`disturb`: a tap, the hand, a carry) also disturbs it (OWNER_APPROVED_ADAPTATION 2026-11-02, night disturbance):
   * 育成妨礙 on the native care-mistake count and lost affection. Returns true when it disturbed a sleeper.
   */
  function wakeRealtimePartner(id,{disturb=false}={}){
    if(!realtime||!session||!isNightNap(requireSession().getRaisingHomeSnapshot().clockMinutes))return false;
    realtimeWake.set(id,realNowMs()+REALTIME_WAKE_SECONDS*1000);
    const actor=raisingActors.get(id),profile=raisingNativeProfile(id);
    if(!actor||!profile)return false;
    let woken=wakeNativeRaisingActor(actor,profile,raisingFoods,{next:nextGameplayRandom});
    if(!woken)return false;
    // The breeder talent 守夜: 15 % a rank that a handled sleeper is not disturbed (product roll, never the native RNG).
    // 安眠香 (SUPPLEMENTS_20261118): no night disturbance at all until the morning.
    const disturbed=disturb&&actor.speciesIndex>=8&&!ranchSupplyNightCalm(tamerSupplies,realNowMs())&&!(productRoll(0x60)<-talent('nightDisturbPercent')/100);
    if(disturbed){
      const next=structuredClone(woken),rule=REALTIME_DISTURBANCE;
      next.narrowFields['03d']=Math.min(rule.careMistakeMaximum,(next.narrowFields['03d']|0)+rule.careMistakes);
      next.fields['020']=Math.max(0,(next.fields['020']|0)-rule.affectionLoss);
      woken=normalizeNativeIndividualProfile(next);
    }
    writeRaisingNativeProfile(id,woken);
    if(disturbed)emitPartnerLife({kind:'disturbed',partnerId:id});
    publishRaising();
    return disturbed;
  }
  /** 「讓拍檔休息」: every idle partner lies down now (at night it sleeps until morning). */
  function restRaisingPartners(){
    let changed=false;
    for(const [id,actor] of raisingActors){
      realtimeWake.delete(id);
      const profile=raisingNativeProfile(id);if(!profile)continue;
      const napped=beginNativeRaisingNap(actor,profile,{next:nextGameplayRandom});
      if(napped){writeRaisingNativeProfile(id,napped);changed=true;}
    }
    if(changed){savePort.markDirty();publishRaising();}
    return Object.freeze({accepted:true,code:'REST'});
  }

  function advanceRaisingHand(){
    const hand=raisingHand;if(!hand)return;
    const actor=raisingActors.get(hand.id),profile=raisingNativeProfile(hand.id);
    if(!actor||!profile){raisingHand=null;return;}
    const write=p=>{if(p){writeRaisingNativeProfile(hand.id,p);savePort.markDirty();}};
    if(hand.mode===3){
      if(!hand.held){write(releaseNativeRaisingCarry(actor,profile));raisingHand=null;}
      else if(actor.state===6){actor.carryPointer={...hand.pointer};actor.carryCameraX=hand.pointer.cameraX??0;}
      else raisingHand=null;
      return;
    }
    if(hand.mode===4){
      const step=stepNativeRaisingStrokeInput({held:hand.held,elapsed:hand.elapsed,previous:hand.previous,pointer:hand.pointer,
        actorScreen:{x:actor.positionQ12[0]/4096,y:(actor.positionQ12[1]-actor.positionQ12[2])/4096}});
      hand.elapsed=step.counter;hand.previous={...hand.pointer};
      if(step.result===0){releaseNativeRaisingStroke(actor);raisingHand=null;}
      return;
    }
    const result=classifyNativeRaisingHand({held:hand.held,elapsed:hand.elapsed,origin:hand.origin,pointer:hand.pointer,
      admit:command=>nativeRaisingHandAdmission(actor,command),inside:hand.inside});
    hand.elapsed=(hand.elapsed+1)&65535;
    if(result===-1)return;
    if(result===3){const p=beginNativeRaisingCarry(actor,profile,hand.pointer,{ground:raisingGround,foods:raisingFoods,rng:{next:nextGameplayRandom}});
      if(p){actor.carryCameraX=hand.pointer.cameraX??0;write(p);hand.mode=3;return;}}
    if(result===4){const p=beginNativeRaisingStroke(actor,profile,{foods:raisingFoods,rng:{next:nextGameplayRandom}});
      if(p){write(p);hand.mode=4;hand.elapsed=0;hand.previous={...hand.pointer};return;}}
    if(result===2)write(touchNativeRaisingActor(actor,profile,{foods:raisingFoods,rng:{next:nextGameplayRandom}}));
    raisingHand=null;
  }

  function cancelRaisingHand(){
    if(!raisingHand)return;
    if(raisingHand.mode===1){raisingHand=null;return;}
    raisingHand.held=false;advanceRaisingHand();
  }

  function battleSchedule() {
    const snapshot = requireSession().getRaisingHomeSnapshot();
    if (!Number.isInteger(snapshot.season) || !Number.isInteger(snapshot.dayOfSeason)) return null;
    return Object.freeze({
      // Keep the current ordinary-list entry fixture. This is not the
      // untraced mapping of the four cube buttons to original modes.
      entryMode: 0,
      scheduleSlotA: snapshot.season,
      scheduleSlotB: snapshot.dayOfSeason,
      progressCounter: tamerRank(),
      // FOUNDER_ECONOMY_20261220: the list shows a won title as free to enter, with no second prize.
      ...(battleBadgesValue.length ? { wonTitles: Object.freeze([...battleBadgesValue]) } : {}),
      // WEEKLY_SEASON_20261110: on the real-time clock the open list is the weekly schedule's current slot
      // (time/weeklyTitleSchedule.js); battleRuntime.listMatches takes it instead of the native filter.
      ...(realtime ? { weeklyRecords: selectWeeklyEligibleMatches({ season: snapshot.season, dayOfSeason: snapshot.dayOfSeason,
        minute: snapshot.clockMinutes, progressCounter: tamerRank() }) } : {})
    });
  }

  function rebuildFreeBattleMenu(){
    const season=requireSession().getRaisingHomeSnapshot().season;
    if(!Number.isInteger(season)||season<0||season>3){freeBattleMenu=null;return;}
    freeBattleMenu=generateNativeFreeBattleMenu({season,nextChannel:nextGameplayRandom});
    savePort.markDirty();
  }

  /** The cup's own two letters: 1 = it has opened, 2 = it was won. Their text is ours (raisingMessages, 270 and 271). */
  const enqueueChampionshipLetter=notice=>enqueueNativeRaisingMessage(nativeMessages,notice,{textId:269+notice,minutes:-1});
  /** RIVAL_LOOK_20261224: a team on its way to another player's screen carries its UR, S and 5-star light. */
  const dressedParty=(individuals,host)=>individuals.map(entry=>Object.freeze({...entry,
    look:partnerLookOf(host.getPartnerAura(entry.instanceId),host.getPartnerStar(entry.instanceId))}));

  function enterPreparedLocalBattle({mode,attemptId,playerInstanceIds=[],passwords=null,linkKey=null,rngPreparation,stayInField=false}){
    requireSession();
    if(battleTransactionActive)return {ok:false,reason:'TRANSACTION_ACTIVE'};
    const inFieldWave=stayInField&&mode===2&&screens.current()===CHAMPIONSHIP_SCREENS.BATTLE_FIELD&&!battleEconomy.active;
    if(!inFieldWave&&screens.current()!==CHAMPIONSHIP_SCREENS.BATTLE_SELECT)return {ok:false,reason:'BATTLE_SELECT_NOT_ACTIVE'};
    const prepared=battleRngPreparations.get(rngPreparation);
    const passwordMode=mode===4,linkMode=mode===3,transientMode=passwordMode||linkMode;
    if(!prepared||prepared.localMode!==mode||prepared.session!==session||prepared.base!==JSON.stringify(gameplayRngSnapshot())
      ||(mode===2&&prepared.freeMenu!==freeBattleMenu)
      ||(transientMode
        ?(passwordMode?JSON.stringify(passwords)!==JSON.stringify(prepared.passwords):linkKey!==prepared.linkKey)
        :JSON.stringify(playerInstanceIds)!==JSON.stringify(prepared.individuals.map(p=>p.instanceId)))
      // A Sync-boosted copy is checked against the same boost of the saved individual.
      ||(!transientMode&&prepared.individuals.some(p=>JSON.stringify((prepared.freeMatch?.kind==='SPAR'?sparFreshHp:x=>x)(boostBattleProfile(raisingNativeProfile(p.instanceId),p.syncLevel??1,p.moodTier,p.supplyIds??[],p.syncStar??1,p.syncStarPoints??0)))!==JSON.stringify(p.nativeProfile))))
      return {ok:false,reason:'BATTLE_PREPARATION_STALE',message:'隊伍或遊戲進度已更新，請重新選擇。'};
    const result=applyBattleTransaction(beginBattleAttempt(battleEconomy,{attemptId,matchIndex:-1,mode,battleType:0,
      // ROOM_RNG_20261224: a room battle runs on the room's shared numbers. They used to replace the player's own for good.
      entryFee:0,payout:mode===2?prepared.freeMatch.payout:0,expectedRounds:1},requireShop().getBits()),[],linkMode?null:prepared.rng,[],
      // A practice-series bout pays only its fixed crystals: no sponsor stake rides it.
      mode===2&&prepared.freeMatch.kind!=='SPAR'&&prepared.freeMatch.kind!=='WAVE'?{begin:attemptId,kind:'FREE'}:null);
    if(!result.ok||result.duplicate)return result;
    battleRngPreparations.delete(rngPreparation);battlePartyIds=transientMode?null:[...playerInstanceIds];
    if(!inFieldWave)screens.enter(CHAMPIONSHIP_SCREENS.BATTLE_FIELD);
    publishScreens();return result;
  }

  function restoreCandidate(save) {
    assertPlayableProductSaveData(save);
    for(const entry of [save.creature,...(save.raising?.collection??[])]){
      const index=entry?.nativeProfile?.fields?.['000']??Number(entry?.speciesId?.replace(/^championship:creature:/,'').replace(/^species-/,''));
      if(getProductExtension(index))requirePlayableProductExtension(index);
    }
    if(interactiveTutorialInProgress(save.progression.nativeOpening)&&save.gameplayRng===null)
      throw new Error("INTERACTIVE_TUTORIAL_RNG_REQUIRED");
    const { document } = deserializeRaisingHomeSaveR2(save.raisingHome);
    const stored = restoreRaisingHomeSnapshotR2(document, { sessionId });
    // Owner 2026-12-27 + FULL_LINE_FUSION_20270102: a player who accidentally lost the first partner in an older
    // build gets it back healthy. If the player unlocked and intentionally fused/released it (firstPartnerRetired)
    // while other partners remain on the ranch, honor that choice and never resurrect it.
    const hasOtherPartners = (save.raising?.collection?.length ?? 0) > 0
      || stored.residents.some((entry) => entry.residentId !== save.creature?.creatureId);
    const intentionallyRetired = isFirstPartnerRetired(save.progression?.syncLevels) && hasOtherPartners;
    const returned = realtime && save.creature?.nativeProfile && !interactiveTutorialInProgress(save.progression.nativeOpening) && !intentionallyRetired
      ? stageRaisingResidentReturn(stored, save.creature.creatureId) : null;
    const snapshot = returned ?? stored;
    const firstPartner = returned ? { ...save.creature, nativeProfile: recoveredPartnerProfile(save.creature.nativeProfile) } : save.creature;
    for(const entry of snapshot.residents){const index=entry?.nativeProfile?.fields?.['000']??Number(entry?.speciesId?.replace(/^championship:creature:/,'').replace(/^species-/,''));if(getProductExtension(index))requirePlayableProductExtension(index);}
    const sources = {
      creature: snapshot.residents.some((entry) => entry.residentId === firstPartner.creatureId) ? firstPartner : null,
      residents: snapshot.residents,
      collection: save.raising?.collection ?? [],
      assignments: save.raising?.assignments ?? {},
      interactions: save.raising?.interactions ?? {}
    };
    // Validate raw identities before legacy normalization can discard a
    // duplicate collection entry, and before replacing an open session.
    listRaisingInstances(sources);
    const identity = normalizeRaisingInstanceIdentityState(save.instanceIdentity, sources);
    const production = normalizeRaisingProductionState(save.raising, {
      cageIds, creatureIds: snapshot.residents.map((resident) => resident.residentId)
    });
    const rng = save.gameplayRng === null ? null : restoreChannelRng(save.gameplayRng);
    const huntHistory = restoreNativeHuntPersistentSave(save.huntHistory);
    return { snapshot, identity, production, rng, huntHistory, creature: firstPartner, firstPartnerReturned: returned !== null };
  }

  // ---- Sync Level (OWNER_APPROVED_ADAPTATION 2026-11-09) -----------------
  // The level is read from the save and, once per rebirth, cut to 30 %. A
  // battle copy of the individual carries the boost; finishMatch takes it off.
  function syncState(){return syncLevels??(syncLevels=createSyncLevelState());}
  function syncProfileOf(instanceId){return instanceId===creature?.creatureId&&raising?.assignments?.[instanceId]?partnerStatProfile(instanceId,creature.nativeProfile??null):raisingNativeProfile(instanceId);}
  function syncLevelOf(instanceId){
    const rebirths=Math.max(0,((syncProfileOf(instanceId)?.narrowFields?.['03c']??0)<<24)>>24);
    const seen=normalizeSyncLevels(syncLevels).partners[instanceId]?.rebirths??0;
    if(rebirths>seen)syncLevels=reconcileSyncRebirth(syncLevels,instanceId,rebirths);
    return syncOf(syncLevels,instanceId);
  }
  /** Level a battle reads: capped by tamer rank in title matches and championships. */
  /** Mood in battle (Owner 2026-11-16): only where Sync applies; capped matches read normal..good. */
  function battleMoodTier(instanceId,sync){
    if(!sync||!partnerLife)return 'normal';
    const tier=partnerReading(instanceId)?.moodTier??'normal';
    return sync.capped?cappedMoodTier(tier):tier;
  }
  /** The battle copy: Sync first, then mood, both taken back by the result restore. */
  function boostBattleProfile(profile,syncLevel,moodTier,supplyIds=[],syncStar=1,syncStarPoints=0){
    // Pre-battle supplements (SUPPLEMENTS_20261118 S2) add their curve steps last; the result restore puts the curve words back.
    // TRAINING_BATTLE_STEP_20261213: a stat trained to its bound stands one step higher first; it is the partner's own, so
    // a capped match reads it too. The result restore puts the saved curve words back like the others.
    return supplyBattleProfile(moodBattleProfile(boostSyncNativeProfile(trainingBattleProfile(profile),syncLevel,syncStar,syncStarPoints),moodTier??'normal'),supplyIds);
  }
  /** The commander line as one battle counts it: all of it in open battles, the first 6 + 3 x rank points in title matches and tournaments. */
  function commanderTalentsFor(sync){return sync?.capped?commanderCappedTalents(talentState(),tamerRank()):talentState();}
  function syncBattleLevel(instanceId,sync){
    if(!sync)return 1;
    const lv=syncLevelOf(instanceId).level;
    return sync.capped?Math.min(lv,syncCapForRank(tamerRank())):lv;
  }
  // ---- Supplements (SUPPLEMENTS_20261118): bought with Bits, kept in the bag, never a gachapon prize ----
  function suppliesState(){return tamerSupplies??(tamerSupplies=createTamerSupplies());}
  /** One save for a supplement change, with the wallet when Bits were spent; nothing changes when it fails. */
  function commitSupplies(state,shopCandidate=null){
    const status=savePort.save({...liveSaveRequest(revision+1),tamerSupplies:state,
      shop:(shopCandidate??shop)?(shopCandidate??shop).toSave():null});
    if(status.phase!=='SAVED'){savePort.discardPendingWrite();return false;}
    tamerSupplies=state;revision+=1;
    if(shopCandidate){
      shop=createShopRuntime({snapshot:shopCandidate.toSave(),huntInventory,allowRepeatedCages:playtestPolicy?.enabled===true,
        allItemsVisible:playtestPolicy?.shopOpen===true,progression:progressionContext()});
      applyMappedHuntInventoryFromShop(shop,huntInventory);bindShopRuntime();
    }
    return true;
  }
  /** 補給帶 and 長效: how many supplements a partner carries and how many settled battles a new one lasts. */
  function supplyCarry(){return {slots:SUPPLY_BATTLE_SLOTS+talent('supplySlots'),battles:1+talent('supplementBattles')};}
  /** 熟客: the day and the share the day's first supplement costs less. */
  function supplyDeal(){return {day:journeyLocalDay(),discountPercent:talent('firstSupplyDiscountPercent')};}
  /** The next 07:00 on the player's clock: when 安眠香 stops. */
  function nextMorningMs(nowMs){
    const morning=new Date(nowMs);morning.setHours(7,0,0,0);
    if(morning.getTime()<=nowMs)morning.setDate(morning.getDate()+1);
    return morning.getTime();
  }
  // ---- Tamer level and talents (TAMER_TALENTS_20261117) ----
  function talentState(){return tamerTalents??(tamerTalents=createTamerTalentState());}
  /**
   * FIRST_HINTS_20261212: what is true on the ranch right now, keyed by hint id. A sick or hurt partner (native
   * fields 138 and 134, the ones 藥品 and 傷藥 treat), droppings on the ground, food with a quarter of its four
   * hours left, the night nap with a hatched partner at home, and a talent point to spend once talents are open.
   */
  function firstCollapsedRanchInfo(){
    for(const [id,actor] of raisingActors){
      if(actor.speciesIndex<8||actor.detached)continue;
      const info=collapseReadingOf(id,actor,raisingNativeProfile(id));
      if(info)return info;
    }
    return null;
  }
  function firstHintRanchFacts(){
    const hatched=[...raisingActors].filter(([,actor])=>actor.speciesIndex>=8&&!actor.detached);
    const has=field=>hatched.some(([id])=>(raisingNativeProfile(id)?.fields?.[field]??0)!==0);
    return {COLLAPSED:has('13c'),ILLNESS:has('138'),INJURY:has('134'),WASTE:raisingWaste.some(waste=>waste.present),
      FOOD_OLD:realtime&&raisingFoods.some(food=>food.present&&food.freshness>0&&food.freshness<=FIRST_HINT_FOOD_FRESHNESS),
      NIGHT:realtime&&hatched.length>0&&isNightNap(requireSession().getRaisingHomeSnapshot().clockMinutes),
      TALENT_POINT:!firstStepLock(firstSteps,'TALENTS')&&talentPointsNow()>talentSpent(talentState())};
  }
  /** The same for a hunt: a 肉餌 in the lure slot, a 睡眠射擊 in the shot slot (each only while some is owned). */
  function firstHintHuntFacts(){
    const carried=(huntLoadout?.getSelectedEquipment?.()??[]).filter(row=>row.itemId!==null&&row.quantity>0).map(row=>getHuntCatalogItem(row.itemId));
    return {HUNT_BAIT:carried.some(item=>item?.nativeSubcategory==='MEAT'),
      HUNT_SLEEP_SHOT:carried.some(item=>item?.nativeSubcategory==='SHOT'&&(item.nativeItemIndex===4||item.nativeItemIndex===5))};
  }
  /** Points to spend: worked out, never stored. The friends playtest opens the whole tree. */
  function talentPointsNow(){
    return playtestPolicy?.enabled===true?TALENT_TREE_POINTS
      :tamerTalentPoints({level:talentState().level,rank:tamerRank(),registered:registeredSpeciesValue.length,overdrive:talentState().overdriveLevel??0});
  }
  /** A talent's summed effect, 0 with nothing learned. Password, link and online battles never read it. */
  function talent(key,state=tamerTalents){return state?talentValue(state,key):0;}
  /** What a battle of `kind` reads: title matches and championships count only the first 6 + 3 x rank commander points. */
  function battleTalents(kind){
    return kind==='TITLE'||kind==='CHAMPIONSHIP'?commanderCappedTalents(talentState(),tamerRank()):talentState();
  }
  /** Tamer EXP on a candidate state; the caller saves it with whatever earned it. */
  function withTamerExp(state,amount){
    if(!(amount>0))return {state,gain:null};
    return grantTamerExp(state??createTamerTalentState(),amount);
  }
  /** Tamer EXP outside a save of its own (a journey star, a tower first clear, a care action): the next save carries it. */
  function payTamerExp(amount,{daily=null}={}){
    if(tutorialBaseline)return;
    const day=daily?tamerDailyExp(talentState(),journeyLocalDay(),daily):{state:talentState(),amount:0};
    const paid=withTamerExp(day.state,amount+day.amount);
    if(!paid.gain)return;
    // (the rank as it stood counts as shown if no screen has read it yet, so this EXP's own rise is never lost)
    if(rankShown===null)rankShown=tamerRank();
    tamerTalents=paid.state;lastTamerGain=paid.gain;savePort.markDirty();
    // RANK_UP_CEREMONY_20261216: this EXP changes no screen, so a rank it raises is announced to the observers here.
    // They only ask for the ceremony later (a timer); none may change the app from inside this call.
    if(tamerRank()>rankShown)for(const listener of [...rankListeners]){try{listener();}catch(error){console.warn('Rank observer failed',error);}}
  }
  /** Pay one settled battle's Sync EXP to the partners that fought it. */
  function grantBattleSync(instanceIds,{kind,won,attemptId=null,cardPercent=0,waveBonusPercent=0}){
    const gains=[];
    // One settled owned-party battle also pays the tamer (never password, link or online battles); the day's first pays 100 more.
    if(instanceIds.length){
      const day=tamerDailyExp(talentState(),journeyLocalDay(),'BATTLE');
      const paid=withTamerExp(day.state,tamerBattleExp(kind,won)+day.amount);tamerTalents=paid.state;lastTamerGain=paid.gain;
    }
    // + the skill card 同步增幅 thrown in a won match (ROADMAP_R4_20261118) + multi-wave streak bonus
    const syncBonus=talent('syncExpPercent',battleTalents(kind))+(won?Math.max(0,cardPercent|0):0);
    const waveStreakBonus=Math.max(0,waveBonusPercent|0);
    for(const instanceId of instanceIds){
      const base=syncBattleExp(syncLevelOf(instanceId).level,{kind,won});
      // The commander talent 同步訓練: +5 % Sync EXP a rank; 同步飲 carried into this battle: +50 %.
      const amount=base>0?Math.round(base*(100+syncBonus+waveStreakBonus+supplySyncExpPercent(armedSupplies(tamerSupplies,instanceId),talent('supplementPercent')))/100):0;
      if(amount<=0)continue;
      const granted=grantSyncExp(syncState(),instanceId,amount);
      syncLevels=granted.state;gains.push(granted.gain);
      // R2: a level gained may be the one its evolution waited for; the ranch asks again at its next idle step.
      {const waiting=raisingActors.get(instanceId);if(waiting)waiting.evolutionChecked=false;}
    }
    // What these partners carried has one settled battle less (長效 gives it more than one) and is used up at none.
    if(tamerSupplies)tamerSupplies=settleArmedSupplies(tamerSupplies,instanceIds);
    lastSyncGains=gains.length?Object.freeze({attemptId,kind,won,gains:Object.freeze(gains)}):null;
    return lastSyncGains;
  }
  const SYNC_KIND_BY_MODE=Object.freeze({0:'CHAMPIONSHIP',1:'TITLE',2:'FREE',5:'PRACTICE'});

  // ---- Journey: tower and patrol (OWNER_APPROVED_ADAPTATION 2026-11-10) ----
  function journeyState(){return journey??(journey=createJourneyState());}
  // PL-005: every daily/weekly allowance and the patrol pod read the day and time
  // through the save's high-water mark, so setting the device clock back neither
  // starts a new day nor moves the pod's count back. It is saved with the journey.
  function journeyClock(){
    const ms=Date.now(),d=new Date(ms),state=journeyState();
    const day=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const clock=nextJourneyClock(state.clock,ms,day);
    if(clock&&clock!==state.clock)journey={...state,clock};
    return clock??{day,ms};
  }
  function journeyNow(){return journeyClock().ms;}
  function journeyLocalDay(){return journeyClock().day;}
  /** Add crystal points; returns what was added, so a receipt shows the talents' share too. */
  function addSyncCrystals(amount,{bonusPercent=0}={}){
    if(!(amount>0))return 0;
    // The trader talent 結晶: +10 % crystals a rank on everything paid through here (tower, zones, patrol);
    // 巡邏 and 塔 add their own share on the patrol pod and on a tower floor's first clear.
    amount=Math.round(amount*(100+talent('crystalPercent')+bonusPercent)/100);
    const state=normalizeSyncLevels(syncState());syncLevels={...state,crystals:Math.min(1e9,state.crystals+amount)};
    return amount;
  }
  // ---- 超頻協議 (JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B) ----
  // The run in flight that was overclocked. Memory only: the stake is spent when it starts, so a reload loses both.
  let pendingOverclock=null;
  function workshopContext(){
    const state=talentState();
    // 行商 (SUPPLEMENTS_ONE_KIND_20261213): the trader keystone puts two more supplements in a 補給包.
    return {level:state.level,crystals:normalizeSyncLevels(syncState()).crystals,workshop:state.workshop??null,day:journeyLocalDay(),
      frontier:overclockFrontier(),packBonus:hasKeystone(state,'trader.peddler')?KEYSTONE_RULES.peddlerPackBonus:0};
  }
  /** ENDGAME_BALANCE_20261208: the front line the protocol pays on (the next tower floor, the furthest zone reached). */
  function overclockFrontier(){
    const journey=journeyState();
    const zone=CAMPAIGN_ZONES.reduce((far,z)=>stageOpen(journey.campaign,z.zone,1)?Math.max(far,z.zone):far,1);
    return {towerNext:towerNextFloor(journey),zone};
  }
  function overclockPercentFor(mode){return pendingOverclock?.mode===mode?OVERCLOCK_RULES.enemyPercent:0;}
  /** Spend the stake and count the day's run in one save; the next run of `mode` is overclocked. */
  function beginOverclock(mode,target=null){
    if(!session||tutorialBaseline)return Object.freeze({ok:false,reason:'OVERCLOCK_LOCKED'});
    const started=startOverclock(workshopContext(),mode,target);
    if(!started.ok)return Object.freeze({ok:false,reason:started.reason});
    const sync=normalizeSyncLevels(syncState()),candidateSync={...sync,crystals:sync.crystals-started.spent};
    const candidateTalents={...talentState(),workshop:started.workshop};
    const status=savePort.save({...liveSaveRequest(revision+1),syncLevels:candidateSync,tamerTalents:candidateTalents});
    if(status.phase!=='SAVED'){savePort.discardPendingWrite();return Object.freeze({ok:false,reason:'SAVE_FAILED'});}
    syncLevels=candidateSync;tamerTalents=candidateTalents;revision+=1;
    pendingOverclock=Object.freeze({mode});
    return Object.freeze({ok:true,mode,spent:started.spent,crystals:candidateSync.crystals});
  }
  /** The overclocked run's end: a win pays the stake back twice and the run's own crystals and Bits again. */
  function settleOverclock(mode,won,{crystals=0,bits=0}={}){
    if(pendingOverclock?.mode!==mode)return null;
    pendingOverclock=null;
    if(!won)return Object.freeze({won:false,crystals:0,bits:0});
    const pay=overclockWinPay({crystals,bits}),state=normalizeSyncLevels(syncState());
    syncLevels={...state,crystals:Math.min(1e9,state.crystals+pay.crystals)};
    return Object.freeze({won:true,...pay});
  }
  // PL-006 (pre-launch audit 2026-12-08): Journey payouts are written at once instead of
  // waiting for the page to hide, which a closed mobile tab may never send.
  /** The four strengths of one gatekeeper for the map: open, beaten, why not yet, what the first win pays. */
  function bossTierRows(campaign,zone){
    const done=storyFinished(),best=bossTierBest(campaign,zone),all=gatekeepersDown(campaign);
    return CAMPAIGN_TIERS.map((tier,rank)=>({tier,open:bossTierOpen(campaign,zone,tier,done),
      beaten:rank===0?starsOf(campaign,zone,CAMPAIGN_STAGES)>0:best>=rank,
      waits:rank===0||bossTierOpen(campaign,zone,tier,done)?null:!done||!all?'STORY':CAMPAIGN_TIERS[rank-1],
      prize:rank===0?null:{...bossTierPrize(zone,tier),title:rank===1?`boss-${zone}-6`:null,frame:rank===2?`boss-${zone}-6`:null,glow:rank===3}}));
  }
  const storyFinished=()=>gachaState().claimed.includes(MAIN_LINE_LAST_REWARD);
  /** A harder gatekeeper's end: its prize the first time, a sweep's worth of crystals after that. Never a star. */
  function settleBossTier(pending,won){
    const campaign=journeyState().campaign,before=bossTierHoldings(campaign.tiers);
    const recorded=won?recordBossTier(campaign,pending.zone,pending.tier,{storyDone:storyFinished(),localDay:journeyLocalDay()})
      :{campaign,first:false,prize:null};
    journey={...journeyState(),campaign:recorded.campaign};
    const crystals=addSyncCrystals(recorded.prize?.crystals??0);
    let tickets=0,diamonds=0;
    if(recorded.prize?.tickets){
      const grant=grantGachaTickets(gachaState(),recorded.prize.tickets);
      if(commitGacha({state:grant.state}))tickets=grant.granted;
    }
    if(recorded.prize?.diamonds){
      const paid=payDiamondRewards([Object.freeze({key:`dia:boss:${pending.zone}:${pending.tier}`,kind:'ZONE',value:pending.zone,amount:recorded.prize.diamonds})]);
      if(paid.ok)diamonds=paid.granted;
    }
    const after=bossTierHoldings(recorded.campaign.tiers),fresh=kind=>Object.freeze(after[kind].filter(key=>!before[kind].includes(key)));
    flushJourneySave();publishRaising();
    const stars=starsOf(recorded.campaign,pending.zone,pending.stage);
    return Object.freeze({zone:pending.zone,stage:pending.stage,tier:pending.tier,won,stars:won?Math.max(1,stars):0,best:stars,firstClear:false,
      firstTier:recorded.first,crystals,tickets,diamonds,chest:false,overclock:null,titles:fresh('titles'),frames:fresh('frames'),glows:fresh('glows')});
  }
  /** Apply a Journey change and save it in one write; a failed write puts the journey and crystals back. */
  function commitJourneyChange(apply){
    requireSession();
    const before={journey,syncLevels},result=apply();
    if(!result?.ok)return result;
    const status=savePort.save(liveSaveRequest(revision+1));
    if(status.phase!=='SAVED'){savePort.discardPendingWrite();journey=before.journey;syncLevels=before.syncLevels;return {ok:false,reason:'SAVE_FAILED'};}
    revision+=1;
    return result;
  }
  /** Write a settled Journey result now; when the write fails it stays dirty, so the save retries. */
  function flushJourneySave(){
    const status=savePort.save(liveSaveRequest(revision+1));
    if(status.phase==='SAVED'){revision+=1;return true;}
    savePort.discardPendingWrite();savePort.markDirty();return false;
  }
  /** A finished tower floor: the climb, and on a first clear its crystals, tickets and guardian diamonds. */
  function settleTowerFloor(attemptId,won){
    const tower=pendingTower;
    if(!tower||tower.attemptId!==attemptId)return null;
    pendingTower=null;
    if(!won){const overclock=settleOverclock('TOWER',false);if(overclock)savePort.markDirty();
      lastTowerResult=Object.freeze({attemptId,floor:tower.floor,won:false,rewards:null,next:tower.floor,team:tower.team,overclock});return lastTowerResult;}
    const cleared=clearTowerFloor(journeyState(),tower.floor,tower.team);
    journey=cleared.state;
    const rewards=cleared.rewards;
    let tickets=0,diamonds=0,paidCrystals=0;
    if(rewards){
      payTamerExp(TAMER_EXP.TOWER_FIRST_CLEAR); // a floor's first clear
      paidCrystals=addSyncCrystals(rewards.crystals,{bonusPercent:talent('towerRewardPercent')}); // 塔: +10 % a rank
      let gacha=gachaState();
      if(rewards.tickets){const grant=grantGachaTickets(gacha,rewards.tickets);gacha=grant.state;tickets=grant.granted;}
      const paid=rewards.diamonds?payDiamondRewards([Object.freeze({key:`dia:tower:${rewards.floor}`,kind:'TOWER',value:rewards.floor,amount:rewards.diamonds})],{state:gacha}):null;
      if(paid?.ok&&paid.granted)diamonds=paid.granted;
      else if(tickets&&!commitGacha({state:gacha}))tickets=0;
    }
    const overclock=settleOverclock('TOWER',true,{crystals:paidCrystals}); // 超頻協議: the stake twice, the floor's crystals again
    savePort.markDirty();
    lastTowerResult=Object.freeze({attemptId,floor:tower.floor,won:true,team:tower.team,overclock,
      rewards:rewards?Object.freeze({...rewards,crystals:paidCrystals,tickets,diamonds}):null,next:tower.floor<TOWER_FLOORS?tower.floor+1:null});
    return lastTowerResult;
  }

  /**
   * TACTIC_PRACTICE_LOOP P2 (2026-11-16): a practice bout starts at full HP while TP carries over
   * exactly as the original writes it after each battle, so a plan's TP spend is felt in the next bout.
   * Only the battle copy is refreshed; the saved partner keeps whatever HP the bout leaves it.
   */
  function sparFreshHp(profile){
    const next=structuredClone(profile);next.fields['050']=next.fields['058'];return next;
  }
  /** A finished practice-series bout: its fixed crystals, win or loss, whatever the plan; winning the last bout adds the clear bonus. */
  // ---- WAVE_RUN_20261118: story and challenge waves ----
  function waveRunFrame(){
    if(!waveRun)return lastWaveFinish?Object.freeze({run:null,finished:lastWaveFinish}):null;
    const foes=waveFoes(waveRun);
    return Object.freeze({run:waveRun,foes,next:waveRun.status==='REST'?foes:null,picked:waveLoot(waveRun,'PICKED'),settled:waveLoot(waveRun,'SETTLED'),
      ground:waveLoot(waveRun,'GROUND'),rules:WAVE_RUN_RULES,magnet:talent('dropMagnet')>0,finished:lastWaveFinish,
      // who fights on, with the HP the last wave left them
      team:waveRun.party.map(id=>{const f=raisingNativeProfile(id)?.fields??{},max=Number(f['058'])||0,hp=Number(f['050'])||0;
        return Object.freeze({instanceId:id,name:partnerName(id),ratio:max>0?hp/max:0,down:hp<=0});})});
  }
  function saveWaveRun(next,extra={}){
    const status=savePort.save({...liveSaveRequest(revision+1),waveRun:next&&!WAVE_RUN_FINAL.includes(next.status)?next:null,...extra});
    if(status.phase!=='SAVED'){savePort.discardPendingWrite();return false;}
    waveRun=next;revision+=1;return true;
  }
  /**
   * Credit picked drops through a speculative shop (the wallet cap and each item's cap hold); returns the shop to
   * commit and the drop ids that fit. What does not fit stays picked and unpaid, never silently lost.
   */
  function waveLootCandidate(run){
    const candidate=createShopRuntime({snapshot:requireShop().toSave(),allowRepeatedCages:playtestPolicy?.enabled===true,
      allItemsVisible:playtestPolicy?.shopOpen===true,progression:progressionContext()});
    const paid=[];let bits=0;const items={};
    for(const drop of run.drops){
      if(drop.state!=='PICKED')continue;
      if(drop.kind==='BITS'){if(candidate.getBits()+drop.amount>BITS_WALLET_CAP)continue;candidate.creditBits(drop.amount);bits+=drop.amount;}
      else{const record=getShopRecord(drop.record);if(candidate.toSave().quantities[drop.record]+drop.amount>record.maxOwned)continue;
        candidate.receiveNativeGift(drop.record,drop.amount);items[drop.record]=(items[drop.record]??0)+drop.amount;}
      paid.push(drop.id);
    }
    return {candidate,paid,bits,items};
  }
  function commitWaveShop(candidate){
    shop=createShopRuntime({snapshot:candidate.toSave(),huntInventory,allowRepeatedCages:playtestPolicy?.enabled===true,
      allItemsVisible:playtestPolicy?.shopOpen===true,progression:progressionContext()});
    applyMappedHuntInventoryFromShop(shop,huntInventory);bindShopRuntime();
    const frame=shop.getFrame();for(const listener of [...shopListeners])try{listener(frame);}catch{/* observers never break the shop */}
  }
  /** A finished wave battle: once per attempt. Returns true when the attempt was a wave (the field stays). */
  function settleWaveBout(attemptId,won){
    const wave=pendingWave;
    if(!wave||wave.attemptId!==attemptId||!waveRun)return false;
    pendingWave=null;
    const {run,changed}=recordWaveResult(waveRun,{attemptId,won,presets:wave.presets});
    if(!changed)return true;
    if(run.status==='DEFEATED'){endWaveRun(run,'DEFEATED');return true;}
    // The checkpoint between waves (its drops on the ground). If this save fails the run reloads before the same wave:
    // the drops were never credited, so fighting it again pays nothing twice.
    if(!saveWaveRun(run)){waveRun=run;savePort.markDirty();}
    return true;
  }
  /** End a run: pay what it may still pay (the picked drops), the run's EXP once, and forget it. */
  function endWaveRun(run,reason){
    const {run:finished,pay,refused}=finishWaveRun(run,reason);
    if(refused)return Object.freeze({ok:false,reason:refused});
    const {candidate,paid,bits,items}=waveLootCandidate({...finished,drops:finished.drops.filter(drop=>pay.ids.includes(drop.id))});
    const settled=markWaveDropsSettled(finished,paid);
    // The partners that fought earn one battle's Sync EXP for the whole run, and the tamer once (never each wave).
    const before={syncLevels,lastSyncGains,tamerTalents,lastTamerGain,tamerSupplies};
    const wavesWon=settled.attempts.length-(reason==='DEFEATED'?1:0);
    const syncBonusPercent=waveSyncBonusPercent(wavesWon);
    if(wavesWon>0&&reason!=='FAILED')grantBattleSync(settled.party.filter(id=>syncProfileOf(id)),{kind:'FREE',won:reason!=='DEFEATED'&&reason!=='ABANDONED',waveBonusPercent:syncBonusPercent});
    const unpaid=pay.ids.filter(id=>!paid.includes(id));
    lastWaveFinish=Object.freeze({runId:settled.runId,mode:settled.mode,encounterId:settled.encounterId,reason,status:settled.status,waves:wavesWon,
      bits,syncBonusPercent,items:Object.freeze({...items}),unpaid:Object.freeze(unpaid),
      earned:waveLoot(settled,'SETTLED')});
    if(!saveWaveRun(settled,{shop:candidate.toSave()})){
      ({syncLevels,lastSyncGains,tamerTalents,lastTamerGain,tamerSupplies}=before);lastWaveFinish=null;
      return Object.freeze({ok:false,reason:'SAVE_FAILED'});
    }
    commitWaveShop(candidate);waveRun=null;publishRaising();
    return Object.freeze({ok:true,finished:lastWaveFinish});
  }

  /**
   * WORLD_SURVIVAL_20261130: one finished world map trip, paid once. `payout` is worldMap/worldExtraction.js
   * worldTripPayout(summary): Bits and items the trip banked, and the supplements of the player's own it used.
   * Everything goes through its own owner (wallet and item caps, the supplement bag, Sync and tamer EXP) and is
   * written with the mode's record in one save; when that save fails, nothing has changed.
   */
  function settleWorldSurvival_({instanceId=null,payout=null,visited=[],danger=0,tripId=null}={}){
    const settled=settleWorldSurvival(worldSurvival,payout,{tripId,visited,danger});
    if(settled.duplicate)return Object.freeze({ok:true,duplicate:true,record:settled.state});
    // 超頻協議: getting out at danger 4 or more pays the stake back twice and the banked Bits again; an earlier exit,
    // a knock-out or walking away pays nothing (ENDGAME_BALANCE_20261208).
    const beforeOverclock={syncLevels,pendingOverclock};
    const overclock=settleOverclock('WORLD',overclockWorldWon(payout?.extracted,danger),{bits:settled.bits});
    const candidate=createShopRuntime({snapshot:requireShop().toSave(),allowRepeatedCages:playtestPolicy?.enabled===true,
      allItemsVisible:playtestPolicy?.shopOpen===true,progression:progressionContext()});
    const bits=Math.max(0,Math.min(settled.bits+(overclock?.bits??0),BITS_WALLET_CAP-candidate.getBits()));
    if(bits>0)candidate.creditBits(bits);
    const items={};
    for(const [record,count] of Object.entries(settled.shop)){
      const index=Number(record),room=Math.max(0,getShopRecord(index).maxOwned-candidate.toSave().quantities[index]),got=Math.min(count,room);
      if(got>0){candidate.receiveNativeGift(index,got);items[index]=got;}
    }
    const before={syncLevels,lastSyncGains,tamerTalents,lastTamerGain,tamerSupplies};
    let supplies=suppliesState(),vigor=0;
    const owed=settled.supplies[WORLD_SURVIVAL_SUPPLY.id]??0;
    if(owed>0){const added=addSupply(supplies,WORLD_SURVIVAL_SUPPLY.id,owed);supplies=added.state;vigor=added.added;}
    for(let n=owed;n<0;n++){const spent=spendSupply(supplies,WORLD_SURVIVAL_SUPPLY.id);if(!spent)break;supplies=spent;vigor--;}
    tamerSupplies=supplies;
    // The partner that went earns one battle's Sync EXP for the whole trip, kept whether or not the tamer got out.
    const fought=(payout?.battle?.kills??0)>0&&instanceId&&syncProfileOf(instanceId);
    const gains=fought?grantBattleSync([instanceId],{kind:'ARENA',won:payout.extracted===true}):[];
    const status=savePort.save({...liveSaveRequest(revision+1),worldSurvival:settled.state,shop:candidate.toSave()});
    if(status.phase!=='SAVED'){
      savePort.discardPendingWrite();({syncLevels,lastSyncGains,tamerTalents,lastTamerGain,tamerSupplies}=before);
      ({syncLevels,pendingOverclock}=beforeOverclock);
      return Object.freeze({ok:false,reason:'SAVE_FAILED'});
    }
    worldSurvival=settled.state;revision+=1;commitWaveShop(candidate);publishRaising();
    return Object.freeze({ok:true,duplicate:false,record:settled.state,overclock,
      paid:Object.freeze({bits,unpaidBits:Math.max(0,settled.bits+(overclock?.bits??0)-bits),items:Object.freeze(items),vigor,kit:Object.freeze({...settled.kit}),gains})});
  }

  function settleSparBout(attemptId,won){
    const spar=pendingSpar;
    if(!spar||spar.attemptId!==attemptId)return null;
    pendingSpar=null;
    addSyncCrystals(tacticPracticeBoutCrystals({bout:spar.bout,won}));savePort.markDirty();
    lastSparResult=Object.freeze({attemptId,bout:spar.bout,tactic:spar.tactic,instanceId:spar.instanceId,won,recorded:false});
    return lastSparResult;
  }

  // Free Battle and Practice read the plan (they run the original personality
  // wiring); the individuals carry it to buildOwnedBattleCreature.
  function withBattleTactics(party) {
    if (!party?.ok) return party;
    return {...party,individuals:party.individuals.map(individual=>({...individual,tactic:effectiveBattleTactic(individual.instanceId)}))};
  }


  // ---- Cyber Gachapon (OWNER_APPROVED_ADAPTATION 2026-10-29) --------------
  // Every pull, synthesis or item use is one durable save before it is shown,
  // the same rule as a playtest cage purchase: no prize exists until it is saved.
  function gachaState(){return cyberGacha??(cyberGacha=grantGachaWelcome(null).state);}
  function gachaProfile(instanceId){return instanceId===creature?.creatureId?partnerStatProfile(instanceId,creature.nativeProfile??null):raisingNativeProfile(instanceId);}
  function gachaShopCandidate(){
    return createShopRuntime({snapshot:requireShop().toSave(),allowRepeatedCages:playtestPolicy?.enabled===true,
      allItemsVisible:playtestPolicy?.shopOpen===true,progression:progressionContext()});
  }
  function commitGacha({state,friends=friendsPlaytest,shopCandidate=null,updatedSync=null}){
    const status=savePort.save({...liveSaveRequest(revision+1),cyberGacha:state,friendsPlaytest:friends,
      ...(updatedSync ? {syncLevels:updatedSync} : {}),
      shop:(shopCandidate??shop)?(shopCandidate??shop).toSave():null});
    if(status.phase!=='SAVED'){savePort.discardPendingWrite();return false;}
    if(updatedSync) syncLevels=updatedSync;
    cyberGacha=state;friendsPlaytest=friends;revision+=1;
    if(shopCandidate){
      shop=createShopRuntime({snapshot:shopCandidate.toSave(),huntInventory,allowRepeatedCages:playtestPolicy?.enabled===true,
        allItemsVisible:playtestPolicy?.shopOpen===true,progression:progressionContext()});
      applyMappedHuntInventoryFromShop(shop,huntInventory);bindShopRuntime();
    }
    return true;
  }
  function gachaPrizeView(prize){
    const entry=prize.kind==='CHIP'?getGachaChip(prize.id):prize.kind==='METAL'?getGachaMetal(prize.id)
      :prize.kind==='BITS'?getGachaBitsBag(prize.id):prize.kind==='TICKETS'?(getGachaTicketPrize(prize.id)??GACHA_TICKET_PRIZE)
      :prize.kind==='AUTOMATION'?getAutomationItem(prize.id):prize.kind==='SCROLL'?getSkillScroll(prize.id)
      :getGachaSupplyPack(prize.id)??getGachaGoods(prize.id);
    return Object.freeze({...prize,name:entry?.name??prize.id,art:entry?.art??null,
      shopRecordIndex:prize.shopRecordIndex??entry?.shopRecordIndex??null,family:entry?.family??null,
      // CRATE_ITEM_20261222: a box of mixed tools names the one that came out, at the tier the player keeps it on.
      ...(getGachaSupplyPack(prize.id)?.shopRecordIndices?{itemRecord:shop.stockRecordOf(prize.shopRecordIndex)}:{})});
  }
  function gachaReceipt(result){
    lastGachaResult=Object.freeze({...result,serial:++gachaSerial});publishScreens();return lastGachaResult;
  }
  // The reservation is live only while its partner is still evolving; any path
  // that ends or discards the evolution (session reset, title, release) frees it.
  function liveCatalystReservation(){
    if(catalystReservation&&!raisingActors.get(catalystReservation.instanceId)?.evolution)catalystReservation=null;
    return catalystReservation;
  }
  function liveRebirthReservation(){
    if(rebirthReservation&&!raisingActors.get(rebirthReservation.instanceId)?.evolution)rebirthReservation=null;
    return rebirthReservation;
  }
  /** The profile the evolution builds its next form from: a held rebirth adds its cycle count. */
  function evolutionSourceProfile(instanceId){
    const profile=raisingNativeProfile(instanceId),held=liveRebirthReservation();
    if(!profile||held?.instanceId!==instanceId)return profile;
    const next=structuredClone(profile);next.narrowFields['03c']=held.cycles;return next;
  }
  /** Metals the player can still use: owned minus the one a running catalyst holds. */
  function availableMetal(state,itemId){
    return Math.max(0,(state.metals[itemId]??0)-(liveCatalystReservation()?.itemId===itemId?1:0));
  }
  // Called where the evolved form is written: the spend joins the same save.
  function settleCatalystReservation(instanceId){
    const held=catalystReservation;
    if(!held||held.instanceId!==instanceId)return;
    catalystReservation=null;
    const spent=spendGachaItem(gachaState(),held.itemId,{instanceId,bloodline:held.bloodline});
    if(spent.ok){cyberGacha=spent.state;savePort.markDirty();}
    else console.warn('CHAMPIONSHIP_CATALYST_SPEND_FAILED',held.itemId,spent.reason);
  }
  function gachaRefusal(reason){return gachaReceipt({ok:false,reason});}

  // ---- Ranch automation and diamonds (OWNER_APPROVED_ADAPTATION 2026-11-02, DIAMOND_ECONOMY_20261102) ----
  // Cores and royal cages live in the gachapon state; the cage instances stay in cageEdit. Since 2026-11-03
  // (Owner) a royal cage is its own module and map (cageCatalog.js definitions 36, 37) and still carries its
  // edition by instance id, which runs its built-in feeding, cleaning and bonuses.
  const ROYAL_ITEMS=AUTOMATION_ITEMS.filter(item=>item.edition);
  const royalModuleOf=item=>getGachaCageDefinitionByEdition(item.edition)?.moduleId??null;
  function royalCageCopies(){
    const copies=new Map();if(!cyberGacha)return copies;
    for(const item of ROYAL_ITEMS){const n=royalTotal(cyberGacha,item.edition),moduleId=royalModuleOf(item);
      if(n>0&&moduleId)copies.set(moduleId,n);}
    return copies;
  }
  /** Royal editions of the facility draft: the committed ones until the draft places or removes one. */
  function royalDraft(){return draftRoyalEditions??{...(cyberGacha?.editions??{})};}
  function royalTrayView(frame){
    const draft=royalDraft(),live=new Set((frame.placements??[]).map(p=>p.instanceId).filter(Boolean));
    return ROYAL_ITEMS.map(item=>{
      const moduleId=royalModuleOf(item),total=royalTotal(gachaState(),item.edition);
      const placed=Object.entries(draft).filter(([id,edition])=>edition===item.edition&&live.has(id)).length;
      return Object.freeze({id:item.id,edition:item.edition,name:item.name,rarity:item.rarity,art:item.art,moduleId,total,
        available:Math.max(0,total-placed),selected:pendingRoyalEdition===item.edition&&frame.selectedModuleId===moduleId});
    }).filter(entry=>entry.total>0);
  }
  /** What each placed cage runs by itself, by instance id (the draft's royal cages included). */
  function cageAutomationView(frame){
    const state={...gachaState(),editions:royalDraft()},out={};
    for(const p of frame.placements??[]){
      if(!p.instanceId)continue;
      const auto=cageAutomation(state,p.instanceId);
      if(auto.clean||auto.feed)out[p.instanceId]=Object.freeze({edition:auto.edition,royal:auto.royal,clean:auto.clean,feed:auto.feed,mounted:auto.mounted,
        cleanSeconds:coreClock(auto.cleanSeconds),feedSeconds:coreClock(auto.feedSeconds)});
    }
    return Object.freeze(out);
  }
  function landView(frame){
    const grid=frame.productGrid;if(!grid)return null;
    const capacity=Math.min(grid.cellCap,frame.landCapacity??grid.landCapacity),next=grid.landRows?.[0]??null;
    return Object.freeze({capacity,cap:grid.cellCap,used:grid.usedCells,tier:landExpansionTier(capacity),tiers:LAND_EXPANSION.prices.length,price:landExpansionPrice(capacity)??0,
      step:next?.cells??0,nextRow:next?.row??null,max:!next,diamonds:friendsPlaytest?.diamonds??0,
      available:productLand&&Boolean(friendsPlaytest),ranchBonusG:landExpansionTier(capacity)*LAND_EXPANSION.ranchGPerTier});
  }
  function pushAutomationEvent(event){
    automationEvents=[...automationEvents,Object.freeze({...event,serial:++automationSerial})].slice(-12);
  }
  function cageAutomationOf(actor){return actor?.cageInstanceId&&cyberGacha?cageAutomation(cyberGacha,actor.cageInstanceId):null;}
  /** An automated cage clears a dropping at once and pays the cleaning bonus into the bits wallet. */
  function autoCleanWaste(cageInstanceId,positionQ12){
    const credited=shop?Math.max(0,Math.min(AUTOMATION_RULES.cleanBits,BITS_WALLET_CAP-shop.getBits())):0;
    if(credited>0)shop.creditBits(credited,{evidence:'OWNER_APPROVED_ADAPTATION'});
    pushAutomationEvent({kind:'CLEAN',cageInstanceId,bits:credited,positionQ12:positionQ12?[...positionQ12]:null});
    savePort.markDirty();
  }
  /** The placed cage instance whose ground holds this native position, or null. */
  function cageInstanceAt(positionQ12){
    const nav=raisingGround?.navigation;if(!nav?.ownerAt||!positionQ12)return null;
    const owner=nav.ownerAt([positionQ12[0]>>12,positionQ12[1]>>12]);if(!owner)return null;
    return raisingGround.placements?.find(p=>p.ownerIndex===owner.ownerIndex)?.instanceId??null;
  }
  /** Droppings already lying in a royal cage are cleared too -- by owner or by where they lie. */
  function sweepAutomatedCage(instanceId){
    let swept=0;
    for(const waste of raisingWaste)if(waste.present&&(waste.cageInstanceId===instanceId||cageInstanceAt(waste.positionQ12)===instanceId)){
      waste.present=false;swept++;autoCleanWaste(instanceId,waste.positionQ12);}
    if(swept){raisingWaste=raisingWaste.filter(w=>w.present);raisingDirtySignals.set(instanceId,{dirtyRemoved:true});storeNativeRaisingHome();}
    return swept;
  }
  /** Every royal cage on the ground swept at once (a deployed robot sweeps its own cluster). */
  function sweepAllAutomatedCages(){
    if(!raisingGround||!cyberGacha)return 0;
    let swept=0;
    for(const p of raisingGround.placements??[])if(p.instanceId&&cageAutomation(cyberGacha,p.instanceId).royal)swept+=sweepAutomatedCage(p.instanceId);
    return swept;
  }
  /** Whether a partner shows the hungry bubble (native status 3, growth flag 418) or is down to the native hungry satiety. */
  function partnerWantsMeat(id,actor){
    if(actor.detached||actor.evolution||actor.state===4||actor.speciesIndex<8)return false;
    const profile=raisingNativeProfile(id);if(!profile)return false;
    const species=nativeHuntSpeciesByIndex(profile.fields['000']);
    if(!species||species.generation===0)return false;
    return Boolean(actor.growthFields?.['418'])||(profile.fields['008']|0)<=AUTOMATION_RULES.hungrySatiety;
  }
  /** A hungry partner in a royal cage is fed to full at once: +2.4 affection. */
  function autoFeedRaisingPartner(id,actor){
    const auto=cageAutomationOf(actor);
    if(!auto?.royal||!partnerWantsMeat(id,actor))return false;
    return feedPartnerToFull(id,actor,{meat:0});
  }
  /** Feed one partner to full (auto-feed rules): satiety, the hunger counters and the hungry bubble reset, +2.4 affection. */
  function feedPartnerToFull(id,actor,{meat}){
    const profile=raisingNativeProfile(id);if(!profile)return false;
    const species=nativeHuntSpeciesByIndex(profile.fields['000']);if(!species)return false;
    const gain=autoFeedAffection(gachaState().bondCarry?.[id]??0),next=structuredClone(profile);
    next.fields['008']=species.field1c;next.fields['174']=0;next.fields['170']=0;next.fields['184']=0;
    next.fields['020']=Math.min(100,(next.fields['020']|0)+gain.points)>>>0;
    if(actor.growthFields)actor.growthFields['418']=0;
    writeRaisingNativeProfile(id,normalizeNativeIndividualProfile(next));
    cyberGacha=setGachaBondCarry(gachaState(),id,gain.carry,currentInstanceIds());
    pushAutomationEvent({kind:'FEED',cageInstanceId:actor.cageInstanceId,instanceId:id,affection:gain.points,meat,
      positionQ12:actor.positionQ12?[...actor.positionQ12]:null});
    savePort.markDirty();return true;
  }

  // ---- 3D auto-care machines (OWNER_APPROVED_ADAPTATION 2026-11-03, AUTO_CARE_3D_20261103) ----
  // Each deployed core runs a machine for its hour: a cleaning robot that strolls its cage's connected
  // cluster and sweeps droppings, or a feeding tower that throws the player's own meat (one 餵食 each) at
  // partners showing the hungry bubble. The run clock counts real play time; a tower without meat waits.
  function resetAutoCare(){
    for(const bot of autoCare.cleaners.values())releaseRider(bot);
    autoCare={ground:null,cleaners:new Map(),feeders:new Map(),retiring:[],runCarry:0,saveCarry:0,wasteKeys:new WeakMap(),wasteSerial:0};
  }
  function wasteKey(waste){let key=autoCare.wasteKeys.get(waste);if(!key){key='w'+(++autoCare.wasteSerial);autoCare.wasteKeys.set(waste,key);}return key;}
  function placementCellsOf(p){return (productPlacementCells(p)??[]).map(slot=>productGridCell(slot));}
  /** Machines follow the save's runs: a new run brings its machine out, an ended one folds away. */
  function syncAutoCareMachines(){
    if(autoCare.ground!==raisingGround){
      for(const bot of autoCare.cleaners.values())releaseRider(bot);
      autoCare.cleaners.clear();autoCare.feeders.clear();autoCare.retiring=[];autoCare.ground=raisingGround;
    }
    const ground=raisingGround,want=new Set();
    if(ground&&ground.layoutVersion===PRODUCT_RANCH_GRID&&cyberGacha&&!tutorialBaseline)for(const p of ground.placements??[]){
      if(!p.instanceId)continue;
      const auto=cageAutomation(cyberGacha,p.instanceId);
      if(auto.royal||!(auto.cleanSeconds>0||auto.feedSeconds>0))continue;
      if(auto.feedSeconds>0){const key='feed:'+p.instanceId;want.add(key);
        if(!autoCare.feeders.has(key)){const home=machineHome(ground,p.ownerIndex,placementCellsOf(p));
          if(home)autoCare.feeders.set(key,createFeederTower({id:key,instanceId:p.instanceId,home,ground}));}}
      if(auto.cleanSeconds>0){const key='clean:'+p.instanceId;want.add(key);
        if(!autoCare.cleaners.has(key)){const home=machineHome(ground,p.ownerIndex,placementCellsOf(p),{along:30});
          if(home)autoCare.cleaners.set(key,createCleanerBot({id:key,instanceId:p.instanceId,home,ground}));}}
    }
    for(const map of [autoCare.cleaners,autoCare.feeders])for(const [key,machine] of map)if(!want.has(key)){
      if(machine.kind==='CLEANER')releaseRider(machine);
      map.delete(key);autoCare.retiring.push({machine,t:0});
      pushAutomationEvent({kind:'EXPIRE',machine:machine.kind,cageInstanceId:machine.instanceId,positionQ12:[machine.x*4096,machine.y*4096,0]});
    }
  }
  /** A partner riding a robot hops back down where the robot is. */
  function releaseRider(bot){
    const id=bot?.rider?.id;if(!id)return;bot.rider=null;
    const actor=raisingActors.get(id);if(actor?.positionQ12){actor.positionQ12[2]=0;actor.autoCareRide=false;}
  }
  /** One sixtieth of a second for every machine. Returns true when the ranch changed. */
  function stepAutoCare(dt){
    if(!raisingGround||!cyberGacha)return false;
    syncAutoCareMachines();
    autoCare.retiring=autoCare.retiring.filter(entry=>(entry.t+=dt)<AUTO_CARE_RULES.retireSeconds);
    if(!autoCare.cleaners.size&&!autoCare.feeders.size)return false;
    let changed=false;
    const actors=[...raisingActors].filter(([,a])=>!a.detached&&a.positionQ12&&a.speciesIndex>=8);
    // Cleaners: droppings on the ground, nearest first; each robot claims the one it goes for.
    if(autoCare.cleaners.size){
      const waste=raisingWaste.filter(w=>w.present).map(w=>({key:wasteKey(w),x:w.positionQ12[0]/4096,y:w.positionQ12[1]/4096,waste:w}));
      const claimed=new Set(),partners=actors.map(([id,a])=>({id,x:a.positionQ12[0]/4096,y:a.positionQ12[1]/4096,
        generation:nativeHuntSpeciesByIndex(a.speciesIndex)?.generation??9,busy:a.state===4||a.state===6||Boolean(a.evolution)||a.autoCareRide===true||raisingHand?.id===id||ranchCagePropUseOf(a)!==null}));
      // Reserve existing jobs first, even if an idle machine is earlier in the frame.
      for(const bot of autoCare.cleaners.values())if(bot.component>=0&&bot.target&&(bot.mode==='SEEK'||bot.mode==='SWEEP'))claimed.add(bot.target.key);
      for(const bot of autoCare.cleaners.values()){
        for(const event of stepCleanerBot(bot,dt,{ground:raisingGround,waste,claimed})){
          if(event.kind==='LOCK')pushAutomationEvent({kind:'LOCK',cageInstanceId:bot.instanceId,positionQ12:[bot.x*4096,bot.y*4096,0]});
          else if(event.kind==='SWEPT'){const hit=waste.find(w=>w.key===event.key);if(!hit||!hit.waste.present)continue;
            hit.waste.present=false;const owner=hit.waste.cageInstanceId??hit.waste.cageDefinitionIndex;
            raisingWaste=raisingWaste.filter(w=>w.present);raisingDirtySignals.set(owner,{dirtyRemoved:true});
            autoCleanWaste(bot.instanceId,hit.waste.positionQ12);storeNativeRaisingHome();changed=true;}
        }
        for(const event of cleanerCuriosity(bot,partners)){
          pushAutomationEvent({kind:event.kind,cageInstanceId:bot.instanceId,instanceId:event.partnerId,positionQ12:[bot.x*4096,bot.y*4096,0]});
          if(event.kind==='RIDE'){const a=raisingActors.get(event.partnerId);if(a)a.autoCareRide=true;}
        }
        const off=stepCleanerRider(bot,dt);
        if(off){const a=raisingActors.get(off);if(a?.positionQ12){a.positionQ12[2]=0;a.autoCareRide=false;}}
        // A rider sits on the robot's lid and goes where it goes.
        const rider=bot.rider?raisingActors.get(bot.rider.id):null;
        // A rider hops off before the robot leaves its own cage (it never rides into a neighbour's).
        const home=rider?raisingGround.cageAt(bot.x,bot.y):null;
        if(rider?.positionQ12&&!rider.detached&&!rider.evolution&&rider.state!==6&&rider.state!==4
          &&(home?.instanceId??null)===(rider.cageInstanceId??null)){
          rider.positionQ12[0]=Math.round(bot.x*4096);rider.positionQ12[1]=Math.round(bot.y*4096)+1;
          rider.positionQ12[2]=AUTO_CARE_RULES.rideLift*4096;
        }else if(bot.rider)releaseRider(bot);
      }
    }
    // Feeders: partners showing the hungry bubble; one piece of meat per throw, taken when it lands.
    if(autoCare.feeders.size){
      const hungry=actors.filter(([id,a])=>a.autoCareRide!==true&&partnerWantsMeat(id,a)).map(([id,a])=>({id,x:a.positionQ12[0]/4096,y:a.positionQ12[1]/4096}));
      const meat=shop?shop.toSave().quantities[0]??0:0,claimed=new Set();
      for(const tower of autoCare.feeders.values()){
        for(const event of stepFeederTower(tower,dt,{ground:raisingGround,hungry,meat,claimed})){
          if(event.kind==='THROW')pushAutomationEvent({kind:'THROW',cageInstanceId:tower.instanceId,instanceId:event.targetId,positionQ12:[tower.x*4096,tower.y*4096,0]});
          if(event.kind!=='LAND')continue;
          const actor=raisingActors.get(event.targetId);
          if(!actor||!partnerWantsMeat(event.targetId,actor))continue;
          const spent=shop?.consumeRaisingFood(false);
          if(!spent?.ok)continue;
          if(feedPartnerToFull(event.targetId,actor,{meat:AUTOMATION_RULES.feedMeat}))changed=true;
        }
      }
    }
    // The run clock: whole seconds of play, a tower out of meat holding its own. The breeder talent 自動化 makes a
    // core last 10 % longer a rank: the clock runs that much slower, so nothing more than a core's hour is ever stored.
    autoCare.runCarry+=dt*100/(100+talent('coreTimePercent'));
    if(autoCare.runCarry>=1){
      const seconds=Math.floor(autoCare.runCarry);autoCare.runCarry-=seconds;
      const paused={};for(const tower of autoCare.feeders.values())if(tower.noMeat)paused[tower.instanceId]=['AUTO_FEED'];
      const ticked=tickAutomationRuns(cyberGacha,seconds,{paused});
      cyberGacha=ticked.state;
      autoCare.saveCarry+=seconds;
      if(ticked.expired.length||autoCare.saveCarry>=15){autoCare.saveCarry=0;savePort.markDirty();}
      if(ticked.expired.length){syncAutoCareMachines();changed=true;}
    }
    return changed;
  }
  /** The machines for the ranch field, in native px (the field turns them into 3D props and tags). */
  function autoCareFrame(){
    if(!raisingGround||!cyberGacha||autoCare.ground!==raisingGround)return Object.freeze({cleaners:Object.freeze([]),feeders:Object.freeze([])});
    const seconds=(machine)=>{const auto=cageAutomation(cyberGacha,machine.instanceId);return coreClock(machine.kind==='CLEANER'?auto.cleanSeconds:auto.feedSeconds);};
    const cleaner=(bot,retire=null)=>Object.freeze({key:bot.id,instanceId:bot.instanceId,x:bot.x,y:bot.y,heading:bot.heading,mode:bot.mode,
      brush:bot.brush,alert:bot.alert,sweep:bot.sweep,rider:bot.rider?.id??null,retire,seconds:retire===null?seconds(bot):0});
    const feeder=(tower,retire=null)=>Object.freeze({key:tower.id,instanceId:tower.instanceId,x:tower.x,y:tower.y,yaw:tower.yaw,phase:tower.phase,
      t:tower.t,from:tower.from,to:tower.to,targetId:tower.targetId,noMeat:tower.noMeat,retire,seconds:retire===null?seconds(tower):0});
    const leaving=autoCare.retiring.map(entry=>({machine:entry.machine,retire:entry.t/AUTO_CARE_RULES.retireSeconds}));
    return Object.freeze({
      cleaners:Object.freeze([...[...autoCare.cleaners.values()].map(bot=>cleaner(bot)),
        ...leaving.filter(e=>e.machine.kind==='CLEANER').map(e=>cleaner(e.machine,e.retire))]),
      feeders:Object.freeze([...[...autoCare.feeders.values()].map(tower=>feeder(tower)),
        ...leaving.filter(e=>e.machine.kind==='FEEDER').map(e=>feeder(e.machine,e.retire))])
    });
  }
  /** Sleep in a royal cage recovers 30% faster (the native sleep counter 17c advances 1.3x). */
  function royalSleepStep(id,actor,units){
    const auto=cageAutomationOf(actor);if(!auto?.royal||actor.state!==4||!(units>0))return false;
    const bonus=royalSleepBonus(units,actor.royalSleepCarry??0,auto.sleepPercent);actor.royalSleepCarry=bonus.carry;
    if(!bonus.units)return false;
    const profile=raisingNativeProfile(id);if(!profile)return false;
    const next=structuredClone(profile);next.fields['17c']=((next.fields['17c']|0)+bonus.units)>>>0;
    writeRaisingNativeProfile(id,normalizeNativeIndividualProfile(next));return true;
  }
  /** Real time: a recovery cage's condition commands tick once a real second (time/realtimeClock.js). */
  function realtimeRecoveryStep(id,actor,season){
    if(actor.detached||actor.speciesIndex<8||!REALTIME_RECOVERY_CAGES.includes(actor.cageDefinitionIndex))return false;
    const ticks=takeAgeUnits(realtimeAge,`${id}:recovery`,REALTIME_RECOVERY_TICKS_PER_SECOND/60);
    if(!ticks)return false;
    const profile=raisingNativeProfile(id);if(!profile)return false;
    const effects=nativeCageConditionEffects(actor.cageDefinitionIndex,season),satietyMaximum=nativeHuntSpeciesByIndex(actor.speciesIndex).field1c;
    let next=profile;
    for(let i=0;i<ticks;i++){
      actor.recoveryTicks=((actor.recoveryTicks??0)+1)%240;
      for(const e of effects)if(actor.recoveryTicks%e.interval===0){
        next=applyNativeRaisingCondition(next,{...realtimeRecoveryEffect(e,next.fields['058'],actor.cageDefinitionIndex),satietyMaximum});
        // Owner 2026-12-16: the infirmary cages and the hot spring restore TP with each HP step, never above the maximum.
        const tp=realtimeRecoveryTp(e,next.fields['05c'],actor.cageDefinitionIndex);
        if(tp>0&&(next.fields['054']>>>0)<(next.fields['05c']>>>0)){
          next=structuredClone(next);next.fields['054']=Math.min(next.fields['05c']>>>0,(next.fields['054']>>>0)+tp);
        }
      }
    }
    if(['050','054','01c','020'].every(k=>next.fields[k]===profile.fields[k]))return false;
    writeRaisingNativeProfile(id,next);return true;
  }
  const royalTrainingBonus=actor=>cageAutomationOf(actor)?.royal
    ?Object.freeze({kind:AUTOMATION_RULES.trainingKind,points:AUTOMATION_RULES.royalTrainingPoints}):null;
  /**
   * Ranch tags (Owner 2026-11-03: no banner over the cage): one small countdown per running machine, over the
   * machine itself, with what a battery would do. Native Q12; `lift` is how high above the ground it floats (px).
   */
  function autoCareTags(){
    const frame=autoCareFrame(),state=gachaState(),tags=[];
    const owned=id=>state.automation?.[id]??0;
    for(const [list,kind] of [[frame.feeders,'FEED'],[frame.cleaners,'CLEAN']])for(const m of list){
      if(m.retire!==null)continue;
      const module=kind==='FEED'?'AUTO_FEED':'AUTO_CLEAN',coreId=kind==='FEED'?'auto:feed-core':'auto:clean-core';
      tags.push(Object.freeze({id:m.key,kind,instanceId:m.instanceId,seconds:m.seconds,noMeat:kind==='FEED'&&m.noMeat,alert:kind==='CLEAN'&&m.alert>0,
        coreId,owned:owned(coreId),extendable:m.seconds+coreClock(AUTOMATION_RULES.runSeconds)<=coreClock(AUTOMATION_RULES.runCapSeconds),module,
        positionQ12:Object.freeze([Math.round(m.x*4096),Math.round(m.y*4096),0]),lift:kind==='FEED'?30:12}));
    }
    return Object.freeze(tags);
  }
  /** Tamer rank and encyclopedia diamonds reached and not yet claimed (the player claims them in the gachapon). */
  function pendingDiamondMilestones(){
    if(!friendsPlaytest||!session)return Object.freeze([]);
    const claimed=gachaState().claimed;
    // A chapter cleared before diamonds existed pays them here once.
    const story=claimed.filter(key=>key.startsWith('story:')).map(key=>key.slice(6))
      .map(id=>Object.freeze({key:diamondRewardKey.story(id),kind:'STORY',value:id,amount:DIAMOND_REWARDS.storyChapter}))
      .filter(entry=>entry.key.length<=60&&!claimed.includes(entry.key));
    return Object.freeze([...story,...dueDiamondMilestones({claimed,rank:tamerRank(),registeredCount:registeredSpeciesValue.length})]);
  }
  /** Real seconds a core clock of `seconds` lasts: the talent 自動化 stretches it (every clock shown goes through here). */
  function coreClock(seconds){return Math.round((seconds??0)*(100+talent('coreTimePercent'))/100);}
  /** Every confirmed cage that can take a core, with what it runs (for the bag's mount list). */
  function automationCageList(state){
    return Object.freeze((cageEdit?.toSave().placements??[]).filter(p=>p.instanceId).map(p=>{
      const auto=cageAutomation(state,p.instanceId);
      return Object.freeze({instanceId:p.instanceId,moduleId:p.moduleId,
        definitionIndex:getCageDefinitionByModuleId(p.moduleId)?.cageDefinitionIndex??null,
        royal:auto.royal,edition:auto.edition,mounted:auto.mounted,clean:auto.clean,feed:auto.feed,
        cleanSeconds:coreClock(auto.cleanSeconds),feedSeconds:coreClock(auto.feedSeconds)});
    }));
  }
  /** Pay `due` rewards (and record their keys) in one durable save; nothing is paid unless it is saved. */
  function payDiamondRewards(due,{state=gachaState()}={}){
    const fresh=due.filter(entry=>!state.claimed.includes(entry.key));
    if(!friendsPlaytest||!fresh.length)return Object.freeze({ok:true,granted:0,rewards:Object.freeze([])});
    const recorded=recordGachaClaims(state,fresh.map(entry=>entry.key));
    const credit=creditTestDiamonds(friendsPlaytest,fresh.reduce((sum,entry)=>sum+entry.amount,0));
    if(!commitGacha({state:recorded.state,friends:credit.state}))return Object.freeze({ok:false,reason:'SAVE_FAILED'});
    lastDiamondRewards=Object.freeze(fresh.map(entry=>Object.freeze({...entry,serial:++automationSerial})));
    return Object.freeze({ok:true,granted:credit.granted,diamonds:friendsPlaytest.diamonds,rewards:lastDiamondRewards});
  }
  const founderClaims=()=>gachaState().claimed;
  /** The titles held: badges, beaten gatekeepers and the founder box. */
  const titleHoldings=(badges=battleBadgesValue)=>({badges,tiers:journeyState().campaign.tiers,founder:founderFreeClaimed(cyberGacha?.claimed)});
  /** The free founder box: a title and the card frame (FOUNDER_TITLE_20261224). */
  function founderPackView(){
    const claimed=founderFreeClaimed(founderClaims()),unlocked=founderPackUnlocked({medals:battleBadgesValue});
    return Object.freeze({key:FOUNDER_PACK.key,art:FOUNDER_PACK_ART,title:FOUNDER_PACK.title,items:Object.freeze([]),
      frame:FOUNDER_PACK.frame,frameArt:FOUNDER_FRAME_ART,sale:null,unlock:FOUNDER_PACK.unlock,unlocked,claimed,available:unlocked&&!claimed});
  }
  /** The founder box sold for money, beside the free one: null (no card) where payments are closed. */
  function founderPaidView(){
    if(!founderSale)return null;
    const claimed=founderPaidHeld(founderClaims());
    return Object.freeze({key:FOUNDER_PAID_PACK.key,art:FOUNDER_PACK_ART,title:null,
      items:Object.freeze(FOUNDER_PAID_PACK.items.map(([id,quantity])=>Object.freeze({id,quantity,name:getAutomationItem(id).name,art:getAutomationItem(id).art}))),
      frame:FOUNDER_PAID_PACK.frame,frameArt:FOUNDER_FRAME_ART,sale:founderSale,unlocked:true,claimed,available:!claimed});
  }
  /**
   * The full-land pack (Owner 2026-12-21, NT$599): sold only where payments are open. It shows the land now and
   * what it becomes; a ranch already at 100 cells, or one that bought it, cannot buy it.
   */
  function landPackView(){
    if(!founderSale)return null;
    const land=cageEdit?landView(cageEdit.getFrame(...cageEditArgs())):null;
    const owned=gachaState().claimed.includes(LAND_FULL_PACK.key),full=Boolean(land?.max);
    const steps=land?Math.max(0,land.tiers-land.tier):0;
    return Object.freeze({key:LAND_FULL_PACK.key,art:LAND_PACK_ART,sale:founderSale,priceTwd:LAND_FULL_PACK.priceTwd,before:land?.capacity??null,after:land?.cap??null,
      ranchG:steps*LAND_EXPANSION.ranchGPerTier,owned,full,available:Boolean(land&&friendsPlaytest)&&!owned&&!full});
  }
  /**
   * Opens every land row still closed, at no diamond cost, in the same save as the ledger key. Land that is already
   * full (filled with diamonds on another device before the order arrived) uses nothing up: support refunds it.
   */
  function deliverLandPack(){
    const bundle=claimGachaBundle(gachaState(),{key:LAND_FULL_PACK.key});
    if(!bundle.ok)return Object.freeze({ok:true,delivered:false,product:LAND_FULL_PACK.product});
    if(!cageEdit||!friendsPlaytest)return gachaRefusal('RANCH_NOT_READY');
    const editor=requireCageEdit(),frame=editor.getFrame(...cageEditArgs()),land=landView(frame);
    if(!land)return gachaRefusal('RANCH_NOT_READY');
    const rows=(frame.productGrid?.landRows??[]).map(entry=>entry.row);
    if(!rows.length)return gachaRefusal('LAND_ALREADY_FULL');
    const granted=grantTestRanchRows(friendsPlaytest,rows);
    if(!granted.ok)return gachaRefusal(granted.reason);
    const candidate=createCageEditRuntime({snapshot:editor.toSave(),publicTestGrid:true,initialTamerRank:tamerRank()});
    for(const row of granted.added)candidate.applyTestRowPurchase(row,...cageEditArgs(),0);
    storeNativeRaisingPositions();storeNativeRaisingHome();
    const status=savePort.save({...liveSaveRequest(revision+1),cyberGacha:bundle.state,friendsPlaytest:granted.state,cageEdit:candidate.toSave()});
    if(status.phase!=='SAVED'){savePort.discardPendingWrite();return gachaRefusal('SAVE_FAILED');}
    cyberGacha=bundle.state;friendsPlaytest=granted.state;
    for(const row of granted.added)editor.applyTestRowPurchase(row,...cageEditArgs(),0);
    revision+=1;
    const after=landView(editor.getFrame(...cageEditArgs()))?.capacity??land.capacity;
    // The gold hex wave plays the next time the land board opens (hexWorldEditor reads landExpansion).
    if(after>land.capacity)lastLandExpansion=Object.freeze({serial:++automationSerial,before:land.capacity,after,row:granted.added.at(-1)??null,tier:landExpansionTier(after),paid:true});
    raisingActors.clear();initializeNativeRaisingHome();
    return Object.freeze({ok:true,delivered:true,product:LAND_FULL_PACK.product,before:land.capacity,after});
  }
  /** The rope colour an emergency bundle refills: the rope in hand, else the best colour ever held. */
  function emergencyRopeFamily(itemId){
    const families=requireShop().getFrame().huntFamilies.filter(f=>f.kind==='ROPE');
    return families.find(f=>f.productItemId===itemId&&f.tier>=0)??families.filter(f=>f.tier>=0).at(-1)??families[0];
  }
  // GACHA_FULL_EFFECTS_20261109 (Owner 2026-11-09): the ranch holds partners up to its capacity in G -- the rank's
  // capacity plus the land bonus (8 G per expansion). The early ranks have
  // room for fusion fodder, and evolution reads the same limit (Owner 2026-12-29); the Hunt card is unchanged.
  function ranchLandBonusG(){
    let land=null;try{land=cageEdit?.getFrame(...cageEditArgs())?.landCapacity??null;}catch{land=null;}
    return Number.isFinite(land)?landExpansionTier(land)*LAND_EXPANSION.ranchGPerTier:0;
  }
  function ranchCapacityG(){
    if(Number.isSafeInteger(ranchCapacityOverrideG))return ranchCapacityOverrideG;
    const rank=playtestPolicy?.enabled===true?9:Math.min(9,Math.max(0,tamerRank()|0));
    return PRODUCT_RAISING_LIFECYCLE_RULES.ranks[rank].capacity+ranchLandBonusG();
  }
  const partnerGOf=speciesId=>{const m=/species-(\d+)$/.exec(speciesId??'');return m?productPartnerG(Number(m[1])):0;};
  function ranchUsedG(entries=cachedRaisingInstances()){
    return entries.reduce((sum, entry)=>sum+partnerGOf(entry.speciesId),0);
  }
  function huntMemoryCapacityG(){
    // HUNT_TOOL_TIERS_20261103: the one memory card grows past the three ROM sizes (128 → 256 G).
    const card=Math.max(maxGFromInventory(huntInventory),shop?.memoryCardCapacityG?.()??0);
    // Owner 2026-12-24: the Shop sells the card's sizes, so the land adds nothing here (it widens the ranch). The hunter talent 記憶擴充: +8 G a rank.
    return card+talent('memoryG');
  }

  // ---- Burst evolution (OWNER_APPROVED_ADAPTATION 2026-11-02, STAGE_REDESIGN_BURST_20261102) ----
  // A 成熟期 partner earns burst forms by the former evolution conditions or by an SSR/UR metal; the record is
  // saved under progression.burstEvolution. A partner saved as a former 覺醒體/究極體 returns to its 成熟期.
  function burstState(){return burstEvolution??(burstEvolution=withBurstMigrated(createBurstEvolutionState()));}
  function partnerProfile(instanceId){return instanceId===creature?.creatureId?partnerStatProfile(instanceId,creature.nativeProfile??null):raisingNativeProfile(instanceId);}
  /** The egg a new game starts with, before it is ever reborn (it hatches in 30 s; time/realtimeClock.js). */
  function isStarterEgg(id,profile){return id===creature?.creatureId&&(profile?.fields?.['000']??8)<8&&((((profile.narrowFields?.['03c']??0)<<24)>>24)===0);}
  function partnerIds(){return [...new Set([...(creature?.creatureId&&raising?.assignments?.[creature.creatureId]?[creature.creatureId]:[]),...(raising?.collection??[]).map(e=>e.instanceId)])];}
  // Every load scans: a partner can only be a 覺醒體/究極體 in a save written before the redesign (or a fixture
  // built on one), and after this pass none is, so the scan is idempotent.
  function migrateLegacyBurstPartners(){
    let state=normalizeBurstEvolution(burstEvolution),changed=false;
    for(const id of partnerIds()){
      const profile=partnerProfile(id),plan=profile?legacyBurstMigration(profile):null;
      if(!plan)continue;
      const formed=structuredClone(constructNativeIndividualForm(profile,plan.base,{next:nextGameplayRandom}));
      // Like any 成熟期 it records no 成熟期/覺醒體/究極體 ancestor (slots 0x14C/0x150/0x154): its former forms
      // live in the burst record now, and its Link/password transport stays native.
      for(const slot of ['14c','150','154'])formed.fields[slot]=228;
      writeRaisingNativeProfile(id,formed,{markDirty:false});
      state=unlockBurstForms(state,id,plan.unlock)??state;
      if(plan.preferred!==null)state=preferBurstForm(state,id,plan.preferred)??state;
      changed=true;
    }
    burstEvolution=withBurstMigrated(state);
    if(changed)savePort.markDirty();
  }
  let lastBurstUnlocks=Object.freeze([]),burstCheckFrames=0;const awakeningSigns=new Map();
  /**
   * Awakening raising (OWNER_APPROVED_ADAPTATION 2026-11-02): a form is learned in its ceremony on the ranch, never
   * on its own. This refreshes each partner's ranch sign (its focus form: glow from glowPercent, ready at 100 with
   * every gate met) and returns the partners that just became ready, for a ranch notice.
   */
  function refreshAwakeningSigns(ids=partnerIds(),{publish=true}={}){
    const state=burstState(),notices=[];let changed=false;
    for(const id of ids){
      const profile=partnerProfile(id),awakenings=profile?partnerAwakenings(profile,state,id):[];
      const ready=awakenings.find(a=>a.ready)??null,focus=ready??awakeningFocus(awakenings,awakeningTargetOf(state,id));
      const sign=focus?Object.freeze({form:focus.form,tier:focus.tier,percent:focus.percent,glow:focus.glow,ready:Boolean(ready)}):null;
      const before=awakeningSigns.get(id)??null;
      if(JSON.stringify(before)!==JSON.stringify(sign)){changed=true;if(sign)awakeningSigns.set(id,sign);else awakeningSigns.delete(id);}
      if(sign?.ready&&!before?.ready)notices.push(Object.freeze({instanceId:id,forms:Object.freeze([sign.form]),ready:true}));
    }
    if(notices.length)lastBurstUnlocks=Object.freeze([...lastBurstUnlocks,...notices].slice(-8));
    if(changed&&publish)publishRaising();
    return notices;
  }
  /** After a battle or a hunt the ranch partners train once more (REALTIME_V1; raising/productTrainingPolicy.js). */
  function queueRanchTraining(){if(!realtime)return;for(const actor of raisingActors.values())if(actor.speciesIndex>=8)actor.trainingDue=true;}
  /** One partner's awakening path (roster card): its forms with progress rows and their cages, gates, usable items. */
  function partnerAwakeningView(instanceId){
    const profile=partnerProfile(instanceId);if(!profile)return null;
    const state=burstState(),awakenings=partnerAwakenings(profile,state,instanceId);if(!awakenings.length)return null;
    const target=awakeningTargetOf(state,instanceId),focus=awakeningFocus(awakenings,target),plan=partnerBurstPlan(instanceId);
    const learned=new Set(burstUnlocksOf(state,instanceId)),registered=new Set(registeredSpeciesValue),remembered=new Set(state.memory??[]),owned=id=>availableMetal(gachaState(),id),rules=AWAKENING_RULES.transcendence;
    const isRevealed=id=>learned.has(id)||registered.has(id)||remembered.has(id);
    // Each button says what the item really adds now: items stop at the item cap, so a metal near it adds less.
    const room=Math.max(0,AWAKENING_RULES.itemCap-(focus?.energy??0));
    const feeds=GACHA_METALS.filter(m=>owned(m.id)>0).map(m=>{const {amount:nominal,fill}=focus?awakeningItemEnergy(m,focus.tier):{amount:0,fill:false};
      return {itemId:m.id,name:m.name,rarity:m.rarity,family:m.family,art:m.art,owned:owned(m.id),amount:fill?nominal:Math.min(nominal,room),fill};}).filter(f=>f.amount>0);
    const bond=profile.fields['020']|0,stars=transcendStarsOf(state,instanceId);
    const transcendItems=GACHA_METALS.filter(m=>!m.id.endsWith('-shard')&&rules.metalRarities.includes(m.rarity)&&owned(m.id)>0).map(m=>m.id);
    return deepFreeze({instanceId,base:profile.fields['000'],focus:focus?.form??null,target,appearance:awakeningAppearanceOf(state,instanceId),
      bloodline:gachaBloodlineOf(cyberGacha,instanceId)?.family??null,bond,stars,maxStars:rules.maxStars,bondMinimum:rules.bondMinimum,
      canTranscend:stars<rules.maxStars&&bond>=rules.bondMinimum&&transcendItems.length>0,transcendItems,feeds,itemCap:AWAKENING_RULES.itemCap,
      overdrive:overdriveView(instanceId),seed:awakeningSeedOf(state,instanceId),
      forms:awakenings.map(a=>({...a,revealed:a.learned||isRevealed(a.form),viaRevealed:a.via===null||isRevealed(a.via),
        rows:a.rows.map(row=>({...row,cages:recommendedCages(row.id)})),
        planned:plan&&[a.form,...a.alternates].includes(plan.form)?plan.form:null,alternatesUnlocked:a.alternates.filter(x=>learned.has(x))}))});
  }
  // ---- Awakening overdrive (OWNER_APPROVED_ADAPTATION 2026-11-09, AWAKENING_OVERDRIVE_20261109) ----
  // Overdrive cage training on the real-time ranch: a few bits per training multiply its awakening points, a core
  // heat builds and backfires past backlashAbove; a recovery cage next door (or the partner inside one) cools it.
  const overdriveEvents=[];let overdriveSerial=0,productRollSerial=0;
  // Product rolls never read the gameplay RNG, so native draws stay where they were.
  const productRoll=(...keys)=>instinctNoise(Math.floor(realNowMs()),++productRollSerial,...keys);
  /** Recovery-cage cooling where the partner stands: 'inside', 'adjacent' or 'base'. */
  function overdriveCoolingOf(instanceId){
    const actor=raisingActors.get(instanceId),placements=raisingGround?.placements??[];
    const own=actor?.cageInstanceId?placements.find(p=>p.instanceId===actor.cageInstanceId):null;
    const neighbours=[];
    if(own)for(const edge of raisingGround?.navigation?.boundaries??[]){
      const other=edge.left===own.ownerIndex?edge.right:edge.right===own.ownerIndex?edge.left:null;
      const definition=other===null?null:getCageDefinitionByModuleId(placements[other]?.moduleId)?.cageDefinitionIndex;
      if(Number.isInteger(definition))neighbours.push(definition);
    }
    return overdriveCooling(actor?.cageDefinitionIndex??null,neighbours);
  }
  function overdriveHeatNow(instanceId,record=overdriveOf(burstState(),instanceId)){
    return record?overdriveHeatAt(record,realNowMs(),OVERDRIVE_RULES.coolPerMinute[overdriveCoolingOf(instanceId)]):0;
  }
  function overdriveView(instanceId){
    const record=overdriveOf(burstState(),instanceId),now=realNowMs(),heat=Math.round(overdriveHeatNow(instanceId,record));
    return Object.freeze({on:record?.on===true,heat,cooling:overdriveCoolingOf(instanceId),costBits:OVERDRIVE_RULES.costBits,
      backlashAbove:OVERDRIVE_RULES.backlashAbove,danger:heat>OVERDRIVE_RULES.backlashAbove,
      fatigueSeconds:record?.fatigueUntil>now?Math.ceil((record.fatigueUntil-now)/1000):0,
      multiplier:OVERDRIVE_RULES.multiplier,available:Boolean(realtime)});
  }
  /** The actor's training hook: null keeps the plain training. */
  function overdriveTraining(instanceId,{before,after,commands}){
    const state=burstState(),record=overdriveOf(state,instanceId);
    if(!record?.on||!burstFormsFor(after.fields['000']).length||!shop)return null;
    const now=realNowMs();
    if(record.fatigueUntil>now)return null;
    const bits=shop.getBits(),cost=OVERDRIVE_RULES.costBits;
    if(bits<cost){pushOverdriveEvent({instanceId,kind:'NO_BITS'});return null;}
    const heat=overdriveHeatNow(instanceId,record);
    const outcome=resolveOverdriveTraining({commands,heat,roll:()=>productRoll(0x0d)});
    if(!shop.applyBitsTransaction({expectedBits:bits,bits:bits-cost}).ok)return null;
    if(outcome.backlash){
      // Core backlash: the training gives nothing and the partner tires for a short while.
      const tired=structuredClone(before);tired.fields['040']=Math.min(100,(tired.fields['040']|0)+OVERDRIVE_RULES.backlashFatigue);
      burstEvolution=withOverdrive(state,instanceId,{on:true,heat:Math.round(heat),at:now,fatigueUntil:now+OVERDRIVE_RULES.backlashSeconds*1000});
      pushOverdriveEvent({instanceId,kind:'BACKLASH',heat:Math.round(heat)});
      savePort.markDirty();
      return {profile:normalizeNativeIndividualProfile(tired),commands:[]};
    }
    const gained=applyProductTrainingGains(after,outcome.extra);
    burstEvolution=withOverdrive(state,instanceId,{on:true,heat:Math.round(outcome.heat),at:now});
    pushOverdriveEvent({instanceId,kind:outcome.epiphany?'EPIPHANY':'BOOST',multiplier:outcome.multiplier,heat:Math.round(outcome.heat)});
    savePort.markDirty();
    // The rising labels show each point row at its overdrive total, then the epiphany's stat rows.
    const extraByKind=new Map();for(const row of gained.commands)if(row.kind<11)extraByKind.set(row.kind,(extraByKind.get(row.kind)??0)+row.delta);
    const shown=commands.map(c=>extraByKind.has(c.kind)?{...c,delta:c.delta+extraByKind.get(c.kind)}:c);
    return {profile:gained.profile,commands:[...shown,...gained.commands.filter(row=>row.kind>=11)]};
  }
  function pushOverdriveEvent(event){
    overdriveEvents.push(Object.freeze({serial:++overdriveSerial,...event}));
    while(overdriveEvents.length>12)overdriveEvents.shift();
  }

  /** The battle plan with what the battle reads besides the form: its tier-1 form (tier 2), bloodline and bond. */
  function battleBurstPlanOf(instanceId,plan=partnerBurstPlan(instanceId)){
    const profile=partnerProfile(instanceId);if(!plan||!profile)return plan??null;
    const entry=burstFormsFor(profile.fields['000']).find(f=>f.form===plan.form||f.alternates?.includes(plan.form));
    return Object.freeze({...plan,via:plan.tier===2?entry?.via??null:null,bloodline:gachaBloodlineOf(cyberGacha,instanceId)?.family??null,
      bond:profile.fields['020']|0});
  }
  /** One partner's burst forms with their conditions, current values and unlock state (roster, battle setup). */
  // ---- Same-line fusion (LINE_FUSION_20261117 P2): fodder of the base's own line feeds the base's Sync EXP ----
  const fusionAncestors=index=>{try{return nativeHuntSpeciesByIndex(index).ancestors;}catch{return [];}};
  const fusionSpeciesOf=instanceId=>{const index=syncProfileOf(instanceId)?.fields?.['000'];return Number.isSafeInteger(index)?index:null;};
  /** 1.0 same species, 0.6..0.9 lower stage of own line, 0.35..0.55 cross-line (FULL_LINE_FUSION_20270102), 0 invalid. */
  function fusionRelationBetweenSpecies(baseSpecies,fodderSpecies){
    if(!Number.isSafeInteger(baseSpecies)||!Number.isSafeInteger(fodderSpecies))return null;
    return fusionLineRelation(baseSpecies,fodderSpecies,fusionAncestors);
  }
  function fusionRelationOf(baseId,fodderSpecies){
    return fusionRelationBetweenSpecies(fusionSpeciesOf(baseId),fodderSpecies);
  }
  function fusionLineBetweenSpecies(baseSpecies,fodderSpecies){
    if(!Number.isSafeInteger(baseSpecies)||!Number.isSafeInteger(fodderSpecies))return 0;
    return fusionLineMultiplier(baseSpecies,fodderSpecies,fusionAncestors,talent('fusionLowerLine'));
  }
  function fusionLineOf(baseId,fodderSpecies){
    return fusionLineBetweenSpecies(fusionSpeciesOf(baseId),fodderSpecies);
  }
  function isFirstPartner(instanceId){return Boolean(instanceId)&&instanceId===creature?.creatureId;}
  function isLivePartner(instanceId){
    if(!instanceId)return false;
    if(isFirstPartner(instanceId))return Boolean(raising?.assignments?.[instanceId]);
    return Boolean(raising?.collection?.some(entry=>entry.instanceId===instanceId));
  }
  /** FULL_LINE_FUSION_20270102: only player-locked partners are protected from fusion consumption. */
  function fusionHomeFodderRefusal(instanceId){
    if(!isLivePartner(instanceId))return 'FUSION_UNKNOWN_PARTNER';
    if(isPartnerLocked(syncLevels,instanceId))return 'FUSION_LOCKED';
    return null;
  }
  /** FULL_LINE_FUSION_20270102: only player-locked partners (or the very last remaining partner) cannot be released. */
  function releaseHomePartnerRefusal(instanceId){
    if(!isLivePartner(instanceId))return 'UNKNOWN_INDIVIDUAL';
    if(isPartnerLocked(syncLevels,instanceId))return 'FUSION_LOCKED';
    if(listRaisingInstances(instanceSources()).length<=1)return 'LAST_PARTNER_STAYS';
    return null;
  }
  /** What a saved fodder takes with it, for the second confirmation. */
  function fusionFodderWarnings(instanceId){
    const warnings=[],level=syncOf(syncLevels,instanceId).level;
    if(level>=FUSION_WARN_LEVEL)warnings.push(Object.freeze({kind:'LEVEL',level}));
    // R3: a fodder with stars of its own hands over half its star points; the rest is lost with it.
    {const star=syncOf(syncLevels,instanceId).star;if(star>1)warnings.push(Object.freeze({kind:'STAR',star}));}
    if(burstUnlocksOf(burstState(),instanceId).length>0)warnings.push(Object.freeze({kind:'BURST'}));
    if(gachaBloodlineOf(cyberGacha,instanceId))warnings.push(Object.freeze({kind:'BLOODLINE'}));
    return Object.freeze(warnings);
  }
  /** The staged fusions as they were confirmed: the materials of one press are paid together, stars before EXP, as its preview said. */
  function stagedFusionPresses(fusions){
    const presses=[];
    for(const fusion of fusions){
      const last=presses.at(-1);
      if(fusion.press&&last?.[0].press===fusion.press)last.push(fusion);else presses.push([fusion]);
    }
    return presses;
  }
  const stagedFodderOf=fusion=>({instanceId:fusion.kind==='HOME'?fusion.id:null,grade:fusion.grade,line:fusion.line,relation:fusion.relation??null});
  /** The Sync record after the fusions staged on the hunt result (supporting both HOME and CARD bases), and each base's summed gain. */
  function stagedHuntFusionSync(){
    let state=normalizeSyncLevels(syncState());const gains=new Map();
    for(const card of huntRuntime?.getOnCardEntries?.()??[]){
      const key=`card:${card.wildId}`;
      const grade=huntGrades.get(card.wildId)??null;
      if(grade&&!state.partners[key])state=recordPartnerGrade(state,key,grade);
    }
    for(const press of stagedFusionPresses(huntResult?.fusions??[])){
      const [{baseKind,baseId}]=press,baseSyncId=baseKind==='CARD'?`card:${baseId}`:baseId;
      const fused=fuseSyncPartners(state,baseSyncId,press.map(stagedFodderOf),{bonusPercent:talent('fusionExpPercent')});
      if(!fused)continue;
      const prior=gains.get(baseSyncId);
      gains.set(baseSyncId,Object.freeze({amount:(prior?.amount??0)+fused.total,overflow:(prior?.overflow??0)+fused.overflow,
        before:prior?.before??fused.summary.before,after:fused.summary.after,
        stars:fused.summary.stars,arenaPowerPercent:fused.summary.arenaPowerPercent,vitalPercent:fused.summary.vitalPercent}));
      state=fused.state;
    }
    return {state,gains};
  }
  /**
   * 傳承 (the breeder keystone, TAMER_TALENTS_T6_20261118): what `profile`, the base of a fusion, takes from fodder of
   * these grades. Null without the keystone or when nothing would rise. A fresh catch has no record of its own yet, so
   * its grade is handed in.
   */
  function fusionInheritOf(baseId,profile,fodderGrades,baseGrade=partnerGradeOf(syncLevels,baseId)){
    if(!profile||!hasKeystone(talentState(),'breeder.inherit'))return null;
    const inherited=fusionInheritance(profile,baseGrade,fodderGrades);
    return inherited.gains.length?Object.freeze({profile:normalizeNativeIndividualProfile(inherited.profile),gains:Object.freeze(inherited.gains.map(gain=>Object.freeze({...gain})))}):null;
  }
  /** Validate a ranch fusion and work out what it pays. */
  /** 萃取 (Batch B): the bag with each given-up partner's supplements, chosen by its grade and best stat. */
  function fusionExtractOf(ids){
    const grades=ids.map(id=>{const g=partnerGradeOf(syncLevels,id);return typeof g==='string'?g:g?.grade??'C';});
    return extractSupplies(suppliesState(),grades,ids.map(id=>syncProfileOf(id)?.fields??{}));
  }
  /** The Sync records without these partners (they leave the ranch with nothing paid to the base). */
  function withoutSyncRecords(state,ids){
    const current=normalizeSyncLevels(state),partners={...current.partners};
    for(const id of ids)delete partners[id];
    return {...current,partners};
  }
  function partnerFusionPlan(baseId,fodderIds){
    if(!syncProfileOf(baseId))return {ok:false,reason:'UNKNOWN_INDIVIDUAL'};
    const ids=Array.isArray(fodderIds)?[...fodderIds]:[];
    if(ids.length<1||ids.length>FUSION_MAX_FODDER||new Set(ids).size!==ids.length||ids.includes(baseId))return {ok:false,reason:'FUSION_INVALID_SELECTION'};
    const fodders=[];
    for(const id of ids){
      const refusal=fusionHomeFodderRefusal(id);if(refusal)return {ok:false,reason:refusal};
      const fodderSpecies=fusionSpeciesOf(id);
      const relation=fusionRelationOf(baseId,fodderSpecies);
      const line=fusionLineOf(baseId,fodderSpecies);if(!(line>0))return {ok:false,reason:'FUSION_LINE_MISMATCH'};
      fodders.push({instanceId:id,grade:partnerGradeOf(syncLevels,id),line,relation});
    }
    syncLevelOf(baseId);
    const fused=fuseSyncPartners(syncState(),baseId,fodders,{bonusPercent:talent('fusionExpPercent')});
    return fused?{ok:true,ids,fused,inherit:fusionInheritOf(baseId,syncProfileOf(baseId),fodders.map(fodder=>fodder.grade))}:{ok:false,reason:'FUSION_INVALID_SELECTION'};
  }
  function partnerBurstView(instanceId){
    const profile=partnerProfile(instanceId);if(!profile)return null;
    const unlocked=new Set(burstUnlocksOf(burstState(),instanceId)),plan=partnerBurstPlan(instanceId);
    return Object.freeze(burstFormsFor(profile.fields['000']).map(form=>{const check=evaluateBurstConditions(profile,form);
      const alternates=[...(form.alternates??[])];
      return Object.freeze({form:form.form,tier:form.tier,via:form.via,alternates:Object.freeze(alternates),
        alternatesUnlocked:Object.freeze(alternates.filter(a=>unlocked.has(a))),unlocked:unlocked.has(form.form),
        planned:plan&&[form.form,...alternates].includes(plan.form)?plan.form:null,met:check.met,rows:check.rows});}));
  }
  /** Unlocked forms (alternates included) whose tier the tamer rank allows: what a match may see it burst into. */
  function partnerBurstForms(instanceId){
    const maxTier=burstTierForRank(tamerRank());
    return burstUnlocksOf(burstState(),instanceId).filter(form=>(burstFormTier(form)??9)<=maxTier);
  }
  /** The form this partner bursts into in battle now (tamer rank gates the tier), or null. */
  function partnerBurstPlan(instanceId){
    const profile=partnerProfile(instanceId);if(!profile)return null;
    const state=burstState();
    return burstPlanFor(profile.fields['000'],burstUnlocksOf(state,instanceId),{maxTier:burstTierForRank(tamerRank()),preferred:preferredBurstForm(state,instanceId)});
  }

  // GOAL_CHAIN_20261211 / STORY_TIMELINE_20261223: what the goals read from the live game. Counted goals read the slice itself.
  // A chapter sealed before the count existed is read from the once-only reward ledger (story:<chapter>).
  // `chapter1Seen` may also come from this device's own flag (main.js): the line and its claim must read the same facts.
  const firstStepFacts=({chapter1Seen=false}={})=>{
    const claimed=gachaState().claimed;
    return {
      campaignStars:journey?.campaign?.stars??null,
      towerBest:journey?.tower?.best??0,
      tamerLevel:talentState().level,
      storyRead:claimed.some(key=>key.startsWith('story:')),
      chapter1Seen:chapter1Seen===true||claimed.includes('story:chapter1-first-rift'),
      chapter2Seen:claimed.includes('story:vn1:c1')
    };
  };
  /** One more of `kind` toward the goals, kept by the next save. Nothing during the guided session or in an older game. */
  function countFirstStep(kind,amount=1){
    if(!firstSteps||tutorialBaseline)return;
    const next=recordFirstStep(firstSteps,kind,amount);
    if(next!==firstSteps){firstSteps=next;savePort.markDirty();}
  }
  /** GOAL_CHAIN_20261211: null when `feature` is open, else the goal that opens it ({feature, id, index}). */
  // The friends playtest is there to try everything, so it keeps every mode open.
  const firstStepLockOf=feature=>tutorialBaseline||playtestPolicy?.enabled===true?null:firstStepLock(firstSteps,feature);
  const lockedRefusal=lock=>Object.freeze({ok:false,reason:'FIRST_STEP_LOCKED',lock});

  function liveSaveRequest(nextRevision=revision) {
    return {
      snapshot:requireSession().getRaisingHomeSnapshot(),creature,sessionId,revision:nextRevision,
      interactionCount,friendsPlaytest,onlineBindReward,saveId,tamerRank:tamerRankValue,battleBadges:battleBadgesValue,wornTitle,wornFrame,nativeTitles,
      championshipRun,freeBattleMenu,battleTactics,trainingTendencies,cyberGacha,burstEvolution,syncLevels,tamerTalents,tamerSupplies,waveRun:waveRun&&!WAVE_RUN_FINAL.includes(waveRun.status)?waveRun:null,worldSurvival,arenaRecord,evolutionPins,firstSteps,journey,nativeMessages,nativeOpening,registeredSpecies:registeredSpeciesValue,
      raising,shop:shop?shop.toSave():null,cageEdit:cageEdit?cageEdit.toSave():null,battleEconomy,
      instanceIdentity,gameplayRng:gameplayRngSnapshot(),huntHistory:projectNativeHuntPersistentSave(huntPersistentState)
    };
  }

  function requestFromSavedGame(saved,candidate) {
    return {
      ...saved.progression,friendsPlaytest:saved.flags.friendsPlaytest??null,onlineBindReward:saved.flags.onlineBindReward??null,saveId:saved.flags.saveId??null,snapshot:candidate.snapshot,creature:candidate.creature,sessionId,
      raising:candidate.production,shop:saved.shop,cageEdit:saved.cageEdit,battleEconomy:saved.battleEconomy,
      instanceIdentity:candidate.identity,gameplayRng:saved.gameplayRng,huntHistory:saved.huntHistory
    };
  }

  function retainTutorialBaseline(request) {
    return deepFreeze(structuredClone({...request,nativeOpening:{
      version:1,trainerName:request.nativeOpening.trainerName,tutorialStep:null
    }}));
  }

  function interactiveOpening(checkpoint) {
    return normalizeNativeOpening({version:2,trainerName:tutorialBaseline.nativeOpening.trainerName,
      tutorialStep:null,checkpoint:{version:1,...checkpoint}});
  }

  function tutorialInput(expected,action=null,tool=null){
    if(!tutorialBaseline||tutorialPendingOpening||tutorialTransitionActive||tutorialCommitActive
      ||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME||!expected)return false;
    try{if(!sameInteractiveTutorialCheckpoint(nativeOpening.checkpoint,expected))return false;}catch{return false;}
    const step=tutorialRaisingStep(nativeOpening.checkpoint),actor=raisingActors.get(creature.creatureId);
    return Boolean(actor?.tutorialSpecial&&step&&!step.dialogue&&(!action||step.action===action)
      &&(!tool||actor.tutorialSelectedTool===tool));
  }
  const tutorialNext=(stage,message=0)=>commitTutorialOpening(interactiveOpening({stage,message}));
  const tutorialStep=cp=>tutorialRaisingStep(cp)??tutorialHuntStep(cp)??tutorialBattleStep(cp);
  function tutorialBattleInput(expected,action){
    if(!tutorialBaseline||tutorialPendingOpening||tutorialTransitionActive||tutorialCommitActive||!expected)return false;
    try{if(!sameInteractiveTutorialCheckpoint(nativeOpening.checkpoint,expected))return false;}catch{return false;}
    const step=tutorialBattleStep(nativeOpening.checkpoint);
    return Boolean(step&&!step.dialogue&&step.action===action&&screens.current()===step.screen);
  }
  async function prepareTutorialBattle(){
    const {prepareNativeTutorialBattleEntry}=await import('./nativeTutorialBattleEntry.js');
    return prepareNativeTutorialBattleEntry(tutorialBaseline.gameplayRng);
  }
  function tutorialExpeditionInput(expected,action=null){
    if(!tutorialBaseline||tutorialPendingOpening||tutorialTransitionActive||tutorialCommitActive||!expected)return false;
    try{if(!sameInteractiveTutorialCheckpoint(nativeOpening.checkpoint,expected))return false;}catch{return false;}
    const step=tutorialHuntStep(nativeOpening.checkpoint);
    return Boolean(step&&!step.dialogue&&!step.boundary&&(!action||step.action===action));
  }
  async function prepareTutorialHunt(){
    const {prepareNativeTutorialHuntEntry}=await import('../hunt/capture/nativeTutorialHuntEntry.js');
    const {createHuntRuntime}=await import('../hunt/huntRuntime.js');
    const entry=prepareNativeTutorialHuntEntry(tutorialBaseline.gameplayRng);
    const world=createHuntWorld(TUTORIAL_GATE,entry);
    const runtime=createHuntRuntime({world,nativeEntry:entry,maxCardG:32,fieldActor:{actorId:'championship:2026:actor:tamer',displayName:'Tamer'},
      nativeControls:{loadout:entry.loadout,consumeItem:(id,n=1)=>{
        const quantity=entry.inventory.getQuantity(id);if(quantity<n)return {ok:false,reason:'NOT_OWNED'};
        entry.inventory.setQuantityFromShop(id,quantity-n);return {ok:true};
      },onChange:publishScreens}});
    return {runtime,loadout:entry.loadout};
  }
  function restoreTutorialScreen(){
    if(!tutorialBaseline)return;
    const cp=nativeOpening.checkpoint,step=tutorialHuntStep(cp)??tutorialBattleStep(cp);if(!step)return;
    if(step.screen.startsWith('BATTLE_')){
      if(!tutorialBattleCandidate)return;
      if(screens.current()==='RAISING_HOME')screens.enter(CHAMPIONSHIP_SCREENS.BATTLE_SELECT);
      if(step.screen==='BATTLE_FIELD'||step.screen==='BATTLE_RESULT'){
        if(step.screen==='BATTLE_FIELD')tutorialBattleCandidate.runtime.startMatch();
        if(screens.current()==='BATTLE_SELECT')screens.enter(CHAMPIONSHIP_SCREENS.BATTLE_FIELD);
        if(step.screen==='BATTLE_RESULT'&&screens.current()==='BATTLE_FIELD')screens.enter(CHAMPIONSHIP_SCREENS.BATTLE_RESULT);
      }
      publishScreens();return;
    }
    if(step.screen==='GATE_SELECT'){
      if(screens.current()==='RAISING_HOME')screens.enter(CHAMPIONSHIP_SCREENS.GATE_SELECT);
    }else if(step.screen==='HUNT_FIELD'){
      if(!tutorialHuntCandidate)return;
      huntRuntime=tutorialHuntCandidate.runtime;huntLoadout=tutorialHuntCandidate.loadout;
      selectedGateId=confirmedGateId=TUTORIAL_GATE.gateId;huntDeadlineMinute=null;huntRealtime=null;
      if(screens.current()==='RAISING_HOME')screens.enter(CHAMPIONSHIP_SCREENS.GATE_SELECT);
      if(screens.current()==='GATE_SELECT')screens.enter(CHAMPIONSHIP_SCREENS.HUNT_LOADOUT);
      if(screens.current()==='HUNT_LOADOUT')screens.enter(CHAMPIONSHIP_SCREENS.HUNT_FIELD);
      huntRuntime.configureTutorialHunt(cp,step);
    }else if(step.screen==='RAISING_HOME'){
      // OVL0 0211EA94 discards demo cards. Never ordinary Hunt return or Home commit.
      if(screens.canExit())screens.exit();
      huntRuntime=null;huntLoadout=null;huntResult=null;tutorialHuntCandidate=null;selectedGateId=confirmedGateId=null;
    }
    publishScreens();
  }
  async function confirmTutorialGate(expected){
    if(screens.current()!=='GATE_SELECT'||selectedGateId!==TUTORIAL_GATE.gateId||!tutorialExpeditionInput(expected,'gate'))return screens.current();
    tutorialTransitionActive=true;publishRaising();
    try{tutorialHuntCandidate=await prepareTutorialHunt();}
    catch(error){huntEntryError=error.message;return screens.current();}
    finally{tutorialTransitionActive=false;publishRaising();}
    tutorialNext('hunt-intro');notifyMilestone({type:'hunt_start',tutorial:true,gateId:TUTORIAL_GATE.gateId});return screens.current();
  }

  // The tutorial's points are original-board coordinates. A new game on the
  // hex world lays that same board into the world at the legacy offset
  // (grid100ToHexWorld), so every scripted point moves with it; the original
  // layout keeps offset zero and its exact native bytes.
  const TUTORIAL_FEED_REACH=40;
  function tutorialBoardOffset(){
    if(raisingGround?.layoutVersion!==PRODUCT_RANCH_GRID)return [0,0];
    const origin=productGridCell(PRODUCT_WAITING_ROOM_SLOT);return [origin.x,origin.y];
  }
  function tutorialPointQ12(x,y){const [dx,dy]=tutorialBoardOffset();return [(x+dx)*4096,(y+dy)*4096,0];}
  function tutorialRaisingPosition(actor,x,y,cage=35){const [dx,dy]=tutorialBoardOffset();placeNativeTutorialRaisingActor(actor,x+dx,y+dy,cage);}

  /**
   * The guided ranch's egg and the partner it hatches into, from the new game itself (settled once per new game).
   * A new game whose partner had already hatched (older saves) has no egg of its own: it is shown the old demo egg
   * and keeps its own partner untouched.
   */
  function tutorialGuidedPartner(){
    if(tutorialHatchedFor!==tutorialBaseline){
      const own=tutorialOwnPartner(tutorialBaseline),name=tutorialBaseline.creature.nativeProfile.name;
      if(own)tutorialHatchedProfile=Object.freeze({egg:tutorialBaseline.creature.nativeProfile,hatched:own.hatched});
      else{
        const rng=restoreChannelRng(tutorialBaseline.gameplayRng),egg={...createNativeRaisingStarter(rng),name};
        tutorialHatchedProfile=Object.freeze({egg,hatched:tutorialOwnPartner({...tutorialBaseline,creature:{...tutorialBaseline.creature,nativeProfile:egg}}).hatched});
      }
      tutorialHatchedFor=tutorialBaseline;
    }
    return tutorialHatchedProfile;
  }
  /**
   * The new game with what the player did up to `stage` written in (TUTORIAL_GRADUATION_20261211): the hatched
   * partner, its meal and training, and the guided hunt's catch as a ranch partner. The same result on every call.
   */
  async function tutorialGraduation(stage){
    const reached=tutorialReached(stage);
    if(!(reached.hatched||reached.caught))return tutorialBaseline;
    let capture=null;
    if(reached.caught){
      const {prepareNativeTutorialHuntEntry}=await import('../hunt/capture/nativeTutorialHuntEntry.js');
      const individual=prepareNativeTutorialHuntEntry(tutorialBaseline.gameplayRng).encounter.actors[0].individual;
      // No name of its own, like any catch the player has not renamed: every screen then shows the species name.
      capture={individual,displayName:null,enclosedAt:now(),
        originGateId:getChampionshipGateByBiome('Grass')?.gateId??null,
        cageId:Object.values(tutorialBaseline.raising.assignments)[0]??cageIds[0]};
    }
    return graduateTutorialRequest(tutorialBaseline,{reached,capture,season:tutorialBaseline.snapshot.season??0});
  }
  /** Leave the guided session at `next` (declined or completed), keeping what was done up to `stage`. */
  async function leaveInteractiveTutorial(next,stage){
    tutorialTransitionActive=true;publishRaising();
    try{
      tutorialExitRequest=await tutorialGraduation(stage);tutorialExitReached=tutorialReached(stage);
      const {save:normal}=savePort.prepare({...tutorialExitRequest,nativeOpening,revision});
      await hydrateSavedGame(normal,restoreCandidate(normal),{tutorialBoundary:true});
    }catch(error){tutorialExitRequest=null;tutorialExitReached=null;throw error;}
    finally{tutorialTransitionActive=false;}
    const status=commitTutorialOpening(next);
    publishScreens();
    return status;
  }

  function restoreInteractiveTutorialActor() {
    const cp=nativeOpening?.checkpoint,stage=cp?.stage,step=tutorialRaisingStep(cp)??(tutorialStep(cp)?.screen==='RAISING_HOME'?tutorialStep(cp):null);
    if(!tutorialBaseline||tutorialTransitionActive||['declined','completed'].includes(tutorialPendingOpening?.checkpoint?.stage)||!step)return false;
    const id=creature.creatureId;
    let actor=raisingActors.get(id),rebuilding=!actor?.tutorialSpecial;
    if(rebuilding){
      raisingActors.clear();trainingClocks.clear();raisingHand=null;raisingFoods=[];raisingWaste=[];
      // TUTORIAL_OWN_EGG_20261211 (Owner 「照你的建議」): the guided ranch starts from the player's own egg and
      // hatches the partner they keep (the original species0 demo egg and its species17 partner are gone).
      const guided=tutorialGuidedPartner();
      writeRaisingNativeProfile(id,guided.egg,{markDirty:false});
      actor=createNativeRaisingActor(creature.nativeProfile,raisingPoolSlots[id]??0);
      initializeNativeTutorialRaisingActor(actor);tutorialRaisingPosition(actor,128,96);raisingActors.set(id,actor);
      if(!["raising-intro","raising-hatch"].includes(stage)){
        const result=restoreNativeTutorialHatchedActor(actor,guided.hatched);
        writeRaisingNativeProfile(id,result.profile,{markDirty:false});
      }
    }
    const key=stage+":"+cp.message;
    if(actor.tutorialCheckpointKey===key)return true;
    const prior=actor.tutorialStage,changed=prior!==stage;
    actor.tutorialCheckpointKey=key;actor.tutorialStage=stage;actor.tutorialElapsed=0;actor.tutorialCleanPending=[0,0,0];raisingHand=null;
    // TUTORIAL_TOUCH_20261211: the camera lesson starts with the hand in hand (it is the lit key); a drag pans at once.
    actor.tutorialSelectedTool=step.action==="select"?null:step.tool??"hand";
    const stages=Object.keys(TUTORIAL_RAISING_STEPS),index=stages.indexOf(stage),at=name=>index>=stages.indexOf(name);
    // The trimmed path goes from the training cage straight to the gate menu: the view stays on that cage.
    actor.tutorialCameraX=stage.startsWith("raising-gate")?100:at("raising-injury-intro")?200:at("raising-recovery-intro")?260:at("raising-carry-intro")?100:0;
    let profile=raisingNativeProfile(id);
    if(stage.startsWith("raising-clean")){
      if(rebuilding||stage==="raising-clean"||changed&&stage==="raising-clean-intro"){
        tutorialRaisingIdle(actor);tutorialRaisingPosition(actor,120,100);
        raisingFoods=[createNativeRaisingFood({slot:0,cageDefinitionIndex:35,positionQ12:tutorialPointQ12(100,120),freshness:6,restored:true}),
          createNativeRaisingFood({slot:1,cageDefinitionIndex:35,positionQ12:tutorialPointQ12(80,80),freshness:-1,restored:true})];
        raisingWaste=[{slot:0,speciesIndex:17,present:true,cageDefinitionIndex:35,positionQ12:tutorialPointQ12(160,100)}];
      }
      const mask=stage==="raising-clean"?Math.max(0,cp.message-1):stage==="raising-clean-wait"?7:0;
      if(mask&1)raisingFoods[0].present=false;if(mask&2)raisingWaste[0].present=false;if(mask&4)raisingFoods[1].present=false;
    }else if(stage==="raising-feed-eat"&&rebuilding){
      raisingFoods=[createNativeRaisingFood({slot:0,cageDefinitionIndex:35,positionQ12:tutorialPointQ12(100,120)})];
      tutorialRaisingFeed(actor,profile,raisingFoods);
    }else if(stage.startsWith("raising-illness")){
      if(rebuilding||changed&&stage==="raising-illness-intro"){raisingFoods=[];raisingWaste=[];tutorialRaisingIdle(actor);tutorialRaisingPosition(actor,100,100);}
      if(stage!=="raising-illness-wait")profile=tutorialRaisingCondition(profile,cp.message===0&&stage==="raising-illness-intro"?3:2);
      else if(rebuilding)profile=tutorialRaisingTreat(actor,tutorialRaisingCondition(profile,2),1,{next:nextGameplayRandom}).profile;
    }else if(["raising-camera-intro","raising-camera","raising-carry-intro","raising-training-drop"].includes(stage)){
      if(rebuilding||changed){tutorialRaisingIdle(actor);tutorialRaisingPosition(actor,150,100);profile=tutorialRaisingCondition(profile,3);}
    }else if(stage==="raising-training-wait"&&rebuilding){
      tutorialRaisingPosition(actor,280,100,1);profile=tutorialRaisingTraining(actor,profile,{rng:{next:nextGameplayRandom},season:requireSession().getRaisingHomeSnapshot().season});
    }else if(stage==="raising-training-done"&&rebuilding){tutorialRaisingIdle(actor);tutorialRaisingPosition(actor,280,100,1);}
    else if(stage.startsWith("raising-recovery")){
      if(rebuilding||changed&&stage==="raising-recovery-intro"){
        tutorialRaisingPosition(actor,stage==="raising-recovery-done"?380:280,stage==="raising-recovery-done"?132:110,stage==="raising-recovery-done"?15:1);
        profile=tutorialRaisingCondition(profile,4);actor.state=stage==="raising-recovery-done"?16:15;
        actor.sequenceId=null; // next step selects the special weak pose
      }
    }else if(stage.startsWith("raising-injury")){
      if(rebuilding||changed&&stage==="raising-injury-intro"){tutorialRaisingIdle(actor);tutorialRaisingPosition(actor,280,100,1);profile=tutorialRaisingCondition(profile,5);}
      if(stage!=="raising-injury-wait")profile=tutorialRaisingCondition(profile,cp.message===0&&stage==="raising-injury-intro"?7:6);
      else if(rebuilding)profile=tutorialRaisingTreat(actor,tutorialRaisingCondition(profile,6),0,{next:nextGameplayRandom}).profile;
    }else if(stage.startsWith("raising-gate")){
      // Reached from the training cage, awake (a game saved in the old sleep lesson arrives asleep and stays so).
      if(rebuilding){tutorialRaisingIdle(actor);tutorialRaisingPosition(actor,280,100,1);}
    }else if(stage.startsWith("raising-sleep")||stage==="raising-after-hunt"||stage==="raising-battle-ready"||stage==="raising-after-battle"){
      if(stage==="raising-after-hunt"||stage==="raising-battle-ready")actor.tutorialCameraX=200;
      if(rebuilding||changed&&stage==="raising-sleep-wait"){profile=tutorialRaisingCondition(tutorialRaisingCondition(profile,5),7);tutorialRaisingPosition(actor,280,100,1);tutorialRaisingSleep(actor);}
    }
    if(profile!==raisingNativeProfile(id))writeRaisingNativeProfile(id,profile,{markDirty:false});
    tutorialRaisingStatus(actor,profile,stage.startsWith("raising-feed"));
    return true;
  }
  function advanceInteractiveRaising(frames){
    if(tutorialPendingOpening||tutorialTransitionActive||tutorialCommitActive)return false;
    const cp=nativeOpening?.checkpoint,step=tutorialRaisingStep(cp),actor=raisingActors.get(creature.creatureId);
    if(!step||!actor?.tutorialSpecial||step.dialogue||step.boundary)return false;
    const key=actor.tutorialCheckpointKey,id=creature.creatureId,rng={next:nextGameplayRandom};
    for(let i=0;i<frames&&actor.tutorialCheckpointKey===key&&!tutorialPendingOpening;i++){
      let profile=raisingNativeProfile(id);
      if(cp.stage==="raising-hatch"&&actor.eggPhase===0&&!actor.pendingHatch&&++actor.hatchWait>=180)requestNativeTutorialHatch(actor);
      if(raisingHand?.tutorialKey===key&&raisingHand.held){
        if(raisingHand.mode===1){
          const result=classifyNativeRaisingHand({held:true,elapsed:raisingHand.elapsed,origin:raisingHand.origin,pointer:raisingHand.pointer,
            inside:raisingHand.inside,admit:command=>command===0x80&&[1,15,16].includes(actor.state)});
          raisingHand.elapsed++;
          if(result===3&&tutorialRaisingCarry(actor,raisingHand.pointer,raisingGround))raisingHand.mode=3;
          else if(result!==-1)raisingHand=null;
        }
        if(raisingHand?.mode===3)actor.carryPointer={...raisingHand.pointer};
      }
      for(const food of raisingFoods)stepNativeRaisingFood(food,0);
      const result=stepNativeTutorialRaisingActor(actor,profile,{rng,ground:raisingGround,foods:raisingFoods,season:requireSession().getRaisingHomeSnapshot().season,
        hatched:actor.state===18?tutorialGuidedPartner().hatched:null});
      if(result.profile!==profile)writeRaisingNativeProfile(id,result.profile,{markDirty:false});
      if(result.hatched){tutorialNext("raising-hatched");notifyMilestone({type:'hatch',inTutorial:true});break;}
      actor.tutorialElapsed++;
      if(cp.stage==="raising-hunger-wait"&&actor.tutorialElapsed>=40)tutorialRaisingStatus(actor,raisingNativeProfile(id),true);
      if(step.action==="carry"&&result.landed){
        if(actor.cageDefinitionIndex===step.cage&&actor.state!==7){tutorialNext(step.cage===1?"raising-training-wait":"raising-recovery-done");break;}
        actor.tutorialViewRevision=(actor.tutorialViewRevision??0)+1;
        tutorialRaisingIdle(actor);tutorialRaisingPosition(actor,step.cage===1?150:280,step.cage===1?100:110,step.cage===1?35:1);
        if(step.cage===15){actor.state=15;actor.sequenceId=null;}
      }
      if(step.action==="clean"){
        const pending=actor.tutorialCleanPending,mask=Math.max(0,cp.message-1);
        let next=mask;
        pending.forEach((count,index)=>{if(count>0&&++pending[index]>20)next|=1<<index;});
        if(next!==mask){tutorialNext("raising-clean",next+1);break;}
        if(mask===7){tutorialNext("raising-clean-wait");break;}
      }
      if(step.wait&&actor.tutorialElapsed>=step.wait&&(cp.stage!=="raising-training-wait"||actor.state===1)){tutorialNext(step.next);break;}
    }
    publishRaising();return true;
  }

  function commitTutorialOpening(nextOpening) {
    if(tutorialTransitionActive)throw new Error("INTERACTIVE_TUTORIAL_TRANSITION_ACTIVE");
    if(tutorialCommitActive)return savePort.getStatus();
    tutorialPendingOpening=normalizeNativeOpening(nextOpening);
    tutorialCommitActive=true;
    let status;
    try {
      if(['declined','completed'].includes(tutorialPendingOpening.checkpoint.stage)) {
        // A failed exit can be retried after more transient changes. Reapply the
        // baseline on EVERY attempt before releasing isolation, not only once.
        // The R2 snapshot is already restored; ordinary clock/Hunt writers are
        // blocked throughout this interval.
        const {save:normal}=savePort.prepare({...(tutorialExitRequest??tutorialBaseline),nativeOpening,revision});
        applySavedGameData(normal,restoreCandidate(normal),{tutorialBoundary:true});
      }
      const leaving=['declined','completed'].includes(tutorialPendingOpening.checkpoint.stage);
      status=savePort.save({...(leaving?tutorialExitRequest??tutorialBaseline:tutorialBaseline),revision:revision+1,nativeOpening:tutorialPendingOpening});
      if(status.phase==="SAVED") {
        revision+=1;nativeOpening=tutorialPendingOpening;tutorialPendingOpening=null;
        if(!interactiveTutorialInProgress(nativeOpening)){
          // What the session handed over, for the screen that greets the player back in the real game.
          tutorialGraduationNotice=tutorialExitRequest&&tutorialExitReached?Object.freeze({...tutorialExitReached,completed:nativeOpening.checkpoint.stage==='completed',
            ownSpeciesId:creature.speciesId,caughtSpeciesId:tutorialExitReached.caught?raising.collection.at(-1)?.speciesId??null:null}):null;
          if(tutorialGraduationNotice?.caught)notifyMilestone({type:'capture_success',tutorial:true,count:1});
          tutorialBaseline=null;tutorialExitRequest=null;tutorialExitReached=null;tutorialHatchedFor=null;tutorialHatchedProfile=null;publishScreens();
        }
        else {restoreInteractiveTutorialActor();restoreTutorialScreen();}
      }
    } finally {tutorialCommitActive=false;}
    publishRaising();
    return status;
  }

  // Stroll logs saved before 2026-10-28 kept "SPECIES 084" as a partner name;
  // the loaded log carries the catalog name, written back on the next save.
  function repairStrollLogNames(state){
    const log=state?.nativeHome?.strollLog;
    const repaired=log?renameStrollLogPartners(log,localizeSpeciesCodes):log;
    return repaired===log?state:Object.freeze({...state,nativeHome:normalizeNativeRaisingHome({...state.nativeHome,strollLog:repaired})});
  }

  function applySavedGameData(saved,candidate,{tutorialBoundary=false}={}) {
    creature = Object.freeze({ ...candidate.creature });
    revision = saved.progression.revision ?? 0;
    interactionCount = saved.progression.interactionCount ?? 0;
    tamerRankValue = normalizeTamerRank(saved.progression.tamerRank);
    battleBadgesValue = [...saved.progression.battleBadges];
    wornTitle = saved.progression.wornTitle ?? null;
    wornFrame = saved.progression.wornFrame ?? null;
    nativeTitles=normalizeNativeTitleProgress(saved.progression.nativeTitles)??emptyNativeTitleProgress();
    championshipRun=saved.progression.championshipRun==null?null
      :normalizeNativeChampionshipRun(saved.progression.championshipRun);
    nativeMessages=normalizeNativeRaisingMessages(saved.progression.nativeMessages)??createNativeRaisingMessages();
    // CUP_OPENS_20261224: a save that holds all ten titles, won out of order, waited for one more win before the Championship opened.
    if(nativeTitles.championship.stage===0&&championshipUnlockProgress(battleBadgesValue).left===0){
      nativeTitles=normalizeNativeTitleProgress({...nativeTitles,championship:{...nativeTitles.championship,stage:1}});nativeMessages=enqueueChampionshipLetter(1);}
    nativeOpening=normalizeNativeOpening(saved.progression.nativeOpening);
    registeredSpeciesValue = Object.freeze([...saved.progression.registeredSpecies]);
    battleEconomy = normalizeBattleEconomyState(saved.battleEconomy);
    gameplayRng = candidate.rng;
    huntPersistentState = candidate.huntHistory;
    raising = repairStrollLogNames(candidate.production);
    burstEvolution = normalizeBurstEvolution(saved.progression.burstEvolution ?? null);
    syncLevels = saved.progression.syncLevels===undefined?null:normalizeSyncLevels(saved.progression.syncLevels);lastSyncGains=null;
    tamerTalents = saved.progression.tamerTalents===undefined?null:normalizeTamerTalents(saved.progression.tamerTalents);lastTamerGain=null;rankShown=null;
    tamerSupplies = saved.progression.tamerSupplies===undefined?null:normalizeTamerSupplies(saved.progression.tamerSupplies);
    // WAVE_RUN_20261118: a run saved mid-wave resumes before that wave (the fight is fought again; its drops were
    // never dropped, so nothing is paid twice); a run saved between waves resumes there.
    {const saved_=normalizeWaveRun(saved.progression.waveRun);
      waveRun=saved_&&saved_.status==='FIGHTING'&&saved_.wave>0?normalizeWaveRun({...saved_,status:'REST'}):saved_;pendingWave=null;lastWaveFinish=null;}
    worldSurvival=normalizeWorldSurvival(saved.progression.worldSurvival);
    arenaRecord=normalizeArenaRecord(saved.progression.arenaRecord);evolutionPins=normalizeEvolutionPins(saved.progression.evolutionPins);
    firstSteps=normalizeFirstSteps(saved.progression.firstSteps);
    journey = saved.progression.journey===undefined?null:normalizeJourney(saved.progression.journey);pendingTower=null;lastTowerResult=null;tacticPractice=null;pendingSpar=null;lastSparResult=null;
    migrateLegacyBurstPartners();
    if (realtime) {
      // The clock shows the device's time; the time the game was closed is caught up below (catchUpRanch).
      realtimeAge.clear(); realtimeWake.clear(); realtimeSyncAt = -Infinity;
      realtimeLastMs = Date.parse(saved.updatedAt);
      ranchFrameMs = Number.isFinite(realtimeLastMs) ? realtimeLastMs : null;
      if (!(realtimeLastMs <= realNowMs())) realtimeLastMs = realNowMs();
      syncRealtimeClock(realNowMs(), { rollForward: true });
    }
    applyPartnerStatRulesToAll();
    raisingHand=null;raisingActors.clear();trainingClocks.clear();raisingAgeRemainder=0;
    instanceIdentity = candidate.identity;
    selectedCreatureId = null;
    friendsPlaytest = saved.flags.friendsPlaytest ?? null;
    onlineBindReward = saved.flags.onlineBindReward ?? null;
    // A stored id wins; an older save keeps the one this session gave it (a tutorial boundary re-applies data).
    if (saved.flags.saveId != null) { saveId = saved.flags.saveId; saveIdStored = true; }
    else if (saveId === null) { saveId = newSaveId(); saveIdStored = false; }
    openShopAndHunt({ shopSnapshot: saved.shop });
    // The welcome tickets ride the next save; an unsaved grant is simply granted again.
    // Restored before the cage editor: royal cages count as copies of their base cage (DIAMOND_ECONOMY_20261102).
    cyberGacha=grantGachaWelcome(saved.progression.cyberGacha??null).state;
    draftRoyalEditions=null;pendingRoyalEdition=null;automationEvents=[];resetAutoCare();
// Owner 2026-11-04: the 10 x 10 hex land (20 cells, rows bought with diamonds) belongs to the product
    // economy, not only to the playtest; tamer rank no longer sets the cell count there.
    cageEdit = loadCageEditor(saved.cageEdit);
    freeBattleMenu=saved.progression.freeBattleMenu??null;
    battleTactics=normalizeBattleTactics(saved.progression.battleTactics);
    trainingTendencies=normalizePartnerTendencies(saved.progression.trainingTendencies);

    initializeNativeRaisingHome({tutorialBoundary});
    // At load, once the foods and partners stand on the ranch, so a save written before the first ranch frame already
    // holds the time the game was closed.
    if (realtime) catchUpRanch(realNowMs(), { loaded: true });
    if (candidate.firstPartnerReturned) {
      const id=creature.creatureId,speciesIndex=creature.nativeProfile.fields['000'];
      if(normalizeSyncLevels(syncState()).partners[id])syncLevels=reconcileSyncRebirth(syncState(),id,
        Math.max(0,((creature.nativeProfile.narrowFields?.['03c']??0)<<24)>>24),{preserveLevel:true});
      const kept=syncLevelOf(id);
      raisingLifecycleMessage=Object.freeze({kind:'RETURNED',instanceId:id,target:speciesIndex,partnerName:partnerName(id),speciesIndex,
        speciesId:`championship:creature:species-${String(speciesIndex).padStart(3,'0')}`,cause:null,protectedRebirth:false,
        firstPartner:true,preservedLevel:kept.level,preservedStar:kept.star});
      savePort.markDirty();
    }
    selectedDatabaseSpeciesIndex = null;
    resetExpedition();
  }

  async function hydrateSavedGame(saved,candidate,options={}) {
    arenaBattleCountedAttempts.clear();
    if(session){const closing=session;session=null;await closing.dispose();battlePartyIds=null;}
    await openSession(seededRealmPort(candidate.snapshot));
    applySavedGameData(saved,candidate,options);
  }

  // Sponsor stake contracts (OWNER_APPROVED_ADAPTATION 2026-11-09, AWAKENING_OVERDRIVE_20261109). The armed contract
  // takes its stake with the match's own entry (`sponsor.begin`) and pays at its settlement (`sponsor.settle`), in
  // the same wallet commit; a match left unfinished keeps the stake.
  let lastSponsorSettlement=null,sponsorMatchOdds=null,lastSponsorRefusal=null;
  /**
   * Whether the armed contract may ride a match of `kind` (FREE / TITLE / CHAMPIONSHIP / ARENA) at these odds:
   * {ok, odds} or {ok:false, reason, cap?}. The contract stays armed when it is refused.
   */
  function sponsorAdmission(armed,kind,odds,bits){
    if(!armed)return {ok:false,reason:'NO_CONTRACT'};
    const cap=SPONSOR_STAKE_CAPS[kind]??SPONSOR_STAKE_CAPS.FREE;
    if(armed.stake>cap)return {ok:false,reason:'OVER_CAP',cap};
    if(sponsorContractsSignedOn(burstState(),localDayNumber(realNowMs()))>=SPONSOR_DAILY_LIMIT)return {ok:false,reason:'DAILY_LIMIT'};
    if(odds&&!odds.accepted)return {ok:false,reason:'FOE_TOO_WEAK'};
    if(bits<armed.stake)return {ok:false,reason:'NOT_ENOUGH_BITS'};
    return {ok:true};
  }
  function refuseSponsor(armed,admission){
    lastSponsorRefusal=armed&&admission.reason!=='NO_CONTRACT'?Object.freeze({contractId:armed.contractId,stake:armed.stake,reason:admission.reason,cap:admission.cap??null}):null;
  }
  function sponsorReward(reward,partyIds){
    const gains=[];
    for(const instanceId of partyIds??[]){
      const view=partnerAwakeningView(instanceId),focus=view?.forms.find(f=>f.form===view.focus)??null,profile=partnerProfile(instanceId);
      if(!focus||!profile)continue;
      if(reward.awakeningPoints>0){
        // The point row furthest behind on the focus form takes the points.
        const row=[...focus.rows].filter(r=>BURST_CONDITION_IDS.includes(r.id)).sort((a,b)=>a.current/a.value-b.current/b.value)[0];
        if(row){const next=structuredClone(profile),field=BURST_CONDITION_FIELDS[BURST_CONDITION_IDS.indexOf(row.id)];
          next.fields[field]=((next.fields[field]>>>0)+reward.awakeningPoints)>>>0;
          writeRaisingNativeProfile(instanceId,normalizeNativeIndividualProfile(next),{markDirty:false});
          gains.push(Object.freeze({instanceId,points:reward.awakeningPoints,condition:row.id}));}
      }
      if(reward.awakeningPercent>0){
        const fed=feedAwakeningEnergy(burstState(),instanceId,focus.form,{amount:reward.awakeningPercent});
        if(fed){burstEvolution=fed;gains.push(Object.freeze({instanceId,percent:reward.awakeningPercent,form:focus.form}));}
      }
    }
    if(reward.shard){
      const shard=['metal:emma-shard','metal:beta-shard'][Math.floor(productRoll(0x51)*2)];
      cyberGacha=grantGachaMetal(gachaState(),shard,1);gains.push(Object.freeze({metal:shard}));
    }
    return Object.freeze(gains);
  }
  function applyBattleTransaction(result, individualResults=[], preparedRng=null, burstForms=[], sponsor=null, skillCards=null) {
    if(tutorialBaseline)return {ok:false,reason:'INTERACTIVE_TUTORIAL_ISOLATED'};
    if (!result.ok || result.duplicate) return result;
    const before = battleEconomy;
    const beforeCreature=creature,beforeRaising=raising,beforeRegistered=registeredSpeciesValue;
    const beforeRng=gameplayRng;
    const beforeBadges = battleBadgesValue;
    const beforeRank=tamerRankValue,beforeTitles=nativeTitles,beforeMessages=nativeMessages,beforeRun=championshipRun;
    const beforeGacha=cyberGacha,beforeGachaDrop=lastBattleGachaDrop,beforeBurst=burstEvolution,beforeBurstUnlocks=lastBurstUnlocks,beforeSponsor=lastSponsorSettlement;
    const beforeSync=syncLevels,beforeSyncGains=lastSyncGains,beforeTalents=tamerTalents,beforeTamerGain=lastTamerGain,beforeSupplies=tamerSupplies;
    const expectedBits = requireShop().getBits();
    // One rollback for both ways this can fail. The wallet is committed last, so
    // until it succeeds every one of these is still the pre-transaction value.
    const rollback = () => {
      battleEconomy = before;
      creature=beforeCreature;raising=beforeRaising;registeredSpeciesValue=beforeRegistered;
      gameplayRng=beforeRng;
      battleBadgesValue = beforeBadges;
      tamerRankValue=beforeRank;nativeTitles=beforeTitles;nativeMessages=beforeMessages;championshipRun=beforeRun;
      cyberGacha=beforeGacha;lastBattleGachaDrop=beforeGachaDrop;burstEvolution=beforeBurst;lastBurstUnlocks=beforeBurstUnlocks;lastSponsorSettlement=beforeSponsor;
      syncLevels=beforeSync;lastSyncGains=beforeSyncGains;tamerTalents=beforeTalents;lastTamerGain=beforeTamerGain;tamerSupplies=beforeSupplies;
    };
    battleTransactionActive = true;
    try {
      // Publish the wallet only after its matching transaction state exists.
      // A synchronous observer therefore sees one consistent app snapshot.
      battleEconomy = result.state;
      if(preparedRng)gameplayRng=preparedRng;
      for(const entry of individualResults)writeRaisingNativeProfile(entry.instanceId,entry.nativeProfile,{markDirty:false});
      // Sync EXP for the partners that fought a settled owned-party match (never password or link battles).
      const syncKind=SYNC_KIND_BY_MODE[result.receipt?.mode];
      // A wave of a story or challenge run pays nothing here: its drops and its EXP are settled by the run (WAVE_RUN_20261118).
      const sparBout=(pendingSpar?.attemptId!=null&&pendingSpar.attemptId===result.receipt?.attemptId)
        ||(pendingWave?.attemptId!=null&&pendingWave.attemptId===result.receipt?.attemptId);
      if(result.receipt?.status==="SETTLED"&&syncKind&&individualResults.length&&!sparBout)
        grantBattleSync(individualResults.map(entry=>entry.instanceId),{kind:syncKind,won:result.receipt.won===true,attemptId:result.receipt.attemptId??null,
          cardPercent:skillCards?.syncPercent??0});
      // Battles and wins are awakening conditions; the ranch partners also train once after the match.
      queueRanchTraining();refreshAwakeningSigns(individualResults.map(entry=>entry.instanceId),{publish:false});
      // A form the player's partner burst into this match is registered in the encyclopedia.
      for(const form of burstForms)registeredSpeciesValue=registerNativeBookSpecies(registeredSpeciesValue,form);
      if (result.receipt?.status === "SETTLED") {
        nativeTitles=applyNativeBattleRecord(nativeTitles,result.receipt);
        // A tournament round is not a title on its own: the payout gate and the
        // title result both read the whole run, so settleChampionship resolves
        // it once the last round is in.
        const r=championshipAttemptId===result.receipt.attemptId?null
          :openChampionshipByTitles(resolveNativeTitleResult({rank:tamerRankValue,category:result.receipt.mode,matchIndex:result.receipt.matchIndex,
            won:battleBadgesValue,...nativeTitles,rounds:[result.receipt.won?1:0]}));
        if(r){
        // TAMER_RANK_UNIFIED_20261216: the promotion letter goes out only when the one rank the player sees rose.
        const shownRank=tamerRank();
        battleBadgesValue=[...r.won];tamerRankValue=r.rank;
        nativeTitles=normalizeNativeTitleProgress({...nativeTitles,registered:r.registered,championship:r.championship,feeWaiver:r.feeWaiver});
        if(r.rankNotice!==null&&tamerRank()>shownRank)nativeMessages=enqueueNativeRaisingMessage(nativeMessages,r.rankNotice);
        // The Championship has opened: a letter in the ranch says so.
        if(r.championshipNotice===1){nativeMessages=enqueueChampionshipLetter(1);championshipOpenedBy=result.receipt.attemptId;}
        }
      }
      // Cyber Gachapon: a won settled match drops tickets, and an armed bounty
      // beacon multiplies this match's purse (OWNER_APPROVED_ADAPTATION 2026-10-29).
      let wallet=result.wallet;
      if(result.receipt?.status==="SETTLED"&&result.receipt.won&&!sparBout){
        const purse=Math.max(0,result.wallet-expectedBits);
        // FOUNDER_ECONOMY_20261220: a title won before has no purse either, so the beacon stays armed for a real match.
        const titleReplay=syncKind==='TITLE'&&result.receipt.payout===0;
        const drop=settleGachaBattleWin(gachaState(),{bits:purse,random:gachaRandom,spendBeacon:Boolean(syncKind)&&!titleReplay,day:journeyLocalDay()});
        // 賞金獵人 (the trader's keystone, TAMER_TALENTS_T5_20261118): the beacon's extra Bits are half as large again.
        const hunterBits=drop.bonusBits>0&&hasKeystone(talentState(),'trader.bountyHunter')?Math.floor(drop.bonusBits*KEYSTONE_RULES.bountyHunterPercent/100):0;
        cyberGacha=drop.state;wallet=Math.min(BITS_WALLET_CAP,result.wallet+drop.bonusBits+hunterBits);
        // The trader talent 賞金: +5 % a rank on a won owned-party match's purse (never password or link battles).
        const beaconWallet=wallet,talentBits=syncKind?Math.floor(purse*talent('battleBitsPercent')/100):0;
        wallet=Math.min(BITS_WALLET_CAP,wallet+talentBits);
        // The trader's skill cards thrown in this won match (ROADMAP_R4_20261118): Bits on the purse, crystals, a ticket.
        const talentWallet=wallet,cards=syncKind?skillCards:null,cardBits=cards?.bitsPercent>0?Math.floor(purse*cards.bitsPercent/100):0;
        wallet=Math.min(BITS_WALLET_CAP,wallet+cardBits);
        const cardCrystals=addSyncCrystals(cards?.crystals??0);
        let cardTickets=0;
        // REWARD_LOOPHOLES_20261221: the 幸運籤 ticket is a win drop too, so it shares the day's ten.
        if(cards?.ticketPercent>0&&gachaRandom()*100<cards.ticketPercent){const grant=grantWinTickets(cyberGacha,1,journeyLocalDay());cyberGacha=grant.state;cardTickets=grant.granted;}
        // GACHA_FULL_EFFECTS_20261109: the beacon's extra battles/wins and race/faction points land on every
        // partner who fought, in this same transaction (the rollback restores them with the rest).
        if(drop.battles||drop.exp)for(const entry of individualResults){
          const current=gachaProfile(entry.instanceId)??entry.nativeProfile;
          writeRaisingNativeProfile(entry.instanceId,normalizeNativeIndividualProfile(beaconBattleWords(current,drop)),{markDirty:false});
        }
        lastBattleGachaDrop=Object.freeze({attemptId:result.receipt.attemptId??null,tickets:drop.tickets,bonusBits:beaconWallet-result.wallet,talentBits:talentWallet-beaconWallet,
          cardBits:wallet-talentWallet,cardCrystals,cardTickets,beacon:drop.beacon,metals:drop.metals,
          battles:drop.battles,exp:drop.exp});
      }
      const armed=sponsorContractOf(burstState());
      if(sponsor?.begin&&armed){
        const odds=sponsorMatchOdds,admission=sponsorAdmission(armed,sponsor.kind,odds,wallet);
        if(admission.ok){
          wallet-=armed.stake;
          burstEvolution=withSponsorSigned(withSponsorEscrow(withSponsorContract(burstState(),null),{...armed,attemptId:sponsor.begin,
            foeBoostPercent:sponsorContract(armed.contractId)?.condition.foeBoostPercent??0,...(odds?.bonus?{oddsBonus:true}:{})}),localDayNumber(realNowMs()));
          lastSponsorRefusal=null;
        } else refuseSponsor(armed,admission);
      }
      if(sponsor?.begin)sponsorMatchOdds=null;
      const escrow=sponsorEscrowOf(burstState());
      if(sponsor?.settle&&escrow&&escrow.attemptId===result.receipt?.attemptId){
        const settled=settleSponsorContract(escrow,{won:result.receipt.won===true,...(sponsor.settle.stats??{}),foeBoostPercent:escrow.foeBoostPercent});
        wallet=Math.min(BITS_WALLET_CAP,wallet+settled.payout);
        burstEvolution=withSponsorEscrow(burstState(),null);
        const gains=settled.met?sponsorReward(settled.reward,sponsor.settle.partyIds):Object.freeze([]);
        lastSponsorSettlement=Object.freeze({attemptId:escrow.attemptId,contractId:escrow.contractId,stake:escrow.stake,met:settled.met,payout:settled.payout,gains});
      }
      const committed = requireShop().applyBitsTransaction({ expectedBits, bits: wallet });
      if (!committed.ok) {
        rollback();
        return Object.freeze({ ok: false, reason: committed.reason });
      }
      if (battleBadgesValue !== beforeBadges) applyProgression();
      interactionCount += 1;
      savePort.markDirty();
      return result;
    } catch (error) {
      // The title/rank writers run between the economy state and the wallet
      // commit. A throw there used to leave the attempt settled with its payout
      // never credited -- the one shape of this transaction that loses a
      // player's prize. Unwind to the pre-transaction state and let the error
      // out unchanged; a caller that saw an exception must not also inherit a
      // half-applied match.
      rollback();
      throw error;
    } finally {
      battleTransactionActive = false;
    }
  }

  return Object.freeze({
    savePort,
    // Core consumers share this draw boundary; projections receive copies.
    nextGameplayRandom,
    getGameplayRngState: gameplayRngSnapshot,
    getHuntPersistentState: () => structuredClone(huntPersistentState),

    hasSave() {
      return savePort.read().present;
    },

    inspectSave() {
      return savePort.read();
    },

    /** PL-011: from the title only, put the last good save back over one that cannot be read. */
    restoreSaveBackup() {
      if(session)return Object.freeze({ok:false,reason:'SESSION_ACTIVE'});
      return savePort.restoreBackup();
    },

    getCreature() {
      return creature;
    },

    /** Data Arena entry rights (Owner 2026-11-02): Dex-registered species and the partners held on the ranch now. */
    getDataArenaProgress() {
      // Current membership only: a starter that disappeared or was released keeps
      // its save record but is no longer a raising instance, so it earns no bonus.
      const held = (session ? listRaisingInstances(instanceSources()) : []).map(({ speciesId, instanceId, displayName, source }) => ({
        speciesId,
        instanceId,
        displayName: displayName ? raisingDisplayName({ displayName, speciesId, source }) : null,
        trainingTendency: trainingTendencies[instanceId]?.kind ?? null,
        tactic: effectiveBattleTactic(instanceId)
      }))
        .filter((entry) => /^species-\d{3}$/.test(entry.speciesId ?? "")).map((entry) => Object.freeze(entry));
      return Object.freeze({ trainerName:nativeOpening?.trainerName ?? '', registeredSpecies: Object.freeze([...registeredSpeciesValue]), ownedSpecies: Object.freeze([...new Set(held.map((entry) => entry.speciesId))]),
        ownedInstances: Object.freeze(held) });
    },

    getSession() {
      return session;
    },

    getSnapshot() {
      return session ? session.getRaisingHomeSnapshot() : null;
    },

    getInteractionCount() {
      return interactionCount;
    },

    async newGame({trainerName=null,eggName=null,eggSpeciesIndex=0}={}) {
      if(tutorialTransitionActive||tutorialCommitActive)return null;
      if (huntCommitActive) return null;
      const opening=trainerName===null?null:normalizeNativeOpening({version:1,trainerName:trainerName.trim(),tutorialStep:null});
      const givenName=eggName===null?null:normalizeProductGivenName(eggName);
      if(givenName!==null&&givenName.length>5)throw new TypeError('INVALID_NATIVE_OPENING_EGG_NAME');
      if(!Number.isInteger(eggSpeciesIndex)||eggSpeciesIndex<0||eggSpeciesIndex>7)throw new TypeError('INVALID_STARTER_EGG_SELECTION');
      // Species choice must retain the existing R2 starter slot identity, just
      // as evolution changes its species without creating a second resident.
      const startingIdentity={
        ...selectPhase1FirstCreature(catalog,{residentId:`resident:species-${String(eggSpeciesIndex).padStart(3,'0')}`}),
        creatureId:selectPhase1FirstCreature(catalog).creatureId
      };
      const initialRng = createClockChannelRng(rngClock());
      const initialHuntHistory = createNativeHuntPersistentState();
      if (session) await this.dispose();
      arenaBattleCountedAttempts.clear();
      if(!await savePort.acquireSession())throw new Error('另一個分頁正在遊玩。請先關閉該分頁，再開始遊戲。');
      try {savePort.clear();}catch(error){await savePort.releaseSession();throw error;}
      let nativeProfile = createNativeRaisingStarter(initialRng,eggSpeciesIndex);
      if(givenName!==null)nativeProfile=Object.freeze({...nativeProfile,name:givenName});
      creature = Object.freeze({ ...startingIdentity, displayName:nativeProfile.name, nativeProfile });
      revision = 0;
      interactionCount = 0;
      tamerRankValue = 0;rankShown = null;
      battleBadgesValue = [];
      wornTitle = wornFrame = null;
      nativeTitles=createNativeTitleProgress();
      championshipRun=null;
      nativeMessages=createNativeRaisingMessages();
      nativeOpening=opening;
      cyberGacha=grantGachaWelcome(null).state;
      burstEvolution=withBurstMigrated(createBurstEvolutionState());
      // FULL_LINE_FUSION_20270102: the opening partner starts protected by the ordinary player lock
      // (1 tap to unlock once other partners join, instead of an unremovable hard restriction).
      syncLevels=setPartnerLocked(createSyncLevelState(),creature.creatureId,true);lastSyncGains=null;tamerTalents=null;lastTamerGain=null;tamerSupplies=null;waveRun=null;pendingWave=null;lastWaveFinish=null;worldSurvival=null;arenaRecord=null;evolutionPins=null;journey=null;pendingTower=null;lastTowerResult=null;tacticPractice=null;pendingSpar=null;lastSparResult=null;battleTactics={};trainingTendencies={};
      tutorialBaseline=null;tutorialExitRequest=null;tutorialPendingOpening=null;tutorialOfferEligible=opening!==null;
      // The goal line belongs to a game a player started (it has a tamer name); a bare harness game has none.
      firstSteps=opening!==null?createFirstSteps():null;tutorialGraduationNotice=null;
      registeredSpeciesValue = Object.freeze([]);
      battleEconomy = createBattleEconomyState();
      gameplayRng = initialRng;
      huntPersistentState = initialHuntHistory;
      await openSession(createChampionshipSavePortR2());
      const creatureIds = session.getRaisingHomeSnapshot().residents.map((r) => r.residentId);
      raising = createRaisingProductionState({ cageIds, creatureIds });
      raisingHand=null;raisingActors.clear();trainingClocks.clear();raisingAgeRemainder=0;
      instanceIdentity = createRaisingInstanceIdentityState(instanceSources());
      selectedCreatureId = null;
      friendsPlaytest = null;
      onlineBindReward = null;
      saveId = newSaveId(); saveIdStored = false;
      openShopAndHunt({newSave:true});
      cageEdit = createCageEditRuntime({ initializeOriginal: true, publicTestGrid: productLand, initialTamerRank: tamerRank() });
      rebuildFreeBattleMenu();
      initializeNativeRaisingHome();
      selectedDatabaseSpeciesIndex = null;
      resetExpedition();
      // Real time: the first day starts at the device's current time.
      if (realtime) { realtimeAge.clear(); realtimeWake.clear(); realtimeSyncAt = -Infinity; realtimeLastMs = realNowMs(); ranchFrameMs = null; syncRealtimeClock(realtimeLastMs, { rollForward: true }); }
      return { creature, snapshot: session.getRaisingHomeSnapshot(), raising };
    },

    /** Restore a previously saved standalone game. Returns null when there is
     *  nothing loadable, so the shell can fall back to New Game rather than
     *  stranding the player on an error. */
    /**
     * Whether the stored save can actually be opened.
     *
     * `savePort.read()` reports `present` for anything that deserializes as JSON,
     * which is a weaker test than the R2 layer applies: a save written before a
     * schema change can be present and still be rejected by
     * restoreRaisingHomeSnapshotR2. Offering Continue on `present` alone therefore
     * enables a button that is guaranteed to fail. This dry-runs the same restore
     * the real load performs, changing no state, so the title screen can tell the
     * truth about what the button will do.
     */
    canContinue() {
      const read = savePort.read();
      if (!read.present) return Object.freeze({ loadable: false, reason: read.error ?? null });
      try {
        restoreCandidate(read.save);
        return Object.freeze({ loadable: true, reason: null });
      } catch (error) {
        return Object.freeze({ loadable: false, reason: error.message });
      }
    },

    async continueGame() {
      if(tutorialTransitionActive||tutorialCommitActive)return null;
      if (huntCommitActive) return null;
      if(!await savePort.acquireSession())throw new Error('另一個分頁正在遊玩。請先關閉該分頁，再繼續遊戲。');
      let read = savePort.read({adopt:true});
      if (!read.present) {if(!session)await savePort.releaseSession();return null;}
      let candidate;
      try {candidate=restoreCandidate(read.save);}catch(error){if(!session)await savePort.releaseSession();throw error;}
      const migration=migrateFriendsPlaytestDiamonds(read.save.flags.friendsPlaytest,playtestPolicy);
      if(migration.changed){
        // Grant+marker are one durable transaction before hydration. Failure
        // leaves the original save intact and never exposes spendable credit.
        const status=savePort.save({...requestFromSavedGame(read.save,candidate),
          revision:(read.save.progression.revision??0)+1,friendsPlaytest:migration.state});
        if(status.phase!=='SAVED'){
          savePort.discardPendingWrite();if(!session)await savePort.releaseSession();
          throw new Error('TEST_DIAMOND_MIGRATION_SAVE_FAILED');
        }
        read=savePort.read({adopt:true});
        if(!read.present){if(!session)await savePort.releaseSession();throw new Error('TEST_DIAMOND_MIGRATION_READ_FAILED');}
      }
      tutorialOfferEligible=false;tutorialPendingOpening=null;tutorialExitRequest=null;
      tutorialBaseline=interactiveTutorialInProgress(read.save.progression.nativeOpening)
        ?retainTutorialBaseline(requestFromSavedGame(read.save,candidate)):null;
      saveId=null;saveIdStored=false; // this save's id comes from it, or is given fresh
      await hydrateSavedGame(read.save,candidate,{tutorialBoundary:tutorialBaseline!==null});
      if(tutorialBaseline){
        if(tutorialHuntStep(nativeOpening.checkpoint)?.screen==='HUNT_FIELD'){
          tutorialTransitionActive=true;
          try{tutorialHuntCandidate=await prepareTutorialHunt();}finally{tutorialTransitionActive=false;}
        }
        if(tutorialBattleStep(nativeOpening.checkpoint)?.screen.startsWith('BATTLE_')){
          tutorialTransitionActive=true;
          try{tutorialBattleCandidate=await prepareTutorialBattle();}finally{tutorialTransitionActive=false;}
        }
        restoreTutorialScreen();restoreInteractiveTutorialActor();
      }
      return { creature, snapshot: session.getRaisingHomeSnapshot(), save: read.save, raising };
    },

    dispatch(command) {
      return dispatchRaisingHomeCommand(command);
    },

    getRaisingState() {
      return raising;
    },

    getRaisingGroundSupport(x,y){return readRaisingGroundSupport(raisingGround,x,y);},

    getRaisingActorFrame(instanceId) {
      const actor=nativeRaisingActor(instanceId);
      const profile=raisingNativeProfile(instanceId);
      return actor&&profile ? Object.freeze({
        ...projectNativeRaisingActor(actor),
        // Presentation only: on its way to look at a newly opened passage.
        visitingPassage:Boolean(actor.explorationVisit&&actor.explorationRoute?.length),
        // Current and maximum HP for frame readers. These reads do not create
        // a second HP owner; the recovery-cage stars do not read them.
        currentHp:profile.fields["050"],
        maxHp:profile.fields["058"],
        // The map the partner lives on: a royal cage (Owner 2026-11-03) runs by its base cage's rules
        // (cageDefinitionIndex) but is drawn and named as itself.
        cageMapDefinitionIndex:raisingGround?.placement?.(actor.cageInstanceId)?.fieldDefinitionIndex??actor.cageDefinitionIndex??null
      }) : null;
    },

    getRaisingFoodFrame() {
      return Object.freeze(raisingFoods.filter(f=>f.present).map(f=>Object.freeze({slot:f.slot,cageDefinitionIndex:f.cageDefinitionIndex,
        positionQ12:Object.freeze([...f.positionQ12]),heightQ12:f.heightQ12,protein:f.protein,kind:f.kind,remaining:f.remaining,
        freshness:f.freshness,quarter:foodVisualQuarter(f)})));
    },

    getRaisingWasteFrame(){
      return Object.freeze(raisingWaste.filter(w=>w.present).map(w=>{
        // The visual follows only the machine already clearing this exact record.
        // No extra key, clock, inventory change or early removal.
        const key=autoCare.wasteKeys.get(w);
        let sweep=null;
        if(key)for(const bot of autoCare.cleaners.values()){
          if(bot.mode!=='SWEEP'||bot.target?.key!==key)continue;
          sweep=Object.freeze({x:bot.x,y:bot.y,progress:Math.min(1,bot.sweep/AUTO_CARE_RULES.sweepSeconds)});
          break;
        }
        return Object.freeze({slot:w.slot,speciesIndex:w.speciesIndex,cageDefinitionIndex:w.cageDefinitionIndex,
          present:true,positionQ12:Object.freeze([...w.positionQ12]),...(sweep?{sweep}:{})});
      }));
    },
    getRaisingLifecycleFrame(){
      const evolving=[...raisingActors].find(([,actor])=>actor.evolution);
      return Object.freeze({confirmation:raisingDayConfirmation,day:raisingDayTransition?Object.freeze({...raisingDayTransition,
        calendar:(realtime?projectWeeklyRaisingCalendar:projectNativeRaisingCalendar)({...requireSession().getRaisingHomeSnapshot(),progressCounter:tamerRank(),
          won:battleBadgesValue,registered:nativeTitles.registered,championship:nativeTitles.championship})}):null,
        evolution:evolving?Object.freeze({instanceId:evolving[0],...projectNativeRaisingActor(evolving[1]).evolution}):null,
        mailbox:nativeMessages,message:raisingLifecycleMessage});
    },
    hasRaisingPresentation(){return tutorialBaseline!==null||raisingDayConfirmation||raisingDayTransition!==null||nativeMessages.activeId!==null||[...raisingActors.values()].some(a=>a.evolution);},
    // Arcade evolution (Owner 2026-10-28): the clock driver multiplies the frames
    // it hands advanceRaisingPresentation by this rate. Only a running evolution
    // with nothing else on screen is sped; its phase counts, its single RNG draw
    // and the frozen ranch around it are unchanged -- only wall time shrinks.
    raisingPresentationRate(){
      const evolving=tutorialBaseline===null&&!raisingDayTransition&&nativeMessages.activeId===null
        &&[...raisingActors.values()].some(a=>a.evolution&&!a.evolution.choicePending);
      if(!evolving)raisingEvolutionRate=1;
      return raisingEvolutionRate;
    },
    setRaisingEvolutionPlayback(rate){
      if(!Number.isFinite(rate))return false;
      raisingEvolutionRate=Math.min(8,Math.max(1,Math.round(rate)));return true;
    },
    requestRaisingDayEnd(){
      if(this.hasRaisingPresentation()||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME)return false;
      // Real time has no day to end: the toolbar entry lets the partners rest instead.
      if(realtime)return restRaisingPartners().accepted;
      raisingDayConfirmation=true;publishRaising();return true;
    },
    confirmRaisingDayEnd(accepted){
      if(!raisingDayConfirmation||typeof accepted!=='boolean')return false;
      raisingDayConfirmation=false;
      if(accepted)return this.endDay();
      publishRaising();return true;
    },
    selectRaisingEvolutionChoice(instanceId,target){
      const actor=raisingActors.get(instanceId);
      if(!actor||!selectNativeRaisingEvolutionChoice(actor,target,{next:nextGameplayRandom}))return false;
      savePort.markDirty();publishRaising();return true;
    },
    advanceRaisingPresentation({frames}={}) {
      if(!Number.isInteger(frames)||frames<0||frames>120)throw new TypeError('INVALID_RAISING_PRESENTATION_FRAMES');
      if(tutorialBaseline)return advanceInteractiveRaising(frames);
      if(raisingDayTransition){for(let i=0;i<frames&&raisingDayTransition;i++){
        if(raisingDayTransition.phase==='calendar'||(raisingDayTransition.phase==='saving'&&raisingDayTransition.savePhase==='SAVE_FAILED'))break;
        raisingDayTransition.frames++;
        if(raisingDayTransition.phase==='fade-out'&&raisingDayTransition.frames>=8){raisingDayTransition.phase='saving';raisingDayTransition.frames=0;const status=this.save();raisingDayTransition.savePhase=status.phase;}
        else if(raisingDayTransition.phase==='saving'&&raisingDayTransition.savePhase==='SAVED'){raisingDayTransition.phase='calendar-in';raisingDayTransition.frames=0;}
        else if(raisingDayTransition.phase==='calendar-in'&&raisingDayTransition.frames>=16){raisingDayTransition.phase='calendar';raisingDayTransition.frames=0;}
        else if(raisingDayTransition.phase==='calendar-out'&&raisingDayTransition.frames>=16){settleRaisingOvernight();raisingDayTransition.phase='fade-in';raisingDayTransition.frames=0;}
        else if(raisingDayTransition.phase==='fade-in'&&raisingDayTransition.frames>=8){raisingDayTransition=null;this.prepareMorningMessages();}
      }
        publishRaising();return true;
      }
      if(nativeMessages.activeId!==null){nativeMessages=normalizeNativeRaisingMessages({...nativeMessages,activeFrames:Math.min(61,nativeMessages.activeFrames+frames)});publishRaising();return true;}
      const entry=[...raisingActors].find(([,actor])=>actor.evolution);if(!entry)return false;
      const [id,actor]=entry;
      for(let i=0;i<frames&&actor.evolution;i++){
        const profileBefore=evolutionSourceProfile(id);
        const departedName=partnerName(id);
        const departedSpecies=profileBefore?.fields?.['000']??actor.speciesIndex;
        const result=stepNativeRaisingEvolution(actor,profileBefore,{next:nextGameplayRandom});
        if(!actor.evolution)raisingEvolutionRate=1;
        if(result.changed){writeRaisingNativeProfile(id,result.profile);if(rebirthReservation?.instanceId===id)rebirthReservation=null;}
        if(result.disappeared){
          const prior=requireSession().getRaisingHomeSnapshot();
          if(prior.residents.some(r=>r.residentId===id))requireSession().commitRaisingResidentRelease([id],prior.revision);
          raising=releaseRaisingMembership(raising,id);delete raisingPoolSlots[id];raisingActors.delete(id);
          if(selectedCreatureId===id)selectedCreatureId=null;
          raisingLifecycleMessage=Object.freeze({kind:'DISAPPEARED',instanceId:id,partnerName:departedName,
            speciesIndex:departedSpecies,speciesId:`championship:creature:species-${String(departedSpecies).padStart(3,'0')}`,
            cause:result.departureCause??'LIFETIME_END',protectedRebirth:false,preservedLevel:null,preservedStar:null,target:-1});
          storeNativeRaisingHome();savePort.markDirty();break;
        }
        // Owner 2026-11-03: a new form stays up a while before any night nap, like a fresh hatch.
        if(result.evolved&&result.event.target>=8)realtimeWake.set(id,realNowMs()+REALTIME_WAKE_SECONDS*1000);
      if(result.evolved&&result.event.target>=8)notifyMilestone({type:'evolution',targetSpeciesIndex:result.event.target});
        if(result.evolved)settleCatalystReservation(id);
        if(result.evolved){const event=result.event;
          let preservedLevel=null,preservedStar=null;
          // The first partner keeps its level at every rebirth the player did not choose (Owner 2026-12-27).
          const keepsLevel=event.target<8&&(Boolean(event.protectedRebirth)||(isFirstPartner(id)&&event.departureCause!=='PLAYER_REBIRTH'));
          if(keepsLevel){
            // The Sync Level and stars stay whole while the native rebirth counter is taken over.
            const rebornCycles=Math.max(0,((result.profile.narrowFields?.['03c']??0)<<24)>>24);
            syncLevels=reconcileSyncRebirth(syncState(),id,rebornCycles,{preserveLevel:true});
            const kept=syncOf(syncLevels,id);
            preservedLevel=kept.level;preservedStar=kept.star;
          }
          raisingLifecycleMessage=Object.freeze({kind:event.target<8?'REBORN':'EVOLVED',instanceId:id,target:event.target,
            partnerName:departedName,speciesIndex:event.oldSpecies,
            speciesId:`championship:creature:species-${String(event.oldSpecies).padStart(3,'0')}`,
            cause:event.target<8?(event.departureCause??'LIFETIME_END'):null,
            protectedRebirth:keepsLevel,firstPartner:isFirstPartner(id),
            preservedLevel,preservedStar,
            // Display only: the persistent stats before and after the form write, plus open-evolution causal summary.
            oldSpecies:event.oldSpecies,stats:evolutionStatChange(profileBefore,result.profile),
            openEvolution:event.openEvolution??null,
            causalLine:event.openEvolution?formatEvolutionCausalLine(event.openEvolution):null});
          if(event.productRouteId){const productEvolutionBranches=[...new Set([...(raising.nativeHome?.productEvolutionBranches??[]),event.productRouteId])];
            raising=Object.freeze({...raising,nativeHome:normalizeNativeRaisingHome({...raising.nativeHome,productEvolutionBranches})});}
          else if(event.target>=8&&!event.inherited&&event.oldSpecies>=8){
            const rules=PRODUCT_GROWTH_RULES.rules[event.oldSpecies-8]??[];
            const matchedIndex=Number.isInteger(event.index)&&event.index>=0&&rules[event.index]?.target===event.target
              ?event.index:rules.findIndex(rule=>rule?.target===event.target);
            if(matchedIndex>=0){
              const branches=[...new Set([...(raising.nativeHome?.evolutionBranches??[]),(event.oldSpecies-8)*5+growthBranchHistoryIndex(event.oldSpecies,matchedIndex)])];
              raising=Object.freeze({...raising,nativeHome:normalizeNativeRaisingHome({...raising.nativeHome,evolutionBranches:branches})});
            } else {
              const discoveredEvolutionRoutes=[...new Set([...(raising.nativeHome?.discoveredEvolutionRoutes??[]),`${event.oldSpecies}:${event.target}`])];
              raising=Object.freeze({...raising,nativeHome:normalizeNativeRaisingHome({...raising.nativeHome,discoveredEvolutionRoutes})});
            }
          }
          savePort.markDirty();}
      }
      publishRaising();return true;
    },
    acknowledgeRaisingCalendar(){
      if(raisingDayTransition?.phase!=='calendar')return false;
      raisingDayTransition.phase='calendar-out';raisingDayTransition.frames=0;publishRaising();return true;
    },

    beginRaisingHand(instanceId,pointer){
      if(tutorialBaseline){
        if(instanceId!==creature.creatureId||raisingHand||!tutorialInput(pointer?.checkpoint,"carry","hand")
          ||!Number.isFinite(pointer?.x)||!Number.isFinite(pointer?.y))return false;
        raisingHand={id:instanceId,mode:1,elapsed:0,held:true,inside:true,origin:{...pointer},pointer:{...pointer},tutorialKey:raisingActors.get(instanceId).tutorialCheckpointKey};
        return true;
      }
      if(raisingHand||this.hasRaisingPresentation()||huntCommitActive||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME
        ||!raisingGround||!raisingActors.has(instanceId)||!Number.isFinite(pointer?.x)||!Number.isFinite(pointer?.y))return false;
      const point={...pointer,x:Math.floor(pointer.x),y:Math.floor(pointer.y)};
      // Only a hand that takes hold wakes it; a tap on release of this press is the same handling, not a second one.
      const disturbed=wakeRealtimePartner(instanceId,{disturb:true});
      raisingHand={id:instanceId,mode:1,elapsed:0,held:true,inside:true,origin:{...point},pointer:{...point},previous:{...point},disturbed};return true;
    },
    updateRaisingHand(instanceId,pointer){
      if(tutorialBaseline&&!tutorialInput(pointer?.checkpoint,"carry","hand"))return false;
      if(raisingHand?.id!==instanceId||!Number.isFinite(pointer?.x)||!Number.isFinite(pointer?.y))return false;
      raisingHand.pointer={...pointer,x:Math.floor(pointer.x),y:Math.floor(pointer.y)};raisingHand.inside=pointer.inside!==false;return true;
    },
    endRaisingHand(instanceId,{cancelled=false,checkpoint=null,reason=null}={}){
      if(tutorialBaseline){
        if(raisingHand?.id!==instanceId||!tutorialInput(checkpoint,"carry","hand"))return false;
        const actor=raisingActors.get(instanceId),hand=raisingHand;raisingHand=null;
        if(cancelled){actor.tutorialViewRevision=(actor.tutorialViewRevision??0)+1;tutorialRaisingIdle(actor);const recovery=nativeOpening.checkpoint.stage==="raising-recovery-drop";
          tutorialRaisingPosition(actor,recovery?280:150,recovery?110:100,recovery?1:35);if(recovery){actor.state=15;actor.sequenceId=null;}publishRaising();return true;}
        if(hand.mode!==3)return false;
        const released=tutorialRaisingRelease(actor);publishRaising();return released;
      }
      if(raisingHand?.id!==instanceId)return false;
      if(cancelled&&raisingHand.mode===1){raisingHand=null;return true;}
      if(cancelled&&reason==='viewport-resize'&&raisingHand.mode===3){
        const actor=raisingActors.get(instanceId);
        if(actor&&cancelNativeRaisingCarry(actor)){
          raisingHand=null;publishRaising();return true;
        }
        // Missing rollback data must never route a resize into normal drop.
        return false;
      }
      raisingHand.held=false;advanceRaisingHand();publishRaising();return true;
    },
    beginRaisingCarry(instanceId,pointer){
      if(this.hasRaisingPresentation()||huntCommitActive||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME||!raisingGround
        ||!Number.isFinite(pointer?.x)||!Number.isFinite(pointer?.y))return false;
      const actor=raisingActors.get(instanceId);
      if(!actor||!raisingNativeProfile(instanceId)||[...raisingActors.values()].some(a=>a.state===6))return false;
      wakeRealtimePartner(instanceId,{disturb:true});
      const p=beginNativeRaisingCarry(actor,raisingNativeProfile(instanceId),pointer,{ground:raisingGround,foods:raisingFoods,rng:{next:nextGameplayRandom}});if(!p)return false;
      actor.carryCameraX=pointer.cameraX??0;writeRaisingNativeProfile(instanceId,p);savePort.markDirty();publishRaising();return true;
    },
    updateRaisingCarry(instanceId,pointer){
      if(tutorialBaseline)return false;
      const actor=raisingActors.get(instanceId);if(actor?.state!==6||!Number.isFinite(pointer?.x)||!Number.isFinite(pointer?.y))return false;
      actor.carryPointer={x:pointer.x,y:pointer.y};actor.carryCameraX=pointer.cameraX??actor.carryCameraX;return true;
    },
    releaseRaisingCarry(instanceId,{cancelled=false,reason=null}={}){
      if(tutorialBaseline)return false;
      const actor=raisingActors.get(instanceId),profile=raisingNativeProfile(instanceId);if(!actor||!profile)return false;
      if(cancelled&&reason==='viewport-resize'){
        if(!cancelNativeRaisingCarry(actor))return false;
        publishRaising();return true;
      }
      const p=releaseNativeRaisingCarry(actor,profile);if(!p)return false;
      writeRaisingNativeProfile(instanceId,p);interactionCount++;savePort.markDirty();publishRaising();return true;
    },
    // OVL18 02119280..021192A0: settled ground determines native membership.
    // This binds position/membership only; training-module reaction/effect
    // programs after 021192A8 remain a separate lifecycle boundary.
    moveRaisingResidentToGround(instanceId,{x,y}={}) {
      if(this.hasRaisingPresentation()||huntCommitActive||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME||!raisingGround
        ||!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>=raisingGround.pixelWidth)return false;
      const cage=raisingGround.cageAt(x,y),actor=raisingActors.get(instanceId);
      if(!cage||!actor?.positionQ12||raisingGround.readTerrain(Math.trunc(x/8),Math.trunc(y/8))===1)return false;
      const profile=raisingNativeProfile(instanceId);if(!profile)return false;
      if(actor.speciesIndex>=8){const woke=wakeNativeRaisingActor(actor,profile,raisingFoods,{next:nextGameplayRandom});if(woke)writeRaisingNativeProfile(instanceId,woke);
        else interruptNativeRaisingFeeding(actor,raisingFoods,{next:nextGameplayRandom});}
      const previousDefinition=actor.cageDefinitionIndex;
      actor.positionQ12=[Math.trunc(x)*4096,Math.trunc(y)*4096,0];actor.destinationQ12=[...actor.positionQ12];
      actor.cageDefinitionIndex=cage.definitionIndex;actor.cageInstanceId=cage.instanceId;
      if(actor.speciesIndex>=8)writeRaisingNativeProfile(instanceId,enterNativeRaisingCage(actor,raisingNativeProfile(instanceId),{
        previousDefinition,ground:raisingGround,foods:raisingFoods,season:requireSession().getRaisingHomeSnapshot().season,trainingCooldown:realtime}, {next:nextGameplayRandom}));
      storeNativeRaisingPositions();storeNativeRaisingHome();interactionCount++;savePort.markDirty();publishRaising();return true;
    },

    treatRaisingResident(instanceId,kind,checkpoint=null) {
      wakeRealtimePartner(instanceId);
      if(tutorialBaseline){
        const illness=kind===1,action=illness?"illness":"injury";
        if((kind!==0&&kind!==1)||instanceId!==creature.creatureId||!tutorialInput(checkpoint,action,illness?"medicine":"woundMedicine"))return {ok:false};
        const actor=raisingActors.get(instanceId),result=tutorialRaisingTreat(actor,raisingNativeProfile(instanceId),kind,{next:nextGameplayRandom});
        if(!result)return {ok:false};
        writeRaisingNativeProfile(instanceId,result.profile,{markDirty:false});
        tutorialNext(illness?"raising-illness-wait":"raising-injury-wait");
        return {ok:true,applied:true,success:result.success,consumed:false};
      }
      if(this.hasRaisingPresentation()||huntCommitActive||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME||!raisingGround
        ||(kind!==0&&kind!==1))return Object.freeze({ok:false,reason:'HOME_REQUIRED'});
      const actor=raisingActors.get(instanceId),profile=raisingNativeProfile(instanceId);
      if(!actor||!profile)return Object.freeze({ok:false,reason:'UNKNOWN_RESIDENT'});
      const stock=requireShop().toSave().quantities[RAISING_TOOL_SHOP_RECORDS[kind===0?'woundMedicine':'medicine']];
      const admission=nativeTreatmentAdmission({species:actor.speciesIndex,state:ranchCagePropUseOf(actor)?1:actor.state,condition:profile.fields[kind===0?'134':'138'],stock});
      if(!admission.dispatch)return Object.freeze({ok:false,reason:stock<1?'EMPTY':'EGG'});
      const result=treatNativeRaisingActor(actor,profile,kind,{foods:raisingFoods,ground:raisingGround,rng:{next:nextGameplayRandom}});
      if(result.profile!==profile)writeRaisingNativeProfile(instanceId,result.profile);
      // Commit the corresponding individual/reaction before inventory observers
      // run, so they cannot save a debited item with the old condition fields.
      if(admission.consume&&!shop.consumeRaisingMedicine(kind).ok)throw new Error('RAISING_MEDICINE_INVENTORY_DRIFT');
      if(result.applied||admission.consume){interactionCount++;savePort.markDirty();publishRaising();}
      payTamerExp(0,{daily:'CARE'}); // a care action: 2 tamer EXP, at most 60 a day
      return Object.freeze({ok:true,consumed:admission.consume,applied:result.applied,success:result.success});
    },

    cleanRaisingFood({x,y,checkpoint=null}={}) {
      if(tutorialBaseline){
        if(!tutorialInput(checkpoint,"clean","clean")||!Number.isFinite(x)||!Number.isFinite(y))return false;
        const actor=raisingActors.get(creature.creatureId),mask=Math.max(0,nativeOpening.checkpoint.message-1);
        const targets=[[100,120,15,17],[160,100,6,10],[80,80,15,17]],[dx,dy]=tutorialBoardOffset();
        const hit=targets.findIndex(([px,py,l,r],i)=>!(mask&(1<<i))&&!actor.tutorialCleanPending[i]&&x-dx>=px-l&&x-dx<=px+r&&y-dy>=py-19&&y-dy<=py+5);
        if(hit<0)return false;
        actor.tutorialCleanPending[hit]=1;
        [raisingFoods[0],raisingWaste[0],raisingFoods[1]][hit].present=false;publishRaising();return true;
      }
      if(this.hasRaisingPresentation()||huntCommitActive||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME||!Number.isFinite(x)||!Number.isFinite(y))return false;
      // 02121308 and live body +5A: inclusive native box [-6,-19,10,5].
      const waste=raisingWaste.find(w=>w.present&&x>=(w.positionQ12[0]>>12)-6&&x<=(w.positionQ12[0]>>12)+10&&y>=(w.positionQ12[1]>>12)-19&&y<=(w.positionQ12[1]>>12)+5);
      if(waste){waste.present=false;raisingDirtySignals.set(waste.cageInstanceId??waste.cageDefinitionIndex,{dirtyRemoved:true});storeNativeRaisingHome();interactionCount++;savePort.markDirty();publishRaising();return true;}
      const food=raisingFoods.find(f=>f.present&&x>=(f.positionQ12[0]>>12)-15&&x<=(f.positionQ12[0]>>12)+17
        &&y>=(f.positionQ12[1]>>12)-19&&y<=(f.positionQ12[1]>>12)+5);
      if(!food)return false;
      food.present=false;
      if(food.freshness<=0)raisingDirtySignals.set(food.cageInstanceId??food.cageDefinitionIndex,{dirtyRemoved:true});
      for(const actor of raisingActors.values())if(actor.foodSlot===food.slot)removeNativeRaisingFoodTarget(actor,raisingFoods,{next:nextGameplayRandom});
      payTamerExp(0,{daily:'CARE'});
      storeNativeRaisingHome();interactionCount++;savePort.markDirty();publishRaising();return true;
    },

    placeRaisingFood({x,y,protein=false,checkpoint=null}={}) {
      for(const id of raisingActors.keys())wakeRealtimePartner(id);
      if(tutorialBaseline){
        const [dx,dy]=tutorialBoardOffset();
        // ONBOARDING_FIRST_TEN_20261211: the lesson says "tap by its feet". The meat still lands on the ring, but a
        // tap anywhere around the partner counts (it stands about 30 px from the ring; a finger is not a stylus).
        if(protein||!tutorialInput(checkpoint,"feed","feed")||!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x-dx-100)>TUTORIAL_FEED_REACH||Math.abs(y-dy-120)>TUTORIAL_FEED_REACH)return {ok:false,reason:"TUTORIAL_TARGET_REQUIRED"};
        const actor=raisingActors.get(creature.creatureId);
        raisingFoods=[createNativeRaisingFood({slot:0,cageDefinitionIndex:35,positionQ12:tutorialPointQ12(100,120)})];
        if(!tutorialRaisingFeed(actor,raisingNativeProfile(creature.creatureId),raisingFoods)){raisingFoods=[];return {ok:false,reason:"TUTORIAL_FOOD_TARGET_UNAVAILABLE"};}
        tutorialNext("raising-feed-eat");return {ok:true,slot:0};
      }
      if(this.hasRaisingPresentation()||huntCommitActive||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME)return Object.freeze({ok:false,reason:"HOME_REQUIRED"});
      if(!raisingGround)return Object.freeze({ok:false,reason:"NATIVE_RANCH_REQUIRED"});
      if(!Number.isFinite(x)||!Number.isFinite(y)||typeof protein!=="boolean"||x<0||x>=raisingGround.pixelWidth)return Object.freeze({ok:false,reason:"INVALID_POSITION"});
      const cage=raisingGround.cageAt(x,y);
      if(!cage||raisingGround.readTerrain(Math.trunc(x/8),Math.trunc(y/8))===1)return Object.freeze({ok:false,reason:"INVALID_GROUND"});
      // Food's native touch box is inclusive; a touch already on an object
      // cannot place a second object or consume another inventory unit.
      const px=Math.trunc(x),py=Math.trunc(y);
      if(raisingFoods.some(f=>f.present&&(f.cageInstanceId??f.cageDefinitionIndex)===(cage.instanceId??cage.definitionIndex)&&px>=(f.positionQ12[0]>>12)-15&&px<=(f.positionQ12[0]>>12)+17
        &&py>=(f.positionQ12[1]>>12)-19&&py<=(f.positionQ12[1]>>12)+5))return Object.freeze({ok:false,reason:"FOOD_AT_POINT"});
      const used=new Set(raisingFoods.filter(f=>f.present).map(f=>f.slot)),slot=Array.from({length:10},(_,i)=>i).find(i=>!used.has(i));
      if(slot===undefined)return Object.freeze({ok:false,reason:"FOOD_POOL_FULL"});
      if(requireShop().toSave().quantities[protein?1:0]<1)return Object.freeze({ok:false,reason:"EMPTY"});
      const food=createNativeRaisingFood({slot,cageDefinitionIndex:cage.definitionIndex,cageInstanceId:cage.instanceId,positionQ12:[px*4096,py*4096,0],protein});
      raisingFoods=raisingFoods.filter(f=>f.present);raisingFoods.push(food);storeNativeRaisingHome();
      const consumed=shop.consumeRaisingFood(protein);
      if(!consumed.ok)throw new Error("RAISING_FOOD_INVENTORY_DRIFT");
      interactionCount++;savePort.markDirty();publishRaising();
      payTamerExp(0,{daily:'CARE'});
      return Object.freeze({ok:true,slot,owned:consumed.owned});
    },

    subscribeRaising(listener) {
      if(typeof listener!=="function")throw new TypeError("RAISING_LISTENER_REQUIRED");
      raisingListeners.add(listener);return ()=>raisingListeners.delete(listener);
    },

    touchRaisingEgg(instanceId,expectedCheckpoint=null) {
      if(tutorialBaseline){
        if(tutorialPendingOpening||tutorialTransitionActive||tutorialCommitActive
          ||nativeOpening?.checkpoint?.stage!=="raising-hatch"||!expectedCheckpoint
          ||!sameInteractiveTutorialCheckpoint(nativeOpening.checkpoint,expectedCheckpoint)
          ||instanceId!==creature.creatureId||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME)return false;
        return requestNativeTutorialHatch(raisingActors.get(instanceId));
      }
      if(huntCommitActive || screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME)return false;
      const actor=nativeRaisingActor(instanceId);
      return actor ? touchNativeRaisingEgg(actor) : false;
    },

    getInstanceIdentityState() { return instanceIdentity; },

    getRanchCapacity() {
      return Object.freeze({used:ranchUsedG(),max:ranchCapacityG(),landBonus:ranchLandBonusG()});
    },
    getRaisingInstances() {
      requireSession();
      return cachedRaisingInstances().slice();
    },

    getRanchExplorationFrame() {
      if(tutorialBaseline||!raisingGround?.navigation)return null;
      const nav=raisingGround.navigation,state=raising?.nativeHome?.discoveries;
      const instances=new Map(cachedRaisingInstances().map(p=>[p.instanceId,p]));
      return Object.freeze({
        connections:nav.connections,boundaries:nav.boundaries.map(({id,reason})=>({id,reason})),
        // A captured partner without a nickname has displayName null: name it as every other screen does.
        pending:state?.pending.map(p=>{const entry=instances.get(p.partnerId);
          return {...p,name:entry?localizeSpeciesCodes(raisingDisplayName(entry)):null};})??[],
        collected:state?.collected??0,
        walkers:[...raisingActors].filter(([,a])=>a.explorationRoute?.length).map(([id,a])=>({id,target:a.explorationTarget}))
      });
    },

    refreshRanchDiscoveries() {
      if(!session||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME||this.hasRaisingPresentation())return false;
      return true;
    },

    collectRanchDiscoveries() {
      if(!session||tutorialBaseline||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME
        ||this.hasRaisingPresentation()||battleTransactionActive||huntCommitActive)return {ok:false,reason:'UNAVAILABLE'};
      storeNativeRaisingPositions();storeNativeRaisingHome();
      const state=raising.nativeHome?.discoveries,waiting=pendingStrollEntries(raising.nativeHome?.strollLog);
      if(!state?.pending.length&&!waiting.length)return {ok:false,reason:'EMPTY'};
      // Speculative inventory has no live Hunt binding or observers.
      const candidate=createShopRuntime({snapshot:requireShop().toSave(),allowRepeatedCages:playtestPolicy?.enabled===true,
        allItemsVisible:playtestPolicy?.shopOpen===true,progression:progressionContext()});
      // Owner 2026-11-03: what each tool gained, so the toolbar can count up (+4 ▲) at once.
      const accepted=[],claimed=[],gains={},toolOfRecord=Object.fromEntries(Object.values(STROLL_REWARDS).filter(r=>r.record!==undefined).map(r=>[r.record,r.tool]));
      const gain=(tool,n)=>{if(tool&&n>0)gains[tool]=(gains[tool]??0)+n;};
      for(const entry of state?.pending??[]){
        const reward=RANCH_DISCOVERY_REWARDS[entry.kind];
        if(reward.bits){
          const before=candidate.getBits();
          if(before+reward.bits>BITS_WALLET_CAP)continue;
          candidate.creditBits(reward.bits);accepted.push(entry.id);gain('bits',reward.bits);
        }else{
          const record=getShopRecord(reward.record);
          if(candidate.toSave().quantities[reward.record]+reward.quantity>record.maxOwned)continue;
          candidate.receiveNativeGift(reward.record,reward.quantity);accepted.push(entry.id);gain(toolOfRecord[reward.record],reward.quantity);
        }
      }
      for(const entry of waiting){
        const spec=STROLL_REWARDS[entry.reward];
        if(spec.bits){
          const amount=Math.round(spec.bits*entry.quantity*(100+talent('strollBitsPercent'))/100); // 鑑價: +10 % a rank
          if(candidate.getBits()+amount>BITS_WALLET_CAP)continue;
          candidate.creditBits(amount);claimed.push(entry.id);gain('bits',amount);
        }else{
          const record=getShopRecord(spec.record);
          if(candidate.toSave().quantities[spec.record]+entry.quantity>record.maxOwned)continue;
          candidate.receiveNativeGift(spec.record,entry.quantity);claimed.push(entry.id);gain(spec.tool,entry.quantity);
        }
      }
      if(!accepted.length&&!claimed.length)return {ok:false,reason:'INVENTORY_FULL'};
      const nextRaising=Object.freeze({...raising,nativeHome:normalizeNativeRaisingHome({
        ...raising.nativeHome,...(state?{discoveries:removeCollectedDiscoveries(state,accepted)}:{}),
        ...(claimed.length?{strollLog:claimStrollEntries(raising.nativeHome.strollLog,claimed)}:{})})});
      // Cyber Gachapon: every fifth journal find is a milestone worth 3 tickets, once.
      let nextGacha=gachaState(),journalTickets=0;
      for(let mark=Math.floor((state?.collected??0)/5)+1;mark<=Math.floor((nextRaising.nativeHome.discoveries?.collected??0)/5);mark++){
        const claim=claimGachaReward(nextGacha,`journal:${mark*5}`,3);nextGacha=claim.state;journalTickets+=claim.granted;
      }
      const status=savePort.save({...liveSaveRequest(revision+1),raising:nextRaising,shop:candidate.toSave(),cyberGacha:nextGacha});
      if(status.phase!=='SAVED'){savePort.discardPendingWrite();return {ok:false,reason:'SAVE_FAILED'};}
      raising=nextRaising;cyberGacha=nextGacha;
      shop=createShopRuntime({snapshot:candidate.toSave(),huntInventory,allowRepeatedCages:playtestPolicy?.enabled===true,
        allItemsVisible:playtestPolicy?.shopOpen===true,progression:progressionContext()});
      applyMappedHuntInventoryFromShop(shop,huntInventory);bindShopRuntime();revision++;
      // The toolbar badges and the bag read the Shop: tell them now, then say what each tool gained.
      const frame=shop.getFrame();
      emitPartnerLife({kind:'collected',gains:Object.freeze({...gains})});
      for(const listener of [...shopListeners])try{listener(frame);}catch{/* observers never break the shop */}
      publishRaising();return {ok:true,collected:accepted.length+claimed.length,remaining:raising.nativeHome.discoveries?.pending.length??0,
        gachaTickets:journalTickets,gains:Object.freeze({...gains})};
    },

    // Partner life (Owner 2026-10-28). Readers are pure; the two writers below
    // use the same save path as the discoveries above.
    isPartnerLifeEnabled(){return partnerLife===true;},
    getPartnerReading(instanceId){return partnerLife?partnerReading(instanceId):null;},
    getPartnerLifeFrame(){
      if(!partnerLife)return null;
      return Object.freeze({greetings:Object.freeze(partnerLifeState.greetings.map(g=>Object.freeze({a:g.a,b:g.b,relation:g.relation,frames:g.frames}))),
        events:Object.freeze([...partnerLifeState.events]),log:raising?.nativeHome?.strollLog??null});
    },
    subscribePartnerLife(listener){
      if(typeof listener!=='function')throw new TypeError('A partner life observer must be a function');
      partnerLifeListeners.add(listener);return ()=>partnerLifeListeners.delete(listener);
    },
    /** CAGE_PROPS_20261222: the player tapped a cage's furniture; the nearest free partner of that cage goes to use it. */
    callRaisingPartnerToProp(instanceId,prop){
      if(!productLand||!session||!raisingGround||tutorialBaseline||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME)return false;
      return callPartnerToCageProp(instanceId,prop,{ground:raisingGround,actors:raisingActors.values(),request:requestNativeRaisingSequence})!==null;
    },
    /** A tap on a partner: its mood emote, and +1 affection (field 020) at most once per cooldown. */
    touchRaisingPartner(instanceId){
      const disturbed=wakeRealtimePartner(instanceId,{disturb:true})||(raisingHand?.id===instanceId&&raisingHand.disturbed===true);
      if(!partnerLife||!session||tutorialBaseline||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME)return null;
      const actor=nativeRaisingActor(instanceId),profile=raisingNativeProfile(instanceId),reading=partnerReading(instanceId,actor);
      if(!reading)return null;
      // A partner woken in the night is cross, not pleased: no affection and no mood emote for that tap.
      if(disturbed)return Object.freeze({...reading,gained:0,disturbed:true});
      const at=Date.now(),c=this.getCalendar(),dayKey=strollDayKey({season:c.season,day:c.dayOfSeason});
      let gained=0;
      if(raising?.nativeHome&&reading.affection<100&&canTapAffection(raising.nativeHome.strollLog,instanceId,at)){
        const next=structuredClone(profile);next.fields['020']=Math.min(100,(next.fields['020']|0)+PARTNER_LIFE_RULES.tapAffection);
        writeRaisingNativeProfile(instanceId,normalizeNativeIndividualProfile(next),{markDirty:false});gained=PARTNER_LIFE_RULES.tapAffection;
        raising=Object.freeze({...raising,nativeHome:normalizeNativeRaisingHome({...raising.nativeHome,strollLog:recordTap(raising.nativeHome.strollLog,instanceId,at,dayKey)})});
        savePort.markDirty();
      }
      const after=partnerReading(instanceId,actor)??reading;
      emitPartnerLife({kind:'tap',partnerId:instanceId,mood:after.mood,icon:after.icon,habitat:after.habitat,gained});
      publishRaising();
      return Object.freeze({...after,gained});
    },
    /** Pay one stroll find now (also the QA seam): reward kind and quantity 1 or 2. */
    grantStrollDiscoveryReward({partnerId,reward,quantity=1,partnerB=null,relation=null}={}){
      if(!partnerLife||!session||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME)return {ok:false,reason:'UNAVAILABLE'};
      const actor=nativeRaisingActor(partnerId);if(!actor||actor.speciesIndex<8)return {ok:false,reason:'NO_PARTNER'};
      if(partnerB!==null&&!nativeRaisingActor(partnerB))return {ok:false,reason:'NO_PARTNER'};
      const c=this.getCalendar();
      return grantStrollDiscoveryReward({partnerId,partnerB,relation:partnerB?(relation==='rival'?'rival':'friendly'):null,reward,quantity,
        cage:actor.cageDefinitionIndex,calendar:{season:c.season,day:c.dayOfSeason,minute:c.clockMinutes}});
    },

    resolveRaisingInstance(instanceId) {
      requireSession();
      return resolveRaisingInstance(instanceSources(), instanceId);
    },

    getCalendar() {
      const snapshot = requireSession().getRaisingHomeSnapshot();
      return projectWorldClockDisplay(snapshot);
    },

    getBattleSchedule() { return battleSchedule(); },

    getTitleProgress(){return Object.freeze({...nativeTitles,rank:tamerRank(),won:Object.freeze([...battleBadgesValue])});},
    getRaisingMailbox(){return nativeMessages;},
    getOpeningState(){return nativeOpening;},

    getInteractiveTutorial() {
      const opening=nativeOpening?.version===2?nativeOpening:tutorialPendingOpening;
      if(!opening)return null;
      const checkpoint=opening.checkpoint,step=tutorialStep(checkpoint),actor=raisingActors.get(creature?.creatureId);
      const mask=checkpoint.stage==="raising-clean"?Math.max(0,checkpoint.message-1):0;
      const [dx,dy]=tutorialBoardOffset();
      const targets=(step?.action==="feed"?[[100,120]]:step?.action==="clean"?[[100,112],[160,92],[80,72]].filter((_,i)=>!(mask&(1<<i))):step?.cage===1?[[280,100]]:step?.cage===15?[[380,132]]:[])
        .map(([x,y])=>[x+dx,y+dy]);
      return Object.freeze({checkpoint,finished:['declined','completed'].includes(checkpoint.stage),textId:step?.textId??null,
        dialogue:step?.dialogue??false,action:step?.action??null,waiting:Boolean(step?.wait)||checkpoint.stage==="raising-hatch"&&Boolean(actor&&(actor.eggPhase!==0||actor.pendingHatch)),
        // PLAY_FINDINGS_20261222: a move Ai-chan shows is something to watch, and a catch on its way home is no partner to wait for.
        waitingFor:["rope","pull","hand"].includes(step?.demo)?"watch":checkpoint.stage==="hunt-return-wait"?"caught":"partner",
        tool:step?.tool??"hand",menuEntry:step?.menuEntry??'hunt',selectTool:step?.action!=="select",
        targets:Object.freeze(targets.map(Object.freeze)),cameraX:actor?.tutorialCameraX??0,viewRevision:actor?.tutorialViewRevision??0,
        boundary:step?.boundary??false,pendingSave:tutorialPendingOpening!==null,restoring:tutorialTransitionActive,
        available:!step?.boundary});
    },
    selectInteractiveTutorialTool(tool,checkpoint){
      if(!tutorialInput(checkpoint))return false;
      const step=tutorialRaisingStep(nativeOpening.checkpoint),actor=raisingActors.get(creature.creatureId);
      if(step.tool!==tool)return false;actor.tutorialSelectedTool=tool;
      if(step.action==="select")tutorialNext(step.next);else publishRaising();return true;
    },
    panInteractiveTutorial({x,checkpoint,tool}={}){
      if(!tutorialInput(checkpoint,"camera","hand")||tool!=="hand"||!Number.isFinite(x)||x<100)return false;
      tutorialNext("raising-carry-intro");return true;
    },
    openInteractiveTutorialMenu(entry,checkpoint){
      if(entry==='battle'){
        if(!tutorialExpeditionInput(checkpoint,'menu')||checkpoint.stage!=='raising-battle-ready'||screens.current()!=='RAISING_HOME')return false;
        return (async()=>{
        tutorialTransitionActive=true;publishRaising();
        try{tutorialBattleCandidate=await prepareTutorialBattle();}
        finally{tutorialTransitionActive=false;publishRaising();}
        tutorialNext('battle-kind-intro');return true;
        })();
      }
      if(entry!=="hunt"||!tutorialInput(checkpoint,"menu"))return false;
      tutorialNext("raising-gate-wait");return true; // Gate16 adapter is the next bounded slice.
    },

    getInteractiveTutorialBattle(){
      if(!tutorialBaseline||!tutorialBattleCandidate)return null;
      const step=tutorialBattleStep(nativeOpening.checkpoint);if(!step?.screen.startsWith('BATTLE_'))return null;
      const {runtime,individuals}=tutorialBattleCandidate;
      // Reload projects the previously judged verdict, without rerunning combat.
      return {runtime,individuals,step,match:runtime.getChosenMatch(),
        participants:individuals.map(({instanceId,speciesId})=>({instanceId,speciesId})),
        outcome:step.verdict?{ended:true,reason:nativeOpening.checkpoint.message===1?'TIME_UP':'TEAM_DOWN',verdict:step.verdict,winningTeam:step.winningTeam}:null};
    },
    interactiveBattleInput(action,value,checkpoint){
      if(!tutorialBattleInput(checkpoint,action))return false;
      const step=tutorialBattleStep(checkpoint);
      if(action==='kind'&&value!=='TITLE_MATCH'||action==='match'&&value!==61)return false;
      if(action==='member'){
        if(!Number.isInteger(value)||value<0||value>2)return false;
        const mask=checkpoint.message^(1<<value);
        tutorialNext(mask===7?'battle-options-intro':'battle-party-select',mask===7?0:mask);return true;
      }
      if(action==='judged'||action==='end')return false;
      if(action==='start')tutorialBattleCandidate.runtime.startMatch();
      tutorialNext(step.next);return true;
    },
    finishInteractiveTutorialBattle(expected){
      if(!tutorialBattleInput(expected,'judged')||!tutorialBattleCandidate)return false;
      const runtime=tutorialBattleCandidate.runtime,result=runtime.getSettlementResult(),outcome=runtime.outcome();
      if(!result.ended||result.matchIndex!==61||result.mode!==1||result.battleType!==0)return false;
      const stage={TEAM_ZERO_AHEAD:'battle-result-win',TEAM_ONE_AHEAD:'battle-result-loss',LEVEL:'battle-result-draw'}[outcome.verdict];
      if(!stage)return false;
      if(!['TIME_UP','TEAM_DOWN'].includes(outcome.reason))return false;
      tutorialNext(stage,outcome.reason==='TIME_UP'?1:0);return true;
    },
    endInteractiveTutorialBattle(expected){
      if(!tutorialBattleInput(expected,'end'))return false;
      tutorialNext('raising-after-battle');return true;
    },

    // Main offers this only for loopback new games, including the explicit review preview.
    // A Continue session (including every V1 legacy cursor) cannot opt in.
    offerInteractiveTutorial() {
      requireSession();
      if(!tutorialOfferEligible||nativeOpening?.version!==1||nativeOpening.tutorialStep!==null)
        return Object.freeze({ok:false,reason:"INTERACTIVE_TUTORIAL_NEW_GAME_REQUIRED"});
      if(tutorialBaseline||tutorialTransitionActive||tutorialCommitActive||battleTransactionActive
        ||battleEconomy.active||huntCommitActive||huntRuntime||screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME
        ||this.hasRaisingPresentation())return Object.freeze({ok:false,reason:"INTERACTIVE_TUTORIAL_UNSAFE_ENTRY"});
      storeNativeRaisingPositions();storeNativeRaisingHome();
      const request=liveSaveRequest();
      savePort.prepare(request); // Strict normal-save validation before isolation.
      tutorialBaseline=retainTutorialBaseline(request);tutorialOfferEligible=false;
      const status=commitTutorialOpening(interactiveOpening({stage:"invitation",message:0}));
      return Object.freeze({ok:status.phase==="SAVED",status,tutorial:this.getInteractiveTutorial()});
    },

    async chooseInteractiveTutorial(accepted,expectedCheckpoint=null) {
      requireSession();
      if(typeof accepted!=="boolean")throw new TypeError("INTERACTIVE_TUTORIAL_BOOLEAN_REQUIRED");
      if(!tutorialBaseline||tutorialPendingOpening||tutorialTransitionActive||tutorialCommitActive
        ||nativeOpening?.checkpoint?.stage!=="invitation")
        return Object.freeze({ok:false,reason:"INTERACTIVE_TUTORIAL_CHOICE_UNAVAILABLE"});
      if(expectedCheckpoint&&!sameInteractiveTutorialCheckpoint(nativeOpening.checkpoint,expectedCheckpoint))
        return Object.freeze({ok:false,reason:"INTERACTIVE_TUTORIAL_STALE_CHECKPOINT"});
      const next=interactiveOpening({stage:accepted?"raising-intro":"declined",message:0});
      if(!accepted) {
        // Restore via the same hydration as Continue before committing the exit.
        // Until a successful save, the baseline and pending exit remain isolated.
        const {save:normal}=savePort.prepare({...tutorialBaseline,nativeOpening,revision});
        const candidate=restoreCandidate(normal);
        tutorialTransitionActive=true;
        try {await hydrateSavedGame(normal,candidate,{tutorialBoundary:true});}
        finally {tutorialTransitionActive=false;}
      }
      const status=commitTutorialOpening(next);
      return Object.freeze({ok:status.phase==="SAVED",status,tutorial:this.getInteractiveTutorial()});
    },

    async exitInteractiveTutorial(expectedCheckpoint) {
      requireSession();
      if(!tutorialBaseline||tutorialPendingOpening||tutorialTransitionActive||tutorialCommitActive)
        return Object.freeze({ok:false,reason:"INTERACTIVE_TUTORIAL_EXIT_UNAVAILABLE"});
      if(!sameInteractiveTutorialCheckpoint(nativeOpening.checkpoint,expectedCheckpoint))
        return Object.freeze({ok:false,reason:"INTERACTIVE_TUTORIAL_STALE_CHECKPOINT"});
      // TUTORIAL_GRADUATION_20261211: leaving early keeps what was done so far.
      const status=await leaveInteractiveTutorial(interactiveOpening({stage:"declined",message:0}),nativeOpening.checkpoint.stage);
      return Object.freeze({ok:status.phase==="SAVED",status,tutorial:this.getInteractiveTutorial()});
    },

    acknowledgeInteractiveTutorial(expectedCheckpoint) {
      requireSession();
      if(!tutorialBaseline||tutorialPendingOpening||tutorialTransitionActive||tutorialCommitActive
        ||!tutorialStep(nativeOpening?.checkpoint)?.dialogue)
        return Object.freeze({ok:false,reason:"INTERACTIVE_TUTORIAL_ACK_UNAVAILABLE"});
      if(!sameInteractiveTutorialCheckpoint(nativeOpening.checkpoint,expectedCheckpoint))
        return Object.freeze({ok:false,reason:"INTERACTIVE_TUTORIAL_STALE_CHECKPOINT"});
      const message=nativeOpening.checkpoint.message+1;
      const step=tutorialStep(nativeOpening.checkpoint);
      const next=interactiveOpening(message<step.texts.length||step.action?{stage:nativeOpening.checkpoint.stage,message}:{stage:step.next,message:0});
      if(next.checkpoint.stage==='completed')return (async()=>{
        const status=await leaveInteractiveTutorial(next,'completed');
        return Object.freeze({ok:status.phase==='SAVED',status,tutorial:this.getInteractiveTutorial()});
      })();
      const status=commitTutorialOpening(next);
      return Object.freeze({ok:status.phase==="SAVED",status,tutorial:this.getInteractiveTutorial()});
    },


    /**
     * The guided tutorial's cursor and the line it is on. The step catalogue is
     * built from the observed original run; the wording is product copy. New
     * games still start with no cursor, so this reads null until a caller opens
     * the tutorial — turning it on for every new game is a separate change that
     * has to move the existing flows with it.
     */
    getTutorial(){
      const step=nativeOpening?.tutorialStep;
      if(step===null||step===undefined)return null;
      if(step>=TUTORIAL_STEP_COUNT)return Object.freeze({step,finished:false,available:false,reason:'TUTORIAL_CURSOR_REQUIRES_TRACE'});
      if(tutorialFinished(step))return Object.freeze({step,finished:true,phase:null,textId:null,line:null,prompt:null,expected:null});
      const record=tutorialStepAt(step);
      return Object.freeze({step,finished:false,phase:record.phase,textId:record.textId,
        line:tutorialLine(record.textId),prompt:tutorialPrompt(record.advance),expected:record.advance});
    },

    beginTutorial(){
      requireSession();
      if(!nativeOpening)return Object.freeze({ok:false,reason:'TUTORIAL_REQUIRES_OPENING'});
      if(nativeOpening.version===2||tutorialBaseline)return Object.freeze({ok:false,reason:'INTERACTIVE_TUTORIAL_OWNS_OPENING'});
      nativeOpening=normalizeNativeOpening({...nativeOpening,tutorialStep:createTutorialCursor()});
      savePort.markDirty();publishRaising();
      return Object.freeze({ok:true,tutorial:this.getTutorial()});
    },

    /** One taught action. A mismatch leaves the cursor and the save untouched. */
    advanceTutorial(action){
      requireSession();
      const step=nativeOpening?.tutorialStep;
      if(step===null||step===undefined)return Object.freeze({ok:false,reason:'TUTORIAL_NOT_STARTED'});
      if(step>=TUTORIAL_STEP_COUNT)return Object.freeze({ok:false,reason:'TUTORIAL_CURSOR_REQUIRES_TRACE'});
      const result=advanceTutorialStep(step,action);
      if(!result.ok)return result;
      nativeOpening=normalizeNativeOpening({...nativeOpening,tutorialStep:result.step});
      savePort.markDirty();publishRaising();
      return Object.freeze({ok:true,finished:result.finished,completed:result.completed,
        phase:result.phase,tutorial:this.getTutorial()});
    },

    skipTutorial(){
      requireSession();
      const step=nativeOpening?.tutorialStep;
      if(step===null||step===undefined)return Object.freeze({ok:false,reason:'TUTORIAL_NOT_STARTED'});
      if(step>=TUTORIAL_STEP_COUNT)return Object.freeze({ok:false,reason:'TUTORIAL_CURSOR_REQUIRES_TRACE'});
      nativeOpening=normalizeNativeOpening({...nativeOpening,tutorialStep:skipTutorialCursor(step)});
      savePort.markDirty();publishRaising();
      return Object.freeze({ok:true,tutorial:this.getTutorial()});
    },
    deliverRaisingFeast(){
      if(!nativeMessages.cake||nativeMessages.activeId!==null||raisingDayTransition||!raisingGround)return false;
      for(const [kind,height] of nativeRaisingFeast(nativeMessages.cake)){
        const used=new Set(raisingFoods.filter(f=>f.present).map(f=>f.slot));
        const slot=Array.from({length:6},(_,i)=>i+10).find(i=>!used.has(i));
        if(slot===undefined)continue;
        const positionQ12=nativeRaisingSpawnPosition(raisingGround,35,{next:nextGameplayRandom});
        raisingFoods.push(createNativeRaisingFood({slot,cageDefinitionIndex:35,cageInstanceId:raisingGround.placement(35)?.instanceId,positionQ12,kind,heightQ12:height*4096}));
      }
      nativeMessages=normalizeNativeRaisingMessages({...nativeMessages,cake:0});storeNativeRaisingHome();savePort.markDirty();publishRaising();return true;
    },
    prepareMorningMessages(){
      if(!nativeMessages.morningPending)return false;
      const c=this.getCalendar(),roster=this.getRaisingInstances(),birthday=deviceBirthday(),date=new Date(now());
      const match=!!birthday&&birthday.month===date.getMonth()+1&&birthday.day===date.getDate();
      // WEEKLY_SEASON_20261110: on the real-time clock a year is a calendar month, so the sixteen season letters
      // (four seasons x four years) come round every four months instead of stopping after the first four years.
      const selection=selectNativeMorningMessages({...c,year:realtime&&Number.isInteger(c.year)?c.year%4:c.year,cursor:nativeMessages.cursor,birthday:match,
        birthdayClaimed:nativeMessages.birthdayClaimed,rosterCount:roster.length},{next:nextGameplayRandom});
      nativeMessages=normalizeNativeRaisingMessages({...nativeMessages,cursor:selection.cursor,morningPending:false});
      for(const id of selection.ids)nativeMessages=enqueueNativeRaisingMessage(nativeMessages,id,{subjectName:selection.selected===null?'':raisingNativeProfile(roster[selection.selected].instanceId)?.name??''});
      savePort.markDirty();publishRaising();return true;
    },
    openRaisingMail(){
      if(raisingDayTransition||raisingDayConfirmation||[...raisingActors.values()].some(a=>a.evolution))return false;
      nativeMessages=openNativeRaisingMessage(nativeMessages);
      const q=nativeMessages.queue.find(q=>q.id===nativeMessages.activeId);
      if(!q)return false;
      // Money is applied when the original opens the letter (0208CED4),
      // inventory/individual effects follow its acknowledgement.
      const effect=nativeRaisingMessageEffect(q.effectId);
      if(!q.effectApplied&&effect?.kind===4){
        const amount=effect.extra?effect.value+Math.trunc((effect.extra-effect.value)*nextGameplayRandom(199)/102):effect.value;
        nativeMessages=normalizeNativeRaisingMessages({...nativeMessages,queue:nativeMessages.queue.map(n=>n.id===q.id?{...n,effectApplied:true}:n)});
        requireShop().creditBits(amount,{evidence:'ROM_VERIFIED'});
      }
      savePort.markDirty();publishRaising();return true;
    },
    acknowledgeRaisingMail(){
      const q=nativeMessages.queue.find(q=>q.id===nativeMessages.activeId);
      if(!q||(!q.system&&nativeMessages.activeFrames<61))return false;
      const effect=nativeRaisingMessageEffect(q.effectId);
      if(!q.effectApplied&&effect){
        if(effect.kind===3)requireShop().receiveNativeGift(effect.value,effect.extra);
        else if(effect.kind===2){
          if(productLand ? ranchUsedG()+productPartnerG(effect.value)>ranchCapacityG() : this.getRaisingInstances().length>=NATIVE_RANCH_SLOTS)return false;
          const profile=nativeIndividualProfile(createNativeHuntIndividual({species:nativeHuntSpeciesByIndex(effect.value),rng:{next:nextGameplayRandom}}));
          const allocation=allocateRaisingInstanceIdentity(instanceIdentity,instanceSources());
          raising=recordNativeGiftCreature(raising,{instanceId:allocation.instanceId,speciesId:`species-${String(effect.value).padStart(3,'0')}`,
            displayName:null,enclosedAt:now(),cageId:cageIds[0],nativeProfile:profile}); // unnamed: every screen shows the species in the display language
          instanceIdentity=allocation.state;synchronizeNativeRaisingActors();
          registeredSpeciesValue=retainOwnedBookSpecies(registeredSpeciesValue,creature,raising.collection);
        }else if(effect.kind===5)nativeMessages=normalizeNativeRaisingMessages({...nativeMessages,cake:effect.value});
      }
      nativeMessages=closeNativeRaisingMessage(nativeMessages);savePort.markDirty();publishRaising();return true;
    },
    toggleTitleRegistration(recordIndex){
      if(screens.current()!==CHAMPIONSHIP_SCREENS.SCHEDULE||battleTransactionActive)return false;
      const next=toggleNativeTitleRegistration(nativeTitles,{recordIndex,rank:tamerRank(),won:battleBadgesValue});
      if(!next)return false;nativeTitles=next;interactionCount++;savePort.markDirty();return true;
    },
    toggleChampionshipRegistration(){
      if(screens.current()!==CHAMPIONSHIP_SCREENS.SCHEDULE||battleTransactionActive)return false;
      const next=toggleNativeChampionshipRegistration(nativeTitles,this.getCalendar().year);
      if(!next)return false;nativeTitles=next;interactionCount++;savePort.markDirty();return true;
    },

    getAvailableBattleRecordIndices() {
      const schedule = battleSchedule();
      if (!schedule) return Object.freeze([]);
      // WEEKLY_SEASON_20261110: on the real-time clock today's titles open by time slot (time/weeklyTitleSchedule.js).
      return schedule.weeklyRecords ?? resolveMatchList(schedule).records;
    },
    /** Every title on today's calendar, whatever its slot (the native list on the native clock). */
    getTodayBattleRecordIndices() {
      const schedule = battleSchedule();
      if (!schedule) return Object.freeze([]);
      if (realtime) return selectWeeklyEligibleMatches({ season: schedule.scheduleSlotA, dayOfSeason: schedule.scheduleSlotB,
        minute: null, progressCounter: schedule.progressCounter });
      return resolveMatchList(schedule).records;
    },
    /** NATIVE (4 x 8 days, all day) or WEEKLY (4 x 7 days with time slots, real-time clock). */
    getTitleCalendarKind() { return realtime ? 'WEEKLY' : 'NATIVE'; },

    // A narrow pure-clock seam, not a raising action. It consumes no player
    // command IDs and never invokes the old ADVANCE resident side effects.
    advanceClock({ units, subunits = 0, divisor = 400, clearElapsed = false, expectedClockRevision } = {}) {
      if(tutorialBaseline)return Object.freeze({accepted:false,code:"INTERACTIVE_TUTORIAL_ACTIVE"});
      if (huntCommitActive) return Object.freeze({ accepted: false, code: "HUNT_HOME_COMMIT_ACTIVE" });
      const active = requireSession();
      const before = active.getRaisingHomeSnapshot();
      const result = active.advanceRaisingClock({ units, subunits, divisor, clearElapsed,
        expectedClockRevision: expectedClockRevision ?? before.clockRevision });
      const after=active.getRaisingHomeSnapshot();
      if(after.season!==before.season||after.dayOfSeason!==before.dayOfSeason)rebuildFreeBattleMenu();
      if (active.getRaisingHomeSnapshot() !== before) savePort.markDirty();
      return result;
    },

    getClockRunState() {
      if (!session) return Object.freeze({ running: false, reason: "NO_SESSION" });
      if(tutorialBaseline)return Object.freeze({running:false,reason:"INTERACTIVE_TUTORIAL_ACTIVE"});
      if(this.hasRaisingPresentation())return Object.freeze({running:false,reason:'RAISING_PRESENTATION'});
      const snapshot = session.getRaisingHomeSnapshot();
      if (snapshot.paused) return Object.freeze({ running: false, reason: "PAUSED" });
      // Real time has no 22:00 day end: the night is a nap and the clock keeps the device's time.
      if (!realtime && snapshot.clockMinutes >= DAY_END_MINUTES) return Object.freeze({ running: false, reason: "DAY_END" });
      if (realtime && screens.current() === CHAMPIONSHIP_SCREENS.HUNT_FIELD && huntRealtime) {
        const left = huntRealtime.limitMinutes * 400 - huntRealtime.elapsedUnits;
        return Object.freeze({ running: left > 0, reason: left > 0 ? "NORMAL_HUNT" : "HUNT_TIME_UP" });
      }
      // OVL0 02116CB0 resumes normal Hunt (the tutorial mode 2 is separate).
      // 02116D28 stores min(entry minute + 8 hours, 22:00) in session+18.
      if (screens.current() === CHAMPIONSHIP_SCREENS.HUNT_FIELD && huntDeadlineMinute !== null) {
        return Object.freeze({ running: snapshot.clockMinutes < huntDeadlineMinute,
          reason: snapshot.clockMinutes < huntDeadlineMinute ? "NORMAL_HUNT" : "HUNT_TIME_UP" });
      }
      // Only normal Raising entry is mapped in this slice. Other screens and
      // modal identities have unresolved original session/handler conditions.
      if (screens.current() !== CHAMPIONSHIP_SCREENS.RAISING_HOME) {
        return Object.freeze({ running: false, reason: "MODE_REQUIRES_TRACE" });
      }
      return Object.freeze({ running: true, reason: "NORMAL_RAISING" });
    },

    settleNaturalRaisingDay() {
      if(screens.current()!==CHAMPIONSHIP_SCREENS.RAISING_HOME||this.getClockRunState().reason!=='DAY_END')return false;
      // OVL18 0210D610 -> state 10 -> 0210FAFC. Reuse the existing calendar
      // command; overnight growth/evolution effects retain their own boundary.
      return this.endDay()?.accepted===true;
    },

    /** RANCH_CROWD_20261206: the most native frames the page clock may catch up in one drawn frame (see REALTIME_CATCHUP_FRAMES).
     *  A real-time hunt counts every frame (one real minute, Owner 2026-11-10); its tick is only a counter. */
    naturalClockFrameLimit() {
      if (!realtime || (huntRealtime && screens.current() === CHAMPIONSHIP_SCREENS.HUNT_FIELD)) return Infinity;
      return REALTIME_CATCHUP_FRAMES;
    },

    advanceNaturalClock({ frames } = {}) {
      if (!Number.isSafeInteger(frames) || frames < 0 || frames > 120) throw new TypeError("INVALID_NATIVE_CLOCK_FRAME_COUNT");
      const runState = this.getClockRunState();
      if (!runState.running || frames === 0) return Object.freeze({ accepted: false, code: runState.reason ?? "NO_ELAPSED_FRAMES" });
      if (realtime) {
        // The world clock follows the device; a hunt counts down on its own (480 hunt minutes, 25 frames each).
        const nowMs = realNowMs();
        if (nowMs - realtimeSyncAt >= 1000) { realtimeSyncAt = nowMs; syncRealtimeClock(nowMs); }
        if (runState.reason === "NORMAL_HUNT") {
          huntRealtime.elapsedUnits += frames * NATIVE_CLOCK_CADENCE.elapsedUnitsPerFrame;
          this.checkHuntDeadline();
          return Object.freeze({ accepted: true, code: "HUNT_COUNTDOWN" });
        }
        let last = Object.freeze({ accepted: false, code: "NO_ELAPSED_FRAMES" });
        publishHold++;
        tickLandBonusG = ranchLandBonusG();
        try {
          catchUpRanch(nowMs);
          for (let i = 0; i < frames; i++) {
            const beforeFrame = requireSession().getRaisingHomeSnapshot();
            advanceNativeRaising(1, beforeFrame);
            last = Object.freeze({ accepted: true, code: "REALTIME" });
            this.settleRaisingFrameMessages(beforeFrame.clockMinutes);
            if (this.hasRaisingPresentation()) break;
          }
        } finally {
          tickLandBonusG = null;
          publishHold--;
          if (publishHold === 0 && publishPending) publishRaising();
        }
        return last;
      }
      const snapshot = requireSession().getRaisingHomeSnapshot();
      const inHunt = runState.reason === "NORMAL_HUNT";
      const divisor = inHunt ? 400 : NATIVE_CLOCK_CADENCE.trainingDivisor;
      const endMinute = inHunt ? huntDeadlineMinute : DAY_END_MINUTES;
      const remaining = (endMinute - snapshot.clockMinutes) * divisor
        - snapshot.clockUnits - snapshot.clockSubunits / 1000;
      // Original update first carries raw units into minutes, then checks 22
      // and calls stop (which clears the remainder). Even a restored raw
      // remainder above the Training divisor must receive its first update.
      const framesUntilStop = Math.max(1, Math.ceil(remaining / NATIVE_CLOCK_CADENCE.elapsedUnitsPerFrame));
      const activeFrames = Math.min(frames, framesUntilStop);
      if(!inHunt){let last={accepted:false,code:'NO_ELAPSED_FRAMES'};
        for(let i=0;i<activeFrames;i++){
          const beforeFrame=requireSession().getRaisingHomeSnapshot();
          last=this.advanceClock({units:NATIVE_CLOCK_CADENCE.elapsedUnitsPerFrame,divisor,clearElapsed:frames>=framesUntilStop&&i===activeFrames-1});
          if(last.accepted){advanceNativeRaising(1,beforeFrame);this.settleRaisingFrameMessages(beforeFrame.clockMinutes);}
          if(this.hasRaisingPresentation())break;
        }
        return last;
      }
      const result = this.advanceClock({ units: activeFrames * NATIVE_CLOCK_CADENCE.elapsedUnitsPerFrame,
        divisor, clearElapsed: frames >= framesUntilStop });
      if (inHunt) this.checkHuntDeadline();
      return result;
    },

    /** After one raising frame: message ageing (native clock), morning mail, feast, the day's entry notice. */
    settleRaisingFrameMessages(beforeMinutes) {
      const c=this.getCalendar();
      if(!realtime)nativeMessages=ageNativeRaisingMessages(nativeMessages,c.clockMinutes-beforeMinutes);
      if(nativeMessages.morningPending)this.prepareMorningMessages();
      this.deliverRaisingFeast();
      if(!nativeMessages.entryChecked&&c.clockMinutes>=420&&c.clockMinutes<900){
        const championship=c.season===2&&c.dayOfSeason===4&&nativeTitles.championship[championshipEntryKey(c.year)];
        const registered=this.getTodayBattleRecordIndices().some(id=>nativeTitles.registered.includes(id)&&!battleBadgesValue.includes(id));
        if(championship||registered){nativeMessages=enqueueNativeRaisingMessage(nativeMessages,null,{system:true,textId:94,minutes:900-c.clockMinutes,required:false});}
        nativeMessages=normalizeNativeRaisingMessages({...nativeMessages,entryChecked:true});
      }
      if(nativeMessages.queue.some(q=>q.system&&!q.opened)||(nativeMessages.activeId!==null&&nativeMessages.queue.some(q=>q.id===nativeMessages.activeId&&!q.opened)))this.openRaisingMail();
    },

    /** NATIVE or REALTIME_V1 (time/realtimeClock.js). */
    getClockPolicy() { return clockPolicy; },
    /** Real time only: MORNING / DAY / DUSK / NIGHT for the ranch light, and whether it is the night nap. */
    getDayPeriod() {
      if (!realtime || !session) return null;
      const minute = requireSession().getRaisingHomeSnapshot().clockMinutes;
      return Object.freeze({ period: realtimeDayPeriod(minute), nightNap: isNightNap(minute) });
    },

    getSelectedCreatureId() {
      return selectedCreatureId;
    },

    getCages() {
      return cages;
    },

    /** Direct touch selection. Product-owned: it never reaches the R2 reducer. */
    select(creatureId) {
      if (huntCommitActive) return selectedCreatureId;
      if (creatureId !== null && !raising?.assignments[creatureId]) {
        throw new Error(`CHAMPIONSHIP_UNKNOWN_CREATURE: ${creatureId}`);
      }
      selectedCreatureId = creatureId;
      return selectedCreatureId;
    },

    /** Drag-and-drop relocation. No effect is applied, because none is verified. */
    moveToCage(creatureId, cageId) {
      if (huntCommitActive) throw new Error("HUNT_HOME_COMMIT_ACTIVE");
      raising = assignCreatureToCage(raising, creatureId, cageId, { cageIds });
      interactionCount += 1;
      savePort.markDirty();
      return raising;
    },

    /**
     * Use a care tool.
     *
     * Records a product-authored interaction flag and nothing else. The R2
     * `+14 satiety / +5 ease` numbers are adaptation-only (see
     * ORIGINAL_RAISING_GAMEPLAY_CONTRACT), so production mutates no stat and
     * invents no replacement number. The player gets a reaction, not arithmetic.
     */
    care(creatureId) {
      if (huntCommitActive) throw new Error("HUNT_HOME_COMMIT_ACTIVE");
      raising = recordCareInteraction(raising, creatureId, now());
      interactionCount += 1;
      savePort.markDirty();
      return raising;
    },

    /**
     * Close the calendar day.
     *
     * The original's Raising Home submenu carries an End Day entry, so a day can
     * be ended on demand rather than only running out. This goes through the R2
     * reducer like any other raising command; the clock cascade lives there.
     */
    endDay() {
      if(this.hasRaisingPresentation())return Object.freeze({accepted:false,code:'RAISING_PRESENTATION'});
      if(realtime)return restRaisingPartners();
      cancelRaisingHand();
      const before=requireSession().getRaisingHomeSnapshot();
      const result = dispatchRaisingHomeCommand({ type: RAISING_HOME_COMMANDS.END_DAY });
      if (result?.accepted){
        rebuildFreeBattleMenu();
        storeNativeRaisingPositions();storeNativeRaisingHome();
        if(raisingGround)raising=Object.freeze({...raising,nativeHome:normalizeNativeRaisingHome({...raising.nativeHome,pendingOvernightMinutes:Math.max(0,1320-before.clockMinutes)})});
        nativeMessages=normalizeNativeRaisingMessages({...ageNativeRaisingMessages(nativeMessages,1440-before.clockMinutes+420),entryChecked:false,morningPending:true});
        raisingDayTransition={phase:'fade-out',frames:0,savePhase:null};savePort.markDirty();publishRaising();
      }
      return result;
    },

    save() {
      requireSession();
      if(tutorialTransitionActive)throw new Error("INTERACTIVE_TUTORIAL_TRANSITION_ACTIVE");
      if(tutorialBaseline)return commitTutorialOpening(tutorialPendingOpening??nativeOpening);
      if (!creature) throw new Error("CHAMPIONSHIP_NO_CREATURE");
      if (battleTransactionActive || battleEconomy.active) throw new Error("CHAMPIONSHIP_SAVE_WHILE_BATTLE_ACTIVE");
      if (huntCommitActive) throw new Error("CHAMPIONSHIP_SAVE_WHILE_HUNT_COMMIT_ACTIVE");
      if (huntRuntime?.getOnCardEntries().length) throw new Error("CHAMPIONSHIP_SAVE_REQUIRES_CAPTURE_HOME_COMMIT");
      storeNativeRaisingPositions();storeNativeRaisingHome();
      revision += 1;
      const status=savePort.save(liveSaveRequest());
      if(status.phase==='SAVED')saveIdStored=true;
      if(raisingDayTransition?.phase==='saving'){raisingDayTransition.savePhase=status.phase;publishRaising();}
      return status;
    },

    // ---------------------------------------------------------------------
    // VS2 -- Gate Select, Hunt Loadout, Hunt Field
    // ---------------------------------------------------------------------

    getScreen() {
      return screens.current();
    },

    getScreenTrail() {
      return screens.trail();
    },

    subscribeScreen(listener) {
      if (typeof listener !== "function") throw new TypeError("A screen observer must be a function");
      screenListeners.add(listener);
      return () => screenListeners.delete(listener);
    },

    getGates() {
      if(tutorialBaseline)return Object.freeze([TUTORIAL_GATE]);
      // GOAL_CHAIN_20261211: until its goal is claimed, only the first field is open.
      const held=firstStepLockOf('HUNT_MAP_2');
      return Object.freeze(listChampionshipGates().map(gate => Object.freeze({ ...gate,
        state: isGateUnlocked(gate, progressionContext())&&!(held&&gate.unlockKind!==0) ? "AVAILABLE" : "LOCKED" })));
    },

    /** The sky over a map now, or null (hunt/huntWeather.js). */
    getGateWeather(biomeId) { return gateWeather(biomeId); },
    /** The hour and the weather over the running hunt: { weather, sunQ12 }, or null. The lesson has none, also after a hunt in the same session. */
    getHuntSky() { return screens.current() === CHAMPIONSHIP_SCREENS.HUNT_FIELD && !tutorialBaseline ? fieldSky : null; },

    getGateHabitatSummary(biomeId) {
      if (tutorialBaseline || typeof biomeId !== "string") return null;
      const biomeIndex = nativeHuntBiomeIndexForGate(biomeId);
      if (biomeIndex === null) return null;
      // HUNT_WEATHER_20261223: the partner that comes in this weather only stands in the list while the weather lasts.
      const weather = gateWeather(biomeId), only = weather?.onlySpeciesIndex ?? null;
      const catalog = [...(only === null ? [] : [{ speciesIndex: only }]), ...productHuntCatalogForBiome(biomeIndex)];
      const homes = listRaisingInstances(instanceSources());
      const fusionMatches = [];
      const others = [];
      const seen = new Set();
      for (const entry of catalog) {
        const idx = entry.speciesIndex;
        if (seen.has(idx)) continue;
        seen.add(idx);
        const speciesId = `species-${String(idx).padStart(3, "0")}`;
        const displayName = speciesDisplayName(speciesId);
        // What the sky has to do with it: its own partner, or one of the elements it calls (null: nothing).
        const inWeather = idx === only ? 'ONLY' : weather?.elements.includes(speciesTaxonomy(idx)?.element) ? 'MORE' : null;
        const forPartners = [];
        // UX_POLISH_20261208: the partners as data too (species + the player's own name, if any), so the
        // screen names them in the display language; the strings above stay the internal species codes.
        const forPartnerItems = [];
        for (const home of homes) {
          if (isSameLineFusion(fusionSpeciesOf(home.instanceId), idx, fusionAncestors)) {
            const name = home.displayName ?? speciesDisplayName(home.speciesId);
            if (!forPartners.includes(name)) forPartners.push(name);
            forPartnerItems.push(Object.freeze({ instanceId: home.instanceId, speciesId: home.speciesId,
              displayName: home.displayName ?? null, source: Object.freeze({ kind: home.source?.kind ?? null }) }));
          }
        }
        if (forPartners.length > 0) {
          fusionMatches.push(Object.freeze({
            speciesIndex: idx,
            speciesId,
            displayName,
            inWeather,
            isFusionMatch: true,
            forPartners: Object.freeze(forPartners),
            forPartnerItems: Object.freeze(forPartnerItems)
          }));
        } else {
          others.push(Object.freeze({
            speciesIndex: idx,
            speciesId,
            displayName,
            inWeather,
            isFusionMatch: false,
            forPartners: Object.freeze([]),
            forPartnerItems: Object.freeze([])
          }));
        }
      }
      const partnerTargets = [], partnerTargetItems = [];
      for (const m of fusionMatches) {
        for (const p of m.forPartners) if (!partnerTargets.includes(p)) partnerTargets.push(p);
        for (const item of m.forPartnerItems) if (!partnerTargetItems.some((seenItem) => seenItem.instanceId === item.instanceId)) partnerTargetItems.push(item);
      }
      const listed = [...fusionMatches, ...others], first = row => row.inWeather === 'ONLY' ? 0 : row.isFusionMatch ? 1 : row.inWeather ? 2 : 3;
      const sampleSpecies = (weather ? listed.sort((a, b) => first(a) - first(b)) : listed).slice(0, 6);
      return Object.freeze({
        biomeIndex,
        totalSpecies: seen.size,
        fusionMatches: Object.freeze(fusionMatches),
        partnerTargets: Object.freeze(partnerTargets),
        partnerTargetItems: Object.freeze(partnerTargetItems),
        sampleSpecies: Object.freeze(sampleSpecies)
      });
    },

    getGateAdmission(gateId = confirmedGateId ?? selectedGateId) {
      if(tutorialBaseline)return Object.freeze({canConfigure:gateId===TUTORIAL_GATE.gateId&&!tutorialPendingOpening&&!tutorialTransitionActive&&nativeOpening.checkpoint.stage==='gate-select',
        canEnter:false,chargeBits:0,walletBits:requireShop().getBits(),reason:gateId===TUTORIAL_GATE.gateId?'AVAILABLE':'NO_GATE_SELECTED'});
      // R1b: a rank lock also says which tamer level opens it.
      const gate=getChampionshipGate(gateId),admission=gateAdmission(gate, requireShop().getBits(), progressionContext());
      // GOAL_CHAIN_20261211: a field the rank already allows still waits for the goal that opens the second field.
      const held=gate&&gate.unlockKind!==0&&admission.canConfigure?firstStepLockOf('HUNT_MAP_2'):null;
      if(held)return Object.freeze({...admission,canConfigure:false,canEnter:false,reason:'GATE_LOCKED',firstStepLock:held});
      // TAMER_RANK_UNIFIED_20261216: the lock names the one rank and the level that reaches it.
      return gate?.unlockKind===1?Object.freeze({...admission,unlockLevel:tamerLevelForRank(gate.unlockParameter),unlockRankName:tamerRankName(gate.unlockParameter)??null}):admission;
    },

    getSelectedGateId() {
      return selectedGateId;
    },

    getConfirmedGate() {
      return confirmedGateId === null ? null : tutorialBaseline&&confirmedGateId===TUTORIAL_GATE.gateId?TUTORIAL_GATE:getChampionshipGate(confirmedGateId);
    },

    getHuntInventory() {
      return huntInventory;
    },

    getHuntLoadout() {
      return huntLoadout;
    },


    getHuntRuntime() {
      return huntRuntime;
    },

    getHuntEntryError() { return huntEntryError; },
    /** What the last Continue repaired in a refused ranch layout, once; null afterwards (Owner 2026-11-04). */
    takeRanchLoadRepair() { const repair = ranchLoadRepair; ranchLoadRepair = null; return repair; },
    advanceHunt(deltaMs){
      if(!huntRuntime)return;
      if(!tutorialBaseline){huntRuntime.tick(deltaMs);return;}
      const step=tutorialHuntStep(nativeOpening.checkpoint);
      if(!step||step.dialogue||tutorialPendingOpening||tutorialTransitionActive||tutorialCommitActive)return;
      huntRuntime.tick(deltaMs);
      if(!huntRuntime.getTutorialHuntProgress()?.ready)return;
      // ONBOARDING_FIRST_TEN_20261211: the guided session ends on the way home from the hunt. What the player did
      // is settled into the real game there and the real ranch opens, with both partners on it.
      if(step.next==='completed')leaveInteractiveTutorial(interactiveOpening({stage:'completed',message:0}),'completed').catch(error=>{huntEntryError=error.message;publishScreens();});
      else tutorialNext(step.next);
    },
    interactiveHuntInput(kind,args,expected){
      if(!tutorialExpeditionInput(expected)||screens.current()!=='HUNT_FIELD'||!huntRuntime)return false;
      let step=tutorialHuntStep(nativeOpening.checkpoint);
      // TUTORIAL_TOUCH_20261211 (Owner 「修 1–3 項」): in a pick-the-tool step the step's tool is the only
      // lit key in the dock, so players press the field with it at once. That press picks the tool and,
      // once the step has moved on, carries on as the tool's own press -- no second tap on a lit key.
      if(kind==='down'&&step.action==='select'){
        if(!huntRuntime.selectTool(step.tool))return false;
        tutorialNext(step.next);
        if(!tutorialExpeditionInput(nativeOpening.checkpoint))return true;
        step=tutorialHuntStep(nativeOpening.checkpoint);
      }
      if(kind==='select'){
        if(args[0]!==step.tool||step.action!=='select')return false;
        const ok=huntRuntime.selectTool(args[0]);if(ok)tutorialNext(step.next);return ok;
      }
      if(kind==='camera'){
        if(step.action!=='camera')return false;
        const target=huntRuntime.getWildCreatures()[0];
        const projected=panHuntPresentationCamera(huntRuntime,args[0],args[1],args[4],target);
        const ok=projected?projected.accepted:huntRuntime.panCamera(...args);
        const camera=projected?null:huntRuntime.getCamera(args[2],args[3]);
        const visible=projected?projected.targetVisible:target&&target.worldX>=camera.left&&target.worldX<=camera.right&&target.worldY>=camera.top&&target.worldY<=camera.bottom;
        if(ok&&args.some((v,i)=>i<2&&Math.abs(v)>0)&&visible) tutorialNext(step.next);
        return ok;
      }
      if(step.action==='select'||step.demo||step.wait||step.action==='camera')return false;
      if(kind==='down'&&step.action==='food'&&(Math.abs(args[0]/2-640)>12||Math.abs(args[1]/2-584)>12))return false;
      return ({down:()=>huntRuntime.toolPointerDown(...args),move:()=>huntRuntime.toolPointerMove(...args),up:()=>huntRuntime.toolPointerUp(...args)})[kind]?.()??false;
    },


    getHuntResult() {
      if (!huntResult?.pendingHomeCommit) return huntResult;
      const released = new Set(huntResult.releasedHomeIds ?? []);
      const lockedWildSet = new Set(huntResult.lockedWildIds ?? []);
      // LINE_FUSION_20261117 P2 + HUNT_DUAL_FUSION_20261227: both Memory Card catches and saved Home partners can act as Base or Fodder.
      const homes = listRaisingInstances(instanceSources()).filter((entry) => !released.has(entry.instanceId));
      const staged = stagedHuntFusionSync();
      const stagedBaseKeys = new Set((huntResult.fusions ?? []).map((fusion) => fusion.baseKind === "CARD" ? `card:${fusion.baseId}` : `home:${fusion.baseId}`));
      const basesFor = (species, selfId = null) => Number.isSafeInteger(species)
        ? homes.filter((home) => home.instanceId !== selfId && isSameLineFusion(fusionSpeciesOf(home.instanceId), species, fusionAncestors)) : [];
      const allBasesFor = (species, selfId = null) => Number.isSafeInteger(species)
        ? homes.filter((home) => home.instanceId !== selfId && fusionLineOf(home.instanceId, species) > 0)
          .sort((a, b) => fusionLineOf(b.instanceId, species) - fusionLineOf(a.instanceId, species)) : [];
      function resultStats(profile){
        const index=profile?.fields?.['000'];
        if(!Number.isInteger(index)||!nativeHuntSpeciesByIndex(index)?.generation)return null;
        return projectNativeIndividualStats(profile);
      }
      const gradeRank = (value) => ({ UR: 5, S: 4, A: 3, B: 2, C: 1 })[value] ?? 0;
      const bestBaseFor = (species, gradeObj) => {
        const candidates = basesFor(species);
        if (!candidates.length) return null;
        let best = null;
        for (const home of candidates) {
          const line = fusionLineOf(home.instanceId, species);
          const preview = fuseSyncPartners(staged.state, home.instanceId, [{ instanceId: null, grade: gradeObj, line }], { bonusPercent: talent('fusionExpPercent') });
          if (!preview?.summary) continue;
          const level = syncOf(staged.state, home.instanceId).level;
          const hGrade = gradeRank(partnerGradeOf(syncLevels, home.instanceId)?.grade);
          const score = (line >= 1 ? 100000 : 0) + level * 100 + hGrade * 10;
          if (!best || score > best.score) {
            best = {
              score,
              instanceId: home.instanceId,
              displayName: home.displayName ?? speciesDisplayName(home.speciesId),
              line,
              expGain: preview.summary.amount,
              levelBefore: preview.summary.before.level,
              levelAfter: preview.summary.after.level,
              starBefore: preview.summary.stars?.before?.star ?? 0,
              starAfter: preview.summary.stars?.after?.star ?? 0
            };
          }
        }
        return best ? Object.freeze({
          instanceId: best.instanceId, displayName: best.displayName, line: best.line, expGain: best.expGain,
          levelBefore: best.levelBefore, levelAfter: best.levelAfter, starBefore: best.starBefore, starAfter: best.starAfter
        }) : null;
      };
      const cardEntries = huntRuntime?.getOnCardEntries() ?? [];
      const totalRemainingCount = homes.length + cardEntries.length;
      const registeredSet = new Set(registeredSpeciesValue ?? []);
      const rows = [
        ...cardEntries.map((entry) => {
          const speciesIdx = entry.nativeProfile?.fields?.['000'];
          const gradeObj = huntGrades.get(entry.wildId) ?? null;
          const grade = gradeObj?.grade ?? null;
          const instinct = huntInstincts.get(entry.wildId) ?? 'NORMAL';
          // The Dex lists species by number. An unknown one counts as new, so the one-tap fusion keeps it.
          const isNewSpecies = !registeredSet.has(speciesIdx);
          const key = `card:${entry.wildId}`;
          const locked = lockedWildSet.has(entry.wildId);
          const isStagedBase = stagedBaseKeys.has(key);
          const quickFuseBase = bestBaseFor(speciesIdx, gradeObj);
          const hasOtherCard = Number.isSafeInteger(speciesIdx) && cardEntries.some((other) => other.wildId !== entry.wildId
            && fusionLineBetweenSpecies(other.nativeProfile?.fields?.['000'], speciesIdx) > 0);
          const canFuse = !locked && !isStagedBase && (allBasesFor(speciesIdx).length > 0 || hasOtherCard);
          const isLastPartner = totalRemainingCount <= 1;
          const canRelease = !locked && !isStagedBase && !isLastPartner;
          const releaseRefusal = isStagedBase ? "HUNT_FUSION_STAGED_BASE" : locked ? "FUSION_LOCKED" : isLastPartner ? "LAST_PARTNER_STAYS" : null;
          // One tap, no question and no way back: a catch the player named, or one better than every partner of its line at
          // home, stays as well.
          const plainDuplicate = !entry.displayName
            && !gradeBeatsAll(grade, basesFor(speciesIdx).map((home) => partnerGradeOf(syncLevels, home.instanceId)?.grade ?? null));
          const safeAutoFuse = Boolean(quickFuseBase && plainDuplicate && !locked && !isStagedBase && !isNewSpecies && grade !== "S" && grade !== "UR" && instinct === "NORMAL");
          const sync = syncOf(staged.state, key);
          return Object.freeze({
            key, kind: "CARD", stats:resultStats(entry.nativeProfile), weightG:partnerGOf(entry.speciesId), id: entry.wildId, speciesId: entry.speciesId,
            speciesIndex: Number.isSafeInteger(speciesIdx) ? speciesIdx : null,
            displayName: entry.displayName ?? speciesDisplayName(entry.speciesId),
            canRelease, releaseRefusal, canFuse, quickFuseBase, safeAutoFuse, isNewSpecies, locked, isStagedBase,
            level: sync.level, star: sync.star, starPoints: sync.starPoints, starNeed: sync.starNeed, cap: sync.cap,
            fusionGain: staged.gains.get(key) ?? null,
            comboBits: Number.isSafeInteger(entry.combo?.bits) ? entry.combo.bits : 0,
            instinct, grade,
            selected: entry.wildId === huntResult.wildId
          });
        }),
        ...homes.map((entry) => {
          const key = `home:${entry.instanceId}`;
          const speciesIdx = fusionSpeciesOf(entry.instanceId);
          const locked = isPartnerLocked(syncLevels, entry.instanceId);
          const isStagedBase = stagedBaseKeys.has(key);
          const sync = syncOf(staged.state, entry.instanceId);
          const refusal = fusionHomeFodderRefusal(entry.instanceId);
          const hasCardMate = Number.isSafeInteger(speciesIdx) && cardEntries.some((card) => fusionLineBetweenSpecies(card.nativeProfile?.fields?.['000'], speciesIdx) > 0);
          const isLastPartner = totalRemainingCount <= 1;
          const releaseRefusal = isStagedBase ? "HUNT_FUSION_STAGED_BASE" : locked ? "FUSION_LOCKED" : isLastPartner ? "LAST_PARTNER_STAYS" : null;
          return Object.freeze({
            key, kind: "HOME", stats:resultStats(raisingNativeProfile(entry.instanceId)), weightG:partnerGOf(entry.speciesId), id: entry.instanceId, speciesId: entry.speciesId,
            speciesIndex: Number.isSafeInteger(speciesIdx) ? speciesIdx : null,
            displayName: entry.displayName ?? speciesDisplayName(entry.speciesId),
            grade: partnerGradeOf(syncLevels, entry.instanceId)?.grade ?? null,
            level: sync.level, star: sync.star, starPoints: sync.starPoints, starNeed: sync.starNeed, cap: sync.cap,
            locked, isStagedBase, refusal, releaseRefusal, isFirstPartner: isFirstPartner(entry.instanceId), isLastPartner,
            fusionGain: staged.gains.get(entry.instanceId) ?? null,
            // FULL_LINE_FUSION_20270102: only locked partners (or staged bases / last remaining partner) are blocked.
            canFuse: !isStagedBase && refusal === null && (allBasesFor(speciesIdx, entry.instanceId).length > 0 || hasCardMate),
            canRelease: !isStagedBase && !locked && !isLastPartner
          });
        })
      ];
      const stagedFusionsList = huntResult.fusions ?? [];
      const comboBits = cardEntries.reduce((sum, entry) => sum + (Number.isSafeInteger(entry.combo?.bits) ? entry.combo.bits : 0), 0)
        + stagedFusionsList.reduce((sum, fusion) => sum + (Number.isSafeInteger(fusion.comboBits) ? fusion.comboBits : 0), 0);
      const previewDay = journeyLocalDay();
      const huntDayPreview = tamerDailyExp(talentState(), previewDay, 'HUNT');
      const projectedTamerExp = cardEntries.reduce((sum, entry) => sum + tamerCaptureExp(huntGrades.get(entry.wildId)?.grade), 0)
        + stagedFusionsList.length * TAMER_EXP.FUSION + huntDayPreview.amount;
      const originGate = getChampionshipGate(huntResult.originGateId ?? confirmedGateId);
      const fusionRow = rows.find((row) => row.key === huntResult.pendingFusionKey) ?? null;
      let pendingFusion = null;
      if (fusionRow) {
        const card = fusionRow.kind === "CARD" ? cardEntries.find((entry) => entry.wildId === fusionRow.id) : null;
        const species = card ? card.nativeProfile?.fields?.['000'] : fusionSpeciesOf(fusionRow.id);
        const grade = card ? huntGrades.get(fusionRow.id) ?? null : partnerGradeOf(syncLevels, fusionRow.id);
        pendingFusion = Object.freeze({ row: fusionRow,
          warnings: fusionRow.kind === "HOME" ? fusionFodderWarnings(fusionRow.id) : Object.freeze([]),
          bases: Object.freeze(allBasesFor(species, fusionRow.kind === "HOME" ? fusionRow.id : null).map((home) => {
            const line = fusionLineOf(home.instanceId, species);
            const relation = fusionRelationOf(home.instanceId, species);
            const preview = fuseSyncPartners(staged.state, home.instanceId, [{ instanceId: fusionRow.kind === "HOME" ? fusionRow.id : null, grade, line, relation }], { bonusPercent: talent('fusionExpPercent') });
            // `inherit`: how many stats 傳承 would raise on this base ([] without the keystone).
            const inherit = fusionInheritOf(home.instanceId, syncProfileOf(home.instanceId), [grade])?.gains ?? Object.freeze([]);
            return Object.freeze({ instanceId: home.instanceId, speciesId: home.speciesId, line, relation,
              displayName: home.displayName ?? speciesDisplayName(home.speciesId), preview: preview?.summary ? Object.freeze({ ...preview.summary, inherit }) : null });
          })) });
      }
      return Object.freeze({ ...huntResult, rows: Object.freeze(rows), pendingFusion,
        gateName: originGate?.displayName ?? null,
        comboBits, projectedTamerExp, stagedFusionCount: stagedFusionsList.length,
        ranchCapacity:{used:ranchUsedG(homes),max:ranchCapacityG()},
        pendingRelease: rows.find((row) => row.key === huntResult.pendingReleaseKey) ?? null });
    },

    getShopFrame() {
      if (!shop) return null;
      return Object.freeze({ ...shop.getFrame(), lastReceipt: lastShopReceipt, testDiamonds: friendsPlaytest?.diamonds ?? null });
    },

    /**
     * Hunt tool families (HUNT_TOOL_TIERS_20261103): raise one tool a tier in
     * place. The memory card's sizes past 96 G also take test diamonds, which
     * are spent in the same save as the upgrade.
     */
    upgradeHuntTool(familyId, currency = 'BITS') {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.SHOP) throw new Error("CHAMPIONSHIP_SHOP_NOT_ACTIVE");
      if (currency === 'DIAMONDS') {
        const price = requireShop().getFrame().huntFamilies.find(f => f.familyId === familyId)?.next?.diamonds;
        if (!friendsPlaytest || !Number.isSafeInteger(price)) lastShopReceipt = Object.freeze({ ok:false, reason:'UNAVAILABLE', familyId });
        else if (friendsPlaytest.diamonds < price) lastShopReceipt = Object.freeze({ ok:false, reason:'INSUFFICIENT_DIAMONDS', familyId, cost:price });
        else {
          const candidate = gachaShopCandidate(), receipt = candidate.upgradeHuntFamily(familyId, { currency:'DIAMONDS' });
          const friends = receipt.ok ? normalizeFriendsPlaytestState({ ...friendsPlaytest, diamonds:friendsPlaytest.diamonds - price }) : null;
          if (!receipt.ok) lastShopReceipt = receipt;
          else {
            const status = savePort.save({ ...liveSaveRequest(revision + 1), friendsPlaytest:friends, shop:candidate.toSave() });
            if (status.phase !== 'SAVED') { savePort.discardPendingWrite(); lastShopReceipt = Object.freeze({ ok:false, reason:'SAVE_FAILED' }); }
            else {
              friendsPlaytest = friends; revision += 1;
              shop = createShopRuntime({ snapshot:candidate.toSave(), huntInventory, allowRepeatedCages:playtestPolicy?.enabled === true,
                allItemsVisible:playtestPolicy?.shopOpen === true, progression:progressionContext() });
              applyMappedHuntInventoryFromShop(shop, huntInventory); bindShopRuntime();
              lastShopReceipt = receipt;
            }
          }
        }
      } else {
        lastShopReceipt = requireShop().upgradeHuntFamily(familyId);
        if (lastShopReceipt.ok) savePort.markDirty();
      }
      publishScreens();
      return lastShopReceipt;
    },

    refillHuntTool(familyId, quantity = 1) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.SHOP) throw new Error("CHAMPIONSHIP_SHOP_NOT_ACTIVE");
      lastShopReceipt = requireShop().refillHuntFamily(familyId, quantity);
      if (lastShopReceipt.ok) savePort.markDirty();
      publishScreens();
      return lastShopReceipt;
    },

    /** Every rope snapped out on the field: five more of the rope in hand (or the best colour held), paid in bits. */
    buyEmergencyHuntRopes() {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_FIELD || !huntRuntime) return Object.freeze({ ok:false, reason:'UNAVAILABLE' });
      const selected = huntLoadout?.getSelectedEquipment().find(s => s.equipmentClass === 'ROPE')?.itemId ?? null;
      const receipt = requireShop().buyEmergencyRopes(emergencyRopeFamily(selected).familyId);
      if (receipt.ok) {
        const itemId = getShopRecord(receipt.shopRecordIndex).productItemId;
        huntLoadout?.selectEquipment('ROPE', itemId);
        savePort.markDirty();
      }
      publishScreens();
      return receipt;
    },

    subscribeShop(listener) {
      if (typeof listener !== "function") throw new TypeError("A shop observer must be a function");
      shopListeners.add(listener);
      return () => shopListeners.delete(listener);
    },

    /** Explicit test / other income seam; battle settlement does not use it. */
    creditBits(amount) {
      if (battleTransactionActive) throw new Error("CHAMPIONSHIP_BATTLE_TRANSACTION_ACTIVE");
      if (huntCommitActive) throw new Error("CHAMPIONSHIP_HUNT_TRANSACTION_ACTIVE");
      const result = requireShop().creditBits(amount);
      savePort.markDirty();
      return result;
    },

    /** The one tamer rank (TAMER_RANK_UNIFIED_20261216): level or titles, whichever is higher. */
    getTamerRank() {
      return tamerRank();
    },
    /** The original title counter alone (PlayerData +0xAE8). Tools and tests read it; no screen shows it. */
    getTitleRank() {
      return tamerRankValue;
    },
    /**
     * RANK_UP_CEREMONY_20261216: the rise of the one rank that no screen has presented yet, or null. Whatever raised
     * it (battle, hunt, fusion or care EXP, a title, a pour) is found here by comparing with the rank last shown, so
     * no payer has to report it. The first read after a load, a new game or the tutorial only takes the rank as shown.
     */
    getPendingRankUp() {
      if (!session || tutorialBaseline) { rankShown = null; return null; }
      const now = tamerRank();
      if (rankShown === null || now < rankShown) rankShown = now;
      return now > rankShown ? Object.freeze({ before: rankShown, after: now, level: talentState().level }) : null;
    },
    /** Told when EXP paid outside any screen change (care, a journey star, a tower clear) raises the rank. */
    subscribeRankUp(listener) {
      if (typeof listener !== "function") throw new TypeError("A rank observer must be a function");
      rankListeners.add(listener);
      return () => rankListeners.delete(listener);
    },
    /** The screen that presented the rank rise says so; the next rise is counted from here. */
    markRankShown() {
      if (session && !tutorialBaseline) rankShown = tamerRank();
    },
    getBattleBadges() { return Object.freeze([...battleBadgesValue]); },

    /**
     * Write tamer rank. Original store is PlayerData +0xAE8 after battle result.
     * Until title matches exist this is the same PRODUCT_AUTHORED seam as creditBits.
     */
    setTamerRank(nextRank) {
      requireSession();
      if (huntCommitActive) throw new Error("CHAMPIONSHIP_HUNT_TRANSACTION_ACTIVE");
      if (battleTransactionActive) throw new Error("CHAMPIONSHIP_BATTLE_TRANSACTION_ACTIVE");
      if (!Number.isSafeInteger(nextRank) || nextRank < 0) {
        throw new Error("INVALID_TAMER_RANK");
      }
      const previousRank = tamerRankValue;
      const ranch = this.getCageEditFrame();
      // Rank opens the main board's slots only; an expansion annex is not rank-gated.
      const layout = { layoutVersion: ranch?.layoutVersion, mainUnlocked: slotCountForTamerRank(nextRank), expansion: ranch?.expansion ?? null };
      if (ranch?.layoutVersion && (!validateRanchLayout(ranch.placements, layout)
        || !validateRanchLayout(cageEdit.toSave().placements, layout))) return previousRank;
      tamerRankValue = normalizeTamerRank(nextRank);
      applyProgression();
      if (tamerRankValue !== previousRank) savePort.markDirty();
      publishScreens();
      return tamerRankValue;
    },

    /**
     * Write the earned battle badges. Gate unlock kind 2 reads this list, and
     * until every title match exists the only other writer is a battle result,
     * so this is the same PRODUCT_AUTHORED seam `setTamerRank` is -- symmetric
     * with it on purpose, so a caller that can set one can set the other.
     */
    setBattleBadges(badges) {
      requireSession();
      if (huntCommitActive) throw new Error("CHAMPIONSHIP_HUNT_TRANSACTION_ACTIVE");
      if (battleTransactionActive) throw new Error("CHAMPIONSHIP_BATTLE_TRANSACTION_ACTIVE");
      if (!Array.isArray(badges) || badges.length > 62
        || [...badges].some((badge) => !Number.isSafeInteger(badge) || badge < 0 || badge > 61)) {
        throw new Error("INVALID_BATTLE_BADGES");
      }
      const next = [...new Set(badges)].sort((a, b) => a - b);
      const changed = next.length !== battleBadgesValue.length
        || next.some((badge, index) => badge !== battleBadgesValue[index]);
      battleBadgesValue = next;
      if (!heldTitles(titleHoldings(next)).includes(wornTitle)) wornTitle = null;
      applyProgression();
      if (changed) savePort.markDirty();
      publishScreens();
      return Object.freeze([...battleBadgesValue]);
    },

    openShop() {
      requireSession();
      requireShop();
      if (screens.current() === CHAMPIONSHIP_SCREENS.SHOP) return screens.current();
      if (firstStepLockOf('SHOP')) return screens.current(); // GOAL_CHAIN_20261211: held shut until its goal is claimed
      lastShopReceipt = null;
      lastGachaResult = null;
      // OVL18 exit and OVL17 entry both call the shared clock stop routine.
      if (screens.current() === CHAMPIONSHIP_SCREENS.RAISING_HOME) this.advanceClock({ units: 0, clearElapsed: true });
      screens.enter(CHAMPIONSHIP_SCREENS.SHOP);
      publishScreens();
      return screens.current();
    },

    buyShopItem(shopRecordIndex, quantity = 1) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.SHOP) {
        throw new Error("CHAMPIONSHIP_SHOP_NOT_ACTIVE");
      }
      // Cage copies and wallet become visible only after one durable save.
      let record;try{record=getShopRecord(shopRecordIndex);}catch{lastShopReceipt=Object.freeze({ok:false,reason:"UNAVAILABLE"});publishScreens();return lastShopReceipt;}
      if(playtestPolicy?.enabled && record.purchaseDomain==='CAGE_OWNERSHIP'){
        const candidate=createShopRuntime({snapshot:requireShop().toSave(),huntInventory,allowRepeatedCages:true,
          allItemsVisible:playtestPolicy.shopOpen,progression:progressionContext()});
        const receipt=candidate.buy(shopRecordIndex,quantity);
        if(!receipt.ok){lastShopReceipt=receipt;publishScreens();return receipt;}
        const status=savePort.save({...liveSaveRequest(revision+1),shop:candidate.toSave()});
        if(status.phase!=='SAVED'){savePort.discardPendingWrite();lastShopReceipt=Object.freeze({ok:false,reason:'SAVE_FAILED'});publishScreens();return lastShopReceipt;}
        shop=candidate;bindShopRuntime();revision++;lastShopReceipt=receipt;publishScreens();return receipt;
      }
      lastShopReceipt = requireShop().buy(shopRecordIndex, quantity);
      if (lastShopReceipt.ok) savePort.markDirty();
      publishScreens();
      return lastShopReceipt;
    },

    getDatabaseFrame() {
      const frame = projectDatabase({
        fullView: playtestPolicy?.enabled === true && playtestPolicy.fullDexView,
        starterSpeciesId: isLivePartner(creature?.creatureId) ? creature?.speciesId ?? null : null,
        collection: raising?.collection ?? [],
        registeredSpecies: registeredSpeciesValue,
        evolutionBranches: raising?.nativeHome?.evolutionBranches ?? [],
        productEvolutionBranches: raising?.nativeHome?.productEvolutionBranches ?? [],
        discoveredEvolutionRoutes: raising?.nativeHome?.discoveredEvolutionRoutes ?? [],
        selectedSpeciesIndex: selectedDatabaseSpeciesIndex
      });
      if (!frame.selected) return frame;
      const instances = frame.selected.instances.map((entry) => {
        const gate = entry.originGateId ? getChampionshipGate(entry.originGateId) : null;
        return { ...entry, originGateName: gate?.displayName ?? null };
      });
      return Object.freeze({
        ...frame,
        selected: Object.freeze({ ...frame.selected, instances })
      });
    },

    /** The toolbar's management submenu reaches the roster through here. */
    openPartnerList() {
      requireSession();
      if (screens.current() === CHAMPIONSHIP_SCREENS.PARTNER_LIST) return screens.current();
      screens.enter(CHAMPIONSHIP_SCREENS.PARTNER_LIST);
      publishScreens();
      return screens.current();
    },

    /** The toolbar's management submenu reaches the fixture board through here. */
    /** The tournaments board, reached from the battle menu as the original does. */
    openChampionship() {
      requireSession();
      if (screens.current() === CHAMPIONSHIP_SCREENS.CHAMPIONSHIP) return screens.current();
      if (firstStepLockOf('CHAMPIONSHIP')) return screens.current();
      screens.enter(CHAMPIONSHIP_SCREENS.CHAMPIONSHIP);
      publishScreens();
      return screens.current();
    },

    openSchedule() {
      requireSession();
      if (screens.current() === CHAMPIONSHIP_SCREENS.SCHEDULE) return screens.current();
      if (firstStepLockOf('SCHEDULE')) return screens.current();
      screens.enter(CHAMPIONSHIP_SCREENS.SCHEDULE);
      publishScreens();
      return screens.current();
    },

    /** The toolbar's system submenu reaches the cartridge's help through here. */
    openHelp() {
      requireSession();
      if (screens.current() === CHAMPIONSHIP_SCREENS.HELP) return screens.current();
      screens.enter(CHAMPIONSHIP_SCREENS.HELP);
      publishScreens();
      return screens.current();
    },

    /** The toolbar's management submenu reaches the tamer profile through here. */
    openTamerInfo() {
      requireSession();
      if (screens.current() === CHAMPIONSHIP_SCREENS.TAMER_INFO) return screens.current();
      screens.enter(CHAMPIONSHIP_SCREENS.TAMER_INFO);
      publishScreens();
      return screens.current();
    },

    // Owner 2026-10-07: read the existing won-title flags; no new save authority.
    openMedals() {
      requireSession();
      if (screens.current() === CHAMPIONSHIP_SCREENS.MEDALS) return screens.current();
      screens.enter(CHAMPIONSHIP_SCREENS.MEDALS);
      publishScreens();
      return screens.current();
    },

    openDatabase() {
      requireSession();
      if (screens.current() === CHAMPIONSHIP_SCREENS.DATABASE) return screens.current();
      selectedDatabaseSpeciesIndex = null;
      screens.enter(CHAMPIONSHIP_SCREENS.DATABASE);
      publishScreens();
      return screens.current();
    },

    selectDatabaseSpecies(speciesIndex) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.DATABASE) {
        throw new Error("CHAMPIONSHIP_DATABASE_NOT_ACTIVE");
      }
      if (speciesIndex === null) {
        selectedDatabaseSpeciesIndex = null;
        publishScreens();
        return this.getDatabaseFrame();
      }
      if (!getDatabaseIllustration(speciesIndex)) getDatabaseSlot(speciesIndex);
      selectedDatabaseSpeciesIndex = speciesIndex;
      publishScreens();
      return this.getDatabaseFrame();
    },

    renameDatabaseInstance(instanceId, displayName) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.DATABASE) {
        throw new Error("CHAMPIONSHIP_DATABASE_NOT_ACTIVE");
      }
      raising = renameEnclosedCreature(raising, instanceId, displayName);
      savePort.markDirty();
      publishScreens();
      return raising.collection.find((entry) => entry.instanceId === instanceId)?.displayName ?? null;
    },

    /**
     * The roster's Name Edit, on the same product given-name rule the
     * Database and Hunt Result already apply to collected individuals. The
     * starter's name lives in its native profile, which this rule does not
     * write, so it is refused rather than half-renamed.
     */
    renameRosterInstance(instanceId, displayName) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.PARTNER_LIST) {
        throw new Error("CHAMPIONSHIP_PARTNER_LIST_NOT_ACTIVE");
      }
      if (!raising?.collection?.some((entry) => entry.instanceId === instanceId)) {
        return Object.freeze({ ok: false, reason: "NOT_RENAMEABLE" });
      }
      try { raising = renameEnclosedCreature(raising, instanceId, displayName); }
      catch { return Object.freeze({ ok: false, reason: "INVALID_GIVEN_NAME" }); }
      savePort.markDirty();
      publishScreens();
      return Object.freeze({ ok: true, displayName: raising.collection.find((entry) => entry.instanceId === instanceId)?.displayName ?? null });
    },

    /**
     * The player's own rebirth of a 成熟期 partner (OWNER_APPROVED_ADAPTATION 2026-11-02: 成熟期 no longer ages
     * out). The native rebirth record (cycle +1, egg) plays through the ranch's evolution presentation, as the
     * metal catalyst does, so the partner must be in the ranch.
     */
    rebirthRaisingPartner(instanceId) {
      requireSession();
      const profile=raisingNativeProfile(instanceId),actor=raisingActors.get(instanceId);
      if(!profile)return Object.freeze({ok:false,reason:'UNKNOWN_INDIVIDUAL'});
      if(!actor)return Object.freeze({ok:false,reason:'PARTNER_NOT_IN_RANCH'});
      if([...raisingActors.values()].some(a=>a.evolution))return Object.freeze({ok:false,reason:'EVOLUTION_RUNNING'});
      const rebirth=productRebirth(profile);
      if(!rebirth.ok)return Object.freeze({ok:false,reason:rebirth.reason});
      // Held until the egg is written (rebirthReservation): nothing is saved before it.
      rebirthReservation=Object.freeze({instanceId,cycles:rebirth.profile.narrowFields['03c']});
      // Awakening raising (Owner 2026-11-02): a reborn partner keeps every form it learned; it bursts into them
      // again once it is a 成熟期 that can (awakeningDisplayFor and burstPlanFor read its current 成熟期).
      beginNativeRaisingEvolution(actor,{target:rebirth.target,departureCause:'PLAYER_REBIRTH'},{next:nextGameplayRandom},raisingFoods);
      publishRaising();
      return Object.freeze({ok:true,target:rebirth.target});
    },

    getCageEditFrame() {
      if (!cageEdit) return null;
      const frame=requireCageEdit().getFrame(...cageEditArgs());
      if(!frame.productGrid)return Object.freeze({...frame,testDiamonds:friendsPlaytest?.diamonds??0});
      // DIAMOND_ECONOMY_20261102: royal cages get their own tray cards (their own modules since 2026-11-03).
      const royal=royalTrayView(frame);
      const tray=frame.tray;
      return Object.freeze({...frame,tray:Object.freeze(tray),testDiamonds:friendsPlaytest?.diamonds??0,royalTray:Object.freeze(royal),
        automation:cageAutomationView(frame),land:landView(frame),landExpansion:lastLandExpansion,
        // Owner 2026-11-03: the cores in the bag, so a selected cage can take one in place.
        cores:Object.freeze(AUTOMATION_ITEMS.filter(item=>item.kind==='CORE').map(item=>Object.freeze({id:item.id,name:item.name,module:item.module??null,
          modules:item.modules,owned:cyberGacha?.automation?.[item.id]??0}))),gachaResult:lastGachaResult});
    },

    openCageEdit() {
      requireSession();
      requireCageEdit();
      if (screens.current() === CHAMPIONSHIP_SCREENS.CAGE_EDIT) return screens.current();
      if (firstStepLockOf('CAGE_LAYOUT')) return screens.current();
      cageEdit.selectModule(null, ...cageEditArgs());
      draftRoyalEditions=null;pendingRoyalEdition=null;
      screens.enter(CHAMPIONSHIP_SCREENS.CAGE_EDIT);
      publishScreens();
      return screens.current();
    },

    selectCageModule(moduleId) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.CAGE_EDIT) {
        throw new Error("CHAMPIONSHIP_CAGE_EDIT_NOT_ACTIVE");
      }
      requireCageEdit().selectModule(moduleId, ...cageEditArgs());
      pendingRoyalEdition=null;
      publishScreens();
      return this.getCageEditFrame();
    },

    /** Pick a royal cage card (DIAMOND_ECONOMY_20261102): its base cage is selected and the next placement is royal. */
    selectRoyalCage(itemId) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.CAGE_EDIT) throw new Error("CHAMPIONSHIP_CAGE_EDIT_NOT_ACTIVE");
      const item=getAutomationItem(itemId),editor=requireCageEdit();
      const card=item?.edition?royalTrayView(editor.getFrame(...cageEditArgs())).find(entry=>entry.id===itemId):null;
      if(!card||card.available<1){editor.selectModule(null,...cageEditArgs());pendingRoyalEdition=null;publishScreens();return this.getCageEditFrame();}
      editor.selectModule(card.moduleId,...cageEditArgs());
      pendingRoyalEdition=item.edition;
      publishScreens();
      return this.getCageEditFrame();
    },

    placeCageAt(slotIndex) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.CAGE_EDIT) {
        throw new Error("CHAMPIONSHIP_CAGE_EDIT_NOT_ACTIVE");
      }
      const editor=requireCageEdit(),before=new Set(editor.getFrame(...cageEditArgs()).placements.map(p=>p.instanceId));
      const frame=editor.placeAt(slotIndex, ...cageEditArgs());
      // A royal cage's placement carries its edition by instance id (its module is the royal map).
      const added=frame.placements.find(p=>p.instanceId&&!before.has(p.instanceId));
      if(added){
        const edition=getCageDefinitionByModuleId(added.moduleId)?.gachaEdition??null;
        if(edition)draftRoyalEditions={...royalDraft(),[added.instanceId]:edition};
        pendingRoyalEdition=null;
      }
      publishScreens();
      return this.getCageEditFrame();
    },

    removeCagePlacement(moduleId) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.CAGE_EDIT) {
        throw new Error("CHAMPIONSHIP_CAGE_EDIT_NOT_ACTIVE");
      }
      // Hex cage world v1: a cage that is some partner's home cannot be taken
      // away; the player moves the partner first (Owner direction 2026-10-26).
      requireCageEdit().removePlacement(moduleId, ...cageEditArgs(), { residentInstances: ranchResidentInstances() });
      // A royal cage taken off the board goes back to its card (the edition follows the instance id).
      const live=new Set(requireCageEdit().getFrame(...cageEditArgs()).placements.map(p=>p.instanceId));
      const draft=royalDraft();
      if(Object.keys(draft).some(id=>!live.has(id)))draftRoyalEditions=Object.fromEntries(Object.entries(draft).filter(([id])=>live.has(id)));
      publishScreens();
      return this.getCageEditFrame();
    },

    moveCagePlacement(instanceId, slotIndex) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.CAGE_EDIT) {
        throw new Error("CHAMPIONSHIP_CAGE_EDIT_NOT_ACTIVE");
      }
      requireCageEdit().movePlacement(instanceId, slotIndex, ...cageEditArgs());
      publishScreens();
      return this.getCageEditFrame();
    },

    /**
     * Ranch expansion PROTOTYPE (2026-10-05): grant or revoke one annex deck
     * without any payment. Price, free unlock path, cap and competitive rules
     * are undecided; nothing here charges, sells or records a purchase.
     */
    grantRanchExpansionPrototype() {
      return changeRanchExpansion((editor) => editor.grantExpansion(...cageEditArgs()));
    },

    // Stage row entitlement and simulated diamond debit together; publish only
    // after the same durable save succeeds. A failed write cannot be retried as
    // a hidden purchase after the UI has reported rollback.
    buyRanchTestRow(row) {
      requireSession();
      if (!productLand || screens.current() !== CHAMPIONSHIP_SCREENS.CAGE_EDIT || tutorialBaseline || battleTransactionActive || huntCommitActive || battleEconomy.active) return {ok:false,reason:'TEST_ROW_PURCHASE_UNAVAILABLE'};
      const editor = requireCageEdit();
      const quote = editor.quoteTestRow(row, ...cageEditArgs());
      // Owner 2026-11-03: the step price climbs with the land already open (200 → 2,200).
      const price = this.getCageEditFrame()?.land?.price
        || LAND_EXPANSION.prices[Math.min(LAND_EXPANSION.prices.length - 1, friendsPlaytest?.purchases?.length ?? 0)];
      const purchase = quote.ok ? purchaseTestRanchRow(friendsPlaytest,row,price) : quote;
      if (!purchase.ok) {
        editor.rejectTestRowPurchase(purchase.reason,...cageEditArgs());publishScreens();
        return Object.freeze({...this.getCageEditFrame(),ok:false,reason:purchase.reason});
      }
      const candidateEditor = createCageEditRuntime({snapshot:editor.toSave(),publicTestGrid:true,initialTamerRank:tamerRank()});
      candidateEditor.applyTestRowPurchase(row,...cageEditArgs());
      storeNativeRaisingPositions();storeNativeRaisingHome();
      const status = savePort.save({...liveSaveRequest(revision+1),friendsPlaytest:purchase.state,cageEdit:candidateEditor.toSave()});
      if (status.phase !== 'SAVED') {
        savePort.discardPendingWrite();
        editor.rejectTestRowPurchase('SAVE_FAILED',...cageEditArgs());publishScreens();
        return Object.freeze({...this.getCageEditFrame(),ok:false,reason:'SAVE_FAILED'});
      }
      friendsPlaytest=purchase.state;editor.applyTestRowPurchase(row,...cageEditArgs(),price);revision+=1;
      raisingActors.clear();initializeNativeRaisingHome();publishScreens();
      return Object.freeze({...this.getCageEditFrame(),ok:true,receipt:purchase.receipt});
    },

    /**
     * Diamond land expansion (DIAMOND_ECONOMY_20261102): the next +10 cells for the step's price (200 → 2,200), saved at once
     * (the same atomic row purchase), up to 100 cells. Each step also widens the ranch's own capacity by 8 G.
     */
    expandRanchLand() {
      requireSession();
      const landLock=firstStepLockOf('LAND');
      if(landLock)return lockedRefusal(landLock);
      const frame=this.getCageEditFrame(),land=frame?.land;
      if(!land)return Object.freeze({...frame,ok:false,reason:'LAND_EXPANSION_UNAVAILABLE'});
      if(land.max)return Object.freeze({...frame,ok:false,reason:'LAND_AT_MAXIMUM'});
      const result=this.buyRanchTestRow(land.nextRow);
      if(!result.ok)return Object.freeze({...result,before:land.capacity,after:land.capacity});
      const after=this.getCageEditFrame().land?.capacity??land.capacity;
      lastLandExpansion=Object.freeze({serial:++automationSerial,before:land.capacity,after,row:land.nextRow,tier:landExpansionTier(after)});
      publishScreens();
      return Object.freeze({...this.getCageEditFrame(),ok:true,receipt:result.receipt,before:land.capacity,after});
    },

    revokeRanchExpansionPrototype() {
      return changeRanchExpansion((editor) => editor.revokeExpansion(...cageEditArgs()));
    },

    /** Drop the unconfirmed draft; the committed layout and save are untouched. */
    revertCageEdit() {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.CAGE_EDIT) throw new Error("CHAMPIONSHIP_CAGE_EDIT_NOT_ACTIVE");
      requireCageEdit().revert(...cageEditArgs());
      draftRoyalEditions=null;pendingRoyalEdition=null;
      publishScreens();
      return this.getCageEditFrame();
    },

    confirmCageEdit() {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.CAGE_EDIT) {
        throw new Error("CHAMPIONSHIP_CAGE_EDIT_NOT_ACTIVE");
      }
      const editor = requireCageEdit();
      const before = JSON.stringify(editor.toSave());
      storeNativeRaisingPositions();storeNativeRaisingHome();
      editor.confirm(...cageEditArgs());
      // DIAMOND_ECONOMY_20261102: the confirmed layout settles royal cages and cores (bag <-> board).
      const liveIds=editor.toSave().placements.map(p=>p.instanceId).filter(Boolean);
      const royalBefore=JSON.stringify(cyberGacha?.editions??{}),mountsBefore=JSON.stringify(cyberGacha?.mounts??{});
      if(cyberGacha&&(draftRoyalEditions||Object.keys(cyberGacha.mounts??{}).length||Object.keys(cyberGacha.editions??{}).length)){
        const settled=settleRanchAutomation(cyberGacha,{editions:royalDraft(),liveInstanceIds:liveIds});
        if(settled.ok){cyberGacha=settled.state;savePort.markDirty();}
      }
      draftRoyalEditions=null;pendingRoyalEdition=null;
      const automationChanged=JSON.stringify(cyberGacha?.editions??{})!==royalBefore||JSON.stringify(cyberGacha?.mounts??{})!==mountsBefore;
      if (automationChanged&&JSON.stringify(editor.toSave()) === before) {
        for(const id of Object.keys(cyberGacha?.editions??{}))sweepAutomatedCage(id);
        publishRaising();
      }
      if (JSON.stringify(editor.toSave()) !== before) {
        const nextGround=createNativeRaisingGround({...editor.toSave(),unlockedCount:slotCountForTamerRank(tamerRank())});
        // Owner 2026-10-27: partners beside a newly opened passage go and look.
        const opened=raisingGround?.navigation&&nextGround?.navigation
          ?nextGround.navigation.connections.filter(c=>!raisingGround.navigation.connections.some(o=>o.id===c.id)):[];
        const visits=new Map();
        for(const c of opened){
          const left=nextGround.placements[c.left]?.instanceId,right=nextGround.placements[c.right]?.instanceId;
          if(left&&right){visits.set(left,right);visits.set(right,left);}
        }
        if(raisingGround?.navigation&&nextGround?.navigation){
          for(const actor of raisingActors.values())actor.positionQ12=ranchPositionAfterLayout(raisingGround,nextGround,actor.positionQ12,actor.cageInstanceId??actor.cageDefinitionIndex);
          for(const item of [...raisingFoods,...raisingWaste])item.positionQ12=ranchPositionAfterLayout(raisingGround,nextGround,item.positionQ12,item.cageInstanceId??item.cageDefinitionIndex);
          raisingGround=nextGround;storeNativeRaisingPositions();storeNativeRaisingHome();
        }
        raisingActors.clear();initializeNativeRaisingHome({restoreLayoutPositions:true});savePort.markDirty();
        for(const actor of raisingActors.values()){const across=visits.get(actor.cageInstanceId);if(across)actor.passageVisit=across;}
        for(const id of Object.keys(cyberGacha?.editions??{}))sweepAutomatedCage(id);
      }
      publishScreens();
      return this.getCageEditFrame();
    },

    openGate() {
      requireSession();
      gateSkyMs = realNowMs();
      screens.enter(CHAMPIONSHIP_SCREENS.GATE_SELECT);
      publishScreens();
      return screens.current();
    },

    // --- VS5 Auto Battle ---------------------------------------------------
    // Three named intents rather than a generic enter, so the stack keeps its
    // declared-transition guarantee: a match cannot be reached except from the
    // menu, and the result cannot be reached except from a match.

    openBattle() {
      requireSession();
      if(tutorialBaseline)return screens.current();
      screens.enter(CHAMPIONSHIP_SCREENS.BATTLE_SELECT);
      publishScreens();
      return screens.current();
    },

    getBattleEconomyState() {
      return battleEconomy;
    },


    useSupernovaAlloy(instanceId, expectedStar) {
      const state = gachaState();
      if (!state.supernovaAlloys || !this.getRaisingInstances().some(p => p.instanceId === instanceId))
        return {ok:false, reason:"無可用合金或拍檔"};
      const current = syncOf(syncLevels, instanceId);
      if (current.star !== expectedStar || current.star >= STAR_MAX)
        return {ok:false, reason:"星等已變更或已達五星"};
      const next = grantStarPoints(syncLevels, instanceId, current.starNeed);
      const inventory = normalizeCyberGacha({...state, supernovaAlloys:state.supernovaAlloys - 1});
      if (!commitGacha({state:inventory, updatedSync:next.state})) return {ok:false, reason:"SAVE_FAILED"};
      publishRaising(); publishScreens();
      return {ok:true, star:next.gain.after.star};
    },
    getCyberGachaFrame(){
      requireSession();
      const state=gachaState();
      const partners=this.getRaisingInstances().map(entry=>{
        const profile=gachaProfile(entry.instanceId),index=profile?.fields['000']??null;
        const species=Number.isInteger(index)?nativeHuntSpeciesByIndex(index):null;
        // displayName/speciesId/source let the views show the partner as everywhere else (raisingDisplayName), not its raw native name.
        return Object.freeze({instanceId:entry.instanceId,name:profile?.name||entry.displayName,speciesIndex:index,star:syncOf(syncLevels,entry.instanceId).star,
          displayName:entry.displayName??null,speciesId:entry.speciesId??null,source:entry.source??null,
          generation:species?.generation??null,inRanch:raisingActors.has(entry.instanceId),
          passiveSkillII:equippedPassiveSkillIIOf(syncLevels,entry.instanceId),
          stats:profile?projectNativeIndividualStats(profile):null,bloodline:gachaBloodlineOf(state,entry.instanceId),
          levelGate:evolutionLevelNeed(entry.instanceId,index),
          // GACHA_FULL_EFFECTS_20261109: each evolution route with what it still lacks (the catalyst picks one).
          routes:profile&&species&&species.generation>=1&&species.generation<=3?evolutionRouteGaps(profile,PRODUCT_GROWTH_RULES)
            .map(route=>({ruleIndex:route.ruleIndex,target:route.target,unmetCount:route.unmetCount,
              unmet:route.unmet.map(row=>({kind:row.kind,field:row.field,need:row.need,current:row.current}))})):[]});
      });
      return deepFreeze({supernovaAlloys:state.supernovaAlloys??0,tickets:state.tickets,diamonds:friendsPlaytest?.diamonds??null,bits:shop?.getBits()??0,
        pity:state.pity,pityMax:GACHA_PITY_MAX,pulls:state.pulls,machines:GACHA_MACHINES,
        chips:GACHA_CHIPS.map(chip=>({...chip,owned:state.chips[chip.id]??0,
          armed:state.armed.hunt?.includes(chip.id)===true||state.armed.bounty===chip.id})),
        metals:GACHA_METALS.map(metal=>{const into=shardFusionTarget(metal.id);
          // What it does for an awakening (the bag explains 「催化進化」 on a 成熟期 from these numbers).
          const tier1=awakeningItemEnergy(metal,1),tier2=awakeningItemEnergy(metal,2);
          return {...metal,owned:availableMetal(state,metal.id),awaken:{fill:tier1.fill,tier1:tier1.amount,tier2:tier2.amount,cap:AWAKENING_RULES.itemCap},
            ...(into?{fusesInto:{id:into.id,name:into.name,rarity:into.rarity},fusionCost:GACHA_SHARD_FUSION_COST}:{})};}),
        goods:GACHA_GOODS,bloodlines:GACHA_BLOODLINES,autoFill:autoFillSynthesizer(state),
        // SKILL_IMPRINT_SCROLL 2026-11-17: every scroll the save holds (blank or imprinted), with its count.
        scrolls:SKILL_SCROLLS.map(scroll=>({...scroll,owned:state.scrolls?.[scroll.id]??0})).filter(scroll=>scroll.owned>0),
        tierSmelt:Object.keys(GACHA_TIER_SMELT).map(rarity=>{const plan=shardTierSmeltPlan(state,rarity),target=getGachaMetal(GACHA_TIER_SMELT[rarity]);
          return {rarity,cost:GACHA_TIER_SMELT_COST,target:{id:target.id,name:target.name,rarity:target.rarity,art:target.art},ready:plan.ok,shards:plan.ok?plan.shards:[]};}),
        armed:state.armed,partners,lastResult:lastGachaResult,
        // DIAMOND_ECONOMY_20261102: ranch automation items, directed recipes, placed cages, rewards and the founder box.
        automation:AUTOMATION_ITEMS.map(item=>{
          const recipe=AUTOMATION_RECIPES.find(r=>r.id===item.id),plan=automationForgePlan(state,item.id);
          return Object.freeze({...item,owned:state.automation?.[item.id]??0,
            placed:item.edition?Object.values(state.editions??{}).filter(e=>e===item.edition).length
              :Object.values(state.runs??{}).filter(run=>coreModules(item).some(m=>run[m]>0)).length,
            runSeconds:coreClock(AUTOMATION_RULES.runSeconds),runCapSeconds:coreClock(AUTOMATION_RULES.runCapSeconds),
            recipe:recipe?Object.freeze({chips:recipe.chips,shards:recipe.shards,ready:plan.ok,reason:plan.ok?null:plan.reason}):null});
        }),
        cages:automationCageList(state),
        diamondRewards:pendingDiamondMilestones(),lastDiamondRewards,founder:founderPackView(),founderPaid:founderPaidView(),landPack:landPackView()});
    },

    /** Forge one automation item from its fixed recipe (the furnace's pity path). */
    gachaForgeAutomation(itemId){
      if(screens.current()!==CHAMPIONSHIP_SCREENS.SHOP)throw new Error('CHAMPIONSHIP_SHOP_NOT_ACTIVE');
      const result=forgeAutomationItem(gachaState(),itemId);
      if(!result.ok)return gachaRefusal(result.reason);
      if(!commitGacha({state:result.state}))return gachaRefusal('SAVE_FAILED');
      return gachaReceipt({ok:true,kind:'FORGE',consumed:result.consumed,prizes:[gachaPrizeView(result.prize)]});
    },
    /**
     * Deploy a core from the bag on a placed (confirmed) cage for one hour, or add an hour to the machine already
     * running there (AUTO_CARE_3D_20261103). The core is used up; the machine comes out on the ranch at once.
     */
    gachaDeployCore(coreId,instanceId){
      requireSession();
      if(!cageEdit?.toSave().placements.some(p=>p.instanceId===instanceId))return gachaRefusal('UNKNOWN_CAGE');
      const result=deployAutomationCore(gachaState(),coreId,instanceId);
      if(!result.ok)return gachaRefusal(result.reason);
      if(!commitGacha({state:result.state}))return gachaRefusal('SAVE_FAILED');
      if(raisingGround)syncAutoCareMachines();
      publishRaising();
      const auto=cageAutomation(cyberGacha,instanceId);
      return gachaReceipt({ok:true,kind:result.extended?'EXTEND':'DEPLOY',itemId:coreId,instanceId,
        cleanSeconds:coreClock(auto.cleanSeconds),feedSeconds:coreClock(auto.feedSeconds)});
    },
    /** Claim every rank and encyclopedia diamond reward reached so far, in one save. */
    claimDiamondRewards(){
      requireSession();
      const paid=payDiamondRewards(pendingDiamondMilestones());
      publishScreens();
      return paid;
    },
    getDiamondRewards(){return Object.freeze({pending:pendingDiamondMilestones(),last:lastDiamondRewards});},
    /** The free founder box (fixed contents, no randomness): once, after a first tournament medal. */
    getFounderPack(){return session?founderPackView():null;},
    /** The founder box on sale: null where payments are closed. */
    getFounderPaidPack(){return session?founderPaidView():null;},
    /** The full-land pack's card: null where payments are closed. */
    getLandPack(){return session?landPackView():null;},
    claimFounderPack(){
      requireSession();
      const view=founderPackView();
      if(view.claimed)return gachaRefusal('ALREADY_CLAIMED');
      if(!view.unlocked)return gachaRefusal('FOUNDER_PACK_LOCKED');
      const bundle=claimGachaBundle(gachaState(),{key:FOUNDER_PACK.key});
      if(!bundle.ok)return gachaRefusal(bundle.reason);
      if(!commitGacha({state:bundle.state}))return gachaRefusal('SAVE_FAILED');
      return gachaReceipt({ok:true,kind:'FOUNDER',title:FOUNDER_PACK.title,frame:FOUNDER_PACK.frame,prizes:[]});
    },
    /** main.js opens the sale only where payments are open ({ priceTwd, seller }); null hides the sold boxes. */
    setFounderSale(sale){
      founderSale=sale&&Number.isSafeInteger(sale.priceTwd)&&sale.priceTwd>0?Object.freeze({priceTwd:sale.priceTwd,seller:Object.freeze({...(sale.seller??{})})}):null;
      if(session)publishScreens();
    },
    /** A paid order's goods, once: the ledger key keeps a replay or a second device from adding the cores again. */
    deliverPurchase(product){
      requireSession();
      const key=product===LAND_FULL_PACK.product?LAND_FULL_PACK.key:product===FOUNDER_PAID_PACK.product?FOUNDER_PAID_PACK.key:null;
      if(!key)return gachaRefusal('PRODUCT_UNKNOWN');
      // Already in this save: nothing to wait for, whatever screen is open.
      if(gachaState().claimed?.includes(key))return Object.freeze({ok:true,delivered:false,product});
      // The guards every save path uses: a delivery waits out a tutorial step, a battle, a hunt until its catch is home,
      // a day change, an evolution or an open letter (the purchase looks again a minute later).
      if(tutorialBaseline||battleTransactionActive||huntCommitActive||battleEconomy.active||huntRuntime||this.hasRaisingPresentation())return gachaRefusal('BUSY');
      if(product===LAND_FULL_PACK.product){const out=deliverLandPack();if(out.delivered)publishScreens();return out;}
      const bundle=claimGachaBundle(gachaState(),{key:FOUNDER_PAID_PACK.key,items:FOUNDER_PAID_PACK.items,tickets:0});
      if(!bundle.ok)return Object.freeze({ok:true,delivered:false,product});
      if(!commitGacha({state:bundle.state}))return gachaRefusal('SAVE_FAILED');
      publishScreens();
      return Object.freeze({ok:true,delivered:true,product});
    },
    /** Automation items into the bag (loopback QA and future grants), saved at once. */
    grantAutomationItem(itemId,quantity=1,reason='REWARD'){
      requireSession();
      const result=grantGachaAutomation(gachaState(),itemId,quantity);
      if(!result.ok)return Object.freeze({ok:false,reason:result.reason});
      if(!commitGacha({state:result.state}))return Object.freeze({ok:false,reason:'SAVE_FAILED'});
      publishScreens();
      return Object.freeze({ok:true,itemId,quantity,reason});
    },
    /** Whether the player holds a founder box, and the frame its owner's brag card wears (null: the plain card). */
    hasFounderFrame(){return founderFrameHeld(cyberGacha?.claimed);},
    /** Every card frame the player holds: the founder box's and the gatekeepers' (beaten at 地獄). */
    getHeldFrames(){return Object.freeze([...(this.hasFounderFrame() ? [FOUNDER_PACK.frame] : []), ...bossTierHoldings(journeyState().campaign.tiers).frames]);},
    getBragCardFrame(){
      if (wornFrame === "PLAIN") return null;
      const held = this.getHeldFrames();
      return held.includes(wornFrame) ? wornFrame : this.hasFounderFrame() ? FOUNDER_PACK.frame : null;
    },
    wearFrame(frame) {
      const held = this.getHeldFrames();
      if (!held.length || !["PLAIN", ...held].includes(frame)) return { ok: false };
      // The founder's frame is what its owner wears unless another was picked: an older save keeps wearing it.
      return saveAppearance(wornTitle, frame === FOUNDER_PACK.frame ? null : frame);
    },
    getTamerTitles() {
      const holdings = titleHoldings(), shown = shownTitle({ worn: wornTitle, ...holdings });
      return Object.freeze({ worn: shown?.key ?? null, held: heldTitles(holdings), shown });
    },
    wearTitle(key) {
      if (key !== null && !heldTitles(titleHoldings()).includes(key)) return { ok: false };
      return saveAppearance(key, wornFrame);
    },
    /** The ranch field's machine countdown tags (one per running machine, native Q12). */
    getCageAutomationFrame(){return session?autoCareTags():Object.freeze([]);},
    /** The deployed 3D machines (cleaning robots, feeding towers, the ones folding away), native px. */
    getAutoCareFrame(){return session?autoCareFrame():Object.freeze({cleaners:Object.freeze([]),feeders:Object.freeze([])});},
    /** Recent auto-clean / auto-feed events, newest last (each has a serial for the UI). */
    getAutomationEvents(){return Object.freeze([...automationEvents]);},

    /** The bloodline inscribed on one partner, or null (name badges, rings, cards). */
    getPartnerBloodline(instanceId){return gachaBloodlineOf(cyberGacha,instanceId);},
    /** The partner's burst forms, conditions, current values and unlock state (OWNER_APPROVED_ADAPTATION 2026-11-02). */
    getPartnerBurst(instanceId){return partnerBurstView(instanceId);},
    getBattleBurstPlan(instanceId){return battleBurstPlanOf(instanceId);},
    /** Awakening raising (OWNER_APPROVED_ADAPTATION 2026-11-02): the partner's awakening path, or null. */
    getPartnerAwakening(instanceId){return partnerAwakeningView(instanceId);},
    getPartnerEvolutionCompass(instanceId,{pinnedBranchIndex=null}={}){
      if(!session)return null;
      return buildPartnerEvolutionCompass({
        profile:syncProfileOf(instanceId),
        sync:syncLevelOf(instanceId),
        registeredSpecies:registeredSpeciesValue,
        evolutionBranches:raising?.nativeHome?.evolutionBranches??[],
        discoveredEvolutionRoutes:raising?.nativeHome?.discoveredEvolutionRoutes??[],
        pinnedBranchIndex
      });
    },
    getPartnerIdentityCard(instanceId){
      if(!session)return null;
      const reading=partnerLife?partnerReading(instanceId):null;
      const tier=reading?PARTNER_MOOD_TIERS.find(t=>t.id===reading.moodTier):null;
      const mood=reading?{icon:reading.icon,tier:reading.moodTier,label:uiText(tier?.label??'心情普通')}:null;
      return buildPartnerIdentityCard({
        profile:syncProfileOf(instanceId),
        sync:syncLevelOf(instanceId),
        tactic:effectiveBattleTactic(instanceId),
        grade:partnerGradeOf(syncLevels,instanceId),
        mood
      });
    },
    /** FIRST_STEPS_20261211: the goal line's frame, or null (an older game, the guided session still on, every goal met). */
    getFirstSteps(seen){
      if(!session||tutorialBaseline||interactiveTutorialInProgress(nativeOpening))return null;
      return firstStepFrame(firstSteps,firstStepFacts(seen));
    },
    /** STORY_TIMELINE_20261223: true once a new-game player has claimed all onboarding goals (enables main-line compass). */
    isFirstStepsCompleted(){
      if(!session||tutorialBaseline||interactiveTutorialInProgress(nativeOpening))return false;
      return Boolean(firstSteps&&firstSteps.index>=FIRST_STEP_GOALS.length);
    },
    /**
     * GOAL_CHAIN_20261211: claim the goal in play. Its Bits and the modes it opens land in one save; the
     * receipt says what was paid, what opened and what the line asks next.
     */
    claimFirstStep(seen){
      if(!session||tutorialBaseline||interactiveTutorialInProgress(nativeOpening)||battleTransactionActive||huntCommitActive)
        return Object.freeze({ok:false,reason:'UNAVAILABLE'});
      const claim=claimFirstStep(firstSteps,firstStepFacts(seen));
      if(!claim)return Object.freeze({ok:false,reason:'NOT_MET'});
      // Speculative wallet: the live Shop changes only once the save holds.
      const candidate=createShopRuntime({snapshot:requireShop().toSave(),allowRepeatedCages:playtestPolicy?.enabled===true,
        allItemsVisible:playtestPolicy?.shopOpen===true,progression:progressionContext()});
      const bits=Math.max(0,Math.min(claim.goal.bits,BITS_WALLET_CAP-candidate.getBits()));
      if(bits>0)candidate.creditBits(bits);
      const status=savePort.save({...liveSaveRequest(revision+1),shop:candidate.toSave(),firstSteps:claim.state});
      if(status.phase!=='SAVED'){savePort.discardPendingWrite();return Object.freeze({ok:false,reason:'SAVE_FAILED'});}
      firstSteps=claim.state;revision++;
      shop=createShopRuntime({snapshot:candidate.toSave(),huntInventory,allowRepeatedCages:playtestPolicy?.enabled===true,
        allItemsVisible:playtestPolicy?.shopOpen===true,progression:progressionContext()});
      applyMappedHuntInventoryFromShop(shop,huntInventory);bindShopRuntime();
      const frame=shop.getFrame();
      for(const listener of [...shopListeners])try{listener(frame);}catch{/* observers never break the shop */}
      publishScreens();
      if(claim.goal.id==='FIRST_BATTLE')notifyMilestone({type:'core_loop_complete',hasCapture:(raising.collection?.length??0)>0,hasHatch:(creature?.nativeProfile?.fields?.['000']??0)>=8});
      return Object.freeze({ok:true,id:claim.goal.id,index:claim.index,bits,unlocks:claim.goal.unlocks,
        next:firstStepFrame(firstSteps,firstStepFacts(seen))});
    },
    /** Null when `feature` is open, else the goal that opens it ({feature, id, index}). */
    getFirstStepLock(feature){return session?firstStepLockOf(feature):null;},
    /** Every mode a goal still holds shut, in chain order; empty for an older game. */
    getFirstStepLocks(){return session&&!tutorialBaseline&&playtestPolicy?.enabled!==true?firstStepLocks(firstSteps):Object.freeze([]);},
    /** A story chapter played to its end or skipped: it counts toward the story goal. */
    noteStoryRead(){if(session)countFirstStep('story');},
    /** MODE_CARDS_20261212: true while `id`'s first-visit cards are owed (a new game that has not shown them). */
    getModeCardsDue(id){return Boolean(session)&&!tutorialBaseline&&modeCardsDue(firstSteps,id);},
    /** The cards were shown: the next save remembers it. True when that changed anything. */
    markModeCardsShown(id){
      if(!session||tutorialBaseline)return false;
      const next=markModeCardsShown(firstSteps,id);
      if(next===firstSteps)return false;
      firstSteps=next;savePort.markDirty();
      return true;
    },
    /**
     * FIRST_HINTS_20261212: the first-time hint the screen in front owes ({id, where, light, text}), or null. Only
     * a new player's game is told; nothing is said during the guided session or while the ranch plays something.
     */
    getFirstHint(){
      if(!session||tutorialBaseline||!firstSteps)return null;
      const screen=screens.current();
      if(screen===CHAMPIONSHIP_SCREENS.RAISING_HOME){
        if(this.hasRaisingPresentation())return null;
        const hint=firstHintDue(firstSteps,'RANCH',firstHintRanchFacts());
        if(hint?.id==='COLLAPSED'){
          const info=firstCollapsedRanchInfo();
          const tool=info?.rescueTool==='woundMedicine'||info?.rescueTool==='medicine'||info?.rescueTool==='feed'?info.rescueTool:null;
          return Object.freeze({...hint,light:tool?Object.freeze({tool}):null});
        }
        return hint;
      }
      if(screen===CHAMPIONSHIP_SCREENS.HUNT_FIELD)return firstHintDue(firstSteps,'HUNT',firstHintHuntFacts());
      return null;
    },
    /** The hint was shown: the next save remembers it. True when that changed anything (so also "this is the first"). */
    markFirstHintShown(id){
      if(!session||tutorialBaseline)return false;
      const next=markFirstHintShown(firstSteps,id);
      if(next===firstSteps)return false;
      firstSteps=next;savePort.markDirty();
      return true;
    },
    /**
     * Treat this game as an older one: no goal line, nothing held shut. The browser gates written for the open
     * ranch use it on loopback (main.js); the game itself never calls it. True once nothing is held (also when
     * nothing was), false while there is no game or the guided session still owns the ranch.
     */
    retireFirstSteps(){
      if(!session||tutorialBaseline)return false;
      if(firstSteps){firstSteps=null;savePort.markDirty();publishScreens();}
      return true;
    },
    /** What the guided session just handed over ({hatched, fed, trained, caught, ...}); read once, then null. */
    consumeTutorialGraduation(){const notice=tutorialGraduationNotice;tutorialGraduationNotice=null;return notice;},
    getRanchGlanceAction(){
      if(!session||tutorialBaseline)return null;
      const homes=cachedRaisingInstances();
      const partnerLabel=(home)=>localizeSpeciesCodes(raisingDisplayName(home));
      // Priority 1: partner with evolution conditions met but gated by Sync Level
      for(const home of homes){
        const actor=raisingActors.get(home.instanceId);
        const profile=syncProfileOf(home.instanceId);
        if(actor?.levelBlocked&&profile){
          const need=evolutionLevelNeed(home.instanceId,profile.fields['000']);
          if(need)return Object.freeze({kind:'EVOLVE_LEVEL',partnerId:home.instanceId,name:partnerLabel(home),need:need.need});
        }
      }
      // Priority 2: partner at star cap with same-line fusion fodder ready
      for(const home of homes){
        const sync=syncOf(syncLevels,home.instanceId);
        const count=fusionFodderCountOf(home.instanceId);
        if(sync.capped&&count>0)return Object.freeze({kind:'STAR_FUSION',partnerId:home.instanceId,name:partnerLabel(home),count});
      }
      // Priority 3: offline patrol crystals ready (>= 60)
      const pod=patrolStatus(journeyState(),journeyNow());
      if(pod?.held>=60)return Object.freeze({kind:'PATROL_READY',amount:pod.held});
      // Priority 4: any partner with same-line fusion fodder available
      for(const home of homes){
        const count=fusionFodderCountOf(home.instanceId);
        if(count>0)return Object.freeze({kind:'FUSION_READY',partnerId:home.instanceId,name:partnerLabel(home),count});
      }
      return null;
    },
    /** Sponsor stake contracts (AWAKENING_OVERDRIVE_20261109): the three, the stakes, the armed one and the wallet. */
    getSponsorContracts(){
      if(!session)return null;
      const used=sponsorContractsSignedOn(burstState(),localDayNumber(realNowMs()));
      return Object.freeze({contracts:SPONSOR_CONTRACTS,stakes:SPONSOR_STAKES,armed:sponsorContractOf(burstState()),
        escrow:sponsorEscrowOf(burstState()),bits:shop?.getBits()??0,caps:SPONSOR_STAKE_CAPS,odds:SPONSOR_ODDS,
        today:Object.freeze({used,limit:SPONSOR_DAILY_LIMIT,left:Math.max(0,SPONSOR_DAILY_LIMIT-used)})});
    },
    /** Arm one contract for the next AI title match, free battle or tournament round (null contractId disarms). */
    armSponsorContract(contractId,stake=SPONSOR_STAKES.defaultStake){
      requireSession();
      if(contractId===null){burstEvolution=withSponsorContract(burstState(),null);savePort.markDirty();return Object.freeze({ok:true,armed:null});}
      if(!sponsorContract(contractId))return Object.freeze({ok:false,reason:'UNKNOWN_CONTRACT'});
      if(!validSponsorStake(stake))return Object.freeze({ok:false,reason:'INVALID_STAKE'});
      if((shop?.getBits()??0)<stake)return Object.freeze({ok:false,reason:'NOT_ENOUGH_BITS'});
      burstEvolution=withSponsorContract(burstState(),{contractId,stake});savePort.markDirty();
      return Object.freeze({ok:true,armed:sponsorContractOf(burstEvolution)});
    },
    getSponsorEscrow(){return session?sponsorEscrowOf(burstState()):null;},
    /** Both teams' power for the match about to start (total maximum HP); the next begin reads the odds. */
    setSponsorMatchOdds(playerPower,foePower){sponsorMatchOdds=sponsorOdds(playerPower,foePower);return sponsorMatchOdds;},
    /** Why the armed contract did not ride the last match, once (null when it did or none was armed). */
    takeSponsorRefusal(){const refusal=lastSponsorRefusal;lastSponsorRefusal=null;return refusal;},
    /** Data Arena: the armed contract takes its stake as a tournament or relay starts. Returns {ok, foeBoostPercent}. */
    beginArenaSponsorContract({playerPower=0,foePower=0}={}){
      requireSession();
      const armed=sponsorContractOf(burstState()),bits=shop?.getBits()??0,odds=sponsorOdds(playerPower,foePower);
      // A stake still held by an arena match that never reached its result stays with the sponsor.
      const stale=sponsorEscrowOf(burstState());
      if(stale?.attemptId.startsWith('arena:')){burstEvolution=withSponsorEscrow(burstState(),null);
        lastSponsorSettlement=Object.freeze({attemptId:stale.attemptId,contractId:stale.contractId,stake:stale.stake,met:false,payout:0,gains:Object.freeze([]),forfeited:true});}
      const admission=armed&&!sponsorEscrowOf(burstState())?sponsorAdmission(armed,'ARENA',odds,bits):{ok:false,reason:'NO_CONTRACT'};
      if(!admission.ok){refuseSponsor(armed,admission);savePort.markDirty();return Object.freeze({ok:false,reason:admission.reason,cap:admission.cap??null});}
      if(!shop.applyBitsTransaction({expectedBits:bits,bits:bits-armed.stake}).ok)return Object.freeze({ok:false,reason:'WALLET_CHANGED'});
      const foeBoostPercent=sponsorContract(armed.contractId)?.condition.foeBoostPercent??0;
      burstEvolution=withSponsorSigned(withSponsorEscrow(withSponsorContract(burstState(),null),{...armed,attemptId:`arena:${realNowMs()}`,foeBoostPercent,
        ...(odds.bonus?{oddsBonus:true}:{})}),localDayNumber(realNowMs()));
      savePort.markDirty();
      return Object.freeze({ok:true,contractId:armed.contractId,stake:armed.stake,foeBoostPercent,oddsBonus:odds.bonus});
    },
    /** Data Arena: settle the staked contract on the match result ({won, partnerDowns, seconds, partyIds}). */
    settleArenaSponsorContract({won=false,partnerDowns=0,seconds=Infinity,partyIds=[]}={}){
      requireSession();
      const escrow=sponsorEscrowOf(burstState());
      if(!escrow?.attemptId.startsWith('arena:'))return Object.freeze({ok:false,reason:'NO_ESCROW'});
      const settled=settleSponsorContract(escrow,{won:won===true,partnerDowns,seconds,foeBoostPercent:escrow.foeBoostPercent});
      const before={creature,raising,burst:burstEvolution,gacha:cyberGacha},bits=shop.getBits();
      burstEvolution=withSponsorEscrow(burstState(),null);
      const gains=settled.met?sponsorReward(settled.reward,partyIds.filter(id=>partnerProfile(id))):Object.freeze([]);
      if(settled.payout>0&&!shop.applyBitsTransaction({expectedBits:bits,bits:Math.min(BITS_WALLET_CAP,bits+settled.payout)}).ok){
        creature=before.creature;raising=before.raising;burstEvolution=before.burst;cyberGacha=before.gacha;
        return Object.freeze({ok:false,reason:'WALLET_CHANGED'});
      }
      lastSponsorSettlement=Object.freeze({attemptId:escrow.attemptId,contractId:escrow.contractId,stake:escrow.stake,met:settled.met,payout:settled.payout,gains});
      savePort.markDirty();publishRaising();
      return Object.freeze({ok:true,...lastSponsorSettlement});
    },
    /** The last settled (or forfeited) contract, for the result screen. */
    getLastSponsorSettlement(){return lastSponsorSettlement;},
    /** Overdrive training switch for one awakening partner (AWAKENING_OVERDRIVE_20261109). */
    setPartnerOverdrive(instanceId,on){
      requireSession();
      const view=partnerAwakeningView(instanceId);if(!view)return Object.freeze({ok:false,reason:'NOT_AWAKENABLE'});
      if(!realtime)return Object.freeze({ok:false,reason:'REALTIME_ONLY'});
      const record=overdriveOf(burstState(),instanceId),now=realNowMs();
      const heat=Math.round(overdriveHeatNow(instanceId,record));
      const next={on:on===true,heat,at:now,...(record?.fatigueUntil>now?{fatigueUntil:record.fatigueUntil}:{})};
      burstEvolution=withOverdrive(burstState(),instanceId,next.on||next.heat>0||next.fatigueUntil?next:null);
      savePort.markDirty();publishRaising();
      return Object.freeze({ok:true,on:next.on,heat});
    },
    /** Overdrive training results since the last read (boosts, epiphanies, backlashes, no bits). */
    takeOverdriveEvents(){return Object.freeze(overdriveEvents.splice(0));},
    /** Ranch signs of partners still raising a form: {instanceId: {form, tier, percent, glow, ready}}. */
    getAwakeningSigns(){return Object.freeze(Object.fromEntries(awakeningSigns));},
    /** The learned form a 成熟期 shows on the ranch now (its ceremony's display, or its chosen look), or null. */
    getRaisingDisplaySpecies(instanceId){
      const profile=partnerProfile(instanceId);
      return profile?awakeningDisplayFor(burstState(),instanceId,profile.fields['000'],realNowMs()):null;
    },
    /** The form shards and metals push for this partner (null: the default focus). */
    setAwakeningTarget(instanceId,form){
      requireSession();
      const view=partnerAwakeningView(instanceId);if(!view)return Object.freeze({ok:false,reason:'NOT_AWAKENABLE'});
      if(form!==null&&!view.forms.some(f=>f.form===form&&!f.learned))return Object.freeze({ok:false,reason:'NOT_A_TARGET'});
      const next=setAwakeningTarget(burstState(),instanceId,form);
      if(next){burstEvolution=next;savePort.markDirty();refreshAwakeningSigns([instanceId]);}
      return Object.freeze({ok:true,target:form});
    },
    /**
     * Feed a shard or a metal to the partner's focus form: shards and SSR metals add awakening energy up to the
     * item cap, a UR metal fills the form and lifts its rebirth gate. A full metal also raises every stat and
     * inscribes its bloodline, as using it always did.
     */
    feedAwakening(instanceId,itemId){
      requireSession();
      const metal=getGachaMetal(itemId),state=gachaState();
      if(!metal)return gachaRefusal('UNKNOWN_ITEM');
      if(availableMetal(state,itemId)<1)return gachaRefusal('NOT_OWNED');
      const profile=gachaProfile(instanceId);if(!profile)return gachaRefusal('UNKNOWN_INDIVIDUAL');
      const view=partnerAwakeningView(instanceId),focus=view?.forms.find(f=>f.form===view.focus)??null;
      if(!focus)return gachaRefusal('NO_AWAKENING_TARGET');
      const shard=metal.id.endsWith('-shard'),{amount:nominal,fill}=awakeningItemEnergy(metal,focus.tier);
      if(!nominal)return gachaRefusal('NOT_AN_AWAKENING_ITEM');
      // The receipt reports what was really added: items stop at the item cap.
      const amount=fill?nominal:Math.min(nominal,Math.max(0,AWAKENING_RULES.itemCap-(focus.energy??0)));
      const nextBurst=feedAwakeningEnergy(burstState(),instanceId,focus.form,{amount,fill});
      if(!nextBurst)return gachaRefusal('AWAKENING_ENERGY_FULL');
      const bloodline=inscribesBloodline(metal)?metal.family:null;
      const spent=spendGachaItem(state,itemId,{instanceId,bloodline});
      if(!spent.ok)return gachaRefusal(spent.reason);
      const before={creature,raising,registered:registeredSpeciesValue,burst:burstEvolution};
      // METALS_EVOLUTION_ONLY_20261213: a whole metal fed to an awakening raises the bond as before, and no stat.
      if(metal.bond)writeRaisingNativeProfile(instanceId,normalizeNativeIndividualProfile(applyGachaBoost(profile,{bond:metal.bond}),
        this.resolveRaisingInstance(instanceId).speciesId),{markDirty:false});
      burstEvolution=nextBurst;
      if(!commitGacha({state:spent.state})){
        creature=before.creature;raising=before.raising;registeredSpeciesValue=before.registered;burstEvolution=before.burst;return gachaRefusal('SAVE_FAILED');
      }
      refreshAwakeningSigns([instanceId],{publish:false});publishRaising();
      const after=partnerAwakeningView(instanceId)?.forms.find(f=>f.form===focus.form);
      return gachaReceipt({ok:true,kind:'AWAKEN_ENERGY',itemId,instanceId,target:focus.form,tier:focus.tier,amount,fill,
        percent:after?.percent??null,ready:after?.ready===true,bloodline});
    },
    /** Core transcendence: with bond at bondMinimum, a full SSR/UR metal lights a star that counts as a rebirth. */
    transcendPartner(instanceId,itemId){
      requireSession();
      const metal=getGachaMetal(itemId),state=gachaState(),rules=AWAKENING_RULES.transcendence;
      if(!metal||metal.id.endsWith('-shard')||!rules.metalRarities.includes(metal.rarity))return gachaRefusal('NOT_A_TRANSCEND_METAL');
      if(availableMetal(state,itemId)<1)return gachaRefusal('NOT_OWNED');
      const profile=gachaProfile(instanceId);
      if(!profile||!burstFormsFor(profile.fields['000']).length)return gachaRefusal('NOT_AWAKENABLE');
      if((profile.fields['020']|0)<rules.bondMinimum)return gachaRefusal('BOND_TOO_LOW');
      const nextBurst=addTranscendStar(burstState(),instanceId);if(!nextBurst)return gachaRefusal('STARS_FULL');
      const bloodline=inscribesBloodline(metal)?metal.family:null;
      const spent=spendGachaItem(state,itemId,{instanceId,bloodline});if(!spent.ok)return gachaRefusal(spent.reason);
      const before=burstEvolution;burstEvolution=nextBurst;
      if(!commitGacha({state:spent.state})){burstEvolution=before;return gachaRefusal('SAVE_FAILED');}
      refreshAwakeningSigns([instanceId],{publish:false});publishRaising();
      return gachaReceipt({ok:true,kind:'TRANSCEND',itemId,instanceId,stars:transcendStarsOf(burstEvolution,instanceId),bloodline});
    },
    /**
     * The first awakening, played on the ranch: a ready form is learned, the account remembers it, the
     * encyclopedia registers it and the ranch shows it for ceremonyDisplaySeconds. A tier-2 form plays through
     * its tier-1 form (`via`).
     */
    awakenPartner(instanceId,form=null){
      requireSession();
      const view=partnerAwakeningView(instanceId);if(!view)return Object.freeze({ok:false,reason:'NOT_AWAKENABLE'});
      const ready=view.forms.filter(f=>f.ready),chosen=ready.find(f=>f.form===form)??ready.find(f=>f.form===view.focus)??ready[0];
      if(!chosen)return Object.freeze({ok:false,reason:'NOT_READY'});
      const until=realNowMs()+AWAKENING_RULES.ceremonyDisplaySeconds*1000;
      burstEvolution=learnAwakening(burstState(),instanceId,chosen.form,{shownUntil:until});
      for(const f of [chosen.form,...chosen.alternates])registeredSpeciesValue=registerNativeBookSpecies(registeredSpeciesValue,f);
      savePort.markDirty();refreshAwakeningSigns([instanceId],{publish:false});publishRaising();
      const bloodline=gachaBloodlineOf(cyberGacha,instanceId);
      return Object.freeze({ok:true,instanceId,form:chosen.form,tier:chosen.tier,via:chosen.tier===2?chosen.via:null,base:view.base,
        bloodline:bloodline?Object.freeze({family:bloodline.family,color:bloodline.color,ring:bloodline.ring}):null,until});
    },
    /** The ranch look: a learned form, or null for the 成熟期 itself; it also ends the ceremony's display. */
    setPartnerAppearance(instanceId,form){
      requireSession();
      if(!partnerProfile(instanceId))return Object.freeze({ok:false,reason:'UNKNOWN_INDIVIDUAL'});
      if(form!==null&&!burstUnlocksOf(burstState(),instanceId).includes(form))return Object.freeze({ok:false,reason:'BURST_FORM_LOCKED'});
      const current=burstState(),chosen=setAwakeningAppearance(current,instanceId,form)??current,next=clearAwakeningShown(chosen,instanceId)??chosen;
      if(next!==current){burstEvolution=next;savePort.markDirty();publishRaising();}
      return Object.freeze({ok:true,appearance:form});
    },
    /** Choose which unlocked form (an alternate included) this partner bursts into. */
    setPartnerBurstForm(instanceId,form){
      requireSession();
      if(!partnerProfile(instanceId))return Object.freeze({ok:false,reason:'UNKNOWN_INDIVIDUAL'});
      if(!burstUnlocksOf(burstState(),instanceId).includes(form))return Object.freeze({ok:false,reason:'BURST_FORM_LOCKED'});
      const next=preferBurstForm(burstState(),instanceId,form);
      if(next){burstEvolution=next;savePort.markDirty();publishRaising();}
      return Object.freeze({ok:true,form});
    },
    /** Burst unlocks earned since the last read (for a ranch notice). */
    takeBurstUnlockNotices(){const notices=lastBurstUnlocks;lastBurstUnlocks=Object.freeze([]);return notices;},

    /** Tickets (and beacon bonus) the last won match dropped, for the result podium. */
    getLastBattleGachaDrop(){return lastBattleGachaDrop;},
    /** What the last hunt's end turned up through the talent 拾荒 ({id}), or null. */
    getLastHuntScavenge(){return lastHuntScavenge;},
    /**
     * The commander talent line for one auto battle (TAMER_TALENTS_T3_20261118), by the battle mode: tournaments (0)
     * and title matches (1) count the first 6 + 3 x rank points, Free Battle (2) and Practice (5) all of them, and
     * password, link and anything else none. Null when nothing would act.
     */
    getBattleCommander(mode){
      if(!session||tutorialBaseline||![0,1,2,5].includes(mode))return null;
      const state=commanderTalentsFor({capped:mode===0||mode===1}),read=key=>talentValue(state,key);
      const commander={lumenPercent:read('resonanceLumenPercent'),ironPercent:read('resonanceIronPercent'),riftPercent:read('resonanceRiftPercent'),
        openingTpPercent:read('openingTpPercent'),lowHpDefensePercent:read('lowHpDefensePercent'),ultimatePercent:read('ultimatePercent'),
        openingAwakening:read('openingAwakening')}; // 蓄能 (Batch B): the burst gauge starts that many points up
      // The commander's keystone (TAMER_TALENTS_T5_20261118); the rank cap drops it with the rest of the line.
      const pureFaction=hasKeystone(state,'commander.pureFaction'),triColor=hasKeystone(state,'commander.triColor');
      return Object.values(commander).some(value=>value>0)||pureFaction||triColor?Object.freeze({...commander,pureFaction,triColor}):null;
    },
    /**
     * The tamer's skill-card hand for one auto battle (ROADMAP_R4_20261118): drawn from the cards the tamer owns (four
     * basic, the rest by talent line). Free Battle and Practice take three; title matches and tournaments one to three by
     * title rank; password, link and anything else none. Null when there is no hand.
     */
    getBattleSkillHand(mode,{canBurst=true}={}){
      if(!session||tutorialBaseline)return null;
      // GOAL_CHAIN_20261211: no hand until the goal that opens the skill cards is claimed.
      if(firstStepLockOf('SKILL_CARDS'))return null;
      const size=skillCardHandSize(mode,tamerRank());
      if(size<=0)return null;
      const hand=drawSkillHand(ownedSkillCards(talentState()),size,gachaRandom,{canBurst});
      return hand.length?hand:null;
    },
    /** The cards the tamer owns, for the talent tree and the hand. */
    getOwnedSkillCards(){return session?ownedSkillCards(talentState()):Object.freeze([]);},
    /** Sync Level of one partner: { level, exp, next } (OWNER_APPROVED_ADAPTATION 2026-11-09). */
    getPartnerStar(instanceId){return syncLevels?.partners?.[instanceId]?.star ?? 1;},
    getSyncLevel(instanceId){return syncLevelOf(instanceId);},
    /** PARTNER_LOCK_20261227: whether `instanceId` is locked against fusion fodder and release. */
    isPartnerLocked(instanceId){return isPartnerLocked(syncLevels,instanceId);},
    /** PARTNER_LOCK_20261227: toggle or set partner protection lock, persisted in progression.syncLevels. */
    togglePartnerLock(instanceId,locked=null){
      if(!session||tutorialBaseline||!syncProfileOf(instanceId))return Object.freeze({ok:false,reason:'UNKNOWN_INDIVIDUAL'});
      const nextLocked=typeof locked==='boolean'?locked:!isPartnerLocked(syncLevels,instanceId);
      syncLevels=setPartnerLocked(syncState(),instanceId,nextLocked);
      savePort.markDirty();publishRaising();publishScreens();
      return Object.freeze({ok:true,instanceId,locked:nextLocked});
    },
    /** LINE_FUSION_20261117: the saved grade and its six q values, or null. */
    getPartnerGrade(instanceId){return partnerGradeOf(syncLevels,instanceId);},
    /** What its body wears: the foil of its grade, and the ring of a gatekeeper beaten at 巔峰 on its own species. */
    getPartnerAura(instanceId){
      const grade=partnerGradeOf(syncLevels,instanceId)?.grade??null,glows=bossTierHoldings(journeyState().campaign.tiers).glows;
      const species=glows.length?cachedRaisingInstances().find(entry=>entry.instanceId===instanceId)?.speciesId:null;
      const glow=species?glows.find(key=>campaignMechanic(Number(key[0]),CAMPAIGN_STAGES)?.speciesId===species)??null:null;
      return grade||glow?Object.freeze({grade,glow}):null;
    },
    /** ARENA_PERSONALITY_20261201: the partner's native personality index (word 018), or null. */
    getPartnerPersonality(instanceId){const p=raisingNativeProfile(instanceId)?.fields?.['018'];return Number.isInteger(p)?p:null;},
    /** PARTNER_STATS_BUDGET_20261201: the partner's training points ({points[6], total, budget, perStat}), or null. */
    getPartnerTrainingPoints(instanceId){const fields=raisingNativeProfile(instanceId)?.fields;return fields?partnerTrainingPoints(fields):null;},
    /** Old saves may carry one extra arena move in local battles. */
    getArenaMoveLearning(instanceId){
      return Object.freeze({learned:learnedArenaMoveOf(syncLevels,instanceId)});
    },
    /** Retire an extra move that was learned before the picker was removed. */
    learnArenaMove(instanceId,moveId){
      if(moveId!==null)return {ok:false,reason:'NOT_LEARNABLE'};
      if(!learnedArenaMoveOf(syncLevels,instanceId))return {ok:true,learned:null};
      syncLevels=recordLearnedArenaMove(syncState(),instanceId,moveId);savePort.markDirty();publishRaising();
      return {ok:true,learned:learnedArenaMoveOf(syncLevels,instanceId)};
    },
    /** The cap a title match or championship applies at the current tamer rank. */
    getSyncCap(){return syncCapForRank(tamerRank());},
    getSyncCrystals(){return normalizeSyncLevels(syncLevels).crystals;},
    getLastSyncGains(){return lastSyncGains;},
    /** Data Arena partner power from Sync Level and star progress, by instance. */
    getSyncArenaPower(instanceId){const s=syncLevelOf(instanceId);return syncArenaPower(s.level,s.star,s.starPoints);},
    /** CORE_LOOP_CONVERGENCE_20261130: a held partner's 3v3 multipliers from its own real stats and stage (null when it is not held). Read-only. */
    getArenaPartnerProfile(instanceId){
      const fields=raisingNativeProfile(instanceId)?.fields??null;if(!fields)return null;
      // The species lookup throws for an index it does not know; the partner list must still open, at no stage bonus.
      const index=Number(fields['000']);let generation=3;
      if(Number.isSafeInteger(index)&&index>=8){try{generation=nativeHuntSpeciesByIndex(index)?.generation??3;}catch{generation=3;}}
      const profile=arenaPartnerProfile({fields,generation,grade:partnerStatRulesOn()?partnerGradeOf(syncLevels,instanceId):null});
      // TRAINING_BATTLE_STEP_20261213: the stats trained to their bound, which stand one step higher in the auto battle.
      return Object.freeze({...profile,passiveSkillII:equippedPassiveSkillIIOf(syncLevels,instanceId),battleSteps:trainedBattleStats(fields)});
    },
    /** The mood face and tier name for a battle roster row (Owner 2026-11-16); null when partner life is off. */
    getPartnerMoodBadge(instanceId){
      const reading=partnerLife?partnerReading(instanceId):null;if(!reading)return null;
      const tier=PARTNER_MOOD_TIERS.find(t=>t.id===reading.moodTier);
      return Object.freeze({icon:reading.icon,tier:reading.moodTier,label:uiText(tier?.label??'心情普通')});
    },
    /** Data Arena partner power from mood (Owner 2026-11-16); 1 when partner life is off. */
    getMoodArenaPower(instanceId){return moodArenaPower(battleMoodTier(instanceId,{capped:false}));},
    /** A finished Data Arena / Campaign 3v3 match pays Sync EXP and records real battle counts (024/028) for owned partners. */
    grantArenaSync({instanceIds=[],won=false,attemptId=null}={}){
      if(tutorialBaseline)return null;
      const ids=[...new Set(instanceIds.filter(id=>typeof id==='string'&&syncProfileOf(id)))];
      if(!ids.length)return null;
      const countKey=typeof attemptId==='string'&&attemptId.length?attemptId:null;
      if(!countKey||!arenaBattleCountedAttempts.has(countKey)){
        if(countKey)arenaBattleCountedAttempts.add(countKey);
        for(const id of ids){
          const profile=raisingNativeProfile(id);
          if(!profile)continue;
          const next=structuredClone(profile),f=next.fields;
          if((f['024']|0)<999)f['024']=((f['024']|0)+1)>>>0;
          if(won===true&&(f['028']|0)<999)f['028']=((f['028']|0)+1)>>>0;
          writeRaisingNativeProfile(id,normalizeNativeIndividualProfile(next),{markDirty:false});
        }
      }
      const gains=grantBattleSync(ids,{kind:'ARENA',won:won===true,attemptId});
      savePort.markDirty();publishRaising();return gains;
    },
    /** Journey: the tower's floors and the patrol pod, display-ready. */
    getJourneyFrame(){
      const state=journeyState(),next=towerNextFloor(state),pod=patrolStatus(state,journeyNow());
      return deepFreeze({best:state.tower.best,next,floors:TOWER_FLOORS,team:[...state.tower.team],
        crystals:normalizeSyncLevels(syncLevels).crystals,patrol:{...pod,quickAvailable:state.patrol.quickDay!==journeyLocalDay()}});
    },
    /** One tower floor for display: its band, opponents' species and first-clear rewards. */
    getTowerFloor(floor){
      const value=Math.max(1,Math.min(TOWER_FLOORS,floor|0)),state=journeyState();
      return deepFreeze({floor:value,stage:towerBand(value).stage,species:[...towerOpponentSpecies(value)],rewards:{...towerRewards(value)},
        cleared:value<=state.tower.best,open:value<=towerNextFloor(state)});
    },
    getLastTowerResult(){return lastTowerResult;},
    /** Journey zones: every stage's stars and whether it is open, display-ready. */
    getCampaignFrame(){
      const campaign=journeyState().campaign,day=journeyLocalDay();
      return deepFreeze({totalStars:totalStars(campaign),sweepsLeft:sweepsLeft(campaign,day),chestStars:CAMPAIGN_ZONE_CHEST.stars,
        zones:CAMPAIGN_ZONES.map(zone=>({zone:zone.zone,map:zone.map,field:zone.field,midBoss:zone.midBoss,boss:zone.boss,
          stars:zoneStars(campaign,zone.zone),chest:campaign.chests.includes(zone.zone),open:stageOpen(campaign,zone.zone,1),
          stages:Array.from({length:CAMPAIGN_STAGES},(_,i)=>{const stage=i+1;
            return {stage,stars:starsOf(campaign,zone.zone,stage),open:stageOpen(campaign,zone.zone,stage),boss:stage===3||stage===6,
              lead:campaignRivals(zone.zone,stage)[2].speciesId,mechanic:campaignMechanic(zone.zone,stage)?.id??null,rewards:{...campaignRewards(zone.zone,stage)},
              ...(stage===CAMPAIGN_STAGES?{tiers:bossTierRows(campaign,zone.zone)}:{})};})}))});
    },
    /** The Data Arena set-up for one open zone stage; the next arena result settles it. */
    // ---- 結晶工坊 and 超頻協議 (JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B) ----
    /** The workshop's three weekly offers with what is left this week, the crystals and the days to Monday. */
    getWorkshopFrame(){
      if(!session)return null;
      const context=workshopContext();
      return Object.freeze({...workshopFrame(context),crystals:context.crystals,level:context.level});
    },
    /**
     * Buy one `choice` of `offerId` with crystals: the crystals, the week's count and the item (a gacha ticket, a blank
     * 拓印卷, a 超新星合金 or a supplement) are written in one save; a failed save changes nothing.
     */
    buyWorkshopOffer(offerId,choice){
      requireSession();
      if(tutorialBaseline||battleTransactionActive||battleEconomy.active||huntCommitActive)return Object.freeze({ok:false,reason:'WORKSHOP_NOT_AVAILABLE'});
      const bought=buyWorkshopOffer(workshopContext(),offerId,choice);
      if(!bought.ok)return Object.freeze({ok:false,reason:bought.reason});
      const sync=normalizeSyncLevels(syncState()),candidateSync={...sync,crystals:sync.crystals-bought.spent};
      const candidateTalents={...talentState(),workshop:bought.workshop};
      const extra={};
      if(choice==='ticket:gacha'){
        const grant=grantGachaTickets(gachaState(),1);
        if(grant.granted!==1)return Object.freeze({ok:false,reason:'WORKSHOP_STACK_FULL'});
        extra.cyberGacha=grant.state;
      }else if(choice.startsWith('scroll:')){
        const gacha=gachaState(),held=gacha.scrolls?.[choice]??0;
        if(held>=GACHA_STACK_CAP)return Object.freeze({ok:false,reason:'WORKSHOP_STACK_FULL'});
        extra.cyberGacha={...gacha,scrolls:{...(gacha.scrolls??{}),[choice]:held+1}};
      }else if(choice==='alloy:supernova'){
        // ALLOY_WORKSHOP_20261213: the alloy's one source; it is used from the backpack (useSupernovaAlloy).
        const gacha=gachaState(),held=gacha.supernovaAlloys??0;
        if(held>=GACHA_STACK_CAP)return Object.freeze({ok:false,reason:'WORKSHOP_STACK_FULL'});
        extra.cyberGacha=normalizeCyberGacha({...gacha,supernovaAlloys:held+1});
      }else{
        // A 補給包 is three of the kind (five with 行商); a bag that cannot take them all refuses the purchase.
        const added=addSupply(suppliesState(),choice,bought.grant.quantity);
        if(added.added!==bought.grant.quantity)return Object.freeze({ok:false,reason:'WORKSHOP_STACK_FULL'});
        extra.tamerSupplies=added.state;
      }
      const status=savePort.save({...liveSaveRequest(revision+1),syncLevels:candidateSync,tamerTalents:candidateTalents,...extra});
      if(status.phase!=='SAVED'){savePort.discardPendingWrite();return Object.freeze({ok:false,reason:'SAVE_FAILED'});}
      syncLevels=candidateSync;tamerTalents=candidateTalents;revision+=1;
      if(extra.cyberGacha)cyberGacha=extra.cyberGacha;
      if(extra.tamerSupplies)tamerSupplies=extra.tamerSupplies;
      publishRaising();publishScreens();
      return Object.freeze({ok:true,offerId,choice,spent:bought.spent,crystals:candidateSync.crystals,...(bought.grant.quantity>1?{quantity:bought.grant.quantity}:{})});
    },
    /** The 超頻協議 key for one mode ('TOWER' | 'ZONE' | 'WORLD') and its target (a floor or a zone): price, runs
     *  left today and why it cannot start. */
    getOverclockFrame(mode,target=null){
      if(!session)return null;
      return Object.freeze({...overclockFrame(workshopContext(),mode,target),armed:pendingOverclock?.mode===mode});
    },
    /** Spend the stake: the run of `mode` (against `target`) that starts now is overclocked. Call it once the run is ready. */
    startOverclock(mode,target=null){const started=beginOverclock(mode,target);if(started.ok)publishScreens();return started;},
    /** How much stronger the enemies of `mode` are this run (0 when it is not overclocked). */
    getOverclockPercent(mode){return overclockPercentFor(mode);},
    /** A run of `mode` starts without the protocol: an earlier one that never reached its end is forgotten. */
    clearOverclock(mode){if(pendingOverclock?.mode===mode)pendingOverclock=null;},
    /** What a world-map trip takes along from the tamer: 疾步's walking speed and the trip's 超頻協議. */
    getWorldTripPerks(){
      return Object.freeze({tamerSpeed:session&&!tutorialBaseline?talent('tamerSpeedPercent')/100:0,enemyPercent:overclockPercentFor('WORLD')});
    },
    beginCampaignStage(zone,stage,tier='NORMAL'){
      if(tutorialBaseline)return {ok:false,reason:'INTERACTIVE_TUTORIAL_ISOLATED'};
      if(!stageOpen(journeyState().campaign,zone,stage))return {ok:false,reason:'STAGE_LOCKED'};
      // BOSS_TIERS_20261220: only a gatekeeper has harder tiers, and only after the story's last chapter.
      if(tier!=='NORMAL'&&(stage!==CAMPAIGN_STAGES||!bossTierOpen(journeyState().campaign,zone,tier,storyFinished())))return {ok:false,reason:'TIER_LOCKED'};
      const info=CAMPAIGN_ZONES[zone-1];
      pendingCampaign=Object.freeze({zone,stage,tier});
      return {ok:true,zone,stage,tier,introduced:stageIntroduced(journeyState().campaign,zone,stage),field:info.field,map:info.map,rivals:campaignRivals(zone,stage),mechanic:campaignMechanic(zone,stage,tier)};
    },
    /** A completed (including fast-forwarded) intro is not a win, nor a reward. */
    noteCampaignIntroduction(zone,stage){
      if(tutorialBaseline||pendingCampaign?.zone!==zone||pendingCampaign.stage!==stage)return false;
      const state=journeyState(),campaign=state.campaign;
      if(stageIntroduced(campaign,zone,stage))return false;
      journey={...state,campaign:{...campaign,stars:{...campaign.stars,[zone+'-'+stage]:0}}};
      flushJourneySave();
      return true;
    },
    /** A finished zone stage: stars, its first-clear prize and, at 18 stars, the zone chest. */
    settleCampaignStage({outcome,timeSeconds,fainted}={}){
      // The stage stays armed until another begins: the arena's retry key fights it again.
      const pending=pendingCampaign;
      if(!pending)return null;
      if(pending.tier&&pending.tier!=='NORMAL')return settleBossTier(pending,outcome==='VICTORY');
      const stars=campaignStars({outcome,timeSeconds,fainted});
      const starsBefore=starsOf(journeyState().campaign,pending.zone,pending.stage);
      const recorded=recordCampaignStage(journeyState().campaign,pending.zone,pending.stage,stars);
      journey={...journeyState(),campaign:recorded.campaign};
      // TAMER_TALENTS_20261117: 15 tamer EXP for each star this stage had not earned before.
      payTamerExp(Math.max(0,starsOf(recorded.campaign,pending.zone,pending.stage)-starsBefore)*TAMER_EXP.JOURNEY_STAR);
      let tickets=0,diamonds=0;
      const crystals=addSyncCrystals(recorded.firstClear?.crystals??0);
      let gacha=gachaState();
      const ticketCount=(recorded.firstClear?.tickets??0)+(recorded.chest?.tickets??0);
      if(ticketCount){const grant=grantGachaTickets(gacha,ticketCount);gacha=grant.state;tickets=grant.granted;}
      const paid=recorded.chest?payDiamondRewards([Object.freeze({key:`dia:zone:${pending.zone}`,kind:'ZONE',value:pending.zone,amount:recorded.chest.diamonds})],{state:gacha}):null;
      if(paid?.ok&&paid.granted)diamonds=paid.granted;
      else if(tickets&&!commitGacha({state:gacha}))tickets=0;
      // 超頻協議: only the fight it was bought for; the arena's retry key fights the stage again at its own strength.
      const overclock=settleOverclock('ZONE',stars>0,{crystals});
      flushJourneySave();publishRaising();
      return Object.freeze({zone:pending.zone,stage:pending.stage,stars,best:starsOf(recorded.campaign,pending.zone,pending.stage),
        firstClear:Boolean(recorded.firstClear),crystals,tickets,diamonds,chest:Boolean(recorded.chest),overclock});
    },
    /** Sweep a three-star stage for crystal points (ten a day). */
    sweepCampaignStage(zone,stage){
      if(tutorialBaseline)return {ok:false,reason:'INTERACTIVE_TUTORIAL_ISOLATED'};
      return commitJourneyChange(()=>{
        const day=journeyLocalDay(),swept=sweepCampaignStage(journeyState().campaign,zone,stage,day);
        if(!swept)return {ok:false,reason:'SWEEP_UNAVAILABLE'};
        journey={...journeyState(),campaign:swept.campaign};
        return {ok:true,crystals:addSyncCrystals(swept.crystals)};
      });
    },
    /** Collect the patrol pod (the first collect starts it). */
    claimPatrol(){
      if(tutorialBaseline)return {ok:false,reason:'INTERACTIVE_TUTORIAL_ISOLATED'};
      return commitJourneyChange(()=>{
        // Read the clock first: it moves the save's high-water mark, which the new state must keep.
        const now=journeyNow(),claimed=claimPatrol(journeyState(),now);
        journey=claimed.state;
        return {ok:true,crystals:addSyncCrystals(claimed.crystals,{bonusPercent:talent('patrolPercent')})}; // 巡邏: +10 % a rank
      });
    },
    quickPatrol(){
      if(tutorialBaseline)return {ok:false,reason:'INTERACTIVE_TUTORIAL_ISOLATED'};
      return commitJourneyChange(()=>{
        const day=journeyLocalDay(),quick=quickPatrol(journeyState(),day);
        if(!quick)return {ok:false,reason:'QUICK_PATROL_USED'};
        journey=quick.state;
        return {ok:true,crystals:addSyncCrystals(quick.crystals,{bonusPercent:talent('patrolPercent')})};
      });
    },
    /** Prepare a tower floor like a Free Battle against that floor's presets, Sync uncapped. */
    async prepareTowerBattle(floor,instanceIds){
      const state=journeyState(),value=floor|0;
      if(value<1||value>towerNextFloor(state))return {ok:false,reason:'FLOOR_LOCKED'};
      const party=withBattleTactics(await this.prepareBattleParty(null,instanceIds,{sync:{capped:false}}));
      if(!party.ok)return party;
      if(!freeBattleMenu)rebuildFreeBattleMenu();
      const rngPreparation=this.prepareBattleRng(),prepared=battleRngPreparations.get(rngPreparation);
      const presetIndices=[...towerOpponents(value)];
      prepared.localMode=2;prepared.freeMenu=freeBattleMenu;prepared.individuals=party.individuals;
      prepared.freeMatch=Object.freeze({id:`tower:${value}`,kind:'TOWER',presetIndices,slots:3,entryFee:0,payout:0});
      prepared.towerFloor=value;
      const arenaIndex=FREE_BATTLE_ARENAS[prepared.rng.next(0)%FREE_BATTLE_ARENAS.length];
      return {ok:true,floor:value,presetIndices,arenaIndex,individuals:party.individuals,rngPreparation};
    },
    /** Prepare a Cyber Dungeon Roguelike combat/boss room with HP/TP carry-over and run-only Data Chip start TP. */
    async prepareDungeonBattle({presetIndices,partyIds,arenaIndex=2,carryRatioById=null,startTpBonusPct=0}={}){
      if(tutorialBaseline)return {ok:false,reason:'INTERACTIVE_TUTORIAL_ISOLATED'};
      const presets=(Array.isArray(presetIndices)?presetIndices:[]).filter(Number.isSafeInteger);
      if(!presets.length)return {ok:false,reason:'DUNGEON_PRESETS_REQUIRED'};
      const party=withBattleTactics(await this.prepareBattleParty(null,partyIds,{sync:{capped:false}}));
      if(!party.ok)return party;
      if(!freeBattleMenu)rebuildFreeBattleMenu();
      const individuals=party.individuals.map(individual=>{
        const profile=structuredClone(individual.nativeProfile);
        const maxHp=Math.max(1,profile.fields['058']|0);
        const maxTp=Math.max(1,profile.fields['05c']|0);
        const carry=carryRatioById?.[individual.instanceId];
        if(carry){
          const hpRatio=Math.max(0.15,Math.min(1,Number.isFinite(carry.hp)?carry.hp:1));
          const tpRatio=Math.max(0,Math.min(1,Number.isFinite(carry.tp)?carry.tp:1));
          profile.fields['050']=Math.max(1,Math.min(maxHp,Math.round(maxHp*hpRatio)))>>>0;
          profile.fields['054']=Math.max(0,Math.min(maxTp,Math.round(maxTp*tpRatio)))>>>0;
        }
        if(startTpBonusPct>0){
          const bonusTp=Math.round(maxTp*(startTpBonusPct/100));
          profile.fields['054']=Math.min(maxTp,(profile.fields['054']|0)+bonusTp)>>>0;
        }
        return {...individual,nativeProfile:normalizeNativeIndividualProfile(profile,individual.speciesId)};
      });
      const rngPreparation=this.prepareBattleRng(),prepared=battleRngPreparations.get(rngPreparation);
      prepared.localMode=2;prepared.freeMenu=freeBattleMenu;prepared.individuals=individuals;
      prepared.freeMatch=Object.freeze({id:`dungeon:${presets.join('-')}`,kind:'WAVE',presetIndices:presets,slots:3,entryFee:0,payout:0});
      const safeArena=FREE_BATTLE_ARENAS.includes(arenaIndex)?arenaIndex:FREE_BATTLE_ARENAS[0];
      return {ok:true,presetIndices:presets,arenaIndex:safeArena,individuals,rngPreparation};
    },
    enterDungeonBattle({attemptId=nextBattleAttemptId(battleEconomy),playerInstanceIds,rngPreparation}={}){
      return enterPreparedLocalBattle({mode:2,attemptId,playerInstanceIds,rngPreparation});
    },
    /** Settle Cyber Dungeon room rewards (crystals, Bits, and Resonance Altar race/faction points into the leader). */
    grantCyberDungeonRewards({crystals=0,bits=0,altarBlessing=null,leadInstanceId=null}={}){
      if(tutorialBaseline)return {ok:false,reason:'INTERACTIVE_TUTORIAL_ISOLATED'};
      let paidCrystals=0,paidBits=0,altarApplied=false;
      if(Number.isSafeInteger(crystals)&&crystals>0) paidCrystals=addSyncCrystals(crystals);
      if(Number.isSafeInteger(bits)&&bits>0){
        const shop=requireShop();
        const room=Math.max(0,BITS_WALLET_CAP-shop.getBits());
        const credit=Math.min(room,bits);
        if(credit>0){shop.creditBits(credit,{evidence:'OWNER_APPROVED_ADAPTATION'});paidBits=credit;}
      }
      if(altarBlessing&&typeof altarBlessing.field==='string'&&Number.isSafeInteger(altarBlessing.points)&&altarBlessing.points>0&&leadInstanceId){
        const profile=raisingNativeProfile(leadInstanceId);
        if(profile&&Object.hasOwn(profile.fields,altarBlessing.field)){
          const updated=structuredClone(profile);
          updated.fields[altarBlessing.field]=Math.min(999,((updated.fields[altarBlessing.field]|0)+altarBlessing.points))>>>0;
          writeRaisingNativeProfile(leadInstanceId,normalizeNativeIndividualProfile(updated));
          altarApplied=true;
        }
      }
      if(paidCrystals||paidBits||altarApplied)savePort.markDirty();
      return Object.freeze({ok:true,crystals:paidCrystals,bits:paidBits,altarApplied});
    },
    /**
     * Story battle (OWNER_APPROVED_ADAPTATION 2026-11-11): an ordinary free battle against
     * fixed native presets (the chapter's opponent), no entry fee and no purse -- the
     * chapter pays its own first-clear reward. Entered with enterFreeBattle.
     */
    async prepareStoryBattle(presetIndices,instanceIds){
      if(!Array.isArray(presetIndices)||!presetIndices.length||presetIndices.length>3)return {ok:false,reason:'STORY_PRESETS_REQUIRED'};
      try{for(const id of presetIndices)freeBattlePreset(id);}catch{return {ok:false,reason:'STORY_PRESET_UNKNOWN'};}
      const party=withBattleTactics(await this.prepareBattleParty(null,instanceIds,{sync:{capped:false}}));
      if(!party.ok)return party;
      if(!freeBattleMenu)rebuildFreeBattleMenu();
      const rngPreparation=this.prepareBattleRng(),prepared=battleRngPreparations.get(rngPreparation);
      prepared.localMode=2;prepared.freeMenu=freeBattleMenu;prepared.individuals=party.individuals;
      prepared.freeMatch=Object.freeze({id:'story',kind:'STORY',presetIndices:[...presetIndices],slots:3,entryFee:0,payout:0});
      const arenaIndex=FREE_BATTLE_ARENAS[prepared.rng.next(0)%FREE_BATTLE_ARENAS.length];
      return {ok:true,presetIndices:[...presetIndices],arenaIndex,individuals:party.individuals,rngPreparation};
    },
    // ---- WAVE_RUN_20261118: story and challenge wave runs ----
    /** The run in progress (or the last one finished), with its next wave, its loot and its rules. */
    getWaveRun(){return session?waveRunFrame():null;},
    /** Start a run: STORY needs the node's boss presets; CHALLENGE draws its own waves. Saved before it is shown. */
    startWaveRun({mode,encounterId=null,party,bossPresets=[],waves=null}={}){
      requireSession();
      if(tutorialBaseline)return Object.freeze({ok:false,reason:'INTERACTIVE_TUTORIAL_ISOLATED'});
      if(waveRun&&!WAVE_RUN_FINAL.includes(waveRun.status))return Object.freeze({ok:false,reason:'WAVE_RUN_ACTIVE'});
      const ids=(party??[]).filter(id=>syncProfileOf(id));
      if(!ids.length)return Object.freeze({ok:false,reason:'TEAM_REQUIRED'});
      let run;
      try{run=createWaveRun({mode,encounterId,party:ids,bossPresets,waves,seed:Math.floor(gachaRandom()*0x7fffffff),
        runId:`wave:${saveId??'local'}:${Date.now().toString(36)}:${++waveRunSerial}`});}
      catch(error){return Object.freeze({ok:false,reason:error?.message??'WAVE_RUN_INVALID'});}
      lastWaveFinish=null;
      if(!saveWaveRun(run))return Object.freeze({ok:false,reason:'SAVE_FAILED'});
      publishRaising();return Object.freeze({ok:true,run});
    },
    /** The party and foes of the run's current wave, as a free battle (no purse, no sponsor stake, no result screen). */
    async prepareWaveBattle(){
      requireSession();
      if(!waveRun||waveRun.status!=='FIGHTING')return {ok:false,reason:'NO_WAVE_TO_FIGHT'};
      const foes=waveFoes(waveRun);if(!foes)return {ok:false,reason:'NO_MORE_WAVES'};
      // Partners that fell in an earlier wave stay out; the rest carry the HP and TP the last wave left them.
      const standing=waveRun.party.filter(id=>(raisingNativeProfile(id)?.fields?.['050']??0)>0);
      if(!standing.length)return {ok:false,reason:'TEAM_DOWN'};
      const party=withBattleTactics(await this.prepareBattleParty(null,standing,{sync:{capped:false}}));
      if(!party.ok)return party;
      if(!freeBattleMenu)rebuildFreeBattleMenu();
      const rngPreparation=this.prepareBattleRng(),prepared=battleRngPreparations.get(rngPreparation);
      prepared.localMode=2;prepared.freeMenu=freeBattleMenu;prepared.individuals=party.individuals;
      prepared.freeMatch=Object.freeze({id:`${waveRun.runId}:${waveRun.wave}`,kind:'WAVE',presetIndices:[...foes.presets],slots:3,entryFee:0,payout:0});
      prepared.wave=Object.freeze({wave:waveRun.wave,presets:[...foes.presets]});
      // One field for the whole run, so every wave fights on the same ground.
      const arenaIndex=FREE_BATTLE_ARENAS[waveRun.seed%FREE_BATTLE_ARENAS.length];
      return {ok:true,presetIndices:[...foes.presets],arenaIndex,foeBoostPercent:foes.foeBoostPercent,boss:foes.boss,wave:waveRun.wave,
        individuals:party.individuals,rngPreparation,playerInstanceIds:standing};
    },
    enterWaveBattle({attemptId=nextBattleAttemptId(battleEconomy),playerInstanceIds,rngPreparation,stayInField=false}={}){
      const prepared=battleRngPreparations.get(rngPreparation),wave=prepared?.wave;
      if(!wave||!waveRun||waveRun.status!=='FIGHTING')return {ok:false,reason:'NO_WAVE_TO_FIGHT'};
      const result=enterPreparedLocalBattle({mode:2,attemptId,playerInstanceIds,rngPreparation,stayInField});
      if(result.ok&&!result.duplicate)pendingWave=Object.freeze({attemptId,wave:wave.wave,presets:wave.presets});
      return result;
    },
    /** Pick a drop up (a tap and the magnet both call this). Story drops are paid at once; challenge drops join the run's loot. */
    collectWaveDrop(dropId){
      requireSession();
      if(!waveRun)return Object.freeze({ok:false,reason:'NO_WAVE_RUN'});
      const picked=collectWaveDropRule(waveRun,dropId);
      if(!picked.ok)return Object.freeze({ok:false,reason:picked.reason});
      if(waveRun.mode==='STORY'){
        const {candidate,paid,bits,items}=waveLootCandidate({...picked.run,drops:picked.run.drops.filter(drop=>drop.id===dropId)});
        const next=markWaveDropsSettled(picked.run,paid);
        if(!saveWaveRun(next,{shop:candidate.toSave()}))return Object.freeze({ok:false,reason:'SAVE_FAILED'});
        commitWaveShop(candidate);publishRaising();
        return Object.freeze({ok:true,drop:picked.drop,paid:paid.length>0,bits,items:Object.freeze({...items}),full:paid.length===0});
      }
      if(!saveWaveRun(picked.run))return Object.freeze({ok:false,reason:'SAVE_FAILED'});
      publishRaising();
      return Object.freeze({ok:true,drop:picked.drop,paid:false});
    },
    /** Challenge: go on to the next wave (only after a won wave; never on a timer). */
    continueWaveRun(){
      requireSession();
      if(!waveRun)return Object.freeze({ok:false,reason:'NO_WAVE_RUN'});
      if(waveRun.mode==='STORY'&&waveRun.status!=='REST')return Object.freeze({ok:false,reason:'NOT_RESTING'});
      const next=continueWaveRunRule(waveRun);
      if(!next.ok)return Object.freeze({ok:false,reason:next.reason});
      if(!saveWaveRun(next.run))return Object.freeze({ok:false,reason:'SAVE_FAILED'});
      return Object.freeze({ok:true,run:next.run});
    },
    /** Challenge: leave with the picked loot (once). Story: finish a cleared encounter. Anything else: abandon. */
    finishWaveRun(reason){
      requireSession();
      if(!waveRun)return lastWaveFinish?Object.freeze({ok:true,finished:lastWaveFinish,duplicate:true}):Object.freeze({ok:false,reason:'NO_WAVE_RUN'});
      if(!['LEAVE','CLEARED','ABANDONED','FAILED'].includes(reason))return Object.freeze({ok:false,reason:'WAVE_FINISH_REASON'});
      if(reason==='CLEARED'&&waveRun.status!=='CLEARED')return Object.freeze({ok:false,reason:'NOT_CLEARED'});
      return endWaveRun(waveRun,reason);
    },
    /** Data Arena: the player's own record (3v3 rank, wins, moves, team), or null before the first one. It feeds nothing else. */
    getArenaRecord(){return session?arenaRecord:null;},
    /** Data Arena: keep the record in the save. True when the save now carries it; the caller asks for the write. */
    setArenaRecord(record){
      if(!session||tutorialBaseline)return false;
      const next=normalizeArenaRecord(record);
      if(JSON.stringify(next)!==JSON.stringify(arenaRecord)){arenaRecord=next===null?null:deepFreeze(next);savePort.markDirty();}
      return true;
    },
    /** Partner list: set a partner's evolution goal, or take it away when it is the one already set. */
    toggleEvolutionPin(instanceId,speciesIndex,branchIndex){
      requireSession();
      const held=this.getRaisingInstances().map(entry=>entry.instanceId);
      if(!held.includes(instanceId)||!Number.isInteger(speciesIndex)||!Number.isInteger(branchIndex))return Object.freeze({ok:false,reason:'UNKNOWN_PARTNER'});
      evolutionPins=normalizeEvolutionPins(toggleEvolutionPin(evolutionPins,instanceId,speciesIndex,branchIndex),held);
      savePort.markDirty();
      return Object.freeze({ok:true,pinned:pinnedEvolutionBranch(evolutionPins,instanceId,speciesIndex)});
    },
    getEvolutionPin(instanceId,speciesIndex){return pinnedEvolutionBranch(evolutionPins,instanceId,speciesIndex);},
    /** World map mode: its record and what a trip may take along (the vigor drinks owned and the mode's own kit). */
    getWorldSurvival(){
      requireSession();
      const vigorOwned=supplyOwned(suppliesState(),WORLD_SURVIVAL_SUPPLY.id);
      return Object.freeze({record:normalizeWorldSurvival(worldSurvival)??createWorldSurvival(),bring:Object.freeze(worldSurvivalBring(worldSurvival,{vigorOwned})),vigorOwned});
    },
    /** World map mode: pay one finished trip (see settleWorldSurvival_). Safe to call twice with the same tripId. */
    settleWorldSurvivalTrip(request){requireSession();return settleWorldSurvival_(request);},
    /** World map mode (WORLD_TAMER_LOOK_20261207): which of the 16 tamer looks the player walks as. Saved at once; a failed save changes nothing. */
    setWorldTamer(index){
      requireSession();
      const next=chooseWorldSurvivalTamer(worldSurvival,index);
      if(!next)return Object.freeze({ok:false,reason:'TAMER_INDEX'});
      if(worldSurvival?.tamer===next.tamer)return Object.freeze({ok:true,tamer:next.tamer});
      const status=savePort.save({...liveSaveRequest(revision+1),worldSurvival:next});
      if(status.phase!=='SAVED'){savePort.discardPendingWrite();return Object.freeze({ok:false,reason:'SAVE_FAILED'});}
      worldSurvival=next;revision+=1;
      return Object.freeze({ok:true,tamer:next.tamer});
    },
    /** Journey practice series (TACTIC_PRACTICE_LOOP_20261116): the current series, or null. */
    getTacticPractice(){
      requireSession();
      return tacticPractice?Object.freeze({series:tacticPractice,nextBout:tacticPracticeNextBout(tacticPractice),
        tactic:effectiveBattleTactic(tacticPractice.instanceId),crystals:TACTIC_PRACTICE_CRYSTALS,
        clearCrystals:TACTIC_PRACTICE_CLEAR_CRYSTALS,cleared:tacticPracticeCleared(tacticPractice),lastResult:lastSparResult}):null;
    },
    /** Start (or restart) a series for one partner; new rivals each round. */
    startTacticPractice(instanceId){
      requireSession();
      if(typeof instanceId!=='string'||!instanceId)return {ok:false,reason:'PARTNER_REQUIRED'};
      let known=null;try{known=this.resolveRaisingInstance(instanceId);}catch{known=null;}
      if(!known)return {ok:false,reason:'PARTNER_REQUIRED'};
      const partnerSpecies=Number.parseInt(String(known.speciesId??'').replace(/^species-/,''),10);
      tacticPractice=createTacticPracticeSeries({instanceId,partnerSpecies:Number.isInteger(partnerSpecies)?partnerSpecies:null,
        towerNext:towerNextFloor(journeyState()),round:tacticPracticeRound++});
      lastSparResult=null;
      return {ok:true,series:tacticPractice};
    },
    endTacticPractice(){tacticPractice=null;lastSparResult=null;return {ok:true};},
    /** The partner's saved TP (current / max), which carries from bout to bout. */
    getTacticPracticeTp(instanceId){
      requireSession();
      let profile=null;
      try{profile=instanceId===creature?.creatureId?partnerStatProfile(instanceId,creature.nativeProfile):raisingNativeProfile(instanceId);}catch{profile=null;}
      const f=profile?.fields;
      return f&&Number.isFinite(f['054'])&&Number.isFinite(f['05c'])?Object.freeze({current:f['054'],max:f['05c']}):null;
    },
    /** Prepare the series' next bout: an ordinary free battle against fixed presets, no fee and no purse. */
    async prepareSparBattle(){
      const series=tacticPractice,bout=tacticPracticeNextBout(series);
      if(!series||!bout)return {ok:false,reason:'PRACTICE_SERIES_DONE'};
      const presetIndices=[...series.bouts[bout-1].presetIndices];
      const party=withBattleTactics(await this.prepareBattleParty(null,[series.instanceId],{sync:{capped:false}}));
      if(!party.ok)return party;
      if(!freeBattleMenu)rebuildFreeBattleMenu();
      const rngPreparation=this.prepareBattleRng(),prepared=battleRngPreparations.get(rngPreparation);
      const individuals=party.individuals.map(p=>({...p,nativeProfile:sparFreshHp(p.nativeProfile)}));
      prepared.localMode=2;prepared.freeMenu=freeBattleMenu;prepared.individuals=individuals;
      prepared.freeMatch=Object.freeze({id:`spar:${series.round}:${bout}`,kind:'SPAR',presetIndices,slots:3,entryFee:0,payout:0});
      prepared.sparBout=bout;
      const arenaIndex=FREE_BATTLE_ARENAS[prepared.rng.next(0)%FREE_BATTLE_ARENAS.length];
      return {ok:true,bout,presetIndices,arenaIndex,individuals,rngPreparation};
    },
    enterSparBattle({attemptId=nextBattleAttemptId(battleEconomy),playerInstanceIds,rngPreparation}={}){
      const prepared=battleRngPreparations.get(rngPreparation),bout=prepared?.sparBout,series=tacticPractice;
      const result=enterPreparedLocalBattle({mode:2,attemptId,playerInstanceIds,rngPreparation});
      if(result.ok&&!result.duplicate&&Number.isInteger(bout)&&series)
        pendingSpar=Object.freeze({attemptId,bout,instanceId:series.instanceId,tactic:effectiveBattleTactic(series.instanceId)});
      return result;
    },
    /**
     * The result screen hands back what the partner actually did in that bout
     * (its battle-plan record entry); the series records the bout once.
     */
    recordTacticPracticeBout({attemptId,entry=null,seconds=0}={}){
      const settled=lastSparResult;
      if(!tacticPractice||!settled||settled.attemptId!==attemptId||settled.recorded)return null;
      const recorded=recordTacticPracticeBout(tacticPractice,{bout:settled.bout,tactic:settled.tactic,won:settled.won,seconds,entry});
      tacticPractice=recorded.series;
      lastSparResult=Object.freeze({...settled,recorded:true,result:recorded.result,next:tacticPracticeNextBout(tacticPractice)});
      return lastSparResult;
    },
    getLastSparResult(){return lastSparResult;},
    /** The once-only reward keys already claimed (read only; story progress reads its own prefix). */
    getGachaClaimedRewards(){requireSession();return Object.freeze([...gachaState().claimed]);},
    enterTowerBattle({attemptId=nextBattleAttemptId(battleEconomy),playerInstanceIds,rngPreparation}={}){
      const prepared=battleRngPreparations.get(rngPreparation),floor=prepared?.towerFloor;
      const result=enterPreparedLocalBattle({mode:2,attemptId,playerInstanceIds,rngPreparation});
      if(result.ok&&!result.duplicate&&Number.isInteger(floor))pendingTower=Object.freeze({attemptId,floor,team:[...playerInstanceIds]});
      return result;
    },
    /** Add crystal points (tower chests, patrol, QA). */
    grantSyncCrystals(amount){
      const value=Number.isSafeInteger(amount)&&amount>0?amount:0;
      if(!value||tutorialBaseline)return {ok:false,reason:'NOTHING_TO_GRANT'};
      const state=normalizeSyncLevels(syncState());
      syncLevels={...state,crystals:Math.min(1e9,state.crystals+value)};savePort.markDirty();return {ok:true,crystals:syncLevels.crystals};
    },
    /** Spend crystal points on one partner. */
    /**
     * ROADMAP_R1_20261118 (Owner 2026-11-18): crystals are no longer poured into a partner. A partner's Sync level
     * comes from fusing its own kind and from battles; the crystals raise the tamer (feedTamerCrystals).
     */
    feedSyncCrystals(){return Object.freeze({ok:false,reason:'CRYSTALS_FEED_TAMER'});},
    /**
     * Pour crystals into the tamer: one crystal, one tamer EXP, in one save. At Lv.50 they pour into the 超載認證
     * instead (JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208); nothing is spent past overdrive 20.
     */
    feedTamerCrystals(amount){
      requireSession();
      if(tutorialBaseline)return Object.freeze({ok:false,reason:'INTERACTIVE_TUTORIAL_ISOLATED'});
      const sync=normalizeSyncLevels(syncState());
      const overdrive=tamerExpToMax(talentState())<=0;
      if(overdrive&&tamerOverdriveToMax(talentState())<=0)return Object.freeze({ok:false,reason:'TAMER_OVERDRIVE_MAX'});
      const fed=overdrive?feedTamerOverdrive(talentState(),sync.crystals,amount):feedTamerCrystals(talentState(),sync.crystals,amount);
      if(!fed)return Object.freeze({ok:false,reason:'NO_CRYSTALS'});
      const candidateSync={...sync,crystals:sync.crystals-fed.spent};
      const status=savePort.save({...liveSaveRequest(revision+1),tamerTalents:fed.state,syncLevels:candidateSync});
      if(status.phase!=='SAVED'){savePort.discardPendingWrite();return Object.freeze({ok:false,reason:'SAVE_FAILED'});}
      tamerTalents=fed.state;syncLevels=candidateSync;if(!overdrive)lastTamerGain=fed.gain;revision+=1;
      applyProgression();publishRaising();publishScreens();
      return Object.freeze({ok:true,spent:fed.spent,gain:fed.gain,crystals:candidateSync.crystals,...(overdrive?{overdrive:true}:{})});
    },
    // ---- Supplements (SUPPLEMENTS_20261118) ----
    /** The supplement shelf and bag: price, how many are owned and which ranch supplements are running. */
    getSuppliesFrame(){
      if(!session)return null;
      const state=suppliesState(),nowMs=realNowMs(),deal=supplyDeal();
      // `price` is what the next unit costs (熟客 takes its share off the day's first); `carried` says how many settled
      // battles each carried one has left and whether it is still whole (only a whole one comes off again).
      // Batch B: `shop` is false for the 高資質誘餌 (never on the Bits shelf); `lure` is the one set for the next hunt.
      return Object.freeze({bits:shop?shop.getBits():0,now:nowMs,slots:supplyCarry().slots,battles:supplyCarry().battles,
        lure:state.lure??null,
        items:Object.freeze(SUPPLEMENTS.map(entry=>{
          const carried=Object.keys(state.armed).map(id=>({id,item:armedSupplyItems(state,id).find(item=>item.id===entry.id)})).filter(row=>row.item);
          return Object.freeze({id:entry.id,kind:entry.kind,bits:entry.bits,price:entry.bits-supplyDiscount(state,entry.id,deal),value:supplyValue(entry.id,talent('supplementPercent')),
            shop:supplyOnShelf(entry.id),
            owned:supplyOwned(state,entry.id),activeUntil:ranchSupplyActive(state,entry.id,nowMs)?state.ranch[entry.id]:null,
            carriedBy:Object.freeze(carried.map(row=>row.id)),
            carried:Object.freeze(carried.map(row=>Object.freeze({instanceId:row.id,battlesLeft:row.item.battlesLeft,whole:row.item.whole})))});
        }))});
    },
    /** Buy supplements with Bits: the wallet and the bag are written in one save. */
    buySupply(id,quantity=1){
      requireSession();
      if(tutorialBaseline||battleTransactionActive||battleEconomy.active||huntCommitActive)return Object.freeze({ok:false,reason:'SUPPLY_NOT_AVAILABLE'});
      const candidate=gachaShopCandidate(),bits=candidate.getBits();
      const purchase=supplyPurchase(suppliesState(),id,quantity,bits,supplyDeal());
      if(!purchase.ok)return Object.freeze({ok:false,reason:purchase.reason,...(purchase.cost?{cost:purchase.cost}:{})});
      if(!candidate.applyBitsTransaction({expectedBits:bits,bits:bits-purchase.cost}).ok)return Object.freeze({ok:false,reason:'SUPPLY_NO_BITS',cost:purchase.cost});
      if(!commitSupplies(purchase.state,candidate))return Object.freeze({ok:false,reason:'SAVE_FAILED'});
      publishRaising();publishScreens();
      return Object.freeze({ok:true,id,quantity,cost:purchase.cost,discount:purchase.discount,owned:supplyOwned(tamerSupplies,id)});
    },
    /** Use one supplement: a recovery kind on a partner (its native words, inside their range), a ranch kind on the ranch. */
    useSupply(id,instanceId=null){
      requireSession();
      if(tutorialBaseline||battleTransactionActive||battleEconomy.active||huntCommitActive)return Object.freeze({ok:false,reason:'SUPPLY_NOT_AVAILABLE'});
      const entry=getSupplement(id),spent=spendSupply(suppliesState(),id);
      if(!entry)return Object.freeze({ok:false,reason:'SUPPLY_UNKNOWN'});
      if(!spent)return Object.freeze({ok:false,reason:'SUPPLY_NONE_OWNED'});
      if(entry.kind==='HUNT'){
        // 高資質誘餌: set for the next hunt (one at a time); the hunt that starts takes it.
        const set=setHuntLure(suppliesState(),id);
        if(!set.ok)return Object.freeze({ok:false,reason:set.reason});
        if(!commitSupplies(set.state))return Object.freeze({ok:false,reason:'SAVE_FAILED'});
        publishRaising();publishScreens();
        return Object.freeze({ok:true,id,lure:true});
      }
      if(entry.kind==='BATTLE'){
        // Put on a partner for its next settled owned-party battle; a supplement it already carried returns to the bag.
        if(!syncProfileOf(instanceId))return Object.freeze({ok:false,reason:'UNKNOWN_INDIVIDUAL'});
        const armed=armSupply(suppliesState(),instanceId,id,supplyCarry());
        if(!armed.ok)return Object.freeze({ok:false,reason:armed.reason});
        if(!commitSupplies(armed.state))return Object.freeze({ok:false,reason:'SAVE_FAILED'});
        publishRaising();publishScreens();
        return Object.freeze({ok:true,id,instanceId,armed:true});
      }
      if(entry.kind==='RANCH'){
        const nowMs=realNowMs(),started=startRanchSupply(spent,id,nowMs,{morningMs:nextMorningMs(nowMs)});
        if(!started.ok)return Object.freeze({ok:false,reason:started.reason});
        if(!commitSupplies(started.state))return Object.freeze({ok:false,reason:'SAVE_FAILED'});
        publishRaising();publishScreens();
        return Object.freeze({ok:true,id,until:started.until});
      }
      const profile=syncProfileOf(instanceId);
      if(!profile)return Object.freeze({ok:false,reason:'UNKNOWN_INDIVIDUAL'});
      const applied=applyRecoverySupply(profile,id,{bonusPercent:talent('supplementPercent')});
      if(!applied.ok)return Object.freeze({ok:false,reason:applied.reason});
      const before={creature,raising};
      writeRaisingNativeProfile(instanceId,normalizeNativeIndividualProfile(applied.profile),{markDirty:false});
      if(!commitSupplies(spent)){creature=before.creature;raising=before.raising;return Object.freeze({ok:false,reason:'SAVE_FAILED'});}
      publishRaising();publishScreens();
      return Object.freeze({ok:true,id,instanceId});
    },
    /** Take a carried pre-battle supplement off a partner, back into the bag. */
    unequipSupply(id,instanceId){
      requireSession();
      if(tutorialBaseline||battleTransactionActive||battleEconomy.active||huntCommitActive)return Object.freeze({ok:false,reason:'SUPPLY_NOT_AVAILABLE'});
      const taken=disarmSupply(suppliesState(),instanceId,id);
      if(!taken.ok)return Object.freeze({ok:false,reason:taken.reason});
      if(!commitSupplies(taken.state))return Object.freeze({ok:false,reason:'SAVE_FAILED'});
      publishRaising();publishScreens();
      return Object.freeze({ok:true,id,instanceId});
    },
    // ---- Tamer level and talent tree (TAMER_TALENTS_20261117) ----
    /** The tamer's level, EXP, points and the whole tree with what each node is and why it cannot be taken. */
    getTamerTalentFrame(){
      if(!session)return null;
      const state=talentState(),points=talentPointsNow(),spent=talentSpent(state);
      return Object.freeze({level:state.level,exp:state.exp,next:state.level>=TAMER_LEVEL_MAX?0:tamerExpRequired(state.level),levelMax:TAMER_LEVEL_MAX,
        points,spent,free:Math.max(0,points-spent),respecCost:talentRespecCost(state),crystals:normalizeSyncLevels(syncLevels).crystals,
        lastGain:lastTamerGain,
        // JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208: the 超載認證 past Lv.50 and the three talent builds.
        overdrive:Object.freeze({level:state.overdriveLevel??0,exp:state.overdriveExp??0,max:TAMER_OVERDRIVE_MAX,
          next:state.level>=TAMER_LEVEL_MAX&&(state.overdriveLevel??0)<TAMER_OVERDRIVE_MAX?tamerOverdriveRequired(state.overdriveLevel??0):0,
          open:state.level>=TAMER_LEVEL_MAX}),
        presets:Object.freeze({active:activeTalentPreset(state),slots:Object.freeze(Array.from({length:TALENT_PRESET_SLOTS},(_,slot)=>{
          const build=talentPresetBuild(state,slot);
          return Object.freeze({slot,active:slot===activeTalentPreset(state),lock:talentPresetLock(state,slot),
            spent:talentSpent({...state,...build}),line:talentBuildLine(state,build),refusal:talentPresetRefusal(state,slot,points)});
        }))}),
        // The one tamer rank and the next level that lifts it (null at the top). `titleRank` is the original title counter.
        unlock:(()=>{const rank=unlockRank(),next=rank<TAMER_LEVEL_RANK_MAX?rank+1:null;
          return Object.freeze({rank,titleRank:tamerRankValue,levelRank:tamerLevelRank(state.level),nextRank:next,nextLevel:next===null?null:tamerLevelForRank(next)});})(),
        lines:Object.freeze(TALENT_LINES.map(line=>Object.freeze({line,spent:talentSpentInLine(state,line),nextCard:nextSkillCard(state,line),keystoneGate:TALENT_KEYSTONE_GATE,
          nodes:Object.freeze(TALENT_NODES.filter(node=>node.line===line).map(node=>Object.freeze({id:node.id,tier:node.tier,key:node.key,per:node.per,
            max:node.max,cost:node.cost,rank:state.nodes[node.id]??0,gate:TALENT_TIER_GATE[node.tier],open:talentOpen(node.id),
            refusal:talentRefusal(state,node.id,points)}))),
          keystones:Object.freeze(TALENT_KEYSTONES.filter(key=>key.line===line).map(key=>Object.freeze({id:key.id,cost:TALENT_KEYSTONE_COST,
            taken:state.keystones[line]===key.id,open:talentOpen(key.id),refusal:keystoneRefusal(state,key.id,points)})))})))});
    },
    /** Spend one point on a node (or a keystone). Saved before it is shown. */
    learnTamerTalent(id){
      requireSession();
      if(tutorialBaseline)return Object.freeze({ok:false,reason:'INTERACTIVE_TUTORIAL_ISOLATED'});
      const talentLock=firstStepLockOf('TALENTS');
      if(talentLock)return lockedRefusal(talentLock);
      const state=talentState(),points=talentPointsNow();
      const refusal=TALENT_NODES.some(node=>node.id===id)?talentRefusal(state,id,points):keystoneRefusal(state,id,points);
      if(refusal)return Object.freeze({ok:false,reason:refusal});
      const next=learnTalent(state,id,points)??chooseKeystone(state,id,points);
      const status=savePort.save({...liveSaveRequest(revision+1),tamerTalents:next});
      if(status.phase!=='SAVED'){savePort.discardPendingWrite();return Object.freeze({ok:false,reason:'SAVE_FAILED'});}
      tamerTalents=next;revision+=1;applyProgression();publishRaising();publishScreens(); // 殺價 reaches the shop at once
      return Object.freeze({ok:true,id});
    },
    /** Put the talent build in use away and take out another slot's: free, in one save (JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208). */
    switchTamerTalentPreset(slot){
      requireSession();
      if(tutorialBaseline)return Object.freeze({ok:false,reason:'INTERACTIVE_TUTORIAL_ISOLATED'});
      const state=talentState(),points=talentPointsNow(),refusal=talentPresetRefusal(state,slot,points);
      if(refusal)return Object.freeze({ok:false,reason:refusal});
      const next=switchTalentPreset(state,slot,points);
      const status=savePort.save({...liveSaveRequest(revision+1),tamerTalents:next});
      if(status.phase!=='SAVED'){savePort.discardPendingWrite();return Object.freeze({ok:false,reason:'SAVE_FAILED'});}
      tamerTalents=next;revision+=1;applyProgression();publishRaising();publishScreens();
      return Object.freeze({ok:true,slot});
    },
    /** Every point back, keystones included: the first is free, then 500 crystals. */
    respecTamerTalents(){
      requireSession();
      const state=talentState(),next=respecTalents(state),cost=talentRespecCost(state);
      if(!next)return Object.freeze({ok:false,reason:'TALENT_NOTHING_SPENT'});
      const sync=normalizeSyncLevels(syncState());
      if(sync.crystals<cost)return Object.freeze({ok:false,reason:'TALENT_NO_CRYSTALS',cost});
      const candidateSync={...sync,crystals:sync.crystals-cost};
      const status=savePort.save({...liveSaveRequest(revision+1),tamerTalents:next,syncLevels:candidateSync});
      if(status.phase!=='SAVED'){savePort.discardPendingWrite();return Object.freeze({ok:false,reason:'SAVE_FAILED'});}
      tamerTalents=next;syncLevels=candidateSync;revision+=1;applyProgression();publishRaising();publishScreens();
      return Object.freeze({ok:true,cost});
    },
    // ---- Full-line fusion & lock-only release from the ranch (FULL_LINE_FUSION_20270102) ----
    /** Whether `instanceId` can currently be released from the ranch (only locked or the last partner is refused). */
    canReleasePartner(instanceId){
      if(!session||tutorialBaseline)return Object.freeze({ok:false,reason:'RELEASE_NOT_AVAILABLE'});
      const refusal=releaseHomePartnerRefusal(instanceId);
      return Object.freeze({ok:refusal===null,reason:refusal});
    },
    /** Release one unlocked saved partner from the ranch in one atomic save; Dex registration is always kept. */
    releasePartner(instanceId){
      requireSession();
      if(![CHAMPIONSHIP_SCREENS.RAISING_HOME,CHAMPIONSHIP_SCREENS.PARTNER_LIST].includes(screens.current()))return Object.freeze({ok:false,reason:'RELEASE_NOT_AVAILABLE'});
      if(battleTransactionActive||battleEconomy.active||huntCommitActive||tutorialBaseline)return Object.freeze({ok:false,reason:'RELEASE_NOT_AVAILABLE'});
      if([...raisingActors.values()].some(actor=>actor.evolution))return Object.freeze({ok:false,reason:'EVOLUTION_RUNNING'});
      const refusal=releaseHomePartnerRefusal(instanceId);
      if(refusal)return Object.freeze({ok:false,reason:refusal});
      storeNativeRaisingPositions();storeNativeRaisingHome();
      const before=requireSession().getRaisingHomeSnapshot();
      const residents=before.residents.some(entry=>entry.residentId===instanceId)?[instanceId]:[];
      const candidateSnapshot=residents.length?stageRaisingResidentRelease(before,residents):before;
      const candidateRaising=releaseRaisingMembership(raising,instanceId);
      const candidateBook=retainOwnedBookSpecies(registeredSpeciesValue,creature,candidateRaising.collection);
      let candidateSync=withoutSyncRecords(syncState(),[instanceId]);
      if(isFirstPartner(instanceId))candidateSync=markFirstPartnerRetired(candidateSync,true);
      const status=savePort.save({...liveSaveRequest(revision+1),snapshot:candidateSnapshot,raising:candidateRaising,
        syncLevels:candidateSync,registeredSpecies:candidateBook});
      if(status.phase!=='SAVED'){savePort.discardPendingWrite();return Object.freeze({ok:false,reason:'SAVE_FAILED'});}
      raising=candidateRaising;syncLevels=candidateSync;registeredSpeciesValue=candidateBook;revision+=1;
      if(residents.length)requireSession().commitRaisingResidentRelease(residents,before.revision);
      const actor=raisingActors.get(instanceId);if(actor)interruptNativeRaisingFeeding(actor,raisingFoods,{next:nextGameplayRandom});
      delete raisingPoolSlots[instanceId];raisingActors.delete(instanceId);
      if(selectedCreatureId===instanceId)selectedCreatureId=null;
      storeNativeRaisingHome();savePort.markDirty();
      publishRaising();publishScreens();
      return Object.freeze({ok:true,released:instanceId});
    },
    /** The saved partners `baseId` can take as fodder (all unlocked lines, sorted Same -> Lower -> Cross). */
    getFusionCandidates(baseId){
      if(!session||!syncProfileOf(baseId))return null;
      const gradeRank={UR:5,S:4,A:3,B:2,C:1};
      const fodders=listRaisingInstances(instanceSources()).filter(entry=>entry.instanceId!==baseId).map(entry=>{
        const species=fusionSpeciesOf(entry.instanceId);
        const line=fusionLineOf(baseId,species),relation=fusionRelationOf(baseId,species);
        const refusal=fusionHomeFodderRefusal(entry.instanceId)??(line>0?null:'FUSION_LINE_MISMATCH');
        // FUSION_NAMES_20261214: the same name as the partner's card (nickname, else species name in the display
        // language), never the internal "SPECIES 044" code (Owner phone report 2026-12-14).
        return Object.freeze({instanceId:entry.instanceId,speciesId:entry.speciesId,displayName:localizeSpeciesCodes(raisingDisplayName(entry)),
          line,relation,refusal,grade:partnerGradeOf(syncLevels,entry.instanceId)?.grade??null,level:syncOf(syncLevels,entry.instanceId).level,
          warnings:refusal?Object.freeze([]):fusionFodderWarnings(entry.instanceId)});
      }).filter(entry=>entry.line>0).sort((a,b)=>(a.refusal?1:0)-(b.refusal?1:0)||(b.line-a.line)||(gradeRank[a.grade]??0)-(gradeRank[b.grade]??0)||(a.level-b.level));
      const relRefusal=tutorialBaseline?'RELEASE_NOT_AVAILABLE':releaseHomePartnerRefusal(baseId);
      return Object.freeze({base:Object.freeze({instanceId:baseId,...syncLevelOf(baseId)}),max:FUSION_MAX_FODDER,fodders:Object.freeze(fodders),
        release:Object.freeze({canRelease:relRefusal===null,refusal:relRefusal})});
    },
    /** What fusing `fodderIds` (in order) into `baseId` would pay; null when the choice is not valid. */
    /** Whether the breeder keystone 萃取 is learned (the fusion panel shows its key). */
    canExtractFusion(){return Boolean(session)&&!tutorialBaseline&&hasKeystone(talentState(),'breeder.extract');},
    previewPartnerFusion(baseId,fodderIds,{extract=false}={}){
      const plan=partnerFusionPlan(baseId,fodderIds);
      // 萃取 (the breeder keystone, Batch B): the supplement each one would become instead of the base's EXP.
      if(extract)return plan.ok&&hasKeystone(talentState(),'breeder.extract')?Object.freeze({extract:Object.freeze(fusionExtractOf(plan.ids).got)}):null;
      // `inherit` lists the stats 傳承 would raise ([] without the keystone).
      return plan.ok?Object.freeze({...plan.fused.summary,inherit:plan.inherit?.gains??Object.freeze([])}):null;
    },
    /**
     * Fuse saved partners into `baseId` in one save: the fodder leave the ranch (not through the native release
     * history), their Sync records go, the base's Sync EXP is paid, and the Dex keeps every registered species.
     * A failed save changes nothing.
     */
    fusePartners(baseId,fodderIds,{extract=false,release=false}={}){
      if(release)return this.releasePartner(baseId);
      requireSession();
      if(extract&&!hasKeystone(talentState(),'breeder.extract'))return Object.freeze({ok:false,reason:'TALENT_NOT_OPEN'});
      if(![CHAMPIONSHIP_SCREENS.RAISING_HOME,CHAMPIONSHIP_SCREENS.PARTNER_LIST].includes(screens.current()))return Object.freeze({ok:false,reason:'FUSION_NOT_AVAILABLE'});
      if(battleTransactionActive||battleEconomy.active||huntCommitActive||tutorialBaseline)return Object.freeze({ok:false,reason:'FUSION_NOT_AVAILABLE'});
      if([...raisingActors.values()].some(actor=>actor.evolution))return Object.freeze({ok:false,reason:'EVOLUTION_RUNNING'});
      const plan=partnerFusionPlan(baseId,fodderIds);
      if(!plan.ok)return Object.freeze({ok:false,reason:plan.reason});
      storeNativeRaisingPositions();storeNativeRaisingHome();
      const before=requireSession().getRaisingHomeSnapshot();
      const residents=plan.ids.filter(id=>before.residents.some(entry=>entry.residentId===id));
      const candidateSnapshot=residents.length?stageRaisingResidentRelease(before,residents):before;
      // 傳承: the base's raised stats are written with the fusion, in this one save (put back if it fails).
      // 萃取 instead: no EXP and no 傳承 for the base; each one given up becomes one supplement in the bag.
      const beforeInherit={creature,raising,registered:registeredSpeciesValue};
      const extracted=extract?fusionExtractOf(plan.ids):null;
      if(plan.inherit&&!extracted)writeRaisingNativeProfile(baseId,plan.inherit.profile,{markDirty:false});
      let candidateRaising=raising;
      for(const id of plan.ids)candidateRaising=releaseRaisingMembership(candidateRaising,id);
      const candidateBook=retainOwnedBookSpecies(registeredSpeciesValue,creature,candidateRaising.collection);
      const tamerPaid=withTamerExp(talentState(),plan.ids.length*TAMER_EXP.FUSION);
      let candidateSync=extracted?withoutSyncRecords(syncState(),plan.ids):plan.fused.state;
      if(plan.ids.some(id=>isFirstPartner(id)))candidateSync=markFirstPartnerRetired(candidateSync,true);
      const candidateFirstSteps=!extracted?recordFirstStep(firstSteps,'fuse',1):firstSteps;
      const status=savePort.save({...liveSaveRequest(revision+1),snapshot:candidateSnapshot,raising:candidateRaising,
        syncLevels:candidateSync,tamerTalents:tamerPaid.state,registeredSpecies:candidateBook,
        ...(!extracted?{firstSteps:candidateFirstSteps}:{}),
        ...(extracted?{tamerSupplies:extracted.state}:{})});
      if(status.phase!=='SAVED'){savePort.discardPendingWrite();creature=beforeInherit.creature;raising=beforeInherit.raising;registeredSpeciesValue=beforeInherit.registered;
        return Object.freeze({ok:false,reason:'SAVE_FAILED'});}
      raising=candidateRaising;syncLevels=candidateSync;registeredSpeciesValue=candidateBook;revision+=1;
      if(!extracted)firstSteps=candidateFirstSteps;
      if(extracted)tamerSupplies=extracted.state;
      for(const waiting of raisingActors.values())waiting.evolutionChecked=false; // R2: the fused level may open an evolution
      tamerTalents=tamerPaid.state;lastTamerGain=tamerPaid.gain;
      if(residents.length)requireSession().commitRaisingResidentRelease(residents,before.revision);
      for(const id of plan.ids){
        const actor=raisingActors.get(id);if(actor)interruptNativeRaisingFeeding(actor,raisingFoods,{next:nextGameplayRandom});
        delete raisingPoolSlots[id];raisingActors.delete(id);
        if(selectedCreatureId===id)selectedCreatureId=null;
      }
      storeNativeRaisingHome();savePort.markDirty();
      publishRaising();publishScreens();
      // `gain` has the preview's own shape, so what a fusion pays can be compared with what its preview showed.
      if(extracted)return Object.freeze({ok:true,extract:Object.freeze([...extracted.got]),fused:Object.freeze([...plan.ids]),inherit:Object.freeze([])});
      const inherit=plan.inherit?.gains??Object.freeze([]);
      return Object.freeze({ok:true,gain:Object.freeze({...plan.fused.summary,inherit}),fused:Object.freeze([...plan.ids]),inherit});
    },
    getGachaTickets(){return session?gachaState().tickets:0;},
    /** Cartridges this hunt started with (the field readout names them). */
    getHuntGachaBoosts(){return screens.current()===CHAMPIONSHIP_SCREENS.HUNT_FIELD?lastHuntGachaBoosts:Object.freeze([]);},
    /** The chrono cartridges in the bag and how many ran this hunt (the HUD's key reads it). */
    getHuntChronoState(){
      if(screens.current()!==CHAMPIONSHIP_SCREENS.HUNT_FIELD||huntDeadlineMinute===null||tutorialBaseline||!session)return null;
      return Object.freeze({owned:gachaState().chips['chip:chrono']??0,used:lastHuntGachaBoosts.filter(id=>id==='chip:chrono').length,
        seconds:huntMinutesToSeconds(getGachaChip('chip:chrono').effect.extraSeconds)});
    },
    /**
     * Owner 2026-11-10: use a chrono cartridge inside the running hunt -- its minutes join the live deadline at
     * once; the hunt is one minute, so several may be used. Kept in memory like the armed cartridges; the next
     * save writes it.
     */
    useHuntChrono(){
      const chrono=this.getHuntChronoState();
      if(!chrono)return Object.freeze({ok:false,reason:'NOT_IN_HUNT'});
      const spent=useGachaChipNow(gachaState(),'chip:chrono');
      if(!spent.ok)return Object.freeze({ok:false,reason:spent.reason});
      cyberGacha=spent.state;
      if(huntRealtime)huntRealtime.limitMinutes+=spent.minutes;
      huntDeadlineMinute=Math.min(huntDeadlineMinute+spent.minutes,DAY_END_MINUTES);
      lastHuntGachaBoosts=Object.freeze([...lastHuntGachaBoosts,'chip:chrono']);
      savePort.markDirty();publishScreens();
      return Object.freeze({ok:true,minutes:spent.minutes,time:this.getHuntTimeState()});
    },

    gachaPull(machine,count=1){
      if(screens.current()!==CHAMPIONSHIP_SCREENS.SHOP)throw new Error('CHAMPIONSHIP_SHOP_NOT_ACTIVE');
      if(firstStepLockOf('GACHA'))return gachaRefusal('FIRST_STEP_LOCKED');
      const result=pullCyberGacha(gachaState(),{machine,count,diamonds:friendsPlaytest?.diamonds??null,
        bits:requireShop().getBits(),random:gachaRandom});
      if(!result.ok)return gachaRefusal(result.reason);
      const friends=result.charge.diamonds?normalizeFriendsPlaytestState({...friendsPlaytest,
        diamonds:friendsPlaytest.diamonds-result.charge.diamonds}):friendsPlaytest;
      // Goods land in the shop's own stacks; what a full stack cannot hold
      // comes back at its shop price.
      // Coin bags pay the wallet in the same transaction as the Bits charge.
      const goods=result.prizes.filter(prize=>prize.kind==='GOODS');
      const coins=result.prizes.reduce((sum,prize)=>sum+(prize.kind==='BITS'?prize.bits:0),0);
      let candidate=null,refundBits=0;
      if(result.charge.bits||goods.length||coins){
        candidate=gachaShopCandidate();
        for(const prize of goods){
          const kept=candidate.receiveNativeGift(prize.shopRecordIndex,prize.quantity);
          refundBits+=(prize.quantity-kept)*getShopRecord(prize.shopRecordIndex).unitPriceBits;
        }
        const bits=candidate.getBits(),after=Math.min(BITS_WALLET_CAP,bits-result.charge.bits+coins+refundBits);
        if(after!==bits&&!candidate.applyBitsTransaction({expectedBits:bits,bits:after}).ok)return gachaRefusal('WALLET_CHANGED');
      }
      if(!commitGacha({state:result.state,friends,shopCandidate:candidate}))return gachaRefusal('SAVE_FAILED');
      return gachaReceipt({ok:true,kind:'PULL',machine,count,charge:result.charge,refundBits,prizes:result.prizes.map(gachaPrizeView)});
    },

    gachaClaimPity(metalId){
      if(screens.current()!==CHAMPIONSHIP_SCREENS.SHOP)throw new Error('CHAMPIONSHIP_SHOP_NOT_ACTIVE');
      const result=claimGachaPity(gachaState(),metalId);
      if(!result.ok)return gachaRefusal(result.reason);
      if(!commitGacha({state:result.state}))return gachaRefusal('SAVE_FAILED');
      return gachaReceipt({ok:true,kind:'PITY',prizes:[gachaPrizeView(result.prize)]});
    },

    /** Five chips in, one metal out. `null` takes the one-tap fill (spare R chips). */
    gachaSynthesize(chipIds=null){
      if(screens.current()!==CHAMPIONSHIP_SCREENS.SHOP)throw new Error('CHAMPIONSHIP_SHOP_NOT_ACTIVE');
      const ids=chipIds??autoFillSynthesizer(gachaState());
      const result=synthesizeGachaMetal(gachaState(),ids,{random:gachaRandom});
      if(!result.ok)return gachaRefusal(result.reason);
      if(!commitGacha({state:result.state}))return gachaRefusal('SAVE_FAILED');
      return gachaReceipt({ok:true,kind:'SYNTH',critical:result.critical,consumed:result.consumed,prizes:[gachaPrizeView(result.prize)]});
    },

    /**
     * Use one chip or metal. Growth chips and metals (mode ENHANCE) write the
     * partner's persistent words; mode CATALYST forces the partner's next
     * evolution in the ranch. Hunt and bounty chips are armed for the next
     * hunt / win. SSR+ metals inscribe the partner's bloodline.
     */
    gachaUseItem(itemId,instanceId=null,{mode='ENHANCE',form=null}={}){
      requireSession();
      const chip=getGachaChip(itemId),metal=getGachaMetal(itemId),state=gachaState();
      if(!chip&&!metal)return gachaRefusal('UNKNOWN_ITEM');
      if((chip?state.chips[itemId]??0:availableMetal(state,itemId))<1)return gachaRefusal('NOT_OWNED');
      if(chip&&chip.kind!=='GROWTH'){
        const spent=spendGachaItem(state,itemId);
        if(!spent.ok)return gachaRefusal(spent.reason);
        if(!commitGacha({state:spent.state}))return gachaRefusal('SAVE_FAILED');
        return gachaReceipt({ok:true,kind:'ARMED',itemId});
      }
      const profile=instanceId?gachaProfile(instanceId):null;
      if(!profile)return gachaRefusal('UNKNOWN_INDIVIDUAL');
      const speciesId=this.resolveRaisingInstance(instanceId).speciesId;
      // A catalyst of 時之 shards also inscribes its family (GACHA_FULL_EFFECTS_20261109); otherwise SSR+ metals do.
      const bloodline=metal&&(inscribesBloodline(metal)||(mode==='CATALYST'&&metal.family.startsWith('chrono')))?metal.family:null;
      // Awakening raising (Owner 2026-11-02): a metal or shard used on a 成熟期 feeds its awakening.
      if(metal&&mode==='CATALYST'&&nativeHuntSpeciesByIndex(profile.fields['000']).generation===4)return this.feedAwakening(instanceId,itemId);
      if(metal&&mode==='CATALYST'){
        const actor=raisingActors.get(instanceId),index=profile.fields['000'];
        if(!actor)return gachaRefusal('PARTNER_NOT_IN_RANCH');
        if([...raisingActors.values()].some(a=>a.evolution))return gachaRefusal('EVOLUTION_RUNNING');
        const species=nativeHuntSpeciesByIndex(index);
        if(gachaRarityRank(metal.rarity)<gachaRarityRank(catalystRarityForGeneration(species.generation)))return gachaRefusal('METAL_TOO_WEAK');
        const rules=PRODUCT_GROWTH_RULES.rules[index-8]??[];
        const routes=evolutionRouteGaps(profile,PRODUCT_GROWTH_RULES);
        if(species.generation===0||species.generation>=4||!routes.length)return gachaRefusal('NO_EVOLUTION_ROUTE');
        // The player picks the route (`form` is its target); without a pick the nearest one. A shard waives
        // at most two unmet conditions, a whole metal any number (GACHA_FULL_EFFECTS_20261109).
        const route=Number.isInteger(form)?routes.find(r=>r.target===form):routes[0];
        if(!route)return gachaRefusal('NO_EVOLUTION_ROUTE');
        // R2: a catalyst waives conditions, never the level -- that is only played for.
        if(evolutionLevelNeed(instanceId,index))return gachaRefusal('EVOLUTION_LEVEL_TOO_LOW');
        if(metal.id.endsWith('-shard')&&route.unmetCount>SHARD_CATALYST_WAIVER)return gachaRefusal('TOO_MANY_UNMET');
        // Held, not spent (system sweep S1, 2026-11-08): a refresh during the evolution used to leave the metal
        // spent and the form unchanged. The metal leaves the bag in the save that writes the new form.
        const probe=spendGachaItem(state,itemId,{instanceId,bloodline});
        if(!probe.ok)return gachaRefusal(probe.reason);
        catalystReservation=Object.freeze({instanceId,itemId,bloodline});
        // The ranch plays it: the same native evolution its predicates would have started.
        const ruleIndex=route.ruleIndex,rule=rules[ruleIndex];
        beginNativeRaisingEvolution(actor,{target:rule.target,actor:{'1f4':ruleIndex,'1f0':Number(ruleIndex===rules.length-1),'464':0}},
          {next:nextGameplayRandom},raisingFoods);
        publishRaising();
        return gachaReceipt({ok:true,kind:'CATALYST',itemId,instanceId,target:rule.target,
          waived:route.unmetCount,bloodline});
      }
      // METALS_EVOLUTION_ONLY_20261213: a metal raises no stat, so a shard used where no evolution is left (a 成熟期 or
      // later) would be spent for nothing: it is refused. A whole metal still gives its bond and its bloodline there.
      if(metal&&!bloodline&&!metal.bond){
        const generation=nativeHuntSpeciesByIndex(profile.fields['000']).generation;
        if(generation===0||generation>=4||!evolutionRouteGaps(profile,PRODUCT_GROWTH_RULES).length)return gachaRefusal('METAL_NO_USE');
      }
      // Race/faction/gap points and growth age become this partner's own native words.
      const actor=raisingActors.get(instanceId);
      const effect=resolveGachaEffect(chip?chip.effect:metalUseEffect(metal),profile,{table:PRODUCT_GROWTH_RULES,
        lifeThreshold:actor?.growthFields?.['428']??null,gapExp:metal?.gapExp??0});
      const nextProfile=normalizeNativeIndividualProfile(applyGachaBoost(profile,effect),speciesId);
      const spent=spendGachaItem(state,itemId,{instanceId,bloodline});
      if(!spent.ok)return gachaRefusal(spent.reason);
      const before={creature,raising,registered:registeredSpeciesValue};
      writeRaisingNativeProfile(instanceId,nextProfile,{markDirty:false});
      if(!commitGacha({state:spent.state})){
        creature=before.creature;raising=before.raising;registeredSpeciesValue=before.registered;return gachaRefusal('SAVE_FAILED');
      }
      // The ranch checks evolution again on the partner's next idle step: a chip that carried it over a
      // threshold starts the evolution there and then.
      if(actor)actor.evolutionChecked=false;
      publishRaising();
      const routesAfter=evolutionRouteGaps(nextProfile,PRODUCT_GROWTH_RULES);
      return gachaReceipt({ok:true,kind:'ENHANCE',itemId,instanceId,bloodline,
        counters:effect.counters??null,evolutionReady:routesAfter.some(route=>route.unmetCount===0),
        before:projectNativeIndividualStats(profile),after:projectNativeIndividualStats(nextProfile)});
    },

    /** Three shards of one rarity rise one tier: R into a 時之合金碎片, SR into a 時之合金 (GACHA_FULL_EFFECTS_20261109). */
    gachaSmeltShardTier(rarity){
      requireSession();
      const smelted=smeltGachaShardTier(gachaState(),rarity);
      if(!smelted.ok)return gachaRefusal(smelted.reason);
      if(!commitGacha({state:smelted.state}))return gachaRefusal('SAVE_FAILED');
      return gachaReceipt({ok:true,kind:'TIER_SMELT',consumed:smelted.consumed,prizes:[gachaPrizeView(smelted.prize)]});
    },

    /** Three shards of one family fuse into that family's metal (OWNER_APPROVED_ADAPTATION 2026-11-02). */
    gachaFuseShards(shardId){
      requireSession();
      if(getGachaMetal(shardId)&&availableMetal(gachaState(),shardId)<GACHA_SHARD_FUSION_COST)return gachaRefusal('NOT_ENOUGH_SHARDS');
      const fused=fuseGachaShards(gachaState(),shardId);
      if(!fused.ok)return gachaRefusal(fused.reason);
      if(!commitGacha({state:fused.state}))return gachaRefusal('SAVE_FAILED');
      return gachaReceipt({ok:true,kind:'FUSE',itemId:shardId,prize:gachaPrizeView(fused.prize)});
    },

    /** Once-only reward (a story chapter): tickets the first time its key is claimed. */
    claimGachaReward(key,amount){
      requireSession();
      const result=claimGachaReward(gachaState(),key,amount);
      // DIAMOND_ECONOMY_20261102: a story chapter's first clear also pays diamonds, in the same save.
      const story=typeof key==='string'&&key.startsWith('story:')&&friendsPlaytest
        ?[Object.freeze({key:diamondRewardKey.story(key.slice(6)),kind:'STORY',value:key.slice(6),amount:DIAMOND_REWARDS.storyChapter})]
          .filter(entry=>!result.state.claimed.includes(entry.key)):[];
      if(story.length){
        const paid=payDiamondRewards(story,{state:result.state});
        if(!paid.ok)return Object.freeze({ok:false,reason:'SAVE_FAILED'});
        publishScreens();
        return Object.freeze({ok:true,granted:result.granted,tickets:cyberGacha.tickets,diamonds:paid.granted,key});
      }
      // A key recorded for the first time is saved even when it pays nothing (ticket cap, a bond mark),
      // so story progress never depends on the ticket count.
      const recorded=!gachaState().claimed.includes(key)&&result.state.claimed.includes(key);
      if(!result.granted&&!recorded)return Object.freeze({ok:true,granted:0,key});
      if(!commitGacha({state:result.state}))return Object.freeze({ok:false,reason:'SAVE_FAILED'});
      publishScreens();
      return Object.freeze({ok:true,granted:result.granted,tickets:result.state.tickets,key});
    },

    /**
     * A Data Arena win (Owner 2026-11-10): the same settlement as an AI win without a purse -- a ticket 60% of the
     * time, a cup 2-4 more, and an armed beacon is spent (its tickets, shard, and battles/points on the party).
     */
    settleDataArenaWin({tournament=false,partyIds=[]}={}){
      requireSession();
      const drop=settleGachaBattleWin(gachaState(),{bits:0,tournamentChampion:tournament===true,random:gachaRandom,day:journeyLocalDay()});
      const before={creature,raising,registered:registeredSpeciesValue};
      if(drop.battles||drop.exp)for(const id of new Set(partyIds)){
        const profile=typeof id==='string'?gachaProfile(id):null;
        if(profile)writeRaisingNativeProfile(id,normalizeNativeIndividualProfile(beaconBattleWords(profile,drop)),{markDirty:false});
      }
      if(!commitGacha({state:drop.state})){
        creature=before.creature;raising=before.raising;registeredSpeciesValue=before.registered;
        return Object.freeze({ok:false,reason:'SAVE_FAILED',granted:0});
      }
      lastBattleGachaDrop=Object.freeze({attemptId:'DATA_ARENA',tickets:drop.tickets,bonusBits:0,beacon:drop.beacon,metals:drop.metals,battles:drop.battles,exp:drop.exp});
      publishScreens();
      return Object.freeze({ok:true,granted:drop.tickets,beacon:drop.beacon,metals:drop.metals,battles:drop.battles,exp:drop.exp});
    },

    /** Arena wins: tickets straight into the save. */
    grantGachaTickets(amount,reason='REWARD'){
      requireSession();
      const result=grantGachaTickets(gachaState(),amount);
      if(!result.granted)return Object.freeze({ok:true,granted:0,reason});
      if(!commitGacha({state:result.state}))return Object.freeze({ok:false,reason:'SAVE_FAILED'});
      publishScreens();
      return Object.freeze({ok:true,granted:result.granted,tickets:result.state.tickets,reason});
    },

    /**
     * Hunt cartridges (kind HUNT) or bounty beacons (BOUNTY) the player holds or
     * has loaded, for the hunt loadout and the battle menu (Owner 2026-11-02).
     * Loading goes through gachaUseItem; gachaDisarmItem takes one back out.
     */
    getGachaTacticalSlots(kind){
      if(!session||(kind!=='HUNT'&&kind!=='BOUNTY'))return Object.freeze([]);
      const state=gachaState();
      return deepFreeze(GACHA_CHIPS.filter(chip=>chip.kind===kind).map(chip=>({id:chip.id,kind,name:chip.name,rarity:chip.rarity,
        effect:chip.effect,shopRecordIndex:chip.shopRecordIndex,art:chip.art,owned:state.chips[chip.id]??0,
        armed:kind==='HUNT'?state.armed.hunt?.includes(chip.id)===true:state.armed.bounty===chip.id})).filter(slot=>slot.owned>0||slot.armed));
    },

    gachaDisarmItem(itemId){
      requireSession();
      const result=disarmGachaItem(gachaState(),itemId);
      if(!result.ok)return gachaRefusal(result.reason);
      if(!commitGacha({state:result.state}))return gachaRefusal('SAVE_FAILED');
      return gachaReceipt({ok:true,kind:'DISARMED',itemId});
    },

    /** The reshape chip on one partner: it takes the personality the player picked. */
    gachaReshapePersonality(instanceId,personalityIndex){
      requireSession();
      const chip=getGachaChip('chip:personality'),state=gachaState();
      if((state.chips[chip.id]??0)<1)return gachaRefusal('NOT_OWNED');
      if(!Number.isInteger(personalityIndex)||personalityIndex<0||personalityIndex>=GACHA_PERSONALITY_CHOICES)return gachaRefusal('CHOOSE_PERSONALITY');
      const profile=instanceId?gachaProfile(instanceId):null;
      if(!profile)return gachaRefusal('UNKNOWN_INDIVIDUAL');
      if(profile.fields['018']===personalityIndex)return gachaRefusal('SAME_PERSONALITY');
      const nextProfile=normalizeNativeIndividualProfile(applyGachaBoost(profile,{...chip.effect,personalityIndex}),
        this.resolveRaisingInstance(instanceId).speciesId);
      const spent=spendGachaItem(state,chip.id);
      if(!spent.ok)return gachaRefusal(spent.reason);
      const before={creature,raising,registered:registeredSpeciesValue};
      writeRaisingNativeProfile(instanceId,nextProfile,{markDirty:false});
      if(!commitGacha({state:spent.state})){
        creature=before.creature;raising=before.raising;registeredSpeciesValue=before.registered;return gachaRefusal('SAVE_FAILED');
      }
      publishRaising();
      return gachaReceipt({ok:true,kind:'ENHANCE',itemId:chip.id,instanceId,personality:personalityIndex,
        before:projectNativeIndividualStats(profile),after:projectNativeIndividualStats(nextProfile)});
    },

    /**
     * Skill imprint scrolls (SKILL_IMPRINT_SCROLL 2026-11-17). Imprint: a blank scroll of `grade` copies one of
     * the partner's two special skills; the partner is not changed, so only the gachapon state is saved.
     */
    gachaImprintScroll(instanceId,grade,slot=null){
      requireSession();
      const profile=instanceId?gachaProfile(instanceId):null;
      if(!profile)return gachaRefusal('UNKNOWN_INDIVIDUAL');
      const done=imprintGachaScroll(gachaState(),{grade,profile,slot,passiveSkillII:equippedPassiveSkillIIOf(syncLevels,instanceId)});
      if(!done.ok)return gachaRefusal(done.reason);
      if(!commitGacha({state:done.state}))return gachaRefusal('SAVE_FAILED');
      return gachaReceipt({ok:true,kind:'IMPRINT',itemId:`scroll:blank:${grade}`,scrollId:done.scrollId,instanceId,skill:done.skill,slot:done.slot});
    },
    /** Engrave: an imprinted scroll writes its skill into one of the partner's two slots, in the same save as the scroll it spends. */
    gachaEngraveScroll(scrollId,instanceId,slot=null){
      requireSession();
      const profile=instanceId?gachaProfile(instanceId):null;
      if(!profile)return gachaRefusal('UNKNOWN_INDIVIDUAL');
      const passiveSkillII=equippedPassiveSkillIIOf(syncLevels,instanceId);
      const done=engraveGachaScroll(gachaState(),{scrollId,profile,slot,instanceId,passiveSkillII});
      if(!done.ok)return gachaRefusal(done.reason);
      const updatedSync=done.passive?writePassiveSkillII(syncLevels,instanceId,done.skill)
        :done.slot==='130'&&passiveSkillII?writePassiveSkillII(syncLevels,instanceId,null):null;
      if(done.passive){
        if(!commitGacha({state:done.state,updatedSync}))return gachaRefusal('SAVE_FAILED');
        publishRaising();
        return gachaReceipt({ok:true,kind:'ENGRAVE',itemId:scrollId,scrollId,instanceId,skill:done.skill,slot:done.slot,replaced:done.replaced});
      }
      const nextProfile=normalizeNativeIndividualProfile(done.profile,this.resolveRaisingInstance(instanceId).speciesId);
      const before={creature,raising,registered:registeredSpeciesValue};
      writeRaisingNativeProfile(instanceId,nextProfile,{markDirty:false});
      if(!commitGacha({state:done.state,updatedSync})){
        creature=before.creature;raising=before.raising;registeredSpeciesValue=before.registered;return gachaRefusal('SAVE_FAILED');
      }
      publishRaising();
      return gachaReceipt({ok:true,kind:'ENGRAVE',itemId:scrollId,scrollId,instanceId,skill:done.skill,slot:done.slot,replaced:done.replaced});
    },

    /** The partner the rare-lure cartridge called into this hunt, or null. */
    getHuntRareLure(){return screens.current()===CHAMPIONSHIP_SCREENS.HUNT_FIELD?lastHuntRareLure:null;},
    /**
     * 慧眼 (the hunter keystone, Batch B): wild id -> 'UR' | 'S' | 'A' for the partners whose grade glows under their
     * feet this hunt; null without the keystone, off the field and in the tutorial.
     */
    getHuntKeenGrades(){
      if(screens.current()!==CHAMPIONSHIP_SCREENS.HUNT_FIELD||tutorialBaseline||!hasKeystone(talentState(),'hunter.keenEye'))return null;
      const shown=new Map();
      for(const [wildId,row] of huntGrades)if(KEYSTONE_RULES.keenEyeGrades.includes(row?.grade))shown.set(wildId,row.grade);
      return shown;
    },
    /** Did this hunt start with a 高資質誘餌? (the field readout names it) */
    getHuntGradeLure(){return screens.current()===CHAMPIONSHIP_SCREENS.HUNT_FIELD&&lastHuntGradeLure;},

    getFreeBattleMatches(){return listNativeFreeBattleMatches(freeBattleMenu);},

    /** Autonomous AI policy for the current individual. */
    getBattleTactic(instanceId){return effectiveBattleTactic(instanceId);},

    /** Per-individual reversible ranch training tendency (`ENDURANCE` | `SKILL`) or null. */
    getPartnerTrainingTendency(instanceId){
      return trainingTendencies[instanceId]??null;
    },

    setPartnerTrainingTendency(instanceId,kind,{source='RANCH_DRILL',cageEcology=null}={}){
      requireSession();
      if(!this.getRaisingInstances().some(entry=>entry.instanceId===instanceId))return Object.freeze({ok:false,reason:'UNKNOWN_INDIVIDUAL'});
      if(kind===null||kind===undefined||kind===''){
        return this.clearPartnerTrainingTendency(instanceId);
      }
      if(!PARTNER_TENDENCY_KINDS.includes(kind))return Object.freeze({ok:false,reason:'TENDENCY_INVALID'});
      const next={...trainingTendencies,[instanceId]:{kind,source,...(cageEcology?{cageEcology}:{})}};
      trainingTendencies=normalizePartnerTendencies(next);savePort.markDirty();
      return Object.freeze({ok:true,instanceId,tendency:trainingTendencies[instanceId],tactic:effectiveBattleTactic(instanceId)});
    },

    clearPartnerTrainingTendency(instanceId){
      requireSession();
      if(!this.getRaisingInstances().some(entry=>entry.instanceId===instanceId))return Object.freeze({ok:false,reason:'UNKNOWN_INDIVIDUAL'});

      const next={...trainingTendencies};
      delete next[instanceId];
      trainingTendencies=normalizePartnerTendencies(next);savePort.markDirty();
      return Object.freeze({ok:true,instanceId,tendency:null,tactic:effectiveBattleTactic(instanceId)});
    },

    openFreeBattle(){
      requireSession();if(screens.current()!==CHAMPIONSHIP_SCREENS.BATTLE_SELECT)return [];
      // Old saves contain no daily menu. Resolve the missing slice only on an
      // explicit mode-entry action; Continue and inspection never spend RNG.
      if(!freeBattleMenu)rebuildFreeBattleMenu();return this.getFreeBattleMatches();
    },

    async prepareFreeBattle(matchId,instanceIds,selectedArena=null){
      const match=this.getFreeBattleMatches().find(row=>row.id===matchId);
      if(!match)return {ok:false,reason:'MATCH_NOT_AVAILABLE'};
      const party=withBattleTactics(await this.prepareBattleParty(null,instanceIds,{sync:{capped:false}}));
      if(!party.ok)return party;
      if(instanceIds.length>match.slots)return {ok:false,reason:'PARTY_SIZE',message:uiText('這場對戰最多 {count} 隻。',{count:match.slots})};
      const rngPreparation=this.prepareBattleRng(),prepared=battleRngPreparations.get(rngPreparation);
      prepared.localMode=2;prepared.freeMatch=match;prepared.freeMenu=freeBattleMenu;prepared.individuals=party.individuals;
      const drawnArena=FREE_BATTLE_ARENAS[prepared.rng.next(0)%FREE_BATTLE_ARENAS.length];
      if(selectedArena!==null&&!FREE_BATTLE_ARENAS.includes(selectedArena))return {ok:false,reason:'ARENA_UNAVAILABLE'};
      const arenaIndex=selectedArena??drawnArena;
      return {ok:true,match,arenaIndex,individuals:party.individuals,rngPreparation};
    },

    async preparePracticeBattle(teams,selectedArena=null){
      if(!Array.isArray(teams)||teams.length!==2||teams.some(ids=>!Array.isArray(ids)||ids.length<1||ids.length>3))return {ok:false,reason:'TWO_PARTIES_REQUIRED'};
      const ids=teams.flat();if(new Set(ids).size!==ids.length)return {ok:false,reason:'DUPLICATE_PARTICIPANT',message:'同一隻拍檔只能加入一隊。'};
      const parties=[];
      for(const team of teams){const party=withBattleTactics(await this.prepareBattleParty(null,team,{sync:{capped:false}}));if(!party.ok)return party;parties.push(party.individuals);}
      if(selectedArena!==null&&!FREE_BATTLE_ARENAS.includes(selectedArena))return {ok:false,reason:'ARENA_UNAVAILABLE'};
      const rngPreparation=this.prepareBattleRng(),prepared=battleRngPreparations.get(rngPreparation);
      const drawnArena=FREE_BATTLE_ARENAS[prepared.rng.next(0)%FREE_BATTLE_ARENAS.length];
      prepared.localMode=5;prepared.individuals=parties.flat();
      return {ok:true,parties,arenaIndex:selectedArena??drawnArena,rngPreparation};
    },

    async createLinkBattleInvite(instanceIds,{transportVersion}={}){
      requireSession();
      if(screens.current()!==CHAMPIONSHIP_SCREENS.BATTLE_SELECT)return {ok:false,reason:'BATTLE_SELECT_NOT_ACTIVE'};
      const party=await this.prepareBattleParty(null,instanceIds);if(!party.ok)return party;
      const preview=this.prepareBattleRng(),prepared=battleRngPreparations.get(preview);
      try{
        const arenaIndex=FREE_BATTLE_ARENAS[prepared.rng.next(0)%FREE_BATTLE_ARENAS.length];
        const {createChampionshipLinkInvite}=await loadLinkBattle();
        const invite=createChampionshipLinkInvite({individuals:dressedParty(party.individuals,this),arenaIndex,transportVersion});
        return {ok:true,inviteCode:invite.code,arenaIndex};
      }catch(error){
        return {ok:false,reason:error?.message??'LINK_BATTLE_INVITE_FAILED',message:'無法建立通訊邀請碼，請重新選擇隊伍。'};
      }finally{battleRngPreparations.delete(preview);}
    },

    async prepareLinkBattle({role,inviteCode,replyCode=null,instanceIds=[]}={}){
      requireSession();
      if(screens.current()!==CHAMPIONSHIP_SCREENS.BATTLE_SELECT)return {ok:false,reason:'BATTLE_SELECT_NOT_ACTIVE'};
      if(!['HOST','GUEST'].includes(role))return {ok:false,reason:'LINK_ROLE_REQUIRED'};
      try{
        const link=await loadLinkBattle();let packet,responseCode=null,hostIndividuals,guestIndividuals;
        if(role==='GUEST'){
          const party=await this.prepareBattleParty(null,instanceIds);if(!party.ok)return party;
          const dressed=dressedParty(party.individuals,this),response=link.createChampionshipLinkReply({inviteCode,individuals:dressed});responseCode=response.code;
          packet=link.readChampionshipLinkInvite(inviteCode);hostIndividuals=packet.hostIndividuals;guestIndividuals=dressed;
        }else{
          packet=link.readChampionshipLinkReply(inviteCode,replyCode);hostIndividuals=packet.hostIndividuals;guestIndividuals=packet.guestIndividuals;
        }
        const {battlePartyAdmission,buildOwnedBattleCreature}=await loadBattleParty();
        for(const individual of [...hostIndividuals,...guestIndividuals]){
          const admission=battlePartyAdmission(individual.nativeProfile,null);if(!admission.ok)
            return {ok:false,reason:'LINK_TEAM_INELIGIBLE',message:'通訊碼內含不能參戰的拍檔。'};
          buildOwnedBattleCreature(individual);
        }
        const rng=link.createNativeLinkBattleRng(),rngPreparation=Object.freeze({rng});
        const replyId=(responseCode??replyCode).split('.')[1],linkKey=`${role}:${packet.id??packet.inviteId}:${replyId}`;
        battleRngPreparations.set(rngPreparation,{base:JSON.stringify(gameplayRngSnapshot()),rng,session,localMode:3,linkKey,
          individuals:[...hostIndividuals,...guestIndividuals]});
        return {ok:true,role,inviteCode:packet.code??inviteCode,replyCode:responseCode??replyCode,linkKey,
          // The code carries no names (one a player typed stays on their own device): with these a host's battle still says its own.
          localInstanceIds:Object.freeze([...instanceIds]),
          parties:[hostIndividuals,guestIndividuals],localTeamIndex:role==='HOST'?0:1,arenaIndex:packet.arenaIndex,rngPreparation};
      }catch(error){
        const known=/^(?:LINK_BATTLE_|PRODUCT_BATTLE_TRANSPORT_)/.test(error?.message??'');
        return {ok:false,reason:known?error.message:'LINK_BATTLE_CODE_INVALID',
          message:known?'通訊碼無法辨識、已損壞，或不是同一場邀請。':'通訊對戰準備失敗，請重新交換通訊碼。'};
      }
    },

    async getPasswordTeamCandidates(){
      requireSession();
      const {championshipPasswordProfileAdmission}=await loadPasswordBattle();
      return this.getRaisingInstances().map(entry=>{
        const nativeProfile=entry.instanceId===creature?.creatureId?partnerStatProfile(entry.instanceId,creature.nativeProfile):raisingNativeProfile(entry.instanceId);
        return Object.freeze({...entry,admission:championshipPasswordProfileAdmission(nativeProfile)});
      });
    },

    // The original team panel prints the code of the team on it (ARM9 020511A4
    // -> 020950B8). Making a code reads current profiles only: no save, RNG,
    // roster or screen state changes.
    async createTeamPassword(instanceIds){
      requireSession();
      if(!Array.isArray(instanceIds)||instanceIds.length<1||instanceIds.length>3||new Set(instanceIds).size!==instanceIds.length)
        return {ok:false,reason:'PARTY_SIZE',message:'請選擇 1 至 3 隻拍檔。'};
      const {encodeChampionshipPasswordTeamFromProfiles,championshipPasswordProfileAdmission}=await loadPasswordBattle();
      const owned=new Set(this.getRaisingInstances().map(entry=>entry.instanceId)),profiles=[];
      for(const instanceId of instanceIds){
        const nativeProfile=!owned.has(instanceId)?null
          :instanceId===creature?.creatureId?partnerStatProfile(instanceId,creature.nativeProfile):raisingNativeProfile(instanceId);
        const admission=championshipPasswordProfileAdmission(nativeProfile);
        if(!admission.ok)return admission;
        profiles.push(nativeProfile);
      }
      // SKILL_IMPRINT_SCROLL 2026-11-17: engraved skills travel in the code, so they also play online.
      const engraved=instanceIds.map(instanceId=>engravedSkillsOf(gachaState(),instanceId));
      return {ok:true,password:encodeChampionshipPasswordTeamFromProfiles(profiles,{engraved}),members:profiles.length};
    },

    async preparePasswordBattle(passwords){
      requireSession();
      if(screens.current()!==CHAMPIONSHIP_SCREENS.BATTLE_SELECT)return {ok:false,reason:'BATTLE_SELECT_NOT_ACTIVE'};
      if(!Array.isArray(passwords)||passwords.length!==2||passwords.some(value=>typeof value!=='string'||value.length<1))
        return {ok:false,reason:'TWO_PASSWORDS_REQUIRED',message:'請輸入 A 隊與 B 隊的密碼。'};
      const {createNativePasswordPlaceholders,decodeChampionshipPasswordTeam,championshipPasswordTeamAdmission}=await loadPasswordBattle();
      const rngPreparation=this.prepareBattleRng(),prepared=battleRngPreparations.get(rngPreparation);
      try{
        const teams=passwords.map((password,index)=>decodeChampionshipPasswordTeam(password,{
          placeholders:createNativePasswordPlaceholders(prepared.rng),instancePrefix:`password-${index===0?'a':'b'}`
        }));
        for(const team of teams){const admission=championshipPasswordTeamAdmission(team);if(!admission.ok){
          battleRngPreparations.delete(rngPreparation);return admission;
        }}
        const normalized=teams.map(team=>team.password);
        const parties=teams.map(team=>team.members.filter(Boolean).map(member=>({
          instanceId:member.instanceId,nativeProfile:member.nativeProfile
        })));
        const arenaIndex=FREE_BATTLE_ARENAS[prepared.rng.next(0)%FREE_BATTLE_ARENAS.length];
        prepared.localMode=4;prepared.passwords=normalized;prepared.individuals=parties.flat();
        return {ok:true,passwords:normalized,teams,parties,arenaIndex,rngPreparation};
      }catch(error){
        battleRngPreparations.delete(rngPreparation);
        const known=/^(?:PASSWORD_BATTLE_|PRODUCT_BATTLE_TRANSPORT_)/.test(error?.message??'');
        return {ok:false,reason:known?error.message:'PASSWORD_BATTLE_INVALID',
          message:known?'密碼無法辨識或校驗不正確，請確認後再輸入。':'密碼隊伍準備失敗，請重新輸入。'};
      }
    },

    enterPracticeBattle({attemptId=nextBattleAttemptId(battleEconomy),playerInstanceIds,rngPreparation}={}){
      return enterPreparedLocalBattle({mode:5,attemptId,playerInstanceIds,rngPreparation});
    },

    enterFreeBattle({attemptId=nextBattleAttemptId(battleEconomy),playerInstanceIds,rngPreparation}={}){
      return enterPreparedLocalBattle({mode:2,attemptId,playerInstanceIds,rngPreparation});
    },

    enterPasswordBattle({attemptId=nextBattleAttemptId(battleEconomy),passwords,rngPreparation}={}){
      return enterPreparedLocalBattle({mode:4,attemptId,passwords,rngPreparation});
    },

    enterLinkBattle({attemptId=nextBattleAttemptId(battleEconomy),linkKey,rngPreparation}={}){
      return enterPreparedLocalBattle({mode:3,attemptId,linkKey,rngPreparation});
    },

    getBattleReceipt() {
      return battleEconomy.lastReceipt;
    },

    async getBattlePartyCandidates(recordIndex) {
      const {battlePartyAdmission}=await loadBattleParty();
      return this.getRaisingInstances().map(entry=>{
        const nativeProfile=entry.instanceId===creature?.creatureId?partnerStatProfile(entry.instanceId,creature.nativeProfile):raisingNativeProfile(entry.instanceId);
        // BATTLE_STYLE_V1 (2026-11-16): 攻擊／技能／支援, read from the species' moves and its two special skills.
        return Object.freeze({...entry,tactic:this.getBattleTactic(entry.instanceId),battleStyle:battleStyleOfProfile(nativeProfile),
          admission:battlePartyAdmission(nativeProfile,recordIndex,{burstForms:partnerBurstForms(entry.instanceId)})});
      });
    },

    async getBattlePartyLimit(recordIndex) {
      const {battlePartyCondition}=await loadBattleParty();
      return battlePartyCondition(recordIndex===null?-1:getMatchRecord(recordIndex).field0C).slots;
    },

    /**
     * The two multi-round tournaments as OVL10 sets them up: how many rounds,
     * what a clean sweep pays, and how large the draw is each round. The round
     * pools and bookkeeping feed the same owned-party battle and durable
     * settlement path as the ordinary title match.
     * See docs/research/CHAMPIONSHIP_POOLS_CPU_2026-09-10.json.
     */
    getChampionshipCategories() {
      // stage 1 opens the Championship; winning it opens the World tournament.
      // Registration is the existing native flag, not a new gate.
      const stage=nativeTitles.championship.stage;
      return NATIVE_CHAMPIONSHIP_CATEGORIES.map(record => Object.freeze({
        category:record.category, id:record.id, rounds:record.rounds, prize:record.prize,
        poolSizes:record.poolSizes, arenaIndex:CHAMPIONSHIP_ARENA_INDEX,
        // WORLD_LATER_20261224: `soon` = its multiplayer version is being made; nobody can enter it yet.
        soon:record.category===1&&!WORLD_TOURNAMENT_OPEN,
        unlocked:stage>=record.category+1&&(record.category===0||WORLD_TOURNAMENT_OPEN),
        progress:record.category===0&&stage<1?championshipUnlockProgress(battleBadgesValue):null,
        // REWARD_LOOPHOLES_20261221: stage 2 / 3 is the Championship / World won; its prize was paid then.
        won:stage>=record.category+2,
        registered:(record.category===0?nativeTitles.championship.entry:nativeTitles.championship.worldEntry)===1,
        active:championshipRun?.category===record.category,
      }));
    },

    /** True on the result page of the very title match that opened the Championship. */
    didOpenChampionship(attemptId) { return championshipOpenedBy !== null && championshipOpenedBy === attemptId; },

    /** The tournament in progress, with the round it is waiting on. */
    getChampionshipRun() {
      if(!championshipRun)return null;
      const record=NATIVE_CHAMPIONSHIP_CATEGORIES[championshipRun.category];
      return Object.freeze({...championshipRun, id:record.id,
        round:championshipRun.cursor, finalRound:nativeChampionshipFinalRound(championshipRun),
        continues:nativeChampionshipContinues(championshipRun),
        prizeOwed:championshipPrizeOwed(championshipRun.category),swept:nativeChampionshipPayable(championshipRun),
        payable:nativeChampionshipPayable(championshipRun)&&championshipPrizeOwed(championshipRun.category)});
    },

    /**
     * Open a tournament. The original starts a run by zeroing the cursor and
     * taking the round count from the category descriptor; entry is refused
     * unless the category is unlocked and entered, and a run already in
     * progress is never replaced.
     */
    beginChampionship(category) {
      requireSession();
      if(battleTransactionActive)return Object.freeze({ok:false,reason:'TRANSACTION_ACTIVE'});
      const championshipLock=firstStepLockOf('CHAMPIONSHIP');
      if(championshipLock)return lockedRefusal(championshipLock);
      if(championshipRun)return Object.freeze({ok:false,reason:'CHAMPIONSHIP_ALREADY_RUNNING'});
      const record=NATIVE_CHAMPIONSHIP_CATEGORIES[category];
      if(!record)return Object.freeze({ok:false,reason:'UNKNOWN_CATEGORY'});
      if(record.category===1&&!WORLD_TOURNAMENT_OPEN)return Object.freeze({ok:false,reason:'WORLD_NOT_OPEN'});
      if(nativeTitles.championship.stage<record.category+1)
        return Object.freeze({ok:false,reason:'CHAMPIONSHIP_LOCKED'});
      const entered=(record.category===0?nativeTitles.championship.entry:nativeTitles.championship.worldEntry)===1;
      if(!entered)return Object.freeze({ok:false,reason:'CHAMPIONSHIP_NOT_ENTERED'});
      championshipRun=createNativeChampionshipRun(record.category);
      savePort.markDirty();
      return Object.freeze({ok:true,run:this.getChampionshipRun()});
    },

    /** The round's opponent, drawn on channel 0 over that round's pool. */
    drawChampionshipOpponent() {
      requireSession();
      if(!championshipRun)return Object.freeze({ok:false,reason:'NO_CHAMPIONSHIP_RUNNING'});
      if(!nativeChampionshipContinues(championshipRun))
        return Object.freeze({ok:false,reason:'CHAMPIONSHIP_ALREADY_ENDED'});
      const opponent=selectNativeChampionshipOpponent({category:championshipRun.category,
        round:championshipRun.cursor,nextChannel:nextGameplayRandom});
      return Object.freeze({ok:true,opponent});
    },

    /**
     * Fight the round the run is waiting on. The tournament descriptor carries
     * rounds, prize and two more fields and no entry fee, so a round is entered
     * free; the prize is the run's, paid once at 0210D0C8's gate rather than per
     * round. Everything else is an ordinary battle attempt.
     */
    enterChampionshipRound({ attemptId, playerInstanceIds = null, opponent = null, rngPreparation=null } = {}) {
      requireSession();
      if (battleTransactionActive) return Object.freeze({ ok: false, reason: "TRANSACTION_ACTIVE" });
      if (!championshipRun) return Object.freeze({ ok: false, reason: "NO_CHAMPIONSHIP_RUNNING" });
      if (!nativeChampionshipContinues(championshipRun))
        return Object.freeze({ ok: false, reason: "CHAMPIONSHIP_ALREADY_ENDED" });
      if (battleEconomy.active) return Object.freeze({ ok: false, reason: "BATTLE_ATTEMPT_ACTIVE" });
      const prepared=rngPreparation===null?null:battleRngPreparations.get(rngPreparation);
      if(playerInstanceIds!==null||rngPreparation!==null){
        if(!prepared||prepared.session!==session||prepared.base!==JSON.stringify(gameplayRngSnapshot())
          ||prepared.championshipRun!==JSON.stringify(championshipRun)
          ||JSON.stringify(playerInstanceIds)!==JSON.stringify(prepared.individuals?.map(p=>p.instanceId))
          ||prepared.individuals.some(p=>JSON.stringify(boostBattleProfile(raisingNativeProfile(p.instanceId),p.syncLevel??1,p.moodTier,p.supplyIds??[],p.syncStar??1,p.syncStarPoints??0))!==JSON.stringify(p.nativeProfile)))
          return {ok:false,reason:'BATTLE_PREPARATION_STALE',message:'隊伍或遊戲進度已更新，請重新選擇參賽隊伍。'};
        opponent=prepared.opponent;
      }
      // The caller may have drawn already to build the match; drawing twice
      // would spend the channel twice.
      const drawn = opponent ? { ok: true, opponent } : this.drawChampionshipOpponent();
      if (!drawn.ok) return drawn;
      const result = applyBattleTransaction(beginBattleAttempt(battleEconomy, {
        attemptId, matchIndex: championshipRun.category, mode: 0, battleType: 0,
        entryFee: 0, payout: 0, expectedRounds: 1
      }, requireShop().getBits()),[],prepared?.rng??null,[],{begin:attemptId,kind:'CHAMPIONSHIP'});
      if (!result.ok || result.duplicate) return result;
      if(rngPreparation)battleRngPreparations.delete(rngPreparation);
      championshipAttemptId = attemptId;
      battlePartyIds = playerInstanceIds === null ? null : [...playerInstanceIds];
      screens.enter(CHAMPIONSHIP_SCREENS.BATTLE_FIELD);
      publishScreens();
      return Object.freeze({ ...result, opponent: drawn.opponent, round: championshipRun.cursor });
    },

    /**
     * One round's verdict. A lost round ends the run where it stands, which is
     * what the payout gate at 0210D0C8 then reads.
     */
    recordChampionshipRound({verdict,battleType=0}={}) {
      requireSession();
      if(!championshipRun)return Object.freeze({ok:false,reason:'NO_CHAMPIONSHIP_RUNNING'});
      if(!nativeChampionshipContinues(championshipRun))
        return Object.freeze({ok:false,reason:'CHAMPIONSHIP_ALREADY_ENDED'});
      const recorded=recordNativeChampionshipRound(championshipRun,{verdict,battleType});
      championshipRun=recorded.run;
      savePort.markDirty();
      return Object.freeze({ok:true,won:recorded.won,complete:recorded.complete,
        payable:recorded.payable&&championshipPrizeOwed(championshipRun.category),swept:recorded.payable,run:this.getChampionshipRun()});
    },

    /**
     * Close a finished run. Every round played must be a win for the prize, and
     * the title result reads the same flags, so a run that ended early settles
     * to nothing rather than being abandoned silently.
     */
    settleChampionship() {
      requireSession();
      if(battleTransactionActive)return Object.freeze({ok:false,reason:'TRANSACTION_ACTIVE'});
      if(!championshipRun)return Object.freeze({ok:false,reason:'NO_CHAMPIONSHIP_RUNNING'});
      if(nativeChampionshipContinues(championshipRun))
        return Object.freeze({ok:false,reason:'CHAMPIONSHIP_STILL_RUNNING'});
      // REWARD_LOOPHOLES_20261221 (Owner 2026-12-21): a tournament pays its prize and tickets the first time it is won.
      // The title result is still resolved; a later sweep moves nothing and pays nothing.
      const run=championshipRun,swept=nativeChampionshipPayable(run),payable=swept&&championshipPrizeOwed(run.category);
      const before=nativeTitles,beforeRank=tamerRankValue,beforeBadges=battleBadgesValue,beforeMessages=nativeMessages;
      const r=resolveNativeTitleResult({rank:tamerRankValue,category:0,matchIndex:run.category,
        won:battleBadgesValue,...nativeTitles,rounds:run.flags});
      const shownRank=tamerRank();
      battleBadgesValue=[...r.won];tamerRankValue=r.rank;
      nativeTitles=normalizeNativeTitleProgress({...nativeTitles,registered:r.registered,
        championship:r.championship,feeWaiver:r.feeWaiver});
      if(r.rankNotice!==null&&tamerRank()>shownRank)nativeMessages=enqueueNativeRaisingMessage(nativeMessages,r.rankNotice);
      if(r.championshipNotice)nativeMessages=enqueueChampionshipLetter(r.championshipNotice);
      // creditBits throws on an invalid amount and otherwise reports the wallet;
      // the descriptor prize is always a valid amount, so a throw here is a bug
      // rather than a refusal, and the title result is rolled back with it.
      let wallet=null,talentBits=0,bitsGained=0;
      if(payable){
        try{
          // The wallet ceiling cuts a prize that does not fit, as it cuts a title's; the board shows what landed.
          const startBits=requireShop().getBits();
          wallet=requireShop().creditBits(run.prize,{evidence:'ROM_VERIFIED'}).bits;
          // The trader talent 賞金: +5 % a rank on the tournament prize, as a product credit beside the original one.
          // Its own guard: the title and the original prize stand whether or not this product credit lands.
          const extra=Math.min(Math.floor(run.prize*talent('battleBitsPercent')/100),BITS_WALLET_CAP-wallet);
          if(extra>0)try{wallet=requireShop().creditBits(extra,{evidence:'OWNER_APPROVED_ADAPTATION'}).bits;talentBits=extra;}catch{talentBits=0;}
          bitsGained=wallet-startBits;
        }
        catch(error){
          nativeTitles=before;tamerRankValue=beforeRank;battleBadgesValue=beforeBadges;nativeMessages=beforeMessages;
          return Object.freeze({ok:false,reason:'PRIZE_CREDIT_FAILED',message:error.message});
        }
      }
      championshipRun=null;
      if(battleBadgesValue!==beforeBadges)applyProgression();
      // A paid tournament is a title won: 2-4 gacha tickets beside the prize (GACHA_FULL_EFFECTS_20261109 balance).
      let championTickets=0;
      if(payable){const grant=grantGachaTickets(gachaState(),2+Math.floor(gachaRandom()*3));cyberGacha=grant.state;championTickets=grant.granted;}
      savePort.markDirty();
      return Object.freeze({ok:true,payable,swept,prize:payable?run.prize:0,talentBits,bitsGained,bits:wallet,gachaTickets:championTickets,
        flags:Object.freeze([...run.flags]),rank:tamerRank(),
        championship:nativeTitles.championship});
    },

    prepareBattleRng() {
      requireSession();
      const base=gameplayRngSnapshot();
      const rng=base?restoreChannelRng(base):createClockChannelRng(rngClock());
      const preparation=Object.freeze({rng});
      battleRngPreparations.set(preparation,{base:JSON.stringify(base),rng,session});
      return preparation;
    },

    async prepareChampionshipBattle(instanceIds) {
      const run=championshipRun;
      if(!run||!nativeChampionshipContinues(run))return {ok:false,reason:'NO_CHAMPIONSHIP_ROUND'};
      const party=await this.prepareBattleParty(null,instanceIds,{sync:{capped:true}});
      if(!party.ok)return party;
      if(championshipRun!==run)return {ok:false,reason:'BATTLE_PREPARATION_STALE'};
      const rngPreparation=this.prepareBattleRng(),prepared=battleRngPreparations.get(rngPreparation);
      const opponent=selectNativeChampionshipOpponent({category:run.category,round:run.cursor,
        nextChannel:channel=>prepared.rng.next(channel)});
      prepared.championshipRun=JSON.stringify(run);prepared.individuals=party.individuals;prepared.opponent=opponent;
      return {ok:true,individuals:party.individuals,opponent,rngPreparation};
    },

    async prepareBattleParty(recordIndex,instanceIds,{sync=null}={}) {
      const {battlePartyCondition,buildOwnedBattleCreature,nativeBattleQualification,burstFormFitting}=await loadBattleParty();
      const condition=battlePartyCondition(recordIndex===null?-1:getMatchRecord(recordIndex).field0C);
      const limit=battlePartyCondition(recordIndex===null?-1:getMatchRecord(recordIndex).field0C).slots;
      if(!Array.isArray(instanceIds)||!instanceIds.length||instanceIds.length>limit||new Set(instanceIds).size!==instanceIds.length)
        return {ok:false,reason:'PARTY_SIZE',message:uiText('請選擇 1 至 {limit} 隻符合條件的拍檔。',{limit})};
      const candidates=await this.getBattlePartyCandidates(recordIndex),individuals=[];
      for(const instanceId of instanceIds){
        const entry=candidates.find(c=>c.instanceId===instanceId);
        if(!entry)return {ok:false,reason:'UNKNOWN_INDIVIDUAL',message:'選擇的拍檔已不在目前名冊。'};
        if(!entry.admission.ok)return entry.admission;
        const nativeProfile=instanceId===creature?.creatureId?partnerStatProfile(instanceId,creature.nativeProfile):raisingNativeProfile(instanceId);
        buildOwnedBattleCreature({instanceId,nativeProfile});
        // A 成熟期 admitted to a 覺醒體/究極體 match bursts into the form that admitted it.
        const fitting=nativeBattleQualification(nativeProfile,condition)?null:burstFormFitting(nativeProfile,condition,partnerBurstForms(instanceId));
        const syncInfo=sync?syncLevelOf(instanceId):null;
        const syncLevel=syncBattleLevel(instanceId,sync),moodTier=battleMoodTier(instanceId,sync);
        const syncStar=syncInfo?.star??1,syncStarPoints=syncInfo?.starPoints??0;
        // Only where Sync applies: password, link and online battles never read a carried supplement.
        const supplyIds=sync?armedSupplies(tamerSupplies,instanceId):[];
        // UNIFIED_MOVES_20261118: a learned Data Arena move joins its moves only where Sync applies (local battles).
        const arenaMoveRecord=sync?arenaMoveRecordIndex(learnedArenaMoveOf(syncLevels,instanceId)):null;
        individuals.push({instanceId,nativeProfile:boostBattleProfile(nativeProfile,syncLevel,moodTier,supplyIds,syncStar,syncStarPoints),syncLevel,syncStar,syncStarPoints,moodTier,supplyIds,
          ...(arenaMoveRecord!==null?{arenaMoveRecord}:{}),
          ...(fitting!==null?{burst:battleBurstPlanOf(instanceId,Object.freeze({form:fitting,tier:burstFormTier(fitting)}))}:{})});
      }
      return {ok:true,individuals};
    },

    async enterMatch({ attemptId = nextBattleAttemptId(battleEconomy), recordIndex, mode, battleType, playerInstanceIds=null, rngPreparation=null } = {}) {
      requireSession();
      if(tutorialBaseline)return {ok:false,reason:'INTERACTIVE_TUTORIAL_ISOLATED'};
      if (battleTransactionActive) return Object.freeze({ ok: false, reason: "TRANSACTION_ACTIVE" });
      const duplicateActive = battleEconomy.active?.attemptId === attemptId;
      if (screens.current() !== CHAMPIONSHIP_SCREENS.BATTLE_SELECT && !duplicateActive) {
        throw new Error("CHAMPIONSHIP_BATTLE_SELECT_NOT_ACTIVE");
      }
      // Recheck today's date/rank at the actual debit, not only at menu mount.
      if (!duplicateActive && !this.getAvailableBattleRecordIndices().includes(recordIndex)) {
        return Object.freeze({ ok: false, reason: "MATCH_NOT_AVAILABLE",
          message: "這場比賽不符合目前日期或資格，請重新選擇。" });
      }
      if(!duplicateActive && playerInstanceIds!==null){
        const admission=await this.prepareBattleParty(recordIndex,playerInstanceIds);
        if(!admission.ok)return admission;
        if(mode!==1||battleType!==0)return {ok:false,reason:'OWNED_PARTY_MODE_REQUIRES_TRACE'};
      }
      const preparedRng=rngPreparation===null?null:battleRngPreparations.get(rngPreparation);
      if(!duplicateActive && rngPreparation!==null && (!preparedRng||preparedRng.session!==session||preparedRng.base!==JSON.stringify(gameplayRngSnapshot())))
        return {ok:false,reason:'BATTLE_PREPARATION_STALE',message:'遊戲進度已更新，請重新選擇參賽隊伍。'};
      const terms = titleMatchTerms(recordIndex, battleBadgesValue);
      const result = applyBattleTransaction(beginBattleAttempt(battleEconomy, {
        attemptId, matchIndex: recordIndex, mode, battleType,
        entryFee: terms.entryFee, payout: terms.payout, expectedRounds: 1
      }, requireShop().getBits()),[],preparedRng?.rng,[],{begin:attemptId,kind:'TITLE'});
      if (!result.ok || result.duplicate) return result;
      countFirstStep('title'); // GOAL_CHAIN_20261211: the entry is the goal, whatever the result
      if(rngPreparation)battleRngPreparations.delete(rngPreparation);
      battlePartyIds=playerInstanceIds===null?null:[...playerInstanceIds];
      screens.enter(CHAMPIONSHIP_SCREENS.BATTLE_FIELD);
      publishScreens();
      return result;
    },

    /** The battle judges itself; nothing else may push the result screen. */
    finishMatch({ attemptId, ended, mode, battleType, matchIndex, outcomeEntries, individualResults=[], rewardPercent, bursts=[], contractStats=null, skillCards=null } = {}) {
      requireSession();
      if(tutorialBaseline)return {ok:false,reason:'INTERACTIVE_TUTORIAL_ISOLATED'};
      if (battleTransactionActive) return Object.freeze({ ok: false, reason: "TRANSACTION_ACTIVE" });
      // A result already consumed can be queried after returning or reloading,
      // but it can never reopen the match or credit the wallet again.
      if (!battleEconomy.active) {
        // Every other refusal on this method is a reason, not a throw. An
        // unparseable attempt id was the one input that escaped as an
        // exception, which a caller reading `.ok` would never see coming.
        try {
          return settleBattleAttempt(battleEconomy, { attemptId, outcomeEntries }, requireShop().getBits());
        } catch {
          return Object.freeze({ ok: false, reason: "BATTLE_ATTEMPT_NOT_ACTIVE" });
        }
      }
      if (screens.current() !== CHAMPIONSHIP_SCREENS.BATTLE_FIELD) {
        return Object.freeze({ ok: false, reason: "BATTLE_FIELD_NOT_ACTIVE" });
      }
      const active = battleEconomy.active;
      if (ended !== true || mode !== active.mode || battleType !== active.battleType || matchIndex !== active.matchIndex) {
        return Object.freeze({ ok: false, reason: "BATTLE_RESULT_CONTEXT_MISMATCH" });
      }
      let updates=[];
      if(battlePartyIds){
        if(!Array.isArray(individualResults)||individualResults.length!==battlePartyIds.length||
          individualResults.some((entry,i)=>entry.instanceId!==battlePartyIds[i]))
          return {ok:false,reason:'BATTLE_PARTY_RESULT_MISMATCH'};
        // The battle fought a Sync-boosted copy; the saved individual keeps its own vitals and curve steps.
        updates=individualResults.map(entry=>{const saved=syncProfileOf(entry.instanceId);
          return {instanceId:entry.instanceId,nativeProfile:normalizeNativeIndividualProfile(
            saved?restoreSyncNativeProfile(entry.nativeProfile,saved):entry.nativeProfile,this.resolveRaisingInstance(entry.instanceId).speciesId)};});
      }
      const result = applyBattleTransaction(settleBattleAttempt(battleEconomy, { attemptId, outcomeEntries, ...(rewardPercent===undefined?{}:{rewardPercent}) }, requireShop().getBits()),updates,null,
        Array.isArray(bursts)?bursts.filter(form=>Number.isSafeInteger(form)&&burstFormTier(form)!==null):[],
        {settle:{stats:{partnerDowns:Number(contractStats?.partnerDowns)||0,seconds:Number.isFinite(contractStats?.seconds)?contractStats.seconds:Infinity},
          partyIds:battlePartyIds??[]}},skillCards);
      if (!result.ok || result.duplicate) return result;
      for(const entry of updates)raisingActors.delete(entry.instanceId);
      battlePartyIds=null;
      settleTowerFloor(attemptId,result.receipt?.won===true);
      settleSparBout(attemptId,result.receipt?.won===true);
      // A wave of a run: the run records it and the field stays (no result screen between waves).
      if(settleWaveBout(attemptId,result.receipt?.won===true)){publishScreens();return result;}
      // A round fought under a run writes its flag here, from the same verdict
      // the economy just settled on, so nothing judges the round twice.
      if(championshipAttemptId===attemptId){
        championshipAttemptId=null;cupRoundJudged=true;
        if(championshipRun&&nativeChampionshipContinues(championshipRun)){
          championshipRun=recordNativeChampionshipRound(championshipRun,
            {verdict:result.receipt.won?BATTLE_OUTCOME_TEAM_ZERO_AHEAD:BATTLE_OUTCOME_TEAM_ONE_AHEAD}).run;
          savePort.markDirty();
        }
      }
      screens.enter(CHAMPIONSHIP_SCREENS.BATTLE_RESULT);
      publishScreens();
      return result;
    },

    /** Leaving a match or its result unwinds to Home rather than popping back
     *  into a round that has already been judged. */
    exitBattle() {
      const from = screens.current();
      if (from !== CHAMPIONSHIP_SCREENS.BATTLE_FIELD && from !== CHAMPIONSHIP_SCREENS.BATTLE_RESULT) {
        return screens.current();
      }
      if (battleTransactionActive) return screens.current();
      if (battleEconomy.active) {
        // Preserve the existing LEAVE seam without inventing a fee refund.
        // Original cancellation/refund semantics remain a separate trace gate.
        const abandoned = battleEconomy.active.attemptId;
        const result = applyBattleTransaction(abandonBattleAttempt(battleEconomy, {
          attemptId: abandoned
        }, requireShop().getBits()));
        if (!result.ok) return screens.current();
        // A sponsor contract's stake stays with the sponsor when the match is left unfinished.
        const escrow = sponsorEscrowOf(burstState());
        if (escrow?.attemptId === abandoned) {
          burstEvolution = withSponsorEscrow(burstState(), null);
          lastSponsorSettlement = Object.freeze({ attemptId: abandoned, contractId: escrow.contractId, stake: escrow.stake, met: false, payout: 0, gains: Object.freeze([]), forfeited: true });
          savePort.markDirty();
        }
      }
      battlePartyIds = null;
      // CUP_PRIZE_20261224: only a cup round goes back to the cup's page, and it does so after the last one too: the prize
      // is claimed there. Any other battle fought while a cup runs used to land there as well.
      const cupRound = cupRoundJudged || championshipAttemptId !== null;
      championshipAttemptId = null; cupRoundJudged = false;
      screens.exit();
      if (cupRound && championshipRun
        && screens.current() === CHAMPIONSHIP_SCREENS.RAISING_HOME) {
        screens.enter(CHAMPIONSHIP_SCREENS.BATTLE_SELECT);
        screens.enter(CHAMPIONSHIP_SCREENS.CHAMPIONSHIP);
      }
      publishScreens();
      return screens.current();
    },

    selectGate(gateId,expected=null) {
      if(tutorialBaseline){
        if(screens.current()==='GATE_SELECT'&&gateId===TUTORIAL_GATE.gateId&&tutorialExpeditionInput(expected,'gate')){selectedGateId=gateId;publishScreens();}
        return selectedGateId;
      }
      if (huntCommitActive) return selectedGateId;
      if (screens.current() !== CHAMPIONSHIP_SCREENS.GATE_SELECT) {
        throw new Error("CHAMPIONSHIP_GATE_SELECT_NOT_ACTIVE");
      }
      if (gateId !== null && !getChampionshipGate(gateId)) {
        throw new Error(`CHAMPIONSHIP_UNKNOWN_GATE: ${gateId}`);
      }
      selectedGateId = gateId;
      huntEntryError = null;
      publishScreens();
      return selectedGateId;
    },

    /** Commit the gate choice and move to loadout. A no-op with no selection. */
    confirmGate(expected=null) {
      if(tutorialBaseline)return confirmTutorialGate(expected);
      if (huntCommitActive) return screens.current();
      if (screens.current() !== CHAMPIONSHIP_SCREENS.GATE_SELECT) return screens.current();
      if (selectedGateId === null) return screens.current();
      if (!this.getGateAdmission(selectedGateId).canConfigure) return screens.current();
      confirmedGateId = selectedGateId;
      // The sky does not change between the choice of the map and the hunt.
      confirmedWeather = gateWeather(getChampionshipGate(confirmedGateId)?.biomeId);
      // Entering the loadout builds it over the Shop-owned inventory.
      huntLoadout = createHuntLoadout({ inventory: huntInventory });
      // HUNT_TOOL_TIERS_20261103: the strongest rope colour held is tied on first.
      const bestRope = huntLoadout.listAvailableEquipment().find(c => c.equipmentClass === "ROPE")?.items.at(-1);
      if (bestRope) huntLoadout.selectEquipment("ROPE", bestRope.itemId);
      screens.enter(CHAMPIONSHIP_SCREENS.HUNT_LOADOUT);
      publishScreens();
      return screens.current();
    },

    selectHuntEquipment(equipmentClass, itemId) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_LOADOUT) {
        throw new Error("CHAMPIONSHIP_HUNT_LOADOUT_NOT_ACTIVE");
      }
      const result = requireLoadout().selectEquipment(equipmentClass, itemId);
      publishScreens();
      return result;
    },

    fitHuntPlugin(position, itemId) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_LOADOUT) {
        throw new Error("CHAMPIONSHIP_HUNT_LOADOUT_NOT_ACTIVE");
      }
      const result = requireLoadout().fitPlugin(position, itemId);
      publishScreens();
      return result;
    },

    selectHuntMemoryCard(itemId) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_LOADOUT) {
        throw new Error("CHAMPIONSHIP_HUNT_LOADOUT_NOT_ACTIVE");
      }
      const result = requireLoadout().selectMemoryCard(itemId);
      publishScreens();
      return result;
    },

    /**
     * DEVELOPER_PROTOTYPE_ONLY.
     *
     * The VS2 companion placeholder, kept for developer inspection and never
     * surfaced by the Player Mode seam. It gates nothing and enters nothing.
     */

    /**
     * Enter the field.
     *
     * Prepare the native encounter on isolated RNG/history candidates, then
     * commit only after the existing world and runtime both construct.
     */
    async beginHunt() {
      if(tutorialBaseline)return screens.current(); // Dedicated tutorial entry adapter is not bound yet.
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_LOADOUT) return screens.current();
      if (confirmedGateId === null) return screens.current();
      requireSession();
      // Entry is gated on the loadout being internally consistent, not on
      // anything being equipped: no original rule requires a full loadout.
      if (!requireLoadout().getConfirmationState().canConfirm) return screens.current();
      if (huntCommitActive) return screens.current();
      const gate = getChampionshipGate(confirmedGateId);
      const admission = this.getGateAdmission(gate.gateId);
      if (!admission.canEnter) {
        huntEntryError = admission.reason;
        publishScreens();
        return screens.current();
      }
      huntCommitActive = true;
      try {
        // Replay is explicitly requested by research fixtures only. Normal
        // startup has no recorded actor, fixed seed or prototype encounter.
        // The scene catalog behind this is 1.5MB of run-length direction data
        // for all 29 fields, and a hunt reads one. Nothing before this screen
        // touches it, so it is fetched here; main.js warms it once a screen is
        // up, which is several taps before anyone can reach this.
        const { prepareNativeHuntEntry, appendNativeRareLureActor } = await import("../hunt/capture/nativeHuntEntryTransaction.js");
        const { appendProductHuntHerds } = await import("../hunt/capture/productHuntHerds.js");
        const { huntPoolInWeather, appendHuntWeatherPartner } = await import("../hunt/capture/productHuntWeather.js");
        const weather = huntCaptureReplay === null && !tutorialBaseline ? confirmedWeather : null;
        const expansion = huntCaptureReplay === null && typeof huntExpansionLoader === 'function' ? await huntExpansionLoader(gate) : null;
        // Cyber Gachapon cartridges armed for this hunt (OWNER_APPROVED_ADAPTATION 2026-10-29).
        const armed = takeArmedHuntChips(gachaState());
        const boosts = Object.assign({}, ...armed.chips.map(id => getGachaChip(id).effect));
        // The rare lure lifts this hunt's appearance decay; the saved decay itself is kept.
        const lurePersistent = boosts.rareLure ? { ...huntPersistentState,
          modifiers: huntPersistentState.modifiers.map(row => row.map(() => 0)) } : huntPersistentState;
        const lured = huntCaptureReplay === null ? prepareNativeHuntEntry({ biomeId:gate.biomeId, expansion,
          clock:huntSceneClock(requireSession().getRaisingHomeSnapshot()),
          rngSnapshot:gameplayRngSnapshot(), persistentState:lurePersistent, resolvePool:huntPoolInWeather(resolveProductHuntPoolSources, weather) }) : null;
        // It also calls one more partner, this field's rarest (2026-11-02), from the same product pool.
        const luredEntry = lured && boosts.rareLure ? appendNativeRareLureActor({ ...lured, persistentState:{ ...lured.persistentState,
          modifiers:structuredClone(huntPersistentState.modifiers) } }) : lured;
        // Wild awakening instinct (AWAKENING_OVERDRIVE_20261109): each wild partner rolls a hidden instinct from a product
        // roll (the native RNG is never read); a veteran elite moves faster, an ancestral one stands larger.
        // HUNT_INSTINCT_RARITY_20261110: rolled for the whole hunt at once, so the per-hunt caps and the
        // premium radars (boosts.eliteCall / boosts.ancestorCall) see every partner.
        // HUNT_HERDS_20261117 (fusion plan P3): more partners of the species already out, built after every native
        // and lured draw from the same continuing RNG, so the native actors are byte-identical with it on or off.
        // The tutorial hunt and capture replays keep the native head count.
        // HUNT_WEATHER_20261223: in its weather a map's own partner may take the place of one of the herd.
        const herdEntry = luredEntry && huntHerds && huntCaptureReplay === null && !tutorialBaseline
          ? appendHuntWeatherPartner(appendProductHuntHerds(luredEntry, { extra: talent('herdExtra') }), weather,
            weather && weather.onlySpeciesIndex !== null ? productRoll(0x65) : 1) : luredEntry;
        const instincts = herdEntry ? (huntInstinctOverride ? herdEntry.encounter.actors.map((_, i) => huntInstinctOverride(i))
          : settleWildInstincts(herdEntry.encounter.actors.map((actor, i) => {
            // Keyed by the individual's own native values, so a retried entry rolls the same instincts.
            const f = actor.individual.fields;
            return instinctNoise(0x4e, i, actor.speciesIndex, f['058'], f['060'], f['064'], f['068'], f['06c'], f['018']);
          }), { ...(boosts ?? {}), elitePercent: talent('elitePercent') })) : []; // 野性嗅覺
        const rolled = herdEntry ? { ...herdEntry, encounter: { ...herdEntry.encounter, actors: herdEntry.encounter.actors.map((actor, i) => {
          const instinct = instincts[i], rule = wildInstinct(instinct);
          return { ...actor, instinct, ...(rule.speedMultiplier ? { ai: { ...actor.ai, speedQ12: Math.round(actor.ai.speedQ12 * rule.speedMultiplier) } } : {}) };
        }) } } : null;
        // HUNT_SPAWN_CLUSTERS_20261130 (replaces HUNT_SPAWN_SPREAD_20261110): positions only, after the native generation
        // and without its RNG -- 4-6 clusters of 4-8 on open ground, none in the opening view (the player finds them).
        const entry = rolled && huntCaptureReplay === null && huntSpawnSpread ? { ...rolled, encounter: { ...rolled.encounter,
          actors: spreadHuntActors(rolled.encounter.actors, rolled.scene.environment) } } : rolled;
        huntInstincts = new Map((entry?.encounter.actors ?? []).map((actor, i) => [`${gate.gateId}:native-wild:${i}`, actor.instinct]));
        // LINE_FUSION_20261117: every wild partner carries a hidden grade S/A/B/C, revealed on the result screen. Product
        // noise keyed by the individual's own native values (salt 0x50..0x56); the native RNG is never read.
        // 高資質誘餌 (Batch B, from the 結晶工坊): a lure set from the bag adds its S/A share to 識貨 for this hunt only;
        // it leaves the bag once the field is entered. The tutorial and capture replays never take one.
        const gradeLure = huntCaptureReplay === null && !tutorialBaseline ? takeHuntLure(suppliesState()) : null;
        huntGrades = new Map((entry?.encounter.actors ?? []).map((actor, i) => {
          const f = actor.individual.fields;
          return [`${gate.gateId}:native-wild:${i}`, rollPartnerGrade((salt) => instinctNoise(salt, i, actor.speciesIndex,
            f['058'], f['060'], f['064'], f['068'], f['06c'], f['018']), { instinct: actor.instinct,
            highPercent: talent('gradeHighPercent') + (gradeLure?.gradeHighPercent ?? 0) })];
        }));
        lastHuntRareLure = entry?.rareLure ? Object.freeze({ speciesId:`species-${String(entry.rareLure.speciesIndex).padStart(3, "0")}` }) : null;
        const world = createHuntWorld(gate, entry);
        const factory = huntRuntimeFactory
          ?? (await import("../hunt/huntRuntime.js")).createHuntRuntime;
        const candidateRuntime = factory({ world, nativeEntry:entry,
          captureReplay:huntCaptureReplay, maxCardG:huntMemoryCapacityG(),
          nativeControls:entry ? {loadout:requireLoadout(),consumeItem:(id,n=1)=>{
              // 省彈 (the hunter talent, TAMER_TALENTS_T7_20261118): 10 % a rank that a shot costs no ammunition. The shot is
              // fired as usual and one round must be held; ropes, wires, traps and capture replays are never free.
              if(n===1&&huntCaptureReplay===null&&getHuntCatalogItem(id)?.equipmentClass==='SHOT'){
                const held=huntInventory?.getQuantity?.(id)??0;
                if(held>0&&talentChance(talent('ammoSavePercent'),productRoll(0x64)))return Object.freeze({ok:true,itemId:id,quantity:0,owned:held,saved:true});
              }
              // A snapped rope is spent in the save at once (HUNT_TOOL_TIERS_20261103).
              const spent=requireShop().consumeHuntItem(id,n);if(spent.ok&&getHuntCatalogItem(id)?.equipmentClass==='ROPE')savePort.markDirty();return spent;},
            ropeLedger:{wear:id=>requireShop().getRopeWear(id),setWear:(id,fraction)=>requireShop().setRopeWear(id,fraction),
              emergencyBits:id=>emergencyRopeFamily(id)?.emergencyBits??null},onChange:publishScreens,
            ...(huntCaptureReplay===null&&!tutorialBaseline?{talents:huntFieldTalents()}:{}),
            ...(armed.chips.length ? {boosts} : {})} : null,
          fieldActor:{ actorId:"championship:2026:actor:tamer", displayName:"Tamer" } });
        if (!candidateRuntime || candidateRuntime.world !== world) throw Error("HUNT_ENTRY_RUNTIME_INVALID");
        if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_LOADOUT || confirmedGateId !== gate.gateId) {
          throw Error("HUNT_ENTRY_CONTEXT_CHANGED");
        }
        if (requireShop().getBits() !== admission.walletBits) throw Error("HUNT_ENTRY_WALLET_CHANGED");
        screens.enter(CHAMPIONSHIP_SCREENS.HUNT_FIELD);
        if (entry) { gameplayRng = entry.rng; huntPersistentState = entry.persistentState; }
        if (gradeLure?.id) { tamerSupplies = gradeLure.state; savePort.markDirty(); }
        lastHuntGradeLure = Boolean(gradeLure?.id);
        huntRuntime = candidateRuntime;
        fieldSky = Object.freeze({ weather: weather?.id ?? null, sunQ12: entry?.scene.variant.dotQ12 ?? null });
        notifyMilestone({ type: "hunt_start", tutorial: false, gateId: gate.gateId });
        huntDeadlineMinute = entry ? Math.min(requireSession().getRaisingHomeSnapshot().clockMinutes + 480 + (boosts.extraSeconds ?? 0), DAY_END_MINUTES) : null;
        // Real time: the hunt's own countdown, no 22:00 cut. Owner 2026-11-10: one real minute (144 hunt minutes at
        // 400 units a minute, 16 a frame); more time only from chrono cartridges (armed, or used during the hunt).
        huntRealtime = realtime && entry ? { elapsedUnits: 0, limitMinutes: REALTIME_HUNT_BASE_MINUTES + (boosts.extraSeconds ?? 0)
          // The hunter talent 長息: +5 real seconds a rank (the base is one real minute).
          + Math.round(talent('huntSeconds') * REALTIME_HUNT_BASE_MINUTES / 60) } : null;
        if (armed.chips.length) { cyberGacha = armed.state; lastHuntGachaBoosts = Object.freeze([...armed.chips]); }
        // Hunt resume discards the prior scene's raw sub-minute remainder.
        if (entry) requireSession().advanceRaisingClock({ units: 0, divisor: 400, clearElapsed: true,
          expectedClockRevision: requireSession().getRaisingHomeSnapshot().clockRevision });
        huntEntryError = null;
        // The candidate is now complete. Publish one wallet debit while the
        // commit guard prevents callbacks from entering/saving a partial Hunt.
        if (admission.chargeBits > 0) {
          const paid = requireShop().applyBitsTransaction({ expectedBits: admission.walletBits, bits: admission.afterBits });
          if (!paid.ok) throw Error("HUNT_ENTRY_WALLET_CHANGED");
        }
        // Save observers see a fully committed screen/runtime/RNG/history set.
        if (entry || admission.chargeBits > 0 || armed.chips.length) savePort.markDirty();
      } catch (error) {
        huntEntryError = error instanceof Error ? error.message : "HUNT_ENTRY_FAILED";
        publishScreens();
        return screens.current();
      } finally { huntCommitActive = false; }
      publishScreens();
      return screens.current();
    },

    /**
     * Leave an empty expedition, or enter Result with already-inserted card
     * records. A gesture or unfinished animation is never a Home commit.
     */
    getHuntTimeState() {
      if (huntDeadlineMinute === null || screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_FIELD) return null;
      if (huntRealtime) return Object.freeze({ deadlineMinute: huntRealtime.limitMinutes,
        remainingMinutes: Math.max(0, huntRealtime.limitMinutes - Math.floor(huntRealtime.elapsedUnits / 400)),
        // Owner 2026-11-10: the real-time hunt is shown in real seconds (16 clock units a frame at 60 fps).
        remainingSeconds: Math.max(0, Math.ceil((huntRealtime.limitMinutes * 400 - huntRealtime.elapsedUnits) / 16 / 60)),
        evidence: "PRODUCT_REALTIME_HUNT_COUNTDOWN" });
      return Object.freeze({ deadlineMinute: huntDeadlineMinute,
        remainingMinutes: Math.max(0, huntDeadlineMinute - requireSession().getRaisingHomeSnapshot().clockMinutes),
        evidence: "ROM_NORMAL_HUNT_CLOCK_AND_DEADLINE" });
    },

    checkHuntDeadline() {
      if (huntRealtime) {
        if (screens.current() === CHAMPIONSHIP_SCREENS.HUNT_FIELD && huntRealtime.elapsedUnits >= huntRealtime.limitMinutes * 400) this.exitHunt();
        return;
      }
      if (screens.current() === CHAMPIONSHIP_SCREENS.HUNT_FIELD && huntDeadlineMinute !== null
        && requireSession().getRaisingHomeSnapshot().clockMinutes >= huntDeadlineMinute) this.exitHunt();
    },

    exitHunt() {
      if(tutorialBaseline)return screens.current();
      if (huntCommitActive) return screens.current();
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_FIELD) return screens.current();
      if (huntRuntime?.hasPendingCaptureAnimation()) return screens.current();
      huntCommitActive = true;
      queueRanchTraining();
      try {
        const returnContext = huntRuntime?.getNativeReturnContext?.();
        if (returnContext) {
          const cards = huntRuntime.getOnCardEntries();
          const returnRng = restoreChannelRng(gameplayRngSnapshot());
          const returned = applyNativeHuntReturn({ ...returnContext, ...huntPersistentState,
            catalog:productHuntCatalogForBiome(returnContext.biomeIndex), speciesByIndex:nativeHuntSpeciesByIndex, rng:returnRng,
            records:cards.map(({nativeProfile:{fields,narrowFields,name}}) => ({fields,narrowFields,name})) });
          // Validate every candidate before publishing any record, RNG or history.
          const candidates = returned.records.map((individual,i) => {
            nativeIndividualProfile(individual, cards[i].speciesId);
            return {wildId:cards[i].wildId,individual};
          });
          huntRuntime.applyReturnedIndividuals(candidates);
          gameplayRng = returnRng;
          huntPersistentState = {history:returned.history,modifiers:returned.modifiers};
        }
        huntRuntime?.abortEnclosureStroke();
        if (huntDeadlineMinute !== null) {
          const active = requireSession();
          active.advanceRaisingClock({ units: 0, divisor: 400, clearElapsed: true,
            expectedClockRevision: active.getRaisingHomeSnapshot().clockRevision });
        }
        huntDeadlineMinute = null; huntRealtime = null;
        // 拾荒 (TAMER_TALENTS_T4_20261118): 10 % a rank that the hunt turned up one basic supplement, with a catch or without.
        // It goes into the bag here and is saved with whatever the hunt's end saves; the tutorial and capture replays find none.
        lastHuntScavenge = null;
        if (huntCaptureReplay === null && talent('scavengePercent') > 0) {
          const found = scavengeSupply(suppliesState(), { percent: talent('scavengePercent'), chanceRoll: productRoll(0x62), pickRoll: productRoll(0x63) });
          if (found) { tamerSupplies = found.state; lastHuntScavenge = Object.freeze({ id: found.id }); savePort.markDirty(); }
        }
        const entries = huntRuntime?.getOnCardEntries() ?? [];
        if (entries.length > 0) {
          const entry = entries[0];
          huntResult = Object.freeze({ ...entry, displayName: entry.displayName ?? speciesDisplayName(entry.speciesId),
            title: "HUNT RESULT", outcomeLabel: "ON MEMORY CARD", speciesLabel: speciesDisplayName(entry.speciesId),
            outcome: "ON_CARD", originGateId: confirmedGateId, pendingHomeCommit: true, scavenged: lastHuntScavenge?.id ?? null });
          screens.enter(CHAMPIONSHIP_SCREENS.HUNT_RESULT);
          if (returnContext) savePort.markDirty();
          return screens.current();
        }
        huntRuntime = null;
        huntLoadout = null;
        huntResult = null;
        confirmedGateId = null;
        selectedGateId = null;
        screens.exit();
        if (returnContext) savePort.markDirty();
        return screens.current();
      } finally {
        huntCommitActive = false;
        publishScreens();
      }
    },

    beginEnclosureStroke(worldX, worldY) {
      if (tutorialBaseline || screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_FIELD || !huntRuntime) return false;
      return huntRuntime.beginEnclosureStroke(worldX, worldY);
    },

    extendEnclosureStroke(worldX, worldY) {
      if (tutorialBaseline || screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_FIELD || !huntRuntime) return false;
      return huntRuntime.extendEnclosureStroke(worldX, worldY);
    },

    // Geometry cannot allocate a Raising ID or change the wallet/save/roster.
    // Native replay card insertion and Home commit use separate methods below.
    endEnclosureStroke() {
      if (tutorialBaseline || screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_FIELD || !huntRuntime) return null;
      return huntRuntime.endEnclosureStroke();
    },

    abortEnclosureStroke() {
      return huntRuntime?.abortEnclosureStroke() ?? false;
    },

    /** Close Hunt Result and return to Raising Home. */
    confirmHuntResult() {
      if(tutorialBaseline)return screens.current(); // No ordinary Home commit for demo cards.
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_RESULT) return screens.current();
      if (huntCommitActive) return screens.current();
      if (huntResult?.pendingReleaseKey || huntResult?.pendingFusionKey) return screens.current();
      const entries = huntRuntime?.getOnCardEntries() ?? [];
      const releasedHomeIds = huntResult?.releasedHomeIds ?? [];
      let stagedFusions = huntResult?.fusions ?? [];
      // The day's first hunt pays the tamer 100 EXP, with a catch or without.
      const huntDay = tamerDailyExp(talentState(), journeyLocalDay(), 'HUNT');
      if (entries.length > 0 || releasedHomeIds.length > 0 || stagedFusions.length > 0) {
        let candidateRaising = raising, candidateIdentity = instanceIdentity;
        const beforeSnapshot = requireSession().getRaisingHomeSnapshot();
        const releasedResidents = releasedHomeIds.filter((id) => beforeSnapshot.residents.some((entry) => entry.residentId === id));
        const candidateSnapshot = releasedResidents.length ? stageRaisingResidentRelease(beforeSnapshot, releasedResidents) : beforeSnapshot;
        for (const id of releasedHomeIds) candidateRaising = releaseRaisingMembership(candidateRaising, id);
        const sources = { ...instanceSources(), residents: candidateSnapshot.residents,
          creature: releasedHomeIds.includes(creature.creatureId) ? null : instanceSources().creature,
          collection: candidateRaising.collection,
          assignments: candidateRaising.assignments, interactions: candidateRaising.interactions };
        // Native pool 02061BB4 has 16 slots. A confirmed release is staged in
        // this same Home transaction; failure cannot remove a saved individual.
        if (!productLand&&listRaisingInstances(sources).length + entries.length > NATIVE_RANCH_SLOTS) {
          huntResult = Object.freeze({ ...huntResult, commitError: "HOME_ROSTER_FULL" });
          publishScreens(); return screens.current();
        }
        // GACHA_FULL_EFFECTS_20261109: the ranch's capacity in G decides how many come home (release one, rank up or expand).
        const wouldUseG = ranchUsedG(listRaisingInstances(sources)) + ranchUsedG(entries);
        if (wouldUseG > ranchCapacityG()) {
          huntResult = Object.freeze({ ...huntResult, commitError: "RANCH_CAPACITY_FULL", ranchG: Object.freeze({ used: wouldUseG, max: ranchCapacityG() }) });
          publishScreens(); return screens.current();
        }
        let candidateBurst = burstState(), candidateGacha = cyberGacha, candidateSync = normalizeSyncLevels(syncState());
        const lockedWildSet = new Set(huntResult?.lockedWildIds ?? []);
        const cardIdMap = new Map();
        // TAMER_TALENTS_20261117: each catch brought Home pays 20 x its grade, each fusion 8, in this same save.
        const tamerPaid = withTamerExp(huntDay.state, entries.reduce((sum, entry) => sum + tamerCaptureExp(huntGrades.get(entry.wildId)?.grade), 0)
          + stagedFusions.length * TAMER_EXP.FUSION + huntDay.amount);
        for (const entry of entries) {
          const allocation = allocateRaisingInstanceIdentity(candidateIdentity, { ...sources, collection: candidateRaising.collection,
            assignments: candidateRaising.assignments });
          candidateIdentity = allocation.state;
          cardIdMap.set(entry.wildId, allocation.instanceId);
          // A caught elite brings its own-race awakening points and stronger stats; an ancestral one a head start on its
          // first awakening and a natural bloodline (AWAKENING_OVERDRIVE_20261109).
          const instinct = huntInstincts.get(entry.wildId) ?? 'NORMAL', rule = wildInstinct(instinct);
          let nativeProfile = entry.nativeProfile;
          // LINE_FUSION_20261117: the grade's head start, inside the individual's own bounds, before the elite gain.
          const grade = huntGrades.get(entry.wildId) ?? null;
          if (grade) {
            // PARTNER_STATS_BUDGET_20261201: on the real-time ranch the grade lifts the bounds instead (applied when read).
            if (!partnerStatRulesOn()) nativeProfile = applyGradeHeadStart(nativeProfile, grade).profile;
            candidateSync = recordPartnerGrade(candidateSync ?? createSyncLevelState(), allocation.instanceId, grade);
          }
          if (lockedWildSet.has(entry.wildId)) {
            candidateSync = setPartnerLocked(candidateSync ?? createSyncLevelState(), allocation.instanceId, true);
          }
          if (instinct === 'ELITE') {
            const condition = ownPointCondition(speciesTaxonomy(nativeProfile.fields['000']));
            const kind = condition ? TRAINING_KIND_OF_CONDITION[condition] : null;
            nativeProfile = applyProductTrainingGains(nativeProfile, [...(Number.isInteger(kind) ? [{ kind, delta: rule.awakeningPoints }] : []),
              ...[18, 19, 20, 21].map((stat) => ({ kind: stat, delta: rule.statGain }))]).profile;
          }
          if (instinct === 'ANCESTOR') {
            candidateBurst = withAwakeningSeed(candidateBurst, allocation.instanceId, rule.awakeningPercent);
            const family = WILD_INSTINCT_BLOODLINES[Math.floor(productRoll(0x4f) * WILD_INSTINCT_BLOODLINES.length)];
            candidateGacha = inscribeGachaBloodline(candidateGacha ?? gachaState(), allocation.instanceId, family);
          }
          candidateRaising = recordCapturedCardCreature(candidateRaising, { instanceId: allocation.instanceId,
            speciesId: entry.speciesId, displayName: entry.displayName, enclosedAt: now(), originGateId: confirmedGateId,
            cageId: Object.values(candidateRaising.assignments)[0] ?? cageIds[0],
            capturedVitals: { ...entry.sourceVitals, traceId: entry.traceId },
            nativeProfile });
        }
        // LINE_FUSION_20261117 P2 + HUNT_DUAL_FUSION_20261227: replay all staged fusions (both HOME bases and
        // newly allocated CARD bases) in one atomic save so carried EXP, stars and 傳承 land on the final instanceId.
        stagedFusions = stagedFusions.map((raw) => raw.baseKind === "CARD"
          ? Object.freeze({ ...raw, baseId: cardIdMap.get(raw.baseId) ?? null })
          : raw);
        let candidateCreature = creature;
        for (const press of stagedFusionPresses(stagedFusions)) {
          const [{ baseId }] = press;
          if (!baseId) continue;
          const fused = fuseSyncPartners(candidateSync, baseId, press.map(stagedFodderOf), { bonusPercent: talent('fusionExpPercent') });
          if (fused) candidateSync = fused.state;
          const own = baseId === candidateCreature?.creatureId;
          const profile = own ? candidateCreature.nativeProfile ?? null : candidateRaising.collection.find((entry) => entry.instanceId === baseId)?.nativeProfile ?? null;
          const inherited = fusionInheritOf(baseId, profile, press.map((fusion) => fusion.grade), partnerGradeOf(candidateSync, baseId));
          if (!inherited) continue;
          if (own) candidateCreature = Object.freeze({ ...candidateCreature, nativeProfile: inherited.profile });
          else candidateRaising = Object.freeze({ ...candidateRaising, collection: Object.freeze(candidateRaising.collection.map((entry) => entry.instanceId === baseId
            ? Object.freeze({ ...entry, nativeProfile: inherited.profile }) : entry)) });
        }
        if (releasedHomeIds.length) {
          candidateSync = withoutSyncRecords(candidateSync, releasedHomeIds);
          if (releasedHomeIds.some((id) => isFirstPartner(id))) {
            candidateSync = markFirstPartnerRetired(candidateSync, true);
          }
        }
        const candidateBook = retainOwnedBookSpecies(registeredSpeciesValue, candidateCreature, candidateRaising.collection);
        // OWNER_APPROVED_ADAPTATION 2026-10-28: a lure -> disable -> rope chain
        // (and a Clone Rope imprint) pays bonus bits in this same Home save,
        // including combo catches staged for direct fusion on the Hunt Result screen.
        const comboBits = entries.reduce((sum, entry) => sum + (Number.isSafeInteger(entry.combo?.bits) ? entry.combo.bits : 0), 0)
          + stagedFusions.reduce((sum, fusion) => sum + (Number.isSafeInteger(fusion.comboBits) ? fusion.comboBits : 0), 0);
        const bonusShop = comboBits > 0 && shop ? createShopRuntime({ snapshot: shop.toSave(), allowRepeatedCages: playtestPolicy?.enabled === true,
          allItemsVisible: playtestPolicy?.shopOpen === true, progression: progressionContext() }) : null;
        bonusShop?.creditBits(comboBits, { evidence: 'OWNER_APPROVED_ADAPTATION' }); // capped at the wallet limit
        // FIRST_STEPS_20261211 + ONBOARDING_FLOW_20261227: every partner brought home counts toward catch,
        // and every hunt-result fusion counts toward fuse in this same atomic save.
        let candidateFirstSteps = recordFirstStep(firstSteps, 'catch', entries.length);
        if (stagedFusions.length > 0) candidateFirstSteps = recordFirstStep(candidateFirstSteps, 'fuse', stagedFusions.length);
        huntCommitActive = true;
        let status;
        try {
          // Everything the live game holds, with this hunt's candidates in place of what they replace. (Built from
          // the shared request since FIRST_STEPS_20261211: the hand-written list had fallen behind and left the tamer
          // supplies and the world map record out of this one save.)
          status = savePort.save({ ...liveSaveRequest(revision + 1), snapshot: candidateSnapshot, creature: candidateCreature,
            cyberGacha: candidateGacha, burstEvolution: candidateBurst, syncLevels: candidateSync, tamerTalents: tamerPaid.state,
            raising: candidateRaising, registeredSpecies: candidateBook, instanceIdentity: candidateIdentity,
            shop: (bonusShop ?? shop) ? (bonusShop ?? shop).toSave() : null, firstSteps: candidateFirstSteps });
          if (status.phase === "SAVED") {
            if (bonusShop) {
              shop = createShopRuntime({ snapshot: bonusShop.toSave(), huntInventory, allowRepeatedCages: playtestPolicy?.enabled === true,
                allItemsVisible: playtestPolicy?.shopOpen === true, progression: progressionContext() });
              applyMappedHuntInventoryFromShop(shop, huntInventory); bindShopRuntime();
            }
            raising = candidateRaising; creature = candidateCreature; instanceIdentity = candidateIdentity; revision += 1;
            firstSteps = candidateFirstSteps;
            burstEvolution = candidateBurst; cyberGacha = candidateGacha; syncLevels = candidateSync; huntInstincts = new Map(); huntGrades = new Map();
            for (const waiting of raisingActors.values()) waiting.evolutionChecked = false; // R2: a capture fused into a partner may open its evolution
            tamerTalents = tamerPaid.state; lastTamerGain = tamerPaid.gain;
            registeredSpeciesValue = candidateBook;
            if (releasedHomeIds.includes(selectedCreatureId)) selectedCreatureId = null;
            if (releasedResidents.length) requireSession().commitRaisingResidentRelease(releasedResidents, beforeSnapshot.revision);
            for (const id of releasedHomeIds) {
              const actor = raisingActors.get(id);
              if (actor) {
                for (const food of raisingFoods) food.occupants?.forEach((slot, i) => { if (slot === actor.poolSlot) food.occupants[i] = null; });
                actor.foodSlot = null; actor.station = -1; actor.foodRoute = null;
              }
              delete raisingPoolSlots[id]; raisingActors.delete(id);
            }
            huntRuntime.completeHomeCaptureCommit();
            if (entries.length > 0) notifyMilestone({ type: "capture_success", tutorial: false, count: entries.length });
          }
        } finally { huntCommitActive = false; }
        if (status.phase !== "SAVED") {
          huntResult = Object.freeze({ ...huntResult, commitError: "SAVE_FAILED" });
          publishScreens(); return screens.current();
        }
      } else if (huntDay.amount > 0) {
        const paid = withTamerExp(huntDay.state, huntDay.amount);
        tamerTalents = paid.state; lastTamerGain = paid.gain; savePort.markDirty();
      }
      huntRuntime?.abortEnclosureStroke();
      huntRuntime = null;
      huntLoadout = null;
      huntResult = null;
      confirmedGateId = null;
      selectedGateId = null;
      screens.exit();
      publishScreens();
      return screens.current();
    },

    requestHuntResultRelease(key) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_RESULT || huntCommitActive || huntResult?.pendingFusionKey) return false;
      const row = this.getHuntResult()?.rows?.find((entry) => entry.key === key);
      if (!row?.canRelease) return false;
      huntResult = Object.freeze({ ...huntResult, pendingReleaseKey: key });
      publishScreens(); return true;
    },
    cancelHuntResultRelease() {
      if (!huntResult?.pendingReleaseKey || huntCommitActive) return false;
      huntResult = Object.freeze({ ...huntResult, pendingReleaseKey: null });
      publishScreens(); return true;
    },
    confirmHuntResultRelease() {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_RESULT || huntCommitActive) return false;
      const row = this.getHuntResult()?.pendingRelease;
      if (!row?.canRelease) return false;
      let releasedHomeIds = huntResult.releasedHomeIds ?? [];
      if (row.kind === "CARD") {
        if (!huntRuntime.releaseOnCardEntry(row.id)) return false;
      } else releasedHomeIds = [...releasedHomeIds, row.id];
      const selected = huntRuntime.getOnCardEntries()[0] ?? null;
      huntResult = Object.freeze({ ...huntResult, wildId: selected?.wildId ?? null,
        speciesId: selected?.speciesId ?? null, speciesLabel: selected ? speciesDisplayName(selected.speciesId) : null,
        displayName: selected ? selected.displayName ?? speciesDisplayName(selected.speciesId) : null,
        releasedHomeIds: Object.freeze(releasedHomeIds), pendingReleaseKey: null, commitError: null });
      publishScreens(); return true;
    },

    /** LINE_FUSION_20261117 P2: ask to fuse a catch or a saved partner; the result then lists the bases of its line. */
    requestHuntResultFusion(key) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_RESULT || huntCommitActive || huntResult?.pendingReleaseKey || huntResult?.pendingFusionKey) return false;
      const row = this.getHuntResult()?.rows?.find((entry) => entry.key === key);
      if (!row?.canFuse) return false;
      huntResult = Object.freeze({ ...huntResult, pendingFusionKey: key });
      publishScreens(); return true;
    },
    cancelHuntResultFusion() {
      if (!huntResult?.pendingFusionKey || huntCommitActive) return false;
      huntResult = Object.freeze({ ...huntResult, pendingFusionKey: null });
      publishScreens(); return true;
    },
    /**
     * Stage the fusion into `baseId`. Like a release it is final on this screen and written by the Home commit:
     * a catch leaves the memory card now, a saved partner leaves with the released ones, and the base's Sync
     * EXP is paid in that same save. A fused partner is not written into the native release history.
     */
    confirmHuntResultFusion(baseId, sourceKey = huntResult?.pendingFusionKey) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_RESULT || huntCommitActive) return false;
      if (!sourceKey || sourceKey !== huntResult?.pendingFusionKey) return false;
      const pending = this.getHuntResult()?.pendingFusion, base = pending?.bases.find((entry) => entry.instanceId === baseId);
      if (!pending?.row.canFuse || !base?.preview) return false;
      const row = pending.row;
      const cardEntry = row.kind === "CARD" ? (huntRuntime?.getOnCardEntries() ?? []).find((entry) => entry.wildId === row.id) : null;
      const comboBits = Number.isSafeInteger(cardEntry?.combo?.bits) ? cardEntry.combo.bits : 0;
      const grade = row.kind === "CARD" ? huntGrades.get(row.id) ?? null : partnerGradeOf(syncLevels, row.id);
      let releasedHomeIds = huntResult.releasedHomeIds ?? [];
      if (row.kind === "CARD") {
        if (!huntRuntime.releaseOnCardEntry(row.id)) return false;
      } else releasedHomeIds = [...releasedHomeIds, row.id];
      const selected = huntRuntime.getOnCardEntries()[0] ?? null;
      huntResult = Object.freeze({ ...huntResult, wildId: selected?.wildId ?? null,
        speciesId: selected?.speciesId ?? null, speciesLabel: selected ? speciesDisplayName(selected.speciesId) : null,
        displayName: selected ? selected.displayName ?? speciesDisplayName(selected.speciesId) : null,
        releasedHomeIds: Object.freeze(releasedHomeIds), pendingFusionKey: null, commitError: null,
        fusions: Object.freeze([...(huntResult.fusions ?? []), Object.freeze({ kind: row.kind, id: row.id, baseKind: "HOME", baseId,
          line: base.line, relation: base.relation ?? null, grade, displayName: row.displayName, comboBits })]) });
      publishScreens(); return true;
    },

    /** PARTNER_LOCK_20261227: lock/unlock either a Memory Card catch or a Home partner right on Hunt Result. */
    toggleHuntResultLock(key) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_RESULT || huntCommitActive) return Object.freeze({ ok: false });
      const current = this.getHuntResult();
      const row = (current?.rows ?? []).find((entry) => entry.key === key);
      if (!row) return Object.freeze({ ok: false, reason: "UNKNOWN_ROW" });
      if (row.kind === "HOME") {
        const res = this.togglePartnerLock(row.id);
        return Object.freeze({ ok: Boolean(res?.ok), key, locked: Boolean(res?.locked) });
      }
      const prev = new Set(huntResult.lockedWildIds ?? []);
      const nextLocked = !prev.has(row.id);
      if (nextLocked) prev.add(row.id); else prev.delete(row.id);
      huntResult = Object.freeze({
        ...huntResult,
        lockedWildIds: Object.freeze([...prev]),
        pendingReleaseKey: huntResult.pendingReleaseKey === key ? null : huntResult.pendingReleaseKey,
        pendingFusionKey: huntResult.pendingFusionKey === key ? null : huntResult.pendingFusionKey
      });
      publishScreens();
      return Object.freeze({ ok: true, key, locked: nextLocked });
    },

    /** HUNT_DUAL_FUSION_20261227: fodder eligibility for every Memory Card and Home row relative to `baseKey`. */
    getHuntResultWorkbenchCandidates(baseKey) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_RESULT) return null;
      const current = this.getHuntResult();
      const rows = current?.rows ?? [];
      const base = rows.find((row) => row.key === baseKey);
      if (!base) return null;
      const candidates = rows.map((row) => {
        if (row.key === base.key) return Object.freeze({ key: row.key, line: 0, refusal: "HUNT_FUSION_IS_BASE", warnings: Object.freeze([]) });
        if (row.locked) return Object.freeze({ key: row.key, line: 0, refusal: "FUSION_LOCKED", warnings: Object.freeze([]) });
        if (row.isStagedBase) return Object.freeze({ key: row.key, line: 0, refusal: "HUNT_FUSION_STAGED_BASE", warnings: Object.freeze([]) });
        if (row.kind === "HOME" && row.refusal) return Object.freeze({ key: row.key, line: 0, refusal: row.refusal, warnings: Object.freeze([]) });
        const line = fusionLineBetweenSpecies(base.speciesIndex, row.speciesIndex);
        const relation = fusionRelationBetweenSpecies(base.speciesIndex, row.speciesIndex);
        if (!(line > 0)) return Object.freeze({ key: row.key, line: 0, relation: null, refusal: "FUSION_LINE_MISMATCH", warnings: Object.freeze([]) });
        const warnings = row.kind === "HOME" ? fusionFodderWarnings(row.id) : Object.freeze([]);
        return Object.freeze({ key: row.key, line, relation, refusal: null, warnings });
      });
      return Object.freeze({ baseKey, max: FUSION_MAX_FODDER, candidates: Object.freeze(candidates) });
    },

    /** HUNT_DUAL_FUSION_20261227: preview fusing 1..5 Memory Card / Home fodders into a Memory Card or Home base. */
    previewHuntResultWorkbench(baseKey, fodderKeys) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_RESULT) return null;
      const keys = Array.isArray(fodderKeys) ? [...fodderKeys] : [];
      if (keys.length < 1 || keys.length > FUSION_MAX_FODDER || new Set(keys).size !== keys.length) return null;
      const current = this.getHuntResult();
      const rows = current?.rows ?? [];
      const base = rows.find((row) => row.key === baseKey);
      if (!base) return null;
      const table = this.getHuntResultWorkbenchCandidates(baseKey);
      const byKey = new Map((table?.candidates ?? []).map((c) => [c.key, c]));
      const specs = [];
      const warnings = [];
      for (const key of keys) {
        const row = rows.find((entry) => entry.key === key);
        const eligibility = byKey.get(key);
        if (!row || !eligibility || eligibility.refusal || !(eligibility.line > 0)) return null;
        const gradeObj = row.kind === "CARD" ? huntGrades.get(row.id) ?? null : partnerGradeOf(syncLevels, row.id);
        specs.push({ instanceId: row.kind === "HOME" ? row.id : null, grade: gradeObj, line: eligibility.line, relation: eligibility.relation ?? null, row });
        for (const w of eligibility.warnings) warnings.push(w);
      }
      const staged = stagedHuntFusionSync();
      const baseSyncId = base.kind === "CARD" ? `card:${base.id}` : base.id;
      const fused = fuseSyncPartners(staged.state, baseSyncId,
        specs.map((s) => ({ instanceId: s.instanceId, grade: s.grade, line: s.line, relation: s.relation })),
        { bonusPercent: talent('fusionExpPercent') });
      if (!fused?.summary) return null;
      const baseCard = base.kind === "CARD" ? (huntRuntime?.getOnCardEntries() ?? []).find((e) => e.wildId === base.id) : null;
      const baseProfile = base.kind === "CARD" ? baseCard?.nativeProfile ?? null : syncProfileOf(base.id);
      const baseGrade = base.kind === "CARD" ? huntGrades.get(base.id) ?? null : partnerGradeOf(syncLevels, base.id);
      const inherit = fusionInheritOf(base.id, baseProfile, specs.map((s) => s.grade), baseGrade)?.gains ?? Object.freeze([]);
      return Object.freeze({
        baseKey, fodderKeys: Object.freeze(keys),
        summary: Object.freeze({ ...fused.summary, inherit }),
        warnings: Object.freeze(warnings),
        specs
      });
    },

    /** HUNT_DUAL_FUSION_20261227: stage multi-fodder dual-source fusion (CARD <-> HOME) on Hunt Result. */
    confirmHuntResultWorkbench(baseKey, fodderKeys) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_RESULT || huntCommitActive || huntResult?.pendingReleaseKey || huntResult?.pendingFusionKey) {
        return Object.freeze({ ok: false, reason: "FUSION_NOT_AVAILABLE" });
      }
      const plan = this.previewHuntResultWorkbench(baseKey, fodderKeys);
      if (!plan) return Object.freeze({ ok: false, reason: "FUSION_INVALID_SELECTION" });
      const current = this.getHuntResult();
      const base = (current?.rows ?? []).find((row) => row.key === baseKey);
      if (!base) return Object.freeze({ ok: false, reason: "UNKNOWN_ROW" });
      let releasedHomeIds = [...(huntResult.releasedHomeIds ?? [])];
      const stagedAdditions = [], press = `${baseKey}#${(huntResult.fusions ?? []).length}`;
      for (const spec of plan.specs) {
        const row = spec.row;
        let comboBits = 0;
        if (row.kind === "CARD") {
          const cardEntry = (huntRuntime?.getOnCardEntries() ?? []).find((entry) => entry.wildId === row.id);
          comboBits = Number.isSafeInteger(cardEntry?.combo?.bits) ? cardEntry.combo.bits : 0;
          if (!huntRuntime.releaseOnCardEntry(row.id)) continue;
        } else {
          releasedHomeIds.push(row.id);
        }
        stagedAdditions.push(Object.freeze({
          kind: row.kind, id: row.id,
          baseKind: base.kind, baseId: base.id, press,
          line: spec.line, relation: spec.relation ?? null, grade: spec.grade, displayName: row.displayName, comboBits
        }));
      }
      if (!stagedAdditions.length) return Object.freeze({ ok: false, reason: "FUSION_INVALID_SELECTION" });
      const selected = huntRuntime.getOnCardEntries()[0] ?? null;
      huntResult = Object.freeze({
        ...huntResult,
        wildId: selected?.wildId ?? null,
        speciesId: selected?.speciesId ?? null,
        speciesLabel: selected ? speciesDisplayName(selected.speciesId) : null,
        displayName: selected ? selected.displayName ?? speciesDisplayName(selected.speciesId) : null,
        releasedHomeIds: Object.freeze(releasedHomeIds),
        pendingFusionKey: null,
        commitError: null,
        fusions: Object.freeze([...(huntResult.fusions ?? []), ...stagedAdditions])
      });
      publishScreens();
      return Object.freeze({ ok: true, baseKey, fusedCount: stagedAdditions.length, summary: plan.summary });
    },

    /**
     * HUNT_RESULT_UX_20261227: safely direct-fuse all eligible non-S, registered,
     * normal-instinct, unlocked catches into their best same-line home partner in one tap.
     */
    autoFuseSafeHuntCatches() {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_RESULT || huntCommitActive || huntResult?.pendingReleaseKey || huntResult?.pendingFusionKey) {
        return Object.freeze({ ok: false, fusedCount: 0, totalExp: 0 });
      }
      let fusedCount = 0, totalExp = 0;
      const stagedAdditions = [];
      const current = this.getHuntResult();
      for (const row of (current?.rows ?? [])) {
        if (row.kind !== "CARD" || !row.safeAutoFuse || row.locked || !row.quickFuseBase?.instanceId) continue;
        const cardEntry = (huntRuntime?.getOnCardEntries() ?? []).find((entry) => entry.wildId === row.id);
        if (!cardEntry) continue;
        const grade = huntGrades.get(row.id) ?? null;
        const comboBits = Number.isSafeInteger(cardEntry.combo?.bits) ? cardEntry.combo.bits : 0;
        if (!huntRuntime.releaseOnCardEntry(row.id)) continue;
        stagedAdditions.push(Object.freeze({ kind: "CARD", id: row.id, baseKind: "HOME", baseId: row.quickFuseBase.instanceId,
          line: row.quickFuseBase.line, grade, displayName: row.displayName, comboBits }));
        fusedCount += 1;
        totalExp += row.quickFuseBase.expGain ?? 0;
      }
      if (fusedCount === 0) return Object.freeze({ ok: false, fusedCount: 0, totalExp: 0 });
      const selected = huntRuntime.getOnCardEntries()[0] ?? null;
      huntResult = Object.freeze({ ...huntResult, wildId: selected?.wildId ?? null,
        speciesId: selected?.speciesId ?? null, speciesLabel: selected ? speciesDisplayName(selected.speciesId) : null,
        displayName: selected ? selected.displayName ?? speciesDisplayName(selected.speciesId) : null,
        pendingFusionKey: null, commitError: null,
        fusions: Object.freeze([...(huntResult.fusions ?? []), ...stagedAdditions]) });
      publishScreens();
      return Object.freeze({ ok: true, fusedCount, totalExp });
    },

    /**
     * Which catch on the memory card the name plate edits. Every catch is
     * brought Home with its own name; the plate used to stay on the first one,
     * so a second or third catch could not be named (Owner report, 2026-10-05).
     */
    selectHuntResultEntry(wildId) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_RESULT || !huntResult?.pendingHomeCommit || huntCommitActive) return false;
      const entry = (huntRuntime?.getOnCardEntries() ?? []).find((candidate) => candidate.wildId === wildId);
      if (!entry) return false;
      if (entry.wildId !== huntResult.wildId) {
        huntResult = Object.freeze({ ...huntResult, wildId: entry.wildId, speciesId: entry.speciesId,
          speciesLabel: speciesDisplayName(entry.speciesId),
          displayName: entry.displayName ?? speciesDisplayName(entry.speciesId) });
        publishScreens();
      }
      return true;
    },

    /**
     * Hunt Result name edit (original OVL4 plate).
     *
     * The original charset is untraced; this uses the product given-name rule.
     */
    setHuntResultName(displayName) {
      if (screens.current() !== CHAMPIONSHIP_SCREENS.HUNT_RESULT || !huntResult) {
        throw new Error("CHAMPIONSHIP_HUNT_RESULT_NOT_ACTIVE");
      }
      if (huntResult.pendingHomeCommit) {
        if (!huntResult.wildId) return null;
        const name = normalizeProductGivenName(displayName);
        huntRuntime.renameOnCardEntry(huntResult.wildId, name);
        huntResult = Object.freeze({ ...huntResult, displayName: name });
        publishScreens(); return name;
      }
      raising = renameEnclosedCreature(raising, huntResult.instanceId, displayName);
      const givenName = raising.collection.find((entry) => entry.instanceId === huntResult.instanceId)?.displayName;
      huntResult = Object.freeze({ ...huntResult, displayName: givenName });
      publishScreens();
      return huntResult.displayName;
    },

    /** Step one screen back. Clears the choice the popped screen owned. */
    leaveScreen() {
      if(tutorialBaseline)return screens.current();
      if (huntCommitActive) return screens.current();
      const from = screens.current();
      if (from === CHAMPIONSHIP_SCREENS.HUNT_FIELD) return this.exitHunt();
      if (from === CHAMPIONSHIP_SCREENS.BATTLE_FIELD || from === CHAMPIONSHIP_SCREENS.BATTLE_RESULT) {
        return this.exitBattle();
      }
      if (from === CHAMPIONSHIP_SCREENS.HUNT_RESULT) return this.confirmHuntResult();
      if (from === CHAMPIONSHIP_SCREENS.HUNT_LOADOUT) {
        huntLoadout = null;
        confirmedGateId = null;
      }
      if (from === CHAMPIONSHIP_SCREENS.GATE_SELECT) selectedGateId = null;
      if (from === CHAMPIONSHIP_SCREENS.SHOP) {
        this.advanceClock({ units: 0, clearElapsed: true });
        shop?.markNewSeen();
        lastShopReceipt = null;
      }
      if (from === CHAMPIONSHIP_SCREENS.DATABASE) selectedDatabaseSpeciesIndex = null;
      if (from === CHAMPIONSHIP_SCREENS.CAGE_EDIT) {cageEdit?.revert(...cageEditArgs());draftRoyalEditions=null;pendingRoyalEdition=null;}
      screens.back();
      publishScreens();
      return screens.current();
    },

    /** The controller dispatches through here, so interactions driven from the
     *  UI are counted the same as ones driven from a test. */
    runtimeFacade() {
      const active = requireSession();
      const app = this;
      return Object.freeze({
        getSnapshot: active.getRaisingHomeSnapshot,
        dispatch: (command) => app.dispatch(command),
        subscribe: active.subscribeRaisingHome
      });
    },

    /** Phase 01 read-only milestone subscription (hatch, hunt_start, capture_success, evolution, core_loop_complete). */
    subscribeMilestones(listener) {
      if (typeof listener !== "function") return () => {};
      milestoneListeners.add(listener);
      return () => milestoneListeners.delete(listener);
    },

    /** Read-only dry-run validation of an external JSON backup before confirmation/adoption. */
    validateExternalSaveText(text) {
      let save;
      try { save = deserializeChampionshipModernSave(text); } catch (error) { return Object.freeze({ ok: false, reason: `SAVE_TEXT_INVALID: ${error.message}` }); }
      try { restoreCandidate(save); } catch (error) { return Object.freeze({ ok: false, reason: `SAVE_NOT_LOADABLE: ${error.message}` }); }
      return Object.freeze({
        ok: true,
        revision: save.progression?.revision ?? 0,
        updatedAt: save.updatedAt ?? null,
        partnerName: save.creature?.displayName ?? null
      });
    },

    /** Cloud / transfer-code restore (Owner 2026-10-28): the imported text must pass the same complete candidate
     * validation Continue uses (not only the envelope deserializer) before it may replace the stored save. */
    adoptExternalSaveText(text) {
      let save;
      try { save = deserializeChampionshipModernSave(text); } catch (error) { return Object.freeze({ ok: false, reason: `SAVE_TEXT_INVALID: ${error.message}` }); }
      try { restoreCandidate(save); } catch (error) { return Object.freeze({ ok: false, reason: `SAVE_NOT_LOADABLE: ${error.message}` }); }
      return savePort.adoptExternalText(text);
    },
    /** The same write from the title, where no save is open: holds the one-tab lock only while writing. */
    async adoptExternalSaveAtTitle(text) {
      if (session) return this.adoptExternalSaveText(text);
      if (!await savePort.acquireSession()) return Object.freeze({ ok: false, reason: 'OTHER_TAB' });
      try {
        try { savePort.read({ adopt: true }); } catch { /* an unreadable local save is being replaced */ }
        return this.adoptExternalSaveText(text);
      } finally { await savePort.releaseSession(); }
    },

    /** Owner 2026-10-29: this save's paid first-bind gift, or null. */
    getOnlineBindReward() { return onlineBindReward; },
    /** The open save's own fixed id (it may not be stored yet; see ensureSaveReference). */
    getSaveReference() { return session ? saveId : null; },
    /**
     * The open save's fixed id, written to storage first if the stored save does not carry it yet,
     * so a claim never names an id that a reload could replace. The online layer hashes it before it
     * leaves the device (claim idempotency). Null when no session, a battle, a hunt or the tutorial
     * owns the save right now, or when the write fails.
     */
    ensureSaveReference() {
      if (!session) return null;
      if (saveIdStored) return saveId;
      if (tutorialBaseline || battleTransactionActive || huntCommitActive || huntRuntime || battleEconomy.active) return null;
      storeNativeRaisingPositions(); storeNativeRaisingHome();
      const status = savePort.save(liveSaveRequest(revision + 1));
      if (status.phase !== "SAVED") { savePort.discardPendingWrite(); return null; }
      revision++; saveIdStored = true;
      return saveId;
    },
    /**
     * Pays the first-bind gift once the cloud ledger accepted the claim: the Bits
     * and the save's paid marker are one durable write; a failed save changes neither.
     */
    claimOnlineBindReward({ provider, rewardBits } = {}) {
      if (!session || tutorialBaseline || battleTransactionActive || huntCommitActive || battleEconomy.active) return Object.freeze({ ok: false, reason: "BIND_REWARD_UNAVAILABLE" });
      const wallet = requireShop();
      const plan = planOnlineBindReward({ bits: wallet.getBits(), cap: wallet.getFrame().bitsCap, current: onlineBindReward, provider, rewardBits, claimedAt: new Date(now()).toISOString() });
      if (!plan.ok) return plan;
      storeNativeRaisingPositions(); storeNativeRaisingHome();
      const candidate = createShopRuntime({ snapshot: wallet.toSave(), allowRepeatedCages: playtestPolicy?.enabled === true,
        allItemsVisible: playtestPolicy?.shopOpen === true, progression: progressionContext() });
      if (plan.credited > 0) candidate.creditBits(plan.credited, { evidence: "OWNER_APPROVED_ADAPTATION" });
      const status = savePort.save({ ...liveSaveRequest(revision + 1), onlineBindReward: plan.record, shop: candidate.toSave() });
      if (status.phase !== "SAVED") { savePort.discardPendingWrite(); return Object.freeze({ ok: false, reason: "SAVE_FAILED" }); }
      onlineBindReward = plan.record;
      shop = createShopRuntime({ snapshot: candidate.toSave(), huntInventory, allowRepeatedCages: playtestPolicy?.enabled === true,
        allItemsVisible: playtestPolicy?.shopOpen === true, progression: progressionContext() });
      applyMappedHuntInventoryFromShop(shop, huntInventory); bindShopRuntime(); revision++;
      publishScreens();
      return Object.freeze({ ok: true, credited: plan.credited, bits: shop.getBits(), record: plan.record });
    },

    persistenceFacade() {
      const app = this;
      return Object.freeze({
        getStatus: () => savePort.getStatus(),
        subscribe: (listener) => savePort.subscribe(listener),
        save: () => app.save(),
        retry: () => {
          if (huntResult?.pendingHomeCommit) {
            app.confirmHuntResult();
            return savePort.getStatus();
          }
          return app.save();
        },
        exportRecovery: () => {
          const recovery = savePort.exportRecovery();
          // Use the same complete validation as Continue, without adopting,
          // writing, migrating stored bytes, or replacing the active session.
          const save = deserializeChampionshipModernSave(recovery.text);
          restoreCandidate(save);
          return Object.freeze({ ...recovery, backupSource: recovery.pendingText ? 'pending' : 'stored' });
        }
      });
    },

    async dispose() {
      if(tutorialTransitionActive||tutorialCommitActive)return false;
      if (huntCommitActive) return false;
      cancelRaisingHand();
      arenaBattleCountedAttempts.clear();
      battlePartyIds = null;
      resetExpedition();
      if (!session) {await savePort.releaseSession();return;}
      const closing = session;
      session = null;
      await closing.dispose();
      tutorialBaseline=null;tutorialExitRequest=null;tutorialPendingOpening=null;tutorialOfferEligible=false;
      await savePort.releaseSession();
    }
  });
}

