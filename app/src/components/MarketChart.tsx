/**
 * Dependency-light "stock chart" — a filled area drawn with plain Views (no SVG/chart lib).
 * Each datapoint is a bottom-anchored bar tinted soft green/red with a solid top edge, so a
 * dense series reads as a market area chart. Green when the line rises, red when it falls.
 */
import { StyleSheet, View } from "react-native";
import { colors } from "../theme";

export function MarketChart({
  series,
  height = 56,
  up,
}: {
  series: number[];
  height?: number;
  up?: boolean;
}) {
  if (series.length < 2) return <View style={{ height }} />;
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min || 1;
  const rising = up ?? series[series.length - 1]! >= series[0]!;
  const line = rising ? colors.marketGreen : colors.marketRed;
  const fill = rising ? colors.softGreen : colors.softRed;

  return (
    <View style={[styles.wrap, { height }]}>
      {series.map((v, i) => {
        const h = 4 + ((v - min) / span) * (height - 4);
        return (
          <View
            key={i}
            style={[styles.bar, { height: h, backgroundColor: fill, borderTopColor: line }]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "flex-end", gap: 1, overflow: "hidden" },
  bar: { flex: 1, borderTopWidth: 2, borderTopLeftRadius: 1, borderTopRightRadius: 1 },
});
