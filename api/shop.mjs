import { linkAccountForPurchase } from "../src/lib/checkout-account.ts";
import { mapFrameRow, mapGiftRow, mapOrderRow, mapProfile, mapPromoRow } from "../src/lib/db-map.ts";
import { paidEmailRequest } from "../src/lib/order-mail.ts";
import { checkOtp, otpDeliveryPlan, otpFailureMessage, otpTemplateBody, prepareSend, publicSendResult, readSession, SESSION_TTL_MS, signSession } from "../src/lib/otp.ts";
import {
  configuredSite,
  giftCardAmountCents,
  paymentMockSecret,
  paymentsServerMode,
  PAYMENTS_NOT_CONFIGURED,
  requestIzipayForm,
  requestStripeCheckout,
  selectCardProvider,
  signMockToken,
} from "../src/lib/payments.ts";
import { loadOrderingPause, rejectIfOrdersPaused, settingsRows, parseOrderingPausePayload } from "../src/lib/ordering-pause.ts";
import { evaluateOrder } from "../src/lib/server-order.ts";
import { serviceSupabase, signingSecret, warnWhatsAppPending, whatsAppOtpReady } from "../src/lib/service-supabase.ts";
import { maskPhone, maskStreet } from "../src/lib/order-number.ts";
import { isOpenShipment, toPublicShipment, toTrackingCard, trackLimitMessage, TRACK_IP_LIMIT, TRACK_PHONE_LIMIT } from "../src/lib/tracking.ts";
import { cardMessageError, priceCards } from "../src/lib/cards.ts";
import { frameById } from "../src/lib/catalog.ts";
import { normalizePrintBorder } from "../src/lib/print-borders.ts";
import { framedPriceCents } from "../src/lib/collage.ts";
import { frameLowStock } from "../src/lib/inventory.ts";
import { giftCode } from "../src/lib/ids.ts";
import { normalizePhone } from "../src/lib/phone.ts";
import { giftNoteJson } from "../src/lib/gift-note.ts";
import { resolveTaxId } from "../src/lib/tax-id.ts";
import { serverStockChecksEnabled } from "../src/lib/env.ts";
import { TEST_PRODUCT_CENTS, TEST_PRODUCT_ID } from "../src/lib/test-product.ts";

export default async function handler(req, res) {
  if (req.method !== "POST" && req.method !== "GET") {
    res.status(405).json({ error: "Método no permitido." });
    return;
  }
  const op = req.query.op || req.body?.op;
  try {
    if (op === "otp-send") return await sendCode(req, res);
    if (op === "otp-verify") return await verifyCode(req, res);
    if (op === "orders-by-phone") return await ordersByPhone(req, res);
    if (op === "orders-by-token") return await orderByToken(req, res);
    if (op === "ordering") return await orderingSettings(req, res);
    if (op === "orders-create") return await createOrder(req, res);
    if (op === "orders-update") return await updatePendingOrder(req, res);
    if (op === "orders-mark-paid") return await markPaid(req, res);
    if (op === "photos-sign") return await signPhoto(req, res);
    if (op === "voice-url") return await voiceUrl(req, res);
    if (op === "voice-selfie") return await voiceSelfie(req, res);
    if (op === "profile") return await profile(req, res);
    if (op === "customers-list") return await customers(req, res);
    if (op === "gift-card") return await giftCard(req, res);
    if (op === "gift-card-start") return await startGiftCard(req, res);
    if (op === "gift-card-confirm") return await confirmGiftCard(req, res);
    if (op === "frames") return await listPublicFrames(req, res);
    if (op === "claim") return await claim(req, res);
    res.status(404).json({ error: "No encontramos esa acción." });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "No pudimos completar eso." });
  }
}

function memory() {
  const root = globalThis;
  if (!root.__mifotitoOtp) root.__mifotitoOtp = { records: new Map(), sends: [] };
  return root.__mifotitoOtp;
}

function clientIp(req) {
  const headers = req.headers ?? {};
  const raw = headers["x-nf-client-connection-ip"] || headers["x-forwarded-for"] || "local";
  return String(raw).split(",")[0].trim() || "local";
}

function bearer(req) {
  const headers = req.headers ?? {};
  const value = headers.authorization || headers.Authorization || "";
  return String(value).replace(/^Bearer\s+/i, "");
}

async function loadGate(phone, ip, now) {
  const supabase = serviceSupabase();
  const since = new Date(now - 3_600_000).toISOString();
  if (!supabase) {
    const store = memory();
    return {
      phoneSends: store.sends.filter((item) => item.phone === phone && item.at >= now - 3_600_000),
      ipSends: store.sends.filter((item) => item.ip === ip && item.at >= now - 3_600_000),
    };
  }
  const [phoneRows, ipRows] = await Promise.all([
    supabase.from("otp_sends").select("sent_at").eq("phone", phone).gte("sent_at", since),
    supabase.from("otp_sends").select("sent_at").eq("ip", ip).gte("sent_at", since),
  ]);
  return {
    phoneSends: (phoneRows.data ?? []).map((row) => ({ at: Date.parse(row.sent_at) })),
    ipSends: (ipRows.data ?? []).map((row) => ({ at: Date.parse(row.sent_at) })),
  };
}

async function saveSend(phone, ip, record) {
  const supabase = serviceSupabase();
  if (!supabase) {
    const store = memory();
    store.records.set(phone, record);
    store.sends.push({ phone, ip, at: Date.now() });
    return;
  }
  await supabase.from("phone_otps").upsert({
    phone,
    code_hash: record.codeHash,
    salt: record.salt,
    expires_at: new Date(record.expiresAt).toISOString(),
    attempts: record.attempts,
    updated_at: new Date().toISOString(),
  });
  await supabase.from("otp_sends").insert({ phone, ip });
}

async function loadRecord(phone) {
  const supabase = serviceSupabase();
  if (!supabase) return memory().records.get(phone) ?? null;
  const { data } = await supabase.from("phone_otps").select("*").eq("phone", phone).maybeSingle();
  if (!data) return null;
  return { phone: data.phone, codeHash: data.code_hash, salt: data.salt, expiresAt: Date.parse(data.expires_at), attempts: data.attempts };
}

async function saveRecord(record) {
  const supabase = serviceSupabase();
  if (!supabase) {
    memory().records.set(record.phone, record);
    return;
  }
  await supabase.from("phone_otps").upsert({
    phone: record.phone,
    code_hash: record.codeHash,
    salt: record.salt,
    expires_at: new Date(record.expiresAt).toISOString(),
    attempts: record.attempts,
    updated_at: new Date().toISOString(),
  });
}

function supportPayload() {
  return {
    ok: true,
    channel: "support",
    supportUrl: "/contacto",
    message: "Todavía no podemos enviarte un código. Escríbenos a pedidos@mifotito.com y te ayudamos a ver tu pedido.",
  };
}

