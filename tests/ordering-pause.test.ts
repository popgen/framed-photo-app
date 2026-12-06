import { describe, expect, it, vi } from "vitest";
import {
  cartHoldText,
  formatReopenDay,
  loadOrderingPause,
  ORDERS_OPEN,
  ORDERS_PAUSED_CODE,
  parseOrderingPause,
  parseOrderingPausePayload,
  pausedHttp,
  rejectIfOrdersPaused,
  settingsRows,
  siteBannerText,
} from "../src/lib/ordering-pause";
import { reduceWa } from "../src/lib/whatsapp/flow.mjs";
import frames from "../data/frames.json";

const closed = { paused: true, reopenOn: "2026-12-20" };
const closedNoDate = { paused: true, reopenOn: null };

describe("ordering pause copy", () => {
  it("formats a calendar date without shifting the day", () => {
    expect(formatReopenDay("2026-12-20")).toBe("20 de diciembre");
    expect(formatReopenDay("2026-12-20T00:00:00.000Z")).toBe("20 de diciembre");
    expect(formatReopenDay(null)).toBeNull();
  });

  it("keeps the date out of the copy when none is set", () => {
    expect(siteBannerText(ORDERS_OPEN)).toBeNull();
    expect(cartHoldText(ORDERS_OPEN)).toBeNull();
    expect(siteBannerText(closed)).toBe("Estamos de vacaciones. Volvemos a recibir pedidos el 20 de diciembre.");
    expect(cartHoldText(closed)).toBe("Tu carrito queda guardado. Podrás hacer tu pedido desde el 20 de diciembre.");
    expect(siteBannerText(closedNoDate)).toBe("Estamos de vacaciones. No estamos recibiendo pedidos en este momento.");
    expect(cartHoldText(closedNoDate)).toBe("Tu carrito queda guardado. Podrás hacer tu pedido cuando volvamos.");
    expect(siteBannerText(closedNoDate)).not.toMatch(/\d/);
    expect(cartHoldText(closedNoDate)).not.toMatch(/\d/);
  });

  it("reads app_settings rows", () => {
    expect(parseOrderingPause([{ key: "orders_paused", value: "true" }, { key: "orders_reopen_on", value: "2026-12-20" }])).toEqual(closed);
    expect(parseOrderingPause([{ key: "orders_paused", value: "false" }, { key: "orders_reopen_on", value: "2026-12-20" }])).toEqual({ paused: false, reopenOn: "2026-12-20" });
    expect(parseOrderingPausePayload({ paused: true, reopenOn: "2026-12-20" })).toEqual(closed);
    expect(settingsRows(closed)).toEqual([
      { key: "orders_paused", value: "true" },
      { key: "orders_reopen_on", value: "2026-12-20" },
    ]);
  });
});

