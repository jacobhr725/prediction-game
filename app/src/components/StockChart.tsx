/**
 * Brokerage-style value chart (SVG). Smooth line + gradient fill, dotted price gridlines,
 * a right-side price axis, a time axis, a live-value tag, an end dot, and optional event
 * markers. Supports a single line (player) or multi-line overlay (draft class / team).
 */
import { useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import { colors } from "../theme";

export interface ChartLine {
  id: string;
  name: string;
  color: string;
  values: number[];
}
export interface ChartEvent {
  index: number; // position along the primary line
  label: string;
  color: string;
}

const PAD_L = 8;
const PAD_R = 54;
const PAD_T = 18;
const PAD_B = 22;

export function StockChart({
  lines,
  height = 240,
  xLabels = [],
  events = [],
  fill = true,
  valueSuffix = "",
}: {
  lines: ChartLine[];
  height?: number;
  xLabels?: string[];
  events?: ChartEvent[];
  fill?: boolean;
  valueSuffix?: string;
}) {
  const [w, setW] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);

  const plotW = Math.max(0, w - PAD_L - PAD_R);
  const plotH = height - PAD_T - PAD_B;

  const all = lines.flatMap((l) => l.values);
  let lo = all.length ? Math.min(...all) : 0;
  let hi = all.length ? Math.max(...all) : 1;
  const padV = (hi - lo) * 0.1 || 1;
  lo -= padV;
  hi += padV;
  const span = hi - lo || 1;

  const xAt = (i: number, n: number) => PAD_L + (n <= 1 ? 0 : (i / (n - 1)) * plotW);
  const yAt = (v: number) => PAD_T + (1 - (v - lo) / span) * plotH;

  const lineFor = (vals: number[]) =>
    vals.map((v, i) => `${i === 0 ? "M" : "L"} ${xAt(i, vals.length).toFixed(1)} ${yAt(v).toFixed(1)}`).join(" ");
  const areaFor = (vals: number[]) =>
    `${lineFor(vals)} L ${xAt(vals.length - 1, vals.length).toFixed(1)} ${(PAD_T + plotH).toFixed(1)} ` +
    `L ${xAt(0, vals.length).toFixed(1)} ${(PAD_T + plotH).toFixed(1)} Z`;

  const TICKS = 4;
  const tickVals = Array.from({ length: TICKS + 1 }, (_, k) => lo + span * (k / TICKS));

  const primary = lines[0];
  const single = lines.length === 1 && !!primary;
  const showFill = fill && single;
  const last = primary ? primary.values[primary.values.length - 1] ?? 0 : 0;
  const first = primary ? primary.values[0] ?? 0 : 0;
  const rising = last >= first;

  return (
    <View onLayout={onLayout} style={[styles.wrap, { height }]}>
      {w > 0 ? (
        <Svg width={w} height={height}>
          <Defs>
            {primary ? (
              <LinearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={primary.color} stopOpacity="0.22" />
                <Stop offset="1" stopColor={primary.color} stopOpacity="0.02" />
              </LinearGradient>
            ) : null}
          </Defs>

          {/* dotted price gridlines */}
          {tickVals.map((tv, k) => (
            <Line
              key={`g${k}`}
              x1={PAD_L}
              y1={yAt(tv)}
              x2={PAD_L + plotW}
              y2={yAt(tv)}
              stroke={colors.hairline}
              strokeWidth={1}
              strokeDasharray="1 5"
            />
          ))}
          {/* right-side price axis */}
          {tickVals.map((tv, k) => (
            <SvgText key={`t${k}`} x={PAD_L + plotW + 6} y={yAt(tv) + 3} fontSize={9} fill={colors.faint}>
              {tv.toFixed(0)}
            </SvgText>
          ))}

          {/* area fill (single line) */}
          {showFill && primary ? <Path d={areaFor(primary.values)} fill="url(#areaFill)" /> : null}

          {/* the line(s) */}
          {lines.map((l) => (
            <Path
              key={l.id}
              d={lineFor(l.values)}
              fill="none"
              stroke={l.color}
              strokeWidth={single ? 2 : 1.4}
              strokeOpacity={single ? 1 : 0.85}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}

          {/* event markers on the primary line */}
          {primary
            ? events.map((ev, i) => (
                <Circle
                  key={`e${i}`}
                  cx={xAt(ev.index, primary.values.length)}
                  cy={yAt(primary.values[ev.index] ?? lo)}
                  r={4}
                  fill={ev.color}
                  stroke={colors.paperPure}
                  strokeWidth={1.5}
                />
              ))
            : null}

          {/* end dot + live value tag (single line) */}
          {single && primary ? (
            <>
              <Circle
                cx={xAt(primary.values.length - 1, primary.values.length)}
                cy={yAt(last)}
                r={4}
                fill={primary.color}
              />
              <Rect
                x={PAD_L + plotW + 2}
                y={yAt(last) - 9}
                width={PAD_R - 4}
                height={18}
                rx={4}
                fill={rising ? colors.marketGreenDark : colors.marketRedDark}
              />
              <SvgText
                x={PAD_L + plotW + 2 + (PAD_R - 4) / 2}
                y={yAt(last) + 4}
                fontSize={9.5}
                fontWeight="700"
                fill={colors.paperPure}
                textAnchor="middle"
              >
                {last.toFixed(1)}
                {valueSuffix}
              </SvgText>
            </>
          ) : null}

          {/* time axis */}
          {xLabels.map((lab, k) => {
            const x = PAD_L + (xLabels.length <= 1 ? 0 : (k / (xLabels.length - 1)) * plotW);
            const anchor = k === 0 ? "start" : k === xLabels.length - 1 ? "end" : "middle";
            return (
              <SvgText key={`x${k}`} x={x} y={height - 6} fontSize={9} fill={colors.faint} textAnchor={anchor}>
                {lab}
              </SvgText>
            );
          })}
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", overflow: "hidden" },
});
