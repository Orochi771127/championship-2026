import assert from "node:assert/strict";
import { chooseAccountSave, unsentPlayMs, UNSENT_PLAY_ASK_MS } from "../src/championship/online/accountSaveFollow.js";

const at = minutes => new Date(Date.UTC(2026, 11, 16, 12, minutes)).toISOString();
const baseline = { serverRevision: 4, sentSha256: "sent", at: at(0), supersededAt: null };
const cloud = { serverRevision: 5, contentSha256: "other" };

assert.equal(chooseAccountSave({}), "NONE");
assert.equal(chooseAccountSave({ local: { sha256: "a" } }), "UPLOAD", "an account without a copy takes this device's game");
assert.equal(chooseAccountSave({ cloud }), "CLOUD", "a new device takes the account's game");
assert.equal(chooseAccountSave({ local: { sha256: "other" }, cloud }), "SAME");
assert.equal(chooseAccountSave({ local: { sha256: "a" }, cloud }), "OTHER_GAME", "a game this account never saw is asked about");
assert.equal(chooseAccountSave({ local: { sha256: "a", updatedAt: at(50) }, baseline, cloud: { serverRevision: 4, contentSha256: "sent" } }), "UPLOAD", "only this device moved on");
assert.equal(chooseAccountSave({ local: { sha256: "a", updatedAt: at(3) }, baseline, cloud }), "CLOUD", "another device went on");
assert.equal(chooseAccountSave({ local: { sha256: "a", updatedAt: at(11) }, baseline, cloud }), "ASK", "a long unsent stretch is never dropped silently");
assert.equal(chooseAccountSave({ local: { sha256: "a", updatedAt: at(50) }, baseline: { ...baseline, supersededAt: at(2) }, cloud }), "CLOUD", "an old page idling after the switch is not progress");
assert.equal(chooseAccountSave({ local: { sha256: "a", updatedAt: at(50) }, baseline: { serverRevision: 0, sentSha256: "a0", at: null }, cloud }), "OTHER_GAME", "a save sent but never confirmed is asked about, never replaced");
assert.equal(chooseAccountSave({ local: { sha256: "a" }, baseline: { serverRevision: 0, sentSha256: "other", at: null }, cloud }), "UPLOAD", "the upload did arrive: this device is ahead");
assert.equal(unsentPlayMs({ localUpdatedAt: at(10), baselineAt: at(0) }), UNSENT_PLAY_ASK_MS);
assert.equal(unsentPlayMs({ localUpdatedAt: "bad", baselineAt: at(0) }), 0);
console.log("PASS one account, one progress: which save a device goes on with");
