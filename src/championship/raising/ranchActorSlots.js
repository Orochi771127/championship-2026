// The product admits residents by total G, not by the native actor count.
// Keep native random channels intact. Each overflow resident uses its own
// product-reserved stream in the existing persisted channel table (0xa8-0xaf).
export const NATIVE_RANCH_SLOTS = 16;
export const validRanchActorSlot = slot => Number.isSafeInteger(slot) && slot >= 0;
export function ranchActorChannel(base, slot) {
  return slot < NATIVE_RANCH_SLOTS ? base + slot : 0xa8 + (slot - NATIVE_RANCH_SLOTS) % 8;
}
