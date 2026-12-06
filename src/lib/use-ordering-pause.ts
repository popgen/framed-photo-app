import { useEffect, useState } from "react";
import { fetchOrderingPause, ORDERS_OPEN, type OrderingPause } from "./ordering-pause";

export function useOrderingPause(): OrderingPause {
  const [pause, setPause] = useState<OrderingPause>(ORDERS_OPEN);
  useEffect(() => {
    let live = true;
    void fetchOrderingPause().then((value) => {
      if (live) setPause(value);
    });
    return () => {
      live = false;
    };
  }, []);
  return pause;
}