async function emailForPhone(supabase, phone) {
  const customer = await supabase.from("customers").select("email").eq("phone", phone).maybeSingle();
  const customerEmail = customer.data?.email?.trim();
  if (customerEmail) return customerEmail;
  const order = await supabase.from("orders").select("email").eq("phone", phone).not("email", "is", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return order.data?.email?.trim() || null;
}

async function phoneForEmail(supabase, email) {
  const customer = await supabase.from("customers").select("phone").ilike("email", email).maybeSingle();
  if (customer.data?.phone) return customer.data.phone;
  const order = await supabase.from("orders").select("phone").ilike("email", email).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return order.data?.phone || null;
}

async function sendCode(req, res) {
  res.status(200).json({ ok: false, error: "Entra con tu correo y contraseña." });
  return;
  try {
    const now = Date.now();
    const phone = normalizePhone(req.body?.phone || "");
    const ip = clientIp(req);
    const gate = await loadGate(phone || req.body?.phone || "", ip, now);
    const prepared = await prepareSend({ phone: req.body?.phone || "", now, phoneSends: gate.phoneSends, ipSends: gate.ipSends });
    if (!prepared.ok) {
      res.status(200).json(publicSendResult(prepared, false));
      return;
    }
    await saveSend(prepared.record.phone, ip, prepared.record);
    if (!whatsAppOtpReady()) {
      warnWhatsAppPending("otp-send");
      const supabase = serviceSupabase();
      if (!supabase) {
        res.status(200).json(publicSendResult(prepared, true));
        return;
      }
      const email = await emailForPhone(supabase, prepared.record.phone);
      const plan = otpDeliveryPlan({ whatsAppReady: false, email });
      if (plan.channel === "email") {
        const origin = process.env.EXPO_PUBLIC_SITE_URL || process.env.SITE_URL || "https://mifotito.com";
        const sent = await supabase.auth.signInWithOtp({
          email: plan.email,
          options: { shouldCreateUser: true, emailRedirectTo: `${origin.replace(/\/$/, "")}/rastrear` },
        });
        if (!sent.error) {
          res.status(200).json({
            ok: true,
            channel: "email",
            maskedEmail: plan.maskedEmail,
            message: `Te enviamos un código y un enlace a ${plan.maskedEmail}.`,
          });
          return;
        }
        console.warn(`[mifotito] No se pudo enviar el correo de acceso a ${plan.maskedEmail}: ${sent.error.message}`);
      }
      res.status(200).json(supportPayload());
      return;
    }
    const sent = await deliverCode(prepared.record.phone, prepared.code);
    if (!sent) {
      res.status(200).json({ ok: false, error: "No pudimos enviar el código. Intenta de nuevo." });
      return;
    }
    res.status(200).json(publicSendResult(prepared, false));
  } catch (error) {
    console.warn("[mifotito] otp-send siguió sin WhatsApp.", error);
    res.status(200).json(supportPayload());
  }
}

async function deliverCode(to, code) {
  if (!process.env.WHATSAPP_TOKEN || !process.env.WHATSAPP_PHONE_NUMBER_ID) {
    warnWhatsAppPending("otp-deliver");
    return false;
  }
  try {
    const version = process.env.WHATSAPP_GRAPH_VERSION || "v21.0";
    const response = await fetch(`https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify(otpTemplateBody(to, code)),
    });
    if (!response.ok) console.warn(`[mifotito] WhatsApp rechazó el código: ${await response.text()}`);
    return response.ok;
  } catch (error) {
    console.warn("[mifotito] WhatsApp Cloud API no respondió.", error);
    return false;
  }
}

async function finishPhoneSession(res, phone, authUserId) {
  const supabase = serviceSupabase();
  const exp = Date.now() + SESSION_TTL_MS;
  const token = await signSession(phone, signingSecret(), exp);
  let tokenHash = null;
  if (supabase) {
    if (authUserId) {
      await supabase.from("customers").upsert({ phone, auth_user_id: authUserId, updated_at: new Date().toISOString() }, { onConflict: "phone" });
    } else {
      tokenHash = await linkAuth(supabase, phone);
    }
    await supabase.from("phone_otps").delete().eq("phone", phone);
  } else {
    memory().records.delete(phone);
  }
  res.status(200).json({ ok: true, token, phone, exp, tokenHash });
}

async function verifyCode(req, res) {
  res.status(200).json({ ok: false, error: "Entra con tu correo y contraseña." });
  return;
  try {
    const supabase = serviceSupabase();
    if (req.body?.magic) {
      if (!supabase) {
        res.status(200).json({ ok: false, error: otpFailureMessage() });
        return;
      }
      const user = await supabase.auth.getUser(bearer(req));
      const email = user.data.user?.email;
      if (!email || email.endsWith("@phone.mifotito.com")) {
        res.status(200).json({ ok: false, error: "Abre el enlace del correo en este navegador." });
        return;
      }
      const phone = await phoneForEmail(supabase, email);
      if (!phone) {
        res.status(200).json(supportPayload());
        return;
      }
      await finishPhoneSession(res, phone, user.data.user.id);
      return;
    }
    const phone = normalizePhone(req.body?.phone || "");
    if (!phone) {
      res.status(200).json({ ok: false, error: otpFailureMessage() });
      return;
    }
    if (req.body?.channel === "email") {
      if (!supabase) {
        res.status(200).json({ ok: false, error: otpFailureMessage() });
        return;
      }
      const email = await emailForPhone(supabase, phone);
      if (!email) {
        res.status(200).json(supportPayload());
        return;
      }
      const code = String(req.body?.code || "").trim();
      let check = await supabase.auth.verifyOtp({ email, token: code, type: "email" });
      if (check.error) check = await supabase.auth.verifyOtp({ email, token: code, type: "magiclink" });
      if (check.error || !check.data.user) {
        res.status(200).json({ ok: false, error: otpFailureMessage() });
        return;
      }
      await finishPhoneSession(res, phone, check.data.user.id);
      return;
    }
    const now = Date.now();
    const result = await checkOtp(await loadRecord(phone), String(req.body?.code || ""), now);
    if (result.record) await saveRecord(result.record);
    if (!result.ok) {
      res.status(200).json({ ok: false, error: otpFailureMessage() });
      return;
    }
    await finishPhoneSession(res, phone, null);
  } catch (error) {
    console.warn("[mifotito] otp-verify siguió sin WhatsApp.", error);
    res.status(200).json({ ok: false, error: otpFailureMessage() });
  }
}

async function linkAuth(supabase, phone) {
  const email = `${phone}@phone.mifotito.com`;
  await supabase.auth.admin.createUser({ email, email_confirm: true, phone, phone_confirm: true, user_metadata: { phone } }).catch(() => null);
  const linked = await supabase.auth.admin.generateLink({ type: "magiclink", email });
  const userId = linked.data?.user?.id;
  if (userId) {
    await supabase.from("customers").upsert({ phone, auth_user_id: userId, updated_at: new Date().toISOString() }, { onConflict: "phone" });
  }
  return linked.data?.properties?.hashed_token ?? null;
}

async function sessionPhone(req) {
  const token = bearer(req);
  if (!token) return null;
  return readSession(token, signingSecret(), Date.now());
}

const trackMemory = [];

async function customerUser(req, supabase) {
  const token = bearer(req);
  if (!token || !supabase) return null;
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

async function ordersByPhone(req, res) {
  const supabase = serviceSupabase();
  const user = await customerUser(req, supabase);
  if (user && supabase && req.body?.mine) {
    const { data } = await supabase.from("orders").select("*, order_items(*)").eq("user_id", user.id).order("created_at", { ascending: false });
    let claimed = [];
    if (user.email) {
      const loose = await supabase.from("orders").select("*, order_items(*)").ilike("email", user.email).is("user_id", null);
      if (loose.data?.length) {
        await supabase.from("orders").update({ user_id: user.id }).in("id", loose.data.map((row) => row.id)).is("user_id", null);
        claimed = loose.data.map((row) => ({ ...row, user_id: user.id }));
      }
    }
    const merged = [...(data ?? []), ...claimed];
    res.status(200).json({ orders: merged.map((row) => toTrackingCard(mapOrderRow(row))) });
    return;
  }
  const phone = normalizePhone(req.body?.phone || "");
  if (!phone) {
    res.status(400).json({ error: "Ingresa un celular peruano de 9 dígitos." });
    return;
  }
  const ip = clientIp(req);
  const limited = await limitTracking(supabase, phone, ip);
  if (limited) {
    res.status(429).json({ error: limited });
    return;
  }
  if (!supabase) {
    res.status(200).json({ orders: [] });
    return;
  }
  const { data } = await supabase.from("orders").select("*, order_items(*)").eq("phone", phone).order("created_at", { ascending: false });
  const open = (data ?? []).map(mapOrderRow).filter((order) => isOpenShipment(order.status));
  res.status(200).json({ orders: open.map(toPublicShipment) });
}

async function limitTracking(supabase, phone, ip) {
  const now = Date.now();
  const since = new Date(now - 60 * 60 * 1000).toISOString();
  let events = trackMemory.filter((item) => now - item.at < 60 * 60 * 1000);
  if (supabase) {
    const [byPhone, byIp] = await Promise.all([
      supabase.from("track_lookups").select("phone, ip, created_at").eq("phone", phone).gte("created_at", since),
      supabase.from("track_lookups").select("phone, ip, created_at").eq("ip", ip).gte("created_at", since),
    ]);
    if (!byPhone.error && !byIp.error) {
      const rows = [...(byPhone.data ?? []), ...(byIp.data ?? [])];
      events = rows.map((row) => ({ phone: row.phone, ip: row.ip, at: new Date(row.created_at).getTime() }));
    }
  }
  const message = trackLimitMessage(events, phone, ip, now);
  if (message) return message;
  trackMemory.push({ phone, ip, at: now });
  if (trackMemory.length > TRACK_PHONE_LIMIT + TRACK_IP_LIMIT) trackMemory.splice(0, trackMemory.length - 40);
  if (supabase) await supabase.from("track_lookups").insert({ phone, ip });
  return null;
}

async function orderByToken(req, res) {
  const supabase = serviceSupabase();
  const user = await customerUser(req, supabase);
  if (!user || !supabase) {
    res.status(401).json({ error: "Entra con tu correo y contraseña." });
    return;
  }
  const { data } = await supabase.from("orders").select("*, order_items(*)").eq("public_token", req.body?.token).eq("user_id", user.id).maybeSingle();
  if (!data) {
    res.status(200).json({ order: null });
    return;
  }
  const order = mapOrderRow(data);
  delete order.taxId;
  delete order.taxIdType;
  delete order.taxIdSkipped;
  order.addressLine = maskStreet(order.addressLine, order.district, order.department);
  order.reference = null;
  order.email = null;
  order.recipientPhone = maskPhone(order.recipientPhone);
  res.status(200).json({ order });
}

const GIFT_COLUMN = /gift_note_to|gift_note_message|gift_note_from|hide_prices|gift_note_cents|is_gift/i;

function legacyGiftFields(row, evaluated) {
  const legacy = {
    ...row,
    gift_note: evaluated.isGift || evaluated.giftNote ? giftNoteJson(evaluated.giftNote, Boolean(evaluated.isGift)) : null,
  };
  delete legacy.is_gift;
  delete legacy.gift_note_to;
  delete legacy.gift_note_message;
  delete legacy.gift_note_from;
  delete legacy.hide_prices;
  delete legacy.gift_note_cents;
  return legacy;
}

function orderMutableFields(req, evaluated, tax, customerId, now) {
  const note = evaluated.giftNote;
  return {
    status: "pending_payment",
    customer_name: String(req.body.customerName || "").trim(),
    phone: evaluated.phone,
    email: req.body.email || null,
    recipient_name: req.body.recipientName || null,
    recipient_phone: normalizePhone(req.body.recipientPhone || "") || null,
    is_gift: Boolean(evaluated.isGift),
    gift_note: note?.message || null,
    gift_note_to: note?.to || null,
    gift_note_message: note?.message || null,
    gift_note_from: note?.from || null,
    hide_prices: Boolean(evaluated.hidePrices),
    gift_note_cents: evaluated.priced.giftNoteCents,
    gift_wrap: Boolean(evaluated.giftWrap),
    address_line: req.body.addressLine,
    district: req.body.district,
    province: req.body.province,
    city: req.body.city || req.body.district,
    department: req.body.department,
    reference: req.body.reference || null,
    tax_id: tax.skipped ? null : tax.taxId,
    tax_id_type: tax.skipped ? null : tax.taxIdType,
    tax_id_skipped: tax.skipped,
    zone: evaluated.zone,
    subtotal_cents: evaluated.priced.subtotalCents,
    frame_discount_cents: evaluated.priced.frameDiscountCents,
    frame_discount_label: evaluated.priced.frameDiscountLabel,
    promo_code: evaluated.priced.promoDiscountCents > 0 ? evaluated.promo?.code : null,
    promo_discount_cents: evaluated.priced.promoDiscountCents,
    referral_code: evaluated.priced.referralDiscountCents > 0 ? evaluated.referral?.code ?? null : null,
    referral_discount_cents: evaluated.priced.referralDiscountCents,
    credit_applied_cents: evaluated.priced.creditAppliedCents,
    gift_card_code: evaluated.priced.giftCardAppliedCents > 0 ? req.body.giftCardCode || null : null,
    gift_card_applied_cents: evaluated.priced.giftCardAppliedCents,
    gift_wrap_cents: evaluated.priced.giftWrapCents,
    donation_cents: evaluated.priced.donationCents,
    total_cents: evaluated.priced.totalCents,
    payment_method: req.body.paymentMethod,
    payment_status: "pending",
    christmas_guaranteed: evaluated.christmasGuaranteed,
    christmas_note: evaluated.christmasNote,
    eta_min: evaluated.etaMin,
    eta_max: evaluated.etaMax,
    eta_label: evaluated.etaLabel,
    customer_id: customerId,
    updated_at: now,
  };
}

async function prepareCheckout(req, supabase) {
  const sessionUser = await customerUser(req, supabase);
  const linked = await linkAccountForPurchase(
    { email: req.body?.email, password: req.body?.password, sessionUserId: sessionUser?.id ?? null },
    supabaseAuth(supabase),
  );
  if (!linked.proceed) return { error: { status: 400, body: { error: linked.error } } };
  const authUser = { id: linked.userId, email: req.body?.email || sessionUser?.email || null };
  const [{ data: promos }, { data: stockRows }, { data: referrals }, { data: gifts }, { data: credits }] = await Promise.all([
    supabase.from("promo_codes").select("*"),
    supabase.from("inventory").select("sku, quantity"),
    supabase.from("referrals").select("*"),
    supabase.from("gift_cards").select("*"),
    supabase.from("credits").select("phone, balance_cents"),
  ]);
  const stock = Object.fromEntries((stockRows ?? []).map((row) => [row.sku, row.quantity]));
  const evaluated = evaluateOrder(req.body, {
    promos: (promos ?? []).map(mapPromoRow),
    stock,
    referrals: (referrals ?? []).map((row) => ({ code: row.code, ownerPhone: row.owner_phone, ownerName: row.owner_name ?? "", friendDiscountCents: row.friend_discount_cents, referrerCreditCents: row.referrer_credit_cents, redeemedCount: row.redeemed_count, createdAt: row.created_at })),
    giftCards: (gifts ?? []).map(mapGiftRow),
    credits: Object.fromEntries((credits ?? []).map((row) => [row.phone, row.balance_cents])),
    enforceStock: serverStockChecksEnabled(),
  });
  if (evaluated.error || !evaluated.priced) return { error: { status: 400, body: { error: evaluated.error || "No pudimos cotizar." } } };
  const tax = resolveTaxId({ taxId: req.body?.taxId, skipped: req.body?.taxIdSkipped === true });
  if (!tax.ok) return { error: { status: 400, body: { error: tax.error } } };
  return { linked, authUser, evaluated, tax };
}

async function upsertCheckoutCustomer(supabase, req, evaluated, authUser) {
  const customerRow = {
    phone: evaluated.phone,
    name: req.body.customerName,
    email: req.body.email || authUser.email || null,
    updated_at: new Date().toISOString(),
  };
  if (authUser.id) customerRow.auth_user_id = authUser.id;
  const { data: customer } = await supabase.from("customers").upsert(customerRow, { onConflict: "phone" }).select("id").single();
  return customer ?? null;
}

async function writeOrderItems(supabase, orderId, items) {
  if (!(items ?? []).length) return null;
  const rows = items.map((item) => ({
    order_id: orderId,
    frame_id: item.testProduct ? null : item.frameId || "card",
    test_product: Boolean(item.testProduct),
    photo_path: item.photoPrintPath || null,
    original_path: item.photoOriginalPath || null,
    print_path: item.photoPrintPath || null,
    crop: item.crop ?? {},
    orientation: item.orientation || "portrait",
    quantity: 1,
    unit_price_cents: linePrice(item),
    dpi: item.dpi || null,
    resolution_status: item.resolutionStatus || null,
    text_overlay: item.textOverlay || null,
    print_border: item.card || item.collage || item.testProduct ? null : normalizePrintBorder(item.printBorder),
    card: item.card || null,
    voice: item.voice || null,
    collage: item.collage || null,
    bundle_id: item.bundleId || null,
    bundle_label: item.bundleLabel || null,
  }));
  let itemError = (await supabase.from("order_items").insert(rows)).error;
  if (itemError && /print_border/i.test(itemError.message || "")) {
    if (rows.some((row) => row.print_border)) return "Falta aplicar la migración del marco navideño impreso antes de guardar este pedido.";
    itemError = (await supabase.from("order_items").insert(rows.map(({ print_border, ...rest }) => rest))).error;
  }
  if (itemError && /collage/i.test(itemError.message || "")) {
    if (rows.some((row) => row.collage)) return "Falta aplicar la migración del collage antes de guardar este pedido.";
    itemError = (await supabase.from("order_items").insert(rows.map(({ collage, ...rest }) => rest))).error;
  }
  if (itemError && /test_product|frame_id/i.test(itemError.message || "") && rows.some((row) => row.test_product)) {
    return "Falta aplicar la migración del producto de prueba antes de guardar este pedido.";
  }
  return itemError ? itemError.message : null;
}

function checkoutGuard(req, res) {
  const tooLong = cardMessageError(req.body?.items);
  if (tooLong) {
    res.status(400).json({ error: tooLong });
    return null;
  }
  const supabase = serviceSupabase();
  if (!supabase) {
    res.status(503).json({ error: "Supabase no está configurado." });
    return null;
  }
  return supabase;
}

async function createOrder(req, res) {
  const supabase = checkoutGuard(req, res);
  if (!supabase) return;
  if (await rejectIfOrdersPaused(res, supabase)) return;
  const prepared = await prepareCheckout(req, supabase);
  if (prepared.error) {
    res.status(prepared.error.status).json(prepared.error.body);
    return;
  }
  const { linked, authUser, evaluated, tax } = prepared;
  const { data: number, error: numberError } = await supabase.rpc("next_order_number");
  if (numberError || !number) {
    res.status(500).json({ error: numberError?.message || "No pudimos numerar el pedido." });
    return;
  }
  const customer = await upsertCheckoutCustomer(supabase, req, evaluated, authUser);
  const now = new Date().toISOString();
  const orderRow = {
    public_token: crypto.randomUUID().replace(/-/g, "").slice(0, 12),
    number,
    channel: req.body.channel || "web",
    user_id: authUser.id,
    created_at: now,
    ...orderMutableFields(req, evaluated, tax, customer?.id ?? null, now),
  };
  let { data: inserted, error } = await supabase.from("orders").insert(orderRow).select("id, public_token").single();
  if (error && GIFT_COLUMN.test(error.message || "")) {
    ({ data: inserted, error } = await supabase.from("orders").insert(legacyGiftFields(orderRow, evaluated)).select("id, public_token").single());
  }
  if (error && /donation_cents/i.test(error.message || "")) {
    res.status(500).json({ error: "Falta aplicar la migración de la donación antes de guardar este pedido." });
    return;
  }
  if (error && /donation_cents/i.test(error.message || "")) {
    res.status(500).json({ error: "Falta aplicar la migración de la donación antes de guardar este pedido." });
    return;
  }
  if (error || !inserted) {
    res.status(500).json({ error: error?.message || "No pudimos guardar el pedido." });
    return;
  }
  const itemError = await writeOrderItems(supabase, inserted.id, req.body.items);
  if (itemError) {
    res.status(500).json({ error: itemError });
    return;
  }
  if (evaluated.priced.totalCents === 0) {
    try {
      await applyPaidOrder(supabase, { orderId: inserted.id, method: "gift_card", provider: "gift_card", ref: `zero_${inserted.id}` });
    } catch (error) {
      res.status(error.status || 500).json({ error: error.message || "No pudimos confirmar el pedido." });
      return;
    }
  }
  const { data } = await supabase.from("orders").select("*, order_items(*)").eq("id", inserted.id).single();
  res.status(200).json({ ...mapOrderRow(data), accountNotice: linked.notice });
}

const STALE_PENDING = { error: "Ese pedido ya no está pendiente.", reuse: false };

async function updatePendingOrder(req, res) {
  const supabase = checkoutGuard(req, res);
  if (!supabase) return;
  if (await rejectIfOrdersPaused(res, supabase)) return;
  const pendingOrderId = String(req.body?.pendingOrderId || "").trim();
  if (!pendingOrderId) {
    res.status(409).json(STALE_PENDING);
    return;
  }
  const prepared = await prepareCheckout(req, supabase);
  if (prepared.error) {
    res.status(prepared.error.status).json(prepared.error.body);
    return;
  }
  const { linked, authUser, evaluated, tax } = prepared;
  const { data: existing } = await supabase
    .from("orders")
    .select("id, user_id, payment_status, status")
    .eq("id", pendingOrderId)
    .maybeSingle();
  const ownerId = authUser.id;
  if (!existing || !ownerId || existing.user_id !== ownerId || existing.payment_status !== "pending" || existing.status !== "pending_payment") {
    res.status(409).json(STALE_PENDING);
    return;
  }
  const customer = await upsertCheckoutCustomer(supabase, req, evaluated, authUser);
  const now = new Date().toISOString();
  const fields = orderMutableFields(req, evaluated, tax, customer?.id ?? null, now);
  let updated = await supabase.from("orders").update(fields).eq("id", existing.id).eq("payment_status", "pending").eq("status", "pending_payment").select("id");
  if (updated.error && GIFT_COLUMN.test(updated.error.message || "")) {
    updated = await supabase.from("orders").update(legacyGiftFields(fields, evaluated)).eq("id", existing.id).eq("payment_status", "pending").eq("status", "pending_payment").select("id");
  }
  if (updated.error && /donation_cents/i.test(updated.error.message || "")) {
    res.status(500).json({ error: "Falta aplicar la migración de la donación antes de guardar este pedido." });
    return;
  }
  if (updated.error) {
    res.status(500).json({ error: updated.error.message || "No pudimos guardar el pedido." });
    return;
  }
  if (!updated.data?.length) {
    res.status(409).json(STALE_PENDING);
    return;
  }
  const removed = await supabase.from("order_items").delete().eq("order_id", existing.id);
  if (removed.error) {
    res.status(500).json({ error: removed.error.message || "No pudimos guardar el pedido." });
    return;
  }
  const itemError = await writeOrderItems(supabase, existing.id, req.body.items);
  if (itemError) {
    res.status(500).json({ error: itemError });
    return;
  }
  if (evaluated.priced.totalCents === 0) {
    try {
      await applyPaidOrder(supabase, { orderId: existing.id, method: "gift_card", provider: "gift_card", ref: `zero_${existing.id}` });
    } catch (error) {
      res.status(error.status || 500).json({ error: error.message || "No pudimos confirmar el pedido." });
      return;
    }
  }
  const { data } = await supabase.from("orders").select("*, order_items(*)").eq("id", existing.id).single();
  res.status(200).json({ ...mapOrderRow(data), accountNotice: linked.notice });
}

function linePrice(item) {
  if (item.testProduct) return TEST_PRODUCT_CENTS;
  if (item.card) return priceCards(item.card.quantity).cents;
  try {
    return framedPriceCents(frameById(item.frameId).priceCents, Boolean(item.collage)) + (item.voice ? item.voice.addonCents || 0 : 0);
  } catch {
    return 0;
  }
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export async function applyPaidOrder(supabase, payment) {
  if (!supabase) throw httpError(503, "Supabase no está configurado.");
  const { data: row } = await supabase.from("orders").select("*, order_items(*)").eq("id", payment?.orderId).maybeSingle();
  if (!row) throw httpError(404, "No encontramos el pedido.");
  if (row.payment_status === "approved") {
    const current = await supabase.from("orders").select("*, order_items(*)").eq("id", row.id).single();
    return { already: true, order: mapOrderRow(current.data || row) };
  }
  const order = mapOrderRow(row);
  const { data: stockRows } = await supabase.from("inventory").select("*");
  const stock = Object.fromEntries((stockRows ?? []).map((item) => [item.sku, item]));
  const { frameById } = await import("../src/lib/catalog.ts");
  for (const item of order.items) {
    if (item.card) continue;
    let frame;
    try {
      frame = frameById(item.frameId);
    } catch {
      continue;
    }
    for (const part of frame.consumes) {
      const current = stock[part.sku];
      if (!current) continue;
      if (serverStockChecksEnabled() && current.quantity < part.qty) throw httpError(409, `Sin stock al confirmar (${part.sku}).`);
    }
  }
  const claimed = await supabase
    .from("orders")
    .update({
      payment_status: "approved",
      status: "paid",
      payment_method: payment?.method,
      payment_provider: payment?.provider,
      payment_ref: payment?.ref,
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id)
    .neq("payment_status", "approved")
    .select("id");
  if (!claimed.data?.length) {
    const current = await supabase.from("orders").select("*, order_items(*)").eq("id", row.id).single();
    return { already: true, order: mapOrderRow(current.data || row) };
  }
  for (const item of order.items) {
    if (item.card) continue;
    let frame;
    try {
      frame = frameById(item.frameId);
    } catch {
      continue;
    }
    for (const part of frame.consumes) {
      const current = stock[part.sku];
      if (!current) continue;
      current.quantity -= part.qty;
    }
  }
  for (const sku of Object.keys(stock)) {
    await supabase.from("inventory").update({ quantity: stock[sku].quantity }).eq("sku", sku);
  }
  if (row.promo_code) {
    const { data: promo } = await supabase.from("promo_codes").select("used_count").eq("code", row.promo_code).maybeSingle();
    if (promo) await supabase.from("promo_codes").update({ used_count: promo.used_count + 1 }).eq("code", row.promo_code);
  }
  if (row.gift_card_code && row.gift_card_applied_cents > 0) {
    const { data: card } = await supabase.from("gift_cards").select("balance_cents").eq("code", row.gift_card_code).maybeSingle();
    if (card) await supabase.from("gift_cards").update({ balance_cents: Math.max(0, card.balance_cents - row.gift_card_applied_cents) }).eq("code", row.gift_card_code);
  }
  if (row.credit_applied_cents > 0) {
    const { data: credit } = await supabase.from("credits").select("balance_cents").eq("phone", row.phone).maybeSingle();
    if (credit) await supabase.from("credits").update({ balance_cents: Math.max(0, credit.balance_cents - row.credit_applied_cents) }).eq("phone", row.phone);
  }
  if (row.referral_code) {
    const { data: referral } = await supabase.from("referrals").select("*").eq("code", row.referral_code).maybeSingle();
    if (referral && referral.owner_phone !== row.phone) {
      await supabase.from("referrals").update({ redeemed_count: referral.redeemed_count + 1 }).eq("code", row.referral_code);
      const { data: owner } = await supabase.from("credits").select("balance_cents").eq("phone", referral.owner_phone).maybeSingle();
      const next = (owner?.balance_cents ?? 0) + (referral.referrer_credit_cents || 1500);
      await supabase.from("credits").upsert({ phone: referral.owner_phone, balance_cents: next });
    }
  }
  const { data } = await supabase.from("orders").select("*, order_items(*)").eq("id", row.id).single();
  const saved = mapOrderRow(data || row);
  await sendPaidEmail(saved);
  return { already: false, order: saved };
}

async function sendPaidEmail(order) {
  const message = paidEmailRequest(order, process.env);
  if (!message || !process.env.RESEND_API_KEY) return;
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: message.from, to: message.to, subject: message.subject, text: message.text }),
    });
  } catch (error) {
    console.warn("[mifotito] No se envió el correo del pedido.", error);
  }
}

async function markPaid(req, res) {
  const supabase = serviceSupabase();
  if (!(await adminSession(req, supabase))) {
    res.status(401).json({ error: "Solo un pago verificado o el admin puede marcar el pedido." });
    return;
  }
  try {
    const result = await applyPaidOrder(supabase, req.body || {});
    res.status(200).json(result.order);
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message || "No pudimos marcar el pago." });
  }
}

function supabaseAuth(supabase) {
  return {
    async createUser(email, password) {
      const created = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
      if (!created.error && created.data?.user) return { status: "created", userId: created.data.user.id, confirmed: true };
      const message = `${created.error?.message || ""} ${created.error?.code || ""}`.toLowerCase();
      if (message.includes("already") || message.includes("registered") || message.includes("exists")) return { status: "exists" };
      return { status: "failed" };
    },
    async signIn(email, password) {
      const signed = await supabase.auth.signInWithPassword({ email, password });
      if (signed.data?.user) return { status: "ok", userId: signed.data.user.id };
      const message = (signed.error?.message || "").toLowerCase();
      if (message.includes("confirm")) return { status: "unconfirmed", userId: signed.data?.user?.id ?? null };
      return { status: "rejected" };
    },
    async findUserId(email) {
      const linked = await supabase.auth.admin.generateLink({ type: "magiclink", email });
      return linked.data?.user?.id ?? null;
    },
  };
}

export async function loadPayableOrder(orderId) {
  const supabase = serviceSupabase();
  if (!supabase || !orderId) return null;
  const { data } = await supabase.from("orders").select("id, total_cents, donation_cents, payment_status, public_token, email, customer_name, phone, number, tax_id, tax_id_type, order_items(test_product)").eq("id", orderId).maybeSingle();
  if (!data) return null;
  const itemRows = data.order_items ?? [];
  return {
    id: data.id,
    totalCents: Number(data.total_cents),
    donationCents: Number(data.donation_cents ?? 0),
    testOnly: itemRows.length > 0 && itemRows.every((item) => item.test_product),
    paymentStatus: data.payment_status,
    publicToken: data.public_token,
    email: data.email,
    customerName: data.customer_name,
    phone: data.phone,
    number: data.number,
    taxId: data.tax_id,
    taxIdType: data.tax_id_type,
  };
}

export function paymentStore(supabase = serviceSupabase()) {
  return {
    async getOrder(id) {
      if (!supabase) return null;
      const { data } = await supabase.from("orders").select("id, total_cents, payment_status, public_token, email, customer_name, phone, number").eq("id", id).maybeSingle();
      if (!data) return null;
      return {
        id: data.id,
        totalCents: Number(data.total_cents),
        paymentStatus: data.payment_status,
        publicToken: data.public_token,
        email: data.email,
        customerName: data.customer_name,
        phone: data.phone,
        number: data.number,
      };
    },
    async markPaidOnce(id, payment) {
      const result = await applyPaidOrder(supabase, { orderId: id, ...payment });
      return { already: result.already, order: result.order };
    },
    async markRejectedOnce(id, payment) {
      const result = await rejectPayableOrder(supabase, { orderId: id, ...payment });
      return { already: result.already, order: result.order };
    },
  };
}

export async function rejectPayableOrder(supabase, payment) {
  if (!supabase) throw httpError(503, "Supabase no está configurado.");
  const { data: row } = await supabase.from("orders").select("*, order_items(*)").eq("id", payment?.orderId).maybeSingle();
  if (!row) throw httpError(404, "No encontramos el pedido.");
  if (row.payment_status === "approved" || row.payment_status === "rejected") {
    return { already: true, order: mapOrderRow(row) };
  }
  const claimed = await supabase
    .from("orders")
    .update({
      payment_status: "rejected",
      payment_method: payment?.method || row.payment_method,
      payment_provider: payment?.provider || "mercadopago",
      payment_ref: payment?.ref || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id)
    .neq("payment_status", "approved")
    .neq("payment_status", "rejected")
    .select("id");
  if (!claimed.data?.length) {
    const current = await supabase.from("orders").select("*, order_items(*)").eq("id", row.id).single();
    return { already: true, order: mapOrderRow(current.data || row) };
  }
  const { data } = await supabase.from("orders").select("*, order_items(*)").eq("id", row.id).single();
  return { already: false, order: mapOrderRow(data || row) };
}

async function signPhoto(req, res) {
  const supabase = serviceSupabase();
  const session = await adminSession(req, supabase);
  if (!session) {
    res.status(401).json({ error: "Solo el admin puede abrir las fotos." });
    return;
  }
  const path = String(req.body?.path || "");
  if (!path.startsWith("uploads/")) {
    res.status(400).json({ error: "Ruta inválida." });
    return;
  }
  const signed = await supabase.storage.from("photos").createSignedUrl(path, 60 * 15);
  if (signed.error || !signed.data?.signedUrl) {
    res.status(404).json({ error: "No encontramos esa foto." });
    return;
  }
  res.status(200).json({ url: signed.data.signedUrl });
}

async function adminSession(req, supabase) {
  if (!supabase) return false;
  const token = bearer(req);
  if (!token) return false;
  const user = await supabase.auth.getUser(token);
  if (!user.data.user) return false;
  const row = await supabase.from("admin_users").select("user_id").eq("user_id", user.data.user.id).maybeSingle();
  return Boolean(row.data);
}

async function voiceUrl(req, res) {
  const supabase = serviceSupabase();
  if (!supabase) {
    res.status(404).json({ error: "Sin audio." });
    return;
  }
  const token = String(req.query.token || req.body?.token || "");
  let lookup = await supabase.from("voice_notes").select("storage_path, selfie_path, sender_name").eq("token", token).maybeSingle();
  if (lookup.error) lookup = await supabase.from("voice_notes").select("storage_path").eq("token", token).maybeSingle();
  const data = lookup.data;
  if (!data?.storage_path) {
    res.status(404).json({ error: "Sin audio." });
    return;
  }
  const signed = await supabase.storage.from("photos").createSignedUrl(data.storage_path, 60 * 30);
  let selfieUrl = null;
  if (data.selfie_path && String(data.selfie_path).startsWith("uploads/selfies/")) {
    const selfie = await supabase.storage.from("photos").createSignedUrl(data.selfie_path, 60 * 30);
    selfieUrl = selfie.data?.signedUrl ?? null;
  }
  res.status(200).json({ url: signed.data?.signedUrl ?? null, selfieUrl, senderName: data.sender_name || null });
}

async function voiceSelfie(req, res) {
  const supabase = serviceSupabase();
  if (!supabase) {
    res.status(200).json({ ok: false });
    return;
  }
  const token = String(req.body?.token || "");
  if (!/^[a-z0-9]{8,64}$/i.test(token)) {
    res.status(400).json({ error: "Nota inválida." });
    return;
  }
  const path = req.body?.selfiePath == null || req.body.selfiePath === "" ? null : String(req.body.selfiePath);
  if (path && !/^uploads\/selfies\/[0-9a-f-]{36}\.jpg$/i.test(path)) {
    res.status(400).json({ error: "Ruta inválida." });
    return;
  }
  const senderName = String(req.body?.senderName || "").trim().slice(0, 40);
  const { error } = await supabase.from("voice_notes").update({ selfie_path: path, sender_name: senderName || null }).eq("token", token);
  if (error) {
    console.warn(`[mifotito] No se guardó la selfie de la voz: ${error.message}`);
    res.status(200).json({ ok: false });
    return;
  }
  res.status(200).json({ ok: true });
}

async function customers(req, res) {
  const supabase = serviceSupabase();
  if (!supabase || !(await adminSession(req, supabase))) {
    res.status(401).json({ error: "Solo el admin ve los clientes." });
    return;
  }
  const { data, error } = await supabase.from("customers").select("id, name, phone, email, created_at").order("created_at", { ascending: false });
  if (error) {
    res.status(400).json({ error: error.message });
    return;
  }
  res.status(200).json({
    customers: (data ?? []).map((row) => ({ id: row.id, name: row.name ?? "", phone: row.phone, email: row.email ?? "", createdAt: row.created_at })),
  });
}

async function profile(req, res) {
  const supabase = serviceSupabase();
  const user = await customerUser(req, supabase);
  if (!user || !supabase) {
    res.status(401).json({ error: "Entra con tu correo y contraseña." });
    return;
  }
  if (req.method === "GET" || req.body?.read) {
    const { data } = await supabase.from("customers").select("*, customer_addresses(*)").eq("auth_user_id", user.id).maybeSingle();
    const profile = mapProfile(data, data?.customer_addresses ?? []);
    res.status(200).json({ profile: profile ?? { name: "", phone: "", email: user.email || "", addresses: [] } });
    return;
  }
  const body = req.body?.profile ?? {};
  const phone = normalizePhone(body.phone || "");
  if (!phone) {
    res.status(400).json({ error: "Ingresa un celular peruano de 9 dígitos." });
    return;
  }
  const { data: customer } = await supabase
    .from("customers")
    .upsert({ phone, name: body.name || null, email: body.email || user.email || null, auth_user_id: user.id, updated_at: new Date().toISOString() }, { onConflict: "phone" })
    .select("id")
    .single();
  if (customer && Array.isArray(body.addresses)) {
    await supabase.from("customer_addresses").delete().eq("customer_id", customer.id);
    if (body.addresses.length) {
      await supabase.from("customer_addresses").insert(
        body.addresses.map((item) => ({
          customer_id: customer.id,
          address_line: item.addressLine,
          district: item.district,
          province: item.province,
          department: item.department,
          city: item.city,
          reference: item.reference || null,
        })),
      );
    }
  }
  const { data } = await supabase.from("customers").select("*, customer_addresses(*)").eq("auth_user_id", user.id).maybeSingle();
  res.status(200).json({ profile: mapProfile(data, data?.customer_addresses ?? []) });
}

async function giftCard(req, res) {
  const supabase = serviceSupabase();
  if (!(await adminSession(req, supabase))) {
    res.status(401).json({ error: "Solo un pago verificado o el admin puede crear una tarjeta de regalo." });
    return;
  }
  const amount = Math.round(Number(req.body?.amountCents));
  if (!Number.isFinite(amount) || amount < 3000 || amount > 20000000) {
    res.status(400).json({ error: "El monto de la tarjeta no es válido." });
    return;
  }
  const { data, error } = await supabase.from("gift_cards").insert(giftCardRow(req.body || {}, amount, "active", amount)).select("*").single();
  if (error) {
    res.status(400).json({ error: error.message });
    return;
  }
  res.status(200).json(mapGiftRow(data));
}

function giftCardRow(body, amount, status, balance) {
  return {
    code: giftCode(),
    initial_cents: amount,
    balance_cents: balance,
    buyer_name: body.buyerName,
    buyer_phone: normalizePhone(body.buyerPhone || ""),
    recipient_name: body.recipientName,
    recipient_phone: normalizePhone(body.recipientPhone || ""),
    recipient_email: body.recipientEmail || null,
    message: body.message || null,
    status,
  };
}

async function startGiftCard(req, res) {
  const supabase = serviceSupabase();
  if (!supabase) {
    res.status(503).json({ error: "Supabase no está configurado." });
    return;
  }
  if (await rejectIfOrdersPaused(res, supabase)) return;
  const amount = giftCardAmountCents(req.body?.amountCents);
  if (!amount) {
    res.status(400).json({ error: "La tarjeta de regalo va de S/ 30 a S/ 500." });
    return;
  }
  const buyer = normalizePhone(req.body?.buyerPhone || "");
  const recipient = normalizePhone(req.body?.recipientPhone || "");
  if (!buyer || !recipient) {
    res.status(400).json({ error: "Revisa los celulares. Deben ser números peruanos." });
    return;
  }
  const row = giftCardRow(req.body || {}, amount, "pending", 0);
  const { data, error } = await supabase.from("gift_cards").insert(row).select("*").single();
  if (error || !data) {
    res.status(400).json({ error: error?.message || "No pudimos crear la tarjeta." });
    return;
  }
  const provider = selectCardProvider();
  const orderId = `gc:${data.code}`;
  if (provider === "mock") {
    if (paymentsServerMode() === "live") {
      res.status(501).json({ error: PAYMENTS_NOT_CONFIGURED });
      return;
    }
    const token = await signMockToken(
      { orderId, amountCents: amount, exp: Date.now() + 30 * 60 * 1000, kind: "gift_card", code: data.code, method: "card" },
      paymentMockSecret(),
    );
    res.status(200).json({ code: data.code, token, amountCents: amount });
    return;
  }
  if (provider === "unconfigured") {
    res.status(501).json({ error: PAYMENTS_NOT_CONFIGURED });
    return;
  }
  const site = configuredSite();
  if (provider === "stripe") {
    const opened = await requestStripeCheckout(process.env, {
      amountCents: amount,
      orderId,
      email: req.body?.buyerEmail || req.body?.recipientEmail,
      description: `Tarjeta de regalo Mi Fotito`,
      successUrl: `${site}/pago?estado=esperando&codigo=${encodeURIComponent(data.code)}`,
      cancelUrl: `${site}/pago?error=cancelado`,
    });
    if (opened.error) {
      res.status(502).json({ error: opened.error });
      return;
    }
    res.status(200).json({ code: data.code, checkoutUrl: opened.checkoutUrl });
    return;
  }
  const opened = await requestIzipayForm(process.env, {
    amountCents: amount,
    orderId,
    email: req.body?.buyerEmail || req.body?.recipientEmail || "pedidos@mifotito.com",
    name: req.body?.buyerName || "Cliente",
    phone: buyer,
  });
  if (opened.error) {
    res.status(502).json({ error: opened.error });
    return;
  }
  res.status(200).json({ code: data.code, formToken: opened.formToken, publicKey: opened.publicKey });
}

export async function activateGiftCardPayment(supabase, code, amountCents) {
  if (!supabase) throw httpError(503, "Supabase no está configurado.");
  const { data } = await supabase.from("gift_cards").select("*").eq("code", code).maybeSingle();
  if (!data) throw httpError(404, "No encontramos la tarjeta de regalo.");
  if (Number(data.initial_cents) !== Number(amountCents)) throw httpError(400, "El monto del pago no coincide con la tarjeta.");
  if (data.status === "active" && Number(data.balance_cents) === Number(data.initial_cents)) return { already: true, card: mapGiftRow(data) };
  const claimed = await supabase.from("gift_cards").update({ status: "active", balance_cents: data.initial_cents }).eq("code", code).eq("status", "pending").select("*");
  const row = claimed.data?.[0] || data;
  if (!claimed.data?.length && data.status !== "active") throw httpError(409, "No pudimos activar la tarjeta.");
  return { already: !claimed.data?.length, card: mapGiftRow(row) };
}

async function confirmGiftCard(req, res) {
  if (paymentsServerMode() === "live") {
    res.status(401).json({ error: "Solo un pago verificado o el admin puede crear una tarjeta de regalo." });
    return;
  }
  const { openMockToken } = await import("../src/lib/payments.ts");
  const parsed = await openMockToken(String(req.body?.token || ""), paymentMockSecret());
  if (!parsed || parsed.kind !== "gift_card" || !parsed.code) {
    res.status(400).json({ error: "La firma del pago no coincide." });
    return;
  }
  try {
    const result = await activateGiftCardPayment(serviceSupabase(), parsed.code, parsed.amountCents);
    res.status(200).json({ ok: true, already: result.already, card: result.card });
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message || "No pudimos activar la tarjeta." });
  }
}

async function listPublicFrames(_req, res) {
  const supabase = serviceSupabase();
  if (!supabase) {
    res.status(200).json({ frames: [], stockUncertain: true });
    return;
  }
  const [{ data: frameRows, error: frameError }, { data: stockRows, error: stockError }] = await Promise.all([
    supabase.from("frames").select("*").order("sort"),
    supabase.from("inventory").select("sku, quantity, low_stock_at"),
  ]);
  if (frameError || stockError || !frameRows?.length) {
    res.status(200).json({ frames: [], stockUncertain: true });
    return;
  }
  const quantities = Object.fromEntries((stockRows ?? []).map((row) => [row.sku, row.quantity]));
  const lowAt = Object.fromEntries((stockRows ?? []).map((row) => [row.sku, row.low_stock_at ?? 5]));
  const enforce = serverStockChecksEnabled();
  res.status(200).json({
    frames: frameRows.filter((row) => row.id !== TEST_PRODUCT_ID).map((row) => {
      const offer = mapFrameRow(row, quantities);
      if (!enforce) return { ...offer, available: 99, lowStock: false, stockUncertain: false };
      return { ...offer, lowStock: frameLowStock(offer, quantities, lowAt), stockUncertain: false };
    }),
  });
}


async function orderingSettings(req, res) {
  const supabase = serviceSupabase();
  if (req.method === "POST" && (req.body?.paused === true || req.body?.paused === false)) {
    if (!supabase) {
      res.status(503).json({ error: "Supabase no está configurado." });
      return;
    }
    const user = await adminSession(req, supabase);
    if (!user) {
      res.status(401).json({ error: "Entra como administrador." });
      return;
    }
    const pause = parseOrderingPausePayload(req.body);
    const { error } = await supabase.from("app_settings").upsert(settingsRows(pause));
    if (error) {
      res.status(500).json({ error: error.message || "No pudimos guardar la pausa." });
      return;
    }
    res.status(200).json(pause);
    return;
  }
  const pause = await loadOrderingPause(supabase);
  res.status(200).json(pause);
}

async function claim(req, res) {
  const supabase = serviceSupabase();
  const user = await customerUser(req, supabase);
  if (!user || !supabase) {
    res.status(401).json({ error: "Entra con tu correo y contraseña." });
    return;
  }
  const { data: order } = await supabase.from("orders").select("id, number, phone").eq("public_token", req.body.token).eq("user_id", user.id).maybeSingle();
  if (!order) {
    res.status(404).json({ error: "No encontramos ese pedido en tu cuenta." });
    return;
  }
  const { data, error } = await supabase
    .from("claims")
    .insert({ order_id: order.id, phone: order.phone, note: req.body.note, photo_path: req.body.photoPath || null, status: "open" })
    .select("*")
    .single();
  if (error) {
    res.status(400).json({ error: error.message });
    return;
  }
  res.status(200).json({ id: data.id, orderId: order.id, orderNumber: order.number, phone: order.phone, note: data.note, status: data.status, createdAt: data.created_at });
}
