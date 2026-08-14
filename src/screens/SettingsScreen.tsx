import React, { useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import BigButton from "../components/BigButton";
import Screen from "../components/Screen";
import SectionTitle from "../components/SectionTitle";
import Segmented from "../components/Segmented";
import { usePressScale } from "../components/usePressScale";
import { Settings } from "../game/types";
import { Language, t, tf } from "../i18n";
import { checkForUpdate, currentVersion, updatesSupported } from "../update/appUpdate";
import { alpha, colors, radius, spacing, type } from "../theme";
import { confirmDialog } from "../utils";

type Props = {
  settings: Settings;
  onChange: (settings: Settings) => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  // Puts every word/pair/question list and both role sets back to what
  // the app ships with. The roster is deliberately left alone.
  onResetLists: () => void;
  onBack: () => void;
};

const LANGUAGES: { code: Language; label: string }[] = [
  { code: "en", label: "English" },
  { code: "sr", label: "Srpski" },
];

// The language, the build, and a way out of a setup you have wrecked.
// The discussion timers went unused, and the things that belong to one
// gamemode — Skala's round count, the tournament's target — live where
// that mode is being set up.
export default function SettingsScreen({
  language,
  onLanguageChange,
  onResetLists,
  onBack,
}: Props) {
  const back = usePressScale(0.88);
  // Only the installed app knows what build it is; on the web the
  // service worker keeps it current and there is no number to show.
  const version = currentVersion();

  // The app already offers an update on its own a beat after launch. This
  // is for the other case: somebody has heard there is a new one and
  // wants to know now rather than wait for the next start.
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<string | null>(null);

  const check = async () => {
    setChecking(true);
    setCheckResult(null);
    try {
      const found = await checkForUpdate();
      setCheckResult(found ? tf("updateFound", { v: found.version }) : t("upToDate"));
    } catch {
      setCheckResult(t("checkFailed"));
    } finally {
      setChecking(false);
    }
  };

  return (
    <Screen glow={colors.party}>
      <View style={styles.header}>
        <Animated.View style={back.style}>
          <Pressable
            onPress={onBack}
            onPressIn={back.onPressIn}
            onPressOut={back.onPressOut}
            hitSlop={12}
            style={styles.backButton}
          >
            <Text style={styles.backArrow}>‹</Text>
          </Pressable>
        </Animated.View>
        <Text style={styles.title}>{t("settings")}</Text>
        {/* Balances the back button so the title sits centred — no
            border or fill, since it is not a button. */}
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        <SectionTitle first>{t("language")}</SectionTitle>
        <Segmented
          value={language}
          onChange={onLanguageChange}
          options={LANGUAGES.map((l) => ({ value: l.code, label: l.label }))}
        />

        {/* Only the installed Android build can replace itself, so the
            browser gets no button it could not act on. */}
        {updatesSupported() ? (
          <>
            <SectionTitle tone={colors.party}>{t("updateSection")}</SectionTitle>
            <View style={styles.row}>
              <Text style={styles.rowValue}>{tf("versionLabel", { v: version })}</Text>
            </View>
            <BigButton
              label={checking ? t("checkingUpdate") : t("checkUpdate")}
              variant="secondary"
              compact
              disabled={checking}
              onPress={check}
            />
            {checkResult ? <Text style={styles.note}>{checkResult}</Text> : null}
          </>
        ) : null}

        <SectionTitle tone={colors.party}>{t("resetSection")}</SectionTitle>
        <Text style={styles.note}>{t("resetListsWhat")}</Text>
        <BigButton
          label={t("resetLists")}
          variant="secondary"
          compact
          onPress={() => confirmDialog(t("resetListsQ"), t("resetListsText"), onResetLists)}
        />
      </ScrollView>

      <View style={styles.footer}>
        <Text style={styles.wordmark}>IMP</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: alpha(colors.card, 0.8),
    alignItems: "center",
    justifyContent: "center",
  },
  headerSpacer: {
    width: 42,
    height: 42,
  },
  backArrow: {
    fontSize: 32,
    lineHeight: 36,
    color: colors.text,
    fontWeight: "700",
  },
  title: {
    flex: 1,
    ...type.title,
    fontSize: 26,
    color: colors.text,
    textAlign: "center",
  },
  list: {
    gap: spacing.sm,
    paddingBottom: spacing.lg,
  },
  row: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: alpha(colors.card, 0.6),
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm + 2,
  },
  rowValue: {
    ...type.bodyStrong,
    fontSize: 15,
    color: colors.textDim,
  },
  note: {
    ...type.caption,
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 19,
    color: colors.textFaint,
    paddingHorizontal: spacing.xxs,
  },
  footer: {
    alignItems: "center",
    paddingBottom: spacing.sm,
    gap: 2,
  },
  wordmark: {
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: 8,
    color: alpha(colors.text, 0.12),
  },
});
