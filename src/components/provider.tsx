import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { fetchOrderingPause, ORDERS_OPEN, type OrderingPause } from "../lib/ordering-pause";
import { getRepo, type Repository } from "../lib/repo";
import { useCart } from "../lib/store";
import { colors, font } from "./theme";

const Ctx = createContext({ revision: 0, refresh: () => {}, pause: ORDERS_OPEN as OrderingPause });

export function useApp() {
  return useContext(Ctx);
}

export function useRepo<T>(loader: (repo: Repository) => Promise<T>, deps: unknown[] = []) {
  const { revision } = useApp();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    loader(getRepo())
      .then((value) => {
        if (live) setData(value);
      })
      .catch((err: Error) => {
        if (live) setError(err.message);
      });
    return () => {
      live = false;
    };
    // The loader identity is owned by the caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision, ...deps]);
  return { data, error };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [pause, setPause] = useState<OrderingPause>(ORDERS_OPEN);
  const hydrate = useCart((state) => state.hydrate);
  useEffect(() => {
    const pauseReady = Promise.race([
      fetchOrderingPause(),
      new Promise<OrderingPause>((resolve) => setTimeout(() => resolve(ORDERS_OPEN), 4000)),
    ]);
    Promise.all([getRepo().init(), pauseReady])
      .then(([, next]) => {
        hydrate();
        setPause(next);
        setReady(true);
      })
      .catch((err: Error) => setError(err.message));
  }, [hydrate]);
  useEffect(() => {
    if (!ready) return;
    void fetchOrderingPause(true).then(setPause);
  }, [ready, revision]);
  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Text style={{ fontFamily: font.display, fontSize: 28, color: colors.ink, textAlign: "center" }}>No pudimos abrir Mi Fotito</Text>
        <Text style={{ fontFamily: font.body, color: colors.muted, marginTop: 8, textAlign: "center" }}>{error}</Text>
      </View>
    );
  }
  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontFamily: font.display, fontSize: 28, color: colors.ink }}>Mi Fotito</Text>
        <Text style={{ fontFamily: font.body, color: colors.muted, marginTop: 6 }}>Preparando tus marcos…</Text>
      </View>
    );
  }
  return <Ctx.Provider value={{ revision, refresh: () => setRevision((value) => value + 1), pause }}>{children}</Ctx.Provider>;
}
