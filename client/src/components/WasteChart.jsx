import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDate } from "../utils/format";
import "./WasteChart.css";

const AXIS_TICK = { fill: "var(--text-muted)", fontSize: 12 };

/** "2026-12-03" becomes "3 Dec" (the year is left out to save space). */
function shortDate(dateText) {
  return formatDate(dateText).replace(/ \d{4}$/, "");
}

/**
 * days: one entry per day, like { date, eaten, donated, saved, wasted }
 * unit: the unit these numbers are in, for example "kg"
 */
function WasteChart({ days, unit }) {
  return (
    <figure className="waste-chart">
      <figcaption className="waste-chart-caption">
        Food saved and wasted per day, last {days.length} days (in {unit})
      </figcaption>

      <ResponsiveContainer width="100%" height={320}>
        <BarChart
          data={days}
          margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
          barCategoryGap="20%"
        >
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={shortDate}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            minTickGap={24}
          />
          <YAxis
            width="auto"
            allowDecimals
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            labelFormatter={(label) => formatDate(label)}
            formatter={(value, name) => [`${value} ${unit}`, name]}
            contentStyle={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 8,
            }}
            labelStyle={{ color: "var(--text)", fontWeight: 600 }}
            itemStyle={{ color: "var(--text)" }}
            cursor={{ fill: "var(--bg)", opacity: 0.6 }}
          />
          <Legend
            formatter={(value) => (
              <span style={{ color: "var(--text)" }}>{value}</span>
            )}
          />
          <Bar
            dataKey="saved"
            name="Saved (eaten + donated)"
            fill="var(--tone-blue)"
            radius={[3, 3, 0, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          />
          <Bar
            dataKey="wasted"
            name="Wasted"
            fill="var(--tone-red)"
            radius={[3, 3, 0, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </figure>
  );
}

export default WasteChart;