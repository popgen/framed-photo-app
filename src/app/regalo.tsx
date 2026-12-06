import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { cartHoldText, ordersPausedError } from "../lib/ordering-pause";
import { useOrderingPause } from "../lib/use-ordering-pause";
import { Pressable, Text, View } from "react-native";
import { PaySheet } from "../components/fx";
import { Banner, Button, Field, Screen } from "../components/ui";
import { colors, font } from "../components/theme";
import { formatSoles } from "../lib/money";
import { isEmail } from "../lib/phone";
import { getRepo } from "../lib/repo";
import type { GiftCard } from "../lib/types";

const PRESETS = [5900, 10900, 12900];

export default function Regalo() {
  const params = useLocalSearchParams<{ listo?: string; codigo?: string }>();
  const [amount, setAmount] = useState(5900);
  const [custom, setCustom] = useState("");
  const [form, setForm] = useState({ buyerName: "", buyerPhone: "", buyerEmail: "", recipientName: "", recipientPhone: "", recipientEmail: "", message: "" });
  const [pay, setPay] = useState(false);
  const [card, setCard] = useState<GiftCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cents = custom ? Math.round(Number(custom) * 100) : amount;
  const pause = useOrderingPause();
  const hold = cartHoldText(pause);

  return (
    <Screen footer={<View style={{ padding: 16, backgroundColor: colors.bg }}>{hold ? <Banner tone="warn" text={hold} /> : <Button label={`Pagar ${formatSoles(cents || 0)}`} onPress={() => {
      if (hold) {
        setError(ordersPausedError(pause));
        return;
      }
      if (!form.buyerPhone.trim() || !form.recipientPhone.trim()) {
        setError("Ingresa tu celular y el de quien recibe la tarjeta de regalo.");
        return;
      }
      if (!isEmail(form.buyerEmail) || !isEmail(form.recipientEmail)) {
        setError("Ingresa tu correo y el de quien recibe la tarjeta.");
        return;
      }
      setError(null);
      setPay(true);
    }} />}</View>}>
      <View style={{ padding: 16, gap: 12 }}>
        <Text style={{ fontFamily: font.display, fontSize: 32, color: colors.ink }}>Tarjeta de regalo</Text>
        <Text style={{ fontFamily: font.body, color: colors.muted }}>Llega por correo a quien la recibe y se canjea al pagar un marco. Un regalo personalizado, y si quieres, un regalo sorpresa.</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {PRESETS.map((value) => (
            <Pressable key={value} onPress={() => { setAmount(value); setCustom(""); }} style={{ flex: 1, minHeight: 48, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: !custom && amount === value ? colors.ink : colors.white }}>
              <Text style={{ fontFamily: font.bold, color: !custom && amount === value ? "white" : colors.ink }}>{formatSoles(value)}</Text>
            </Pressable>
          ))}
        </View>
        <Field label="Otro monto en soles" keyboardType="numeric" value={custom} onChangeText={setCustom} />
        <Field label="Tu nombre" value={form.buyerName} onChangeText={(buyerName) => setForm({ ...form, buyerName })} />
        <Field label="Tu celular" keyboardType="phone-pad" value={form.buyerPhone} onChangeText={(buyerPhone) => setForm({ ...form, buyerPhone })} />
        <Field label="Tu correo" autoCapitalize="none" keyboardType="email-address" value={form.buyerEmail} onChangeText={(buyerEmail) => setForm({ ...form, buyerEmail })} />
        <Field label="Nombre de quien la recibe" value={form.recipientName} onChangeText={(recipientName) => setForm({ ...form, recipientName })} />
        <Field label="Celular de quien la recibe" value={form.recipientPhone} onChangeText={(recipientPhone) => setForm({ ...form, recipientPhone })} />
        <Field label="Correo de quien la recibe" autoCapitalize="none" keyboardType="email-address" value={form.recipientEmail} onChangeText={(recipientEmail) => setForm({ ...form, recipientEmail })} />
        <Field label="Mensaje" value={form.message} onChangeText={(message) => setForm({ ...form, message })} />
        {error ? <Banner tone="bad" text={error} /> : null}
        {card || params.codigo ? <Banner tone="good" text={`Lista. El código es ${card?.code || params.codigo}. Se lo enviamos por correo.`} /> : null}
        {pay ? (
          <PaySheet
            method="card"
            total={formatSoles(cents)}
            onReject={() => setPay(false)}
            onApprove={() => {
              void getRepo()
                .createGiftCard({ amountCents: cents, ...form, recipientEmail: form.recipientEmail || form.buyerEmail })
                .then((created) => {
                  setCard(created);
                  setPay(false);
                })
                .catch((err: Error) => {
                  setError(err.message);
                  setPay(false);
                });
            }}
          />
        ) : null}
      </View>
    </Screen>
  );
}
