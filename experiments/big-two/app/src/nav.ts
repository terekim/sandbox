import { router } from "expo-router";
import { quickRoom, toast } from "./game";

// Back to the home screen from anywhere: a room, a table, or a sheet on top of a table.
export function goHome() {
  if (router.canDismiss()) router.dismissAll();
  else router.replace("/");
}

// Finish with this public table and sit at the next one that's filling up.
export async function nextGame() {
  try {
    const code = await quickRoom();
    if (router.canGoBack()) router.back(); // close the sheet
    router.replace(`/room/${code}`);
  } catch {
    toast("Couldn't reach the lobby");
    goHome();
  }
}

// Seats around the table, seen from your chair: 1 left, 2 across, 3 right.
// Three players sit left and right of you; two face each other.
const SLOTS: Record<number, number[]> = { 4: [0, 1, 2, 3], 3: [0, 1, 3], 2: [0, 2] };
export const slotOf = (seat: number, you: number, size: number) => SLOTS[size][(seat - you + size) % size];
