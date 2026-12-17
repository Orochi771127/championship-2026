// The Data Arena's record store, split between the save and the device (contracts/productArenaRecord.js).
//
// The player's part (rank, wins, moves, team) is read from and written to the game save, so it follows the account
// and goes into every backup. The device's part (shake, quality, touch layout) stays under the arena's device key.
// Same shape as createChampionshipDataArenaPort, so modes/dataArena/dataArenaSave.js needs to know nothing of it.

const parse = text => { try { const value = JSON.parse(text ?? "null"); return value && typeof value === "object" ? value : null; } catch { return null; } };
const deviceOnly = record => ({ schemaVersion: 1, kind: "DATA_ARENA_RECORDS", settings: record?.settings ?? {} });

export function createArenaRecordPort({ device, getRecord, setRecord, onSaved = () => {} } = {}) {
  return Object.freeze({
    storageKey: device?.storageKey ?? null,
    read() {
      const stored = device?.read() ?? { text: null, error: null }, own = getRecord();
      // A save from before this split has no record yet: the one this device kept is the player's, and moves in with the next write.
      if (!own) return stored;
      return Object.freeze({ text: JSON.stringify({ ...own, settings: parse(stored.text)?.settings ?? {} }), error: null });
    },
    write(text) {
      const record = parse(text);
      if (!record) return Object.freeze({ ok: false, error: "ARENA_RECORD_TEXT" });
      if (setRecord(record) !== true) return device?.write(text) ?? Object.freeze({ ok: false, error: "STORAGE_UNAVAILABLE" });
      device?.write(JSON.stringify(deviceOnly(record))); // a blocked device key costs only the screen settings
      onSaved();
      return Object.freeze({ ok: true, error: null });
    }
  });
}

/** Another game starts on this device (a new one, or the account's own): the arena progress an older build left here is not its. */
export function dropDeviceArenaProgress(device) {
  const record = parse(device?.read().text);
  if (record) device.write(JSON.stringify(deviceOnly(record)));
}
