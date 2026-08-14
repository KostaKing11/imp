import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Gradient from "../components/Gradient";
import { CIVILIAN } from "../game/roles";
import { Player, RoleDef, Round } from "../game/types";
import { roleDesc, roleName, t, tf } from "../i18n";
import { alpha, colors, gradients, mix, radius, spacing, type } from "../theme";
import { capitalize, textColorFor } from "../utils";
import CardHandout from "./reveal/CardHandout";

type Props = {
  players: Player[];
  roles: RoleDef[];
  round: Round;
  onDone: () => void;
  onLeave: () => void;
};

function roleFor(round: Round, roles: RoleDef[], playerId: string): RoleDef {
  const roleId = round.assignments[playerId]?.roleId;
  return roles.find((r) => r.id === roleId) ?? CIVILIAN;
}

// IMP Classic hand-out: the card back is the player's role, outlined in
// the role's colour.
export default function RevealScreen({ players, roles, round, onDone, onLeave }: Props) {
  const imposterNames = players
    .filter((p) => roleFor(round, roles, p.id).kind === "imposter")
    .map((p) => p.name)
    .join(" & ");

  return (
    <CardHandout
      players={players}
      onDone={onDone}
      onLeave={onLeave}
      faceColor={(p) => roleFor(round, roles, p.id).color}
      renderFace={(p) => {
        const role = roleFor(round, roles, p.id);
        const hint = round.assignments[p.id]?.hint;
        const onRole = textColorFor(role.color);
        return (
          <>
            {/* Lifted towards white rather than dimmed: the Imposter's
                red is dark enough that ten-point type in it disappears
                against the card. */}
            <Text style={[styles.eyebrow, { color: mix(role.color, "#FFFFFF", 0.4) }]}>
              {t("yourRoleLabel")}
            </Text>
            <Text style={[styles.roleName, { color: role.color }]}>{roleName(role)}</Text>
            {roleDesc(role) ? (
              <Text style={styles.roleDescription}>{roleDesc(role)}</Text>
            ) : null}

            {/* The whole card exists to deliver this one line, so it is
                printed on a plate in the role's own colour rather than
                inside an outline the eye slides past. */}
            <View style={[styles.plate, { borderColor: alpha(role.color, 0.5) }]}>
              <Gradient
                from={gradients.of(role.color)[0]}
                to={gradients.of(role.color)[1]}
                angle={0.85}
              />
              <View style={styles.plateGloss} pointerEvents="none">
                <Gradient from="rgba(255,255,255,0.18)" to="rgba(255,255,255,0)" angle={1} />
              </View>
              <Text style={[styles.plateLabel, { color: onRole }]}>
                {role.knowsWord ? t("theWordIs") : t("yourOnlyClue")}
              </Text>
              <Text style={[styles.plateWord, { color: onRole }]} numberOfLines={2}>
                {role.knowsWord ? round.word : capitalize(hint ?? "")}
              </Text>
            </View>

            {role.kind === "helper" || role.seesImposter ? (
              <Text style={[styles.helperInfo, { color: role.color }]}>
                {tf("imposterLabel", { names: imposterNames })}
              </Text>
            ) : null}
          </>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  eyebrow: {
    ...type.eyebrow,
    fontSize: 10.5,
    letterSpacing: 1.6,
  },
  roleName: {
    fontSize: 32,
    fontWeight: "900",
    textAlign: "center",
    marginTop: 2,
  },
  roleDescription: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    color: colors.textDim,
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
  plateWord: {
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: -0.5,
    textAlign: "center",
    marginTop: 2,
  },
  helperInfo: {
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center",
  },
});
