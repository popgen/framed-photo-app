import { useApp } from "../components/provider";
import type { OrderingPause } from "./ordering-pause";

/** Reads the pause loaded at app boot, so the banner is on the first painted page. */
export function useOrderingPause(): OrderingPause {
  return useApp().pause;
}
