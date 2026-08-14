import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { t } from "../i18n";
import { alpha, colors, elevation, mix, radius, type } from "../theme";
import Pop from "./Pop";

const SIZE = 176;
const STROKE = 10;
const R = (SIZE - STROKE) / 2;

// Every mode that ends with "on three, everyone points" says so and then
// leaves the counting to the table, which means somebody counts, somebody
// else is half a beat behind, and half the group points at nothing. This
// counts for them: tap it, three — two — one, and everybody's arm goes up
// on the same word.
export default function PointCountdown({ tone = colors.party }: { tone?: string }) {
  // null = waiting to be tapped, 3..1 = counting, 0 = now
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (count === null || count <= 0) return;
    const id = setTimeout(() => setCount(count - 1), 800);
    return () => clearTimeout(id);
  }, [count]);

  // Tapping again runs it a second time — groups miscount, argue and want
  // another go far more often than they want the screen to sit there.
  const start = () => setCount(3);

  const idle = count === null;
  const now = count === 0;
  const lit = mix(tone, "#FFFFFF", 0.18);
  // The payoff has to be brighter than the counting, not dimmer — at the
  // ring's own purple it read as the quiet end of the sequence.
  const shout = mix(tone, "#FFFFFF", 0.62);

  return (
    <Pressable onPress={start} style={styles.wrap}>
      <Svg width={SIZE} height={SIZE}>
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          stroke={now ? lit : tone}
          strokeOpacity={idle ? 0.45 : 1}
          strokeWidth={STROKE}
          fill={colors.card}
          fillOpacity={0.85}
        />
      </Svg>

      <View style={styles.center} pointerEvents="none">
        {now ? (
          <Pop from={0.5}>
            <Text style={[styles.now, { color: shout }]}>{t("pointNow")}</Text>
          </Pop>
        ) : (
          <>
            {/* Keyed on the number so each one lands as its own beat
                instead of the glyph quietly changing. */}
            <Pop key={count ?? "idle"} from={0.55}>
              <Text style={[styles.number, idle && styles.numberIdle]}>{count ?? 3}</Text>
            </Pop>
            {idle ? <Text style={styles.hint}>{t("tapToCount")}</Text> : null}
          </>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: SIZE,
    height: SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    ...elevation.glow(colors.party),
  },
  center: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  number: {
    ...type.display,
    fontSize: 72,
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  numberIdle: {
    color: alpha(colors.text, 0.28),
  },
  hint: {
    ...type.caption,
    fontSize: 12,
    color: colors.textFaint,
    marginTop: 2,
  },
  now: {
    ...type.title,
    fontSize: 34,
    textAlign: "center",
  },
});
