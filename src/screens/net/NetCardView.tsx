import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import BigButton from "../../components/BigButton";
import FlipCard from "../../components/FlipCard";
import Gradient from "../../components/Gradient";
import { t, tf } from "../../i18n";
import { NetCard } from "../../net/protocol";
import { alpha, colors, gradients, mix, radius, spacing, type } from "../../theme";
import { capitalize, textColorFor } from "../../utils";

type Props = {
  card: NetCard | null;
  myName: string;
  myColor: string;
  ready: boolean;
  onReady: () => void;
  readyCount: number;
  total: number;
};

// Your own card on your own phone: hold to flip, release to hide. Same
// card as the pass-and-play modes, minus the passing.
export default function NetCardView({
  card,
  myName,
  myColor,
  ready,
  onReady,
  readyCount,
  total,
}: Props) {
  const [peeked, setPeeked] = useState(false);

  // Modes where every card must look identical keep one shared colour;
  // role cards take the role's. Bluff splits: the word is gold, a hint
  // is teal, so which half you are holding reads before you read a word.
  const blefHint = card?.valueKind === "blefHint";
  const faceColor =
    card?.roleColor ??
    (card?.mode === "odd"
      ? colors.oddYellow
      : card?.mode === "blef"
        ? blefHint
          ? colors.blefTeal
          : colors.word
        : myColor);

  const valueLabel =
    card?.valueKind === "word"
      ? t("theWordIs")
      : card?.valueKind === "hint"
        ? t("yourOnlyClue")
        : card?.valueKind === "oddWord"
          ? t("yourWordIs")
          : card?.valueKind === "blefWord"
            ? t("blefYouGotWord")
            : card?.valueKind === "blefHint"
              ? t("blefYouGotHint")
              : card?.valueKind === "clue"
                ? t("yourClue")
                : null;
  const note =
    card?.mode === "odd" ? t("oddCardNote") : card?.mode === "blef" ? t("blefCardNote") : null;

  return (
    <View style={styles.wrap}>
      <FlipCard
        name={myName}
        color={myColor}
        faceColor={faceColor}
        onPeeked={() => setPeeked(true)}
      >
        {card?.roleName ? (
          <>
            <Text style={[styles.eyebrow, { color: mix(faceColor, "#FFFFFF", 0.4) }]}>
              {t("yourRoleLabel")}
            </Text>
            <Text style={[styles.roleName, { color: faceColor }]}>{card.roleName}</Text>
          </>
        ) : null}
        {card?.roleDesc ? <Text style={styles.roleDesc}>{card.roleDesc}</Text> : null}

        {/* The line this whole card exists to deliver, on a plate in the
            role's own colour — the same one the one-phone card uses. An
            outline here let the eye slide straight past it. */}
        {valueLabel ? (
          <View style={[styles.plate, { borderColor: alpha(faceColor, 0.5) }]}>
            <Gradient
              from={gradients.of(faceColor)[0]}
              to={gradients.of(faceColor)[1]}
              angle={0.85}
            />
            <View style={styles.plateGloss} pointerEvents="none">
              <Gradient from="rgba(255,255,255,0.18)" to="rgba(255,255,255,0)" angle={1} />
            </View>
            <Text style={[styles.plateLabel, { color: textColorFor(faceColor) }]}>
              {valueLabel}
            </Text>
            <Text
              style={[styles.plateValue, { color: textColorFor(faceColor) }]}
              numberOfLines={2}
            >
              {capitalize(card?.value ?? "")}
            </Text>
          </View>
        ) : null}

        {note ? <Text style={styles.note}>{note}</Text> : null}

        {card?.extraKind === "imposter" && card.extraNames?.length ? (
          <Text style={[styles.extra, { color: faceColor }]}>
            {tf("imposterLabel", { names: card.extraNames.join(" & ") })}
          </Text>
        ) : null}
      </FlipCard>

      <View style={styles.bottom}>
        {!ready ? (
          peeked ? (
            <BigButton label={t("gotIt")} onPress={onReady} />
          ) : (
            <Text style={styles.privacy}>{t("nobodyLooking")}</Text>
          )
        ) : (
          <Text style={styles.privacy}>{t("waitingPlayers")}</Text>
        )}
        <Text style={styles.counter}>{tf("readyCount", { done: readyCount, total })}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", paddingTop: spacing.sm },
  roleName: { fontSize: 30, fontWeight: "900", textAlign: "center" },
  roleDesc: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    color: colors.textDim,
  },
  eyebrow: {
    ...type.eyebrow,
    fontSize: 10.5,
    letterSpacing: 1.6,
  },
  plate: {
    alignItems: "center",
    alignSelf: "stretch",
    marginTop: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm,
    overflow: "hidden",
  },
  plateGloss: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "55%",
  },
  plateLabel: {
    ...type.eyebrow,
    fontSize: 10,
    letterSpacing: 1.4,
    opacity: 0.75,
  },
  plateValue: {
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: -0.5,
    textAlign: "center",
    marginTop: 2,
  },
  note: { fontSize: 14, lineHeight: 20, textAlign: "center", color: colors.textDim },
  extra: { fontSize: 16, fontWeight: "800", textAlign: "center" },
  bottom: {
    alignSelf: "stretch",
    gap: spacing.xs,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  privacy: { fontSize: 14, color: colors.textDim, textAlign: "center", minHeight: 20 },
  counter: { fontSize: 13, color: colors.textDim, textAlign: "center" },
});
