import { ReactNode } from 'react';

interface Props {
  label: string;
  value: string | number;
  sub?: string;
  icon: ReactNode;
  color?: 'green' | 'blue' | 'orange' | 'purple';
  trend?: number | null;
}

const colorMap = {
  green:  { icon: 'bg-brand-500/10 text-brand-400',  glow: 'shadow-brand-500/10' },
  blue:   { icon: 'bg-blue-500/10 text-blue-400',    glow: 'shadow-blue-500/10' },
  orange: { icon: 'bg-orange-500/10 text-orange-400', glow: 'shadow-orange-500/10' },
  purple: { icon: 'bg-violet-500/10 text-violet-400', glow: 'shadow-violet-500/10' },
};

export default function StatCard({ label, value, sub, icon, color = 'green', trend }: Props) {
  const c = colorMap[color];
  return (
    <div className={`card hover:border-gray-700 transition-all duration-300 shadow-lg ${c.glow}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-400 font-medium">{label}</p>
          <p className="text-2xl font-bold text-white mt-1">{value}</p>
          {sub && <p className="text-xs text-gray-500 mt-0.5">{sub}</p>}
          {trend !== undefined && trend !== null && (
            <p className={`text-xs mt-1 font-medium ${trend >= 0 ? 'text-brand-400' : 'text-red-400'}`}>
              {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)} kg this month
            </p>
          )}
        </div>
        <div className={`p-3 rounded-xl ${c.icon}`}>{icon}</div>
      </div>
    </div>
  );
}