describe("ordering pause server guard", () => {
  it("refuses when the switch is on and stays open when it is off or unreadable", async () => {
    const closedReader = {
      from: () => ({
        select: () => ({
          in: async () => ({ data: settingsRows(closed) }),
        }),
      }),
    };
    const openReader = {
      from: () => ({
        select: () => ({
          in: async () => ({ data: settingsRows(ORDERS_OPEN) }),
        }),
      }),
    };
    expect(await loadOrderingPause(null)).toEqual(ORDERS_OPEN);
    expect(await loadOrderingPause(closedReader)).toEqual(closed);
    expect(await loadOrderingPause(openReader)).toEqual(ORDERS_OPEN);
    expect(await loadOrderingPause({
      from: () => ({
        select: () => ({
          in: async () => {
            throw new Error("db down");
          },
        }),
      }),
    })).toEqual(ORDERS_OPEN);

    const sent: { status?: number; body?: unknown } = {};
    const res = {
      status(code: number) {
        sent.status = code;
        return res;
      },
      json(body: unknown) {
        sent.body = body;
        return res;
      },
    };
    expect(await rejectIfOrdersPaused(res, closedReader)).toBe(true);
    expect(sent.status).toBe(503);
    expect(sent.body).toEqual(pausedHttp(closed).body);
    expect((sent.body as { code: string }).code).toBe(ORDERS_PAUSED_CODE);

    sent.status = undefined;
    sent.body = undefined;
    expect(await rejectIfOrdersPaused(res, openReader)).toBe(false);
    expect(sent.status).toBeUndefined();
  });

  it("blocks payment creation while paused and still allows it when open", async () => {
    const { createPayment } = await import("../api/payments/create.mjs");
    const loadOrder = vi.fn(async () => ({
      id: "ord_1",
      totalCents: 1200,
      email: "ana@ejemplo.com",
      customerName: "Ana",
      phone: "987654321",
      publicToken: "tok",
      number: "MF-26-1033",
    }));
    const env = { IZIPAY_USERNAME: "user", IZIPAY_PASSWORD: "pass", IZIPAY_PUBLIC_KEY: "pk", SITE_URL: "https://mifotito.com" };

    const blocked: { status?: number; body?: unknown } = {};
    const blockedRes = {
      status(code: number) {
        blocked.status = code;
        return blockedRes;
      },
      json(body: unknown) {
        blocked.body = body;
        return blockedRes;
      },
    };
    await createPayment(
      { method: "POST", body: { orderId: "ord_1", method: "card" } },
      blockedRes,
      { env, loadOrder, loadOrderingPause: async () => closed },
    );
    expect(blocked.status).toBe(503);
    expect(blocked.body).toEqual(pausedHttp(closed).body);
    expect(loadOrder).not.toHaveBeenCalled();

    const open: { status?: number; body?: unknown } = {};
    const openRes = {
      status(code: number) {
        open.status = code;
        return openRes;
      },
      json(body: unknown) {
        open.body = body;
        return openRes;
      },
    };
    await createPayment(
      { method: "POST", body: { orderId: "ord_1", method: "card" } },
      openRes,
      {
        env: { ...env, PAYMENTS_PROVIDER: "mock", PAYMENT_MOCK_SECRET: "test-secret" },
        loadOrder,
        loadOrderingPause: async () => ORDERS_OPEN,
      },
    );
    expect(open.status).toBe(200);
    expect((open.body as { provider?: string }).provider).toBe("mock");
  });
});

describe("whatsapp ordering pause", () => {
  const catalog = frames
    .filter((frame) => !("retired" in frame && frame.retired))
    .map((frame) => ({
      id: frame.id,
      name: frame.name,
      priceCents: frame.priceCents,
      sizeLabel: frame.sizeLabel,
      printWcm: frame.printWcm,
      printHcm: frame.printHcm,
    }));
  const ctx = { catalog, origin: "http://localhost:8081", supportNumber: "51999999999", orderingPause: closed };

  it("lets people send a photo and pick a frame, but does not create an order or offer payment", () => {
    const first = reduceWa(null, { type: "image", width: 1772, height: 2362, phone: "51987654321" }, ctx);
    expect(first.replies.some((reply) => reply.kind === "list")).toBe(true);
    expect(first.createOrder).toBe(false);
    const picked = reduceWa(first.session, { type: "select", id: "wood-15" }, ctx);
    const identified = reduceWa(picked.session, { type: "text", text: "87654321" }, ctx);
    const confirmed = reduceWa(identified.session, { type: "select", id: "confirm" }, ctx);
    expect(confirmed.createOrder).toBe(false);
    expect(confirmed.session.orderCreated).toBe(false);
    expect(confirmed.replies.some((reply) => reply.kind === "buttons" && reply.buttons?.some((button) => String(button.id).startsWith("pay_")))).toBe(false);
    expect(confirmed.replies[0].body).toMatch(/vacaciones/);
    expect(confirmed.replies[0].body).toMatch(/20 de diciembre/);
    expect(confirmed.replies[0].body).toContain("http://localhost:8081/w/");
    expect(confirmed.replies[0].body).not.toMatch(/pago=/);

    const pay = reduceWa({ ...confirmed.session, step: "pay", orderCreated: true }, { type: "select", id: "pay_card" }, ctx);
    expect(pay.replies[0].body).toMatch(/vacaciones/);
    expect(pay.replies[0].body).not.toContain("pago=card");
  });
});
