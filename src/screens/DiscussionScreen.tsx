import React, { useEffect, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import Appear from "../components/Appear";
import BigButton from "../components/BigButton";
import PlayerBubble from "../components/PlayerBubble";
import Pop from "../components/Pop";
import Pulse from "../components/Pulse";
import Screen from "../components/Screen";
import { usePressScale } from "../components/usePressScale";
import { Player } from "../game/types";
import { t } from "../i18n";
import { alpha, colors, mix, radius, spacing, type } from "../theme";
import { formatTime } from "../utils";

type Props = {
  // An online room's host decides the timer for everybody; on one phone
  // the group picks it here instead.
  timerEnabled: boolean;
  timerSeconds: number;
  players: Player[];
  onVote: () => void;
  // Optional per-mode instructions (Odd One Out passes its own).
  instructions?: string;
};

const SIZE = 196;
const STROKE = 11;
const R = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * R;

// What the group can put on the clock. Two minutes is the middle one and
// the one that starts selected — long enough for a round of clues, short
// enough that nobody wanders off.
const LENGTHS = [60, 120, 180];

export default function DiscussionScreen({
  timerEnabled,
  timerSeconds,
  players,
  onVote,
  instructions,
}: Props) {
  // Picked once per round (the screen mounts fresh each round).
  const [firstPlayer] = useState(() => players[Math.floor(Math.random() * players.length)]);

  // A room's timer is not the group's to change; a local one is.
  const fixed = timerEnabled;
  const [total, setTotal] = useState(fixed ? Math.max(1, timerSeconds) : 120);
  const [secondsLeft, setSecondsLeft] = useState(total);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);

  // Changing the length before anybody has pressed play resets the clock
  // rather than leaving the ring showing one number and counting another.
  useEffect(() => {
    setSecondsLeft(total);
    setRunning(false);
    setStarted(false);
  }, [total]);

  useEffect(() => {
    if (!running) return;
    const iv = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(iv);
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [running]);

  const toggle = () => {
    // A spent clock winds itself back rather than sitting there dead —
    // groups talk past the buzzer and want another minute.
    if (secondsLeft === 0) {
      setSecondsLeft(total);
      setStarted(false);
      return;
    }
    if (!started) setStarted(true);
    setRunning((r) => !r);
  };

  const frac = secondsLeft / total;
  const done = secondsLeft === 0;
  // The last stretch is the loud part of a round, so the whole screen
  // goes with it: the ring, the digits and the light behind everything
  // all turn towards red together.
  const urgent = !done && running && secondsLeft <= 10;
  const ringColor = done || urgent ? colors.danger : colors.accent;
  const glow = done || urgent ? colors.danger : firstPlayer ? firstPlayer.color : colors.accent;

  const timer = (
    <Pressable onPress={toggle} style={styles.ringWrap}>
      <Svg width={SIZE} height={SIZE}>
        {/* Opacity as its own attribute — Android's react-native-svg
            paints an rgba() colour string solid. */}
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          stroke={colors.text}
          strokeOpacity={0.07}
          strokeWidth={STROKE}
          fill={colors.card}
          fillOpacity={0.85}
        />
        {/* At zero the arc has no length, and a round cap with no length
            is still drawn — as a lone dot stuck at twelve o'clock. Time
            being up is a whole red ring instead, which is also the louder
            thing to see across a table. */}
        {done ? (
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            stroke={colors.danger}
            strokeWidth={STROKE}
            fill="none"
          />
        ) : (
          <Circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            stroke={ringColor}
            strokeWidth={STROKE}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${CIRCUMFERENCE * frac} ${CIRCUMFERENCE}`}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        )}
      </Svg>
      <View style={styles.ringCenter} pointerEvents="none">
        {done ? (
          <Pop from={0.6}>
            <Text style={styles.timeUp}>{t("timesUp")}</Text>
          </Pop>
        ) : (
          <>
            <Text style={[styles.time, urgent && { color: colors.danger }]}>
              {formatTime(secondsLeft)}
            </Text>
            {/* The state of the clock lives inside it. A separate 64px
                play button underneath said the same thing twice and cost
                the screen a row it did not have. */}
            {started ? (
              <TransportIcon running={running} />
            ) : (
              <Text style={styles.tapHint}>{t("tapToStart")}</Text>
            )}
          </>
        )}
      </View>
    </Pressable>
  );

  return (
    <Screen glow={glow}>
      <View style={styles.center}>
        <Pop>
          <Text style={styles.heading}>{t("discussion")}</Text>
        </Pop>
        <Appear index={1}>
          <Text style={styles.instructions}>{instructions ?? t("discussionInstr")}</Text>
        </Appear>

        {/* Who starts is the one thing this screen knows that the table
            does not. It used to be a pill the size of the caption above
            it; it is the reason the screen exists, so it is the picture. */}
        {firstPlayer ? (
          <Pop delay={200} from={0.7}>
            <View style={styles.first}>
              <PlayerBubble
                name={firstPlayer.name}
                color={firstPlayer.color}
                size={84}
                showName={false}
              />
              <Text style={[styles.firstName, { color: firstPlayer.color }]} numberOfLines={1}>
                {firstPlayer.name}
              </Text>
              <Text
                style={[styles.firstTag, { color: mix(firstPlayer.color, "#FFFFFF", 0.35) }]}
              >
                {t("goesFirstTag")}
              </Text>
            </View>
          </Pop>
        ) : null}

        {/* Only in the last ten seconds — a permanently throbbing clock is
            noise, one that starts throbbing is information. */}
        {urgent ? <Pulse to={1.05} period={500}>{timer}</Pulse> : timer}

        {/* How long the group wants. Hidden once the clock is running, and
            in a room, where the host has already decided. */}
        {!fixed && !started ? (
          <View style={styles.lengths}>
            {LENGTHS.map((n) => {
              const on = n === total;
              return (
                <Pressable
                  key={n}
                  onPress={() => setTotal(n)}
                  style={({ pressed }) => [
                    styles.length,
                    on && styles.lengthOn,
                    pressed && styles.lengthPressed,
                  ]}
                >
                  <Text style={[styles.lengthText, on && styles.lengthTextOn]}>
                    {formatTime(n)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      <View style={styles.bottom}>
        <BigButton label={t("vote")} onPress={onVote} />
      </View>
    </Screen>
  );
}

// Play / pause, printed inside the ring. Not pressable itself — the whole
// ring is the button.
function TransportIcon({ running }: { running: boolean }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" style={styles.transport}>
      {running ? (
        <>
          <Rect x="5" y="4" width="5" height="16" rx="1.5" fill={colors.textFaint} />
          <Rect x="14" y="4" width="5" height="16" rx="1.5" fill={colors.textFaint} />
        </>
      ) : (
        <Path d="M7 4.5 L20 12 L7 19.5 Z" fill={colors.textFaint} />
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  heading: {
    ...type.title,
    fontSize: 32,
    color: colors.text,
  },
  instructions: {
    ...type.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.textDim,
    textAlign: "center",
    paddingHorizontal: spacing.sm,
  },
  first: {
    alignItems: "center",
    paddingTop: spacing.xs,
  },
  firstName: {
    ...type.heading,
    fontSize: 24,
    textAlign: "center",
    marginTop: spacing.xs,
  },
  firstTag: {
    ...type.eyebrow,
    fontSize: 10.5,
    letterSpacing: 1.6,
    marginTop: 1,
  },
  ringWrap: {
    width: SIZE,
    height: SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  ringCenter: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  time: {
    ...type.display,
    fontSize: 48,
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  tapHint: {
    ...type.caption,
    fontSize: 12,
    color: colors.textFaint,
    marginTop: 2,
  },
  transport: {
    marginTop: 4,
  },
  timeUp: {
    ...type.title,
    fontSize: 28,
    color: colors.danger,
    textAlign: "center",
  },
  lengths: {
    flexDirection: "row",
    gap: spacing.xs + 2,
  },
  length: {
    minWidth: 66,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderSoft,
    backgroundColor: colors.chip,
    paddingVertical: 8,
    paddingHorizontal: spacing.sm,
    alignItems: "center",
  },
  lengthOn: {
    borderColor: alpha(colors.accent, 0.9),
    backgroundColor: alpha(colors.accent, 0.14),
  },
  lengthPressed: {
    opacity: 0.75,
  },
  lengthText: {
    ...type.button,
    fontSize: 15,
    color: colors.textFaint,
    fontVariant: ["tabular-nums"],
  },
  lengthTextOn: {
    color: colors.accent,
  },
  bottom: {
    paddingBottom: spacing.md,
  },
});
