export const ORDERS_PAUSED_KEY = "orders_paused";
export const ORDERS_REOPEN_KEY = "orders_reopen_on";
export const ORDERS_PAUSED_CODE = "orders_paused";

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

export type OrderingPause = {
  paused: boolean;
  reopenOn: string | null;
};

// Loose on purpose: the service client, the anon client, and test doubles all work.
export type SettingsReader = { from: (table: string) => any } | null;

export const ORDERS_OPEN: OrderingPause = { paused: false, reopenOn: null };

export function parseOrderingPause(rows: { key: string; value: string }[] | null | undefined): OrderingPause {
  const map = Object.fromEntries((rows ?? []).map((row) => [row.key, String(row.value ?? "").trim()]));
  const flag = (map[ORDERS_PAUSED_KEY] || "").toLowerCase();
  const paused = flag === "true" || flag === "1" || flag === "on" || flag === "yes";
  const reopenOn = map[ORDERS_REOPEN_KEY] || null;
  return { paused, reopenOn };
}

export function parseOrderingPausePayload(payload: { paused?: unknown; reopenOn?: unknown } | null | undefined): OrderingPause {
  if (!payload || typeof payload !== "object") return ORDERS_OPEN;
  const reopenOn = typeof payload.reopenOn === "string" && payload.reopenOn.trim() ? payload.reopenOn.trim() : null;
  return { paused: payload.paused === true, reopenOn };
}

/** Calendar date only, so 2026-12-20 stays 20 de diciembre in every timezone. */
export function formatReopenDay(reopenOn: string | null | undefined): string | null {
  if (!reopenOn) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(reopenOn.trim());
  if (!match) return null;
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${day} de ${MONTHS[month - 1]}`;
}

export function siteBannerText(pause: OrderingPause): string | null {
  if (!pause.paused) return null;
  const day = formatReopenDay(pause.reopenOn);
  return day ? `Estamos de vacaciones. Volvemos a recibir pedidos el ${day}.` : "Estamos de vacaciones. No estamos recibiendo pedidos en este momento.";
}

export function cartHoldText(pause: OrderingPause): string | null {
  if (!pause.paused) return null;
  const day = formatReopenDay(pause.reopenOn);
  return day ? `Tu carrito queda guardado. Podrás hacer tu pedido desde el ${day}.` : "Tu carrito queda guardado. Podrás hacer tu pedido cuando volvamos.";
}

export function ordersPausedError(pause: OrderingPause): string {
  return siteBannerText(pause) || "Estamos de vacaciones y no estamos recibiendo pedidos.";
}

export function pausedHttp(pause: OrderingPause): { status: number; body: { error: string; code: string } } {
  return { status: 503, body: { error: ordersPausedError(pause), code: ORDERS_PAUSED_CODE } };
}

export async function loadOrderingPause(supabase: SettingsReader): Promise<OrderingPause> {
  if (!supabase) return ORDERS_OPEN;
  try {
    const { data, error } = await supabase.from("app_settings").select("key, value").in("key", [ORDERS_PAUSED_KEY, ORDERS_REOPEN_KEY]);
    if (error) return ORDERS_OPEN;
    return parseOrderingPause(data);
  } catch {
    return ORDERS_OPEN;
  }
}

export async function rejectIfOrdersPaused(
  res: { status: (code: number) => { json: (body: unknown) => unknown } },
  supabase: SettingsReader,
  load: typeof loadOrderingPause = loadOrderingPause,
): Promise<boolean> {
  const pause = await load(supabase);
  if (!pause.paused) return false;
  const refused = pausedHttp(pause);
  res.status(refused.status).json(refused.body);
  return true;
}

export function settingsRows(pause: OrderingPause): { key: string; value: string }[] {
  return [
    { key: ORDERS_PAUSED_KEY, value: pause.paused ? "true" : "false" },
    { key: ORDERS_REOPEN_KEY, value: pause.reopenOn || "" },
  ];
}

let cachedPause: OrderingPause | null = null;
let inflightPause: Promise<OrderingPause> | null = null;

async function readOrderingPause(): Promise<OrderingPause> {
  try {
    const { getSupabase } = await import("./supabase");
    const { data, error } = await getSupabase().from("app_settings").select("key, value").in("key", [ORDERS_PAUSED_KEY, ORDERS_REOPEN_KEY]);
    if (!error && data) return parseOrderingPause(data);
  } catch {
    // Local demo or missing anon key: try the public API next.
  }
  try {
    if (typeof fetch !== "function") return ORDERS_OPEN;
    const response = await fetch("/api/shop?op=ordering");
    if (!response.ok) return ORDERS_OPEN;
    return parseOrderingPausePayload(await response.json());
  } catch {
    return ORDERS_OPEN;
  }
}

export async function fetchOrderingPause(force = false): Promise<OrderingPause> {
  if (!force && cachedPause) return cachedPause;
  if (!force && inflightPause) return inflightPause;
  inflightPause = readOrderingPause().then((value) => {
    cachedPause = value;
    return value;
  }).finally(() => {
    inflightPause = null;
  });
  return inflightPause;
}

export function rememberOrderingPause(pause: OrderingPause) {
  cachedPause = pause;
}
