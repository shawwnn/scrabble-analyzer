export const TWO_PLAYER_PASS_THRESHOLD = 4;

export function nextPassStreak(currentPassStreak: number): number {
  return (
    Math.max(0, Number.isFinite(currentPassStreak) ? currentPassStreak : 0) + 1
  );
}

/**
 * The persisted game bag is an unseen inventory and can include hidden
 * opponent tiles. Once the user confirms the physical bag is empty, none of
 * those unseen tiles may be offered as a draw.
 */
export function drawableBagCount(
  unseenInventoryCount: number,
  bagEmptyConfirmed: boolean,
  physicalBagCount?: number,
): number {
  return bagEmptyConfirmed ? 0 : Math.max(0, physicalBagCount ?? unseenInventoryCount);
}

export function passWouldEndGame(
  currentPassStreak: number,
  bagCount = 0,
): boolean {
  return (
    bagCount === 0 &&
    nextPassStreak(currentPassStreak) >= TWO_PLAYER_PASS_THRESHOLD
  );
}

export function playEndsWithEmptyRack(
  bagCount: number,
  rackCount: number | null,
  observedRackEmpty = false,
): boolean {
  return (
    bagCount === 0 &&
    (rackCount === 0 || (rackCount === null && observedRackEmpty))
  );
}
