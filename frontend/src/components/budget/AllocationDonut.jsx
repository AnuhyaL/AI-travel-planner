import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatCurrency } from "../../lib/format.js";

function DonutTooltip({ active, payload, currency }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-xl border border-sand bg-white px-3 py-2 text-xs shadow-card">
      <p className="flex items-center gap-2 font-semibold text-navy">
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: row.color }} aria-hidden="true" />
        {row.label}
      </p>
      <p className="mt-0.5 text-navy-muted">
        {formatCurrency(row.amount, currency)} · {row.percent.toFixed(0)}%
      </p>
    </div>
  );
}

/** Donut of the estimated budget split. Center shows the total. */
export default function AllocationDonut({ allocation, total, currency }) {
  const data = allocation.filter((a) => a.amount > 0);
  return (
    <div className="relative h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="amount"
            nameKey="label"
            innerRadius="64%"
            outerRadius="92%"
            startAngle={90}
            endAngle={-270}
            stroke="#ffffff"
            strokeWidth={2}
            cornerRadius={4}
            isAnimationActive
          >
            {data.map((row) => (
              <Cell key={row.key} fill={row.color} />
            ))}
          </Pie>
          <Tooltip content={<DonutTooltip currency={currency} />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs text-navy-muted">Total budget</span>
        <span className="font-display text-2xl font-semibold">{formatCurrency(total, currency)}</span>
      </div>
    </div>
  );
}
