import { createElement } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { HOME_LANDING_LINKS } from "../lib/seo";
import { colors, font } from "./theme";

const labelStyle = {
  fontFamily: font.medium,
  fontSize: 15,
  lineHeight: 22,
  color: colors.redDark,
  textAlign: "center" as const,
  textDecorationLine: "underline" as const,
};

export function LandingLinks() {
  return (
    <View style={{ gap: 8, paddingTop: 4 }}>
      <Text accessibilityRole="header" style={{ fontFamily: font.displaySoft, fontSize: 22, color: colors.ink, textAlign: "center" }}>
        Guías para pedir
      </Text>
      {HOME_LANDING_LINKS.map((item) =>
        Platform.OS === "web" ? (
          createElement(
            "a",
            {
              key: item.href,
              href: item.href,
              style: {
                fontFamily: font.medium,
                fontSize: 15,
                lineHeight: "22px",
                color: colors.redDark,
                textAlign: "center",
                textDecoration: "underline",
                minHeight: 44,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              },
            },
            item.label,
          )
        ) : (
          <Pressable
            key={item.href}
            accessibilityRole="link"
            accessibilityLabel={item.label}
            style={{ minHeight: 44, justifyContent: "center" }}
          >
            <Text style={labelStyle}>{item.label}</Text>
          </Pressable>
        ),
      )}
    </View>
  );
}
