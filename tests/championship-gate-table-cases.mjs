import assert from "node:assert/strict";
import test from "node:test";

import gateTable from "../src/data/championship/catalogs/gate-table.r1.json" with { type: "json" };
import { listChampionshipGates, GATE_PRODUCT_FEES } from "../src/championship/gate/gateCatalog.js";
import { evaluateGateFee, gateAdmission } from "../src/championship/gate/gateAdmission.js";

/** The fee column as the cartridge stores it, record 0..16. */
const ROM_FEES = [0, 300, 50, 230, 0, 500, 450, 830, 1000, 110, 1200, 600, 1350, 300, 2800, 4000, 0];

test("the fee column is the ROM's, to the value", () => {
  assert.equal(gateTable.recordCount, 17);
  assert.deepEqual(gateTable.records.map((record) => record.entranceFeeBits), ROM_FEES);
  // An earlier brief circulated 0,364,50,230,0,308,66,574,744,110,816,216,1350,
  // 108,2608,4320,0. Those were hand-converted low halves and are wrong; this
  // assertion exists so that list can never come back.
  assert.notDeepEqual(gateTable.records.map((r) => r.entranceFeeBits), ROM_FEES.map((v, i) => (i === 1 ? 364 : v)));
});

test("the index-to-biome mapping is read from the table, not inferred", () => {
  assert.match(gateTable.mappingEvidence, /C string/);
  const playable = gateTable.records.filter((r) => r.recordIndex !== gateTable.tutorialRecordIndex);
  assert.equal(playable.length, 16);
  assert.equal(new Set(playable.map((r) => r.biomeNodeName)).size, 16, "each biome exactly once");
  // Record 16 is the tutorial and reuses the Grass field at no cost.
  const tutorial = gateTable.records[gateTable.tutorialRecordIndex];
  assert.equal(tutorial.biomeNodeName, "Grass");
  assert.equal(tutorial.entranceFeeBits, 0);
});

test("record 0 is the free starting gate the footage also shows at zero", () => {
  const first = gateTable.records[0];
  assert.equal(first.biomeNodeName, "Grass");
  assert.equal(first.entranceFeeBits, 0);
});

test("the fee is a rule, and the catalog records where that was proven", () => {
  assert.equal(gateTable.entranceFee.evidence, "ROM_VERIFIED");
  assert.equal(gateTable.entranceFee.compareSite, "OVL12:0x0210F84C");
  assert.equal(gateTable.entranceFee.deductSite, "OVL12:0x0210F874");
  assert.equal(gateTable.entranceFee.walletOffset, "player+0x4C8");
  // The waiver flag's effect is recorded; what SETS it is not modelled.
  assert.equal(gateTable.entranceFee.waiverFlagOffset, "player+0xEB8");
  assert.match(gateTable.entranceFee.waiverNote, /not traced/);
});

test("every product gate keeps the fee and name its ROM record holds, four beside a product price", () => {
  const byBiome = new Map(
    gateTable.records
      .filter((r) => r.recordIndex !== gateTable.tutorialRecordIndex)
      .map((r) => [r.biomeNodeName, r])
  );
  const gates = listChampionshipGates();
  assert.equal(gates.length, 16);
  for (const gate of gates) {
    const record = byBiome.get(gate.biomeId);
    assert.ok(record, `no ROM record for ${gate.biomeId}`);
    // HUNT_GATE_FEES_20261221: four gates charge a product price (test below); the ROM fee stays on the gate.
    assert.equal(gate.romEntranceFeeBits, record.entranceFeeBits);
    assert.equal(gate.entranceFeeBits, GATE_PRODUCT_FEES[gate.biomeId] ?? record.entranceFeeBits);
    // displayName is the product's Chinese copy; the cartridge's own string is
    // kept beside it as originalName so the transcription is never lost.
    assert.equal(gate.originalName, record.displayName);
    assert.equal(gate.originalNameEvidence, "ROM_VERIFIED");
    assert.ok(gate.displayName && gate.displayName.length > 0);
    assert.equal(gate.romRecordIndex, record.recordIndex);
  }
});

test("the signed neighbour is transcribed but not called money", () => {
  for (const record of gateTable.records) {
    assert.ok(Number.isSafeInteger(record.field1A));
    // It keeps its byte-offset name precisely because it can go negative.
    assert.ok(!("entranceFeeAlt" in record));
  }
  assert.ok(gateTable.records.some((record) => record.field1A > 0));
});

test("four dear gates charge a product price; the table keeps the ROM fee (HUNT_GATE_FEES_20261221)", () => {
  assert.deepEqual({ ...GATE_PRODUCT_FEES }, { Mine: 500, Volcano: 900, Oasis: 1000, Ruins: 1200 });
  const byBiome = new Map(listChampionshipGates().map((gate) => [gate.biomeId, gate]));
  const fees = Object.fromEntries([...byBiome].map(([biome, gate]) => [biome, [gate.entranceFeeBits, gate.romEntranceFeeBits]]));
  assert.deepEqual(fees, {
    Canyon: [450, 450], Crag: [600, 600], Damp: [0, 0], Desert: [300, 300], Factory: [1000, 1000], Forest: [50, 50],
    Grass: [0, 0], Ice: [1200, 1200], Jungle: [230, 230], Mine: [500, 830], Oasis: [1000, 2800], Ruins: [1200, 4000],
    Savanna: [300, 300], Seaside: [500, 500], Sewer: [110, 110], Volcano: [900, 1350]
  });
  // What the player pays is the product price: 1,200 Bits enter the Ruins, 1,199 do not.
  const ruins = byBiome.get("Ruins");
  assert.deepEqual([gateAdmission(ruins, 1200).chargeBits, gateAdmission(ruins, 1200).afterBits], [1200, 0]);
  assert.equal(evaluateGateFee(ruins.entranceFeeBits, 1199).canEnter, false);
});
