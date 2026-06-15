/**
 * PLAYER / GRADE DETAIL — the explainable grade view for one player the user called.
 * Polls /grades/:id every 60s so a RAW grade flips to GRADED in place. Shows the big
 * grade/band when graded, or RAW progress toward grading; the grade_version +
 * last_computed_at (so grading is auditable); "who else claimed" this player; and a
 * native share action.
 */
import { useLocalSearchParams } from "expo-router";
import { Share, StyleSheet, Text, View } from "react-native";
import {
  Body,
  Button,
  Card,
  Divider,
  ErrorState,
  H1,
  H2,
  Label,
  Loading,
  Screen,
} from "@/components/ui";
import { useApi, usePolledResource } from "@/api/useApi";
import { bandColors, bandLabel, colors, font, spacing } from "@/theme";

function formatStamp(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PlayerDetailScreen() {
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] ?? "" : params.id ?? "";
  const api = useApi();

  // Grade is the source of truth here. We also pull /me to resolve a display name +
  // cert for the share text (the grade endpoint returns ids only).
  const { data, loading, error, refresh } = usePolledResource(
    () => api.getGrade(id),
    [id],
    true,
  );
  const me = usePolledResource(() => api.getMe(), [], false);

  if (loading && !data) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen>
        <ErrorState message={error} />
        <View style={styles.retry}>
          <Button title="Retry" variant="ghost" onPress={refresh} />
        </View>
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen>
        <ErrorState message="Grade not found." />
      </Screen>
    );
  }

  const { grade, also_claimed_by } = data;
  const graded = grade.state === "graded" && grade.grade != null;
  const band = graded && grade.band ? grade.band : null;
  const glow = band ? bandColors[band] : colors.raw;

  // Resolve this player's card (for name + cert) from the user's own vault, if present.
  const myCard = me.data?.cards.find((c) => c.player.id === id);
  const playerName = myCard?.player.name ?? "this prospect";
  const cert = myCard?.claim.cert_number ?? "—";

  const onShare = () => {
    const headline = graded
      ? `I called ${playerName} — graded ${grade.grade!.toFixed(1)}/10${
          band ? ` (${bandLabel[band]})` : ""
        } on Draft Conviction.`
      : `I called ${playerName} on Draft Conviction — slab still RAW, awaiting qualifying games.`;
    const message = `${headline} Cert ${cert}`;
    Share.share({ message }).catch(() => {
      /* user dismissed share sheet — no-op */
    });
  };

  return (
    <Screen scroll>
      <H1>{playerName}</H1>

      {/* Focal grade / RAW status */}
      <Card style={{ borderColor: glow, alignItems: "center", gap: spacing.sm }}>
        {graded ? (
          <>
            <Text style={[styles.eyebrow, { color: glow }]}>{band ? bandLabel[band] : "Graded"}</Text>
            <Text style={[styles.gradeText, { color: glow, textShadowColor: glow }]}>
              {grade.grade!.toFixed(1)}
            </Text>
            <Label color={colors.textFaint}>OUT OF 10</Label>
          </>
        ) : (
          <>
            <Text style={styles.eyebrow}>Raw · Ungraded</Text>
            <View style={styles.rawWrap}>
              <H2>{grade.games_played} games played</H2>
              <Body muted>
                {grade.games_played > 0
                  ? "Qualifying games are accruing. The slab grades automatically once the threshold is reached."
                  : "Grading begins once games are played. Your call is already locked and immutable."}
              </Body>
            </View>
          </>
        )}
      </Card>

      {/* Explainability: how/when this grade was computed */}
      <Card>
        <Label>How this grade is computed</Label>
        <View style={styles.kv}>
          <Body muted>Grade version</Body>
          <Body>{grade.grade_version}</Body>
        </View>
        <View style={styles.kv}>
          <Body muted>Last computed</Body>
          <Body>{formatStamp(grade.last_computed_at)}</Body>
        </View>
        <View style={styles.kv}>
          <Body muted>Games played</Body>
          <Body>{grade.games_played}</Body>
        </View>
        <Divider />
        <Body muted>
          Grades are computed server-side from box-score production versus the prospect's
          slot expectation. They refresh automatically — this screen polls for updates.
        </Body>
      </Card>

      {/* Who else claimed */}
      <Card>
        <Label>Who else claimed</Label>
        {also_claimed_by.length === 0 ? (
          <Body muted>You're the only one who called this prospect. Bold.</Body>
        ) : (
          also_claimed_by.map((u, i) => (
            <View key={u.id}>
              {i > 0 && <Divider />}
              <Body>{u.handle ? `@${u.handle}` : "Anonymous caller"}</Body>
            </View>
          ))
        )}
      </Card>

      {/* Share */}
      <Button title="Share this call" onPress={onShare} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  retry: { marginTop: spacing.md },
  eyebrow: { ...font.micro, color: colors.textFaint, textTransform: "uppercase", letterSpacing: 1.1 },
  rawWrap: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.md },
  kv: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  gradeText: {
    fontSize: 96,
    fontWeight: "900",
    letterSpacing: -4,
    textShadowRadius: 24,
    textShadowOffset: { width: 0, height: 0 },
  },
});
