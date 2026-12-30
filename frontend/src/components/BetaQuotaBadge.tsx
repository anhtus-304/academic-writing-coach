"use client";

type BetaQuotaBadgeProps = {
  used?: number;
  limit?: number;
};

export function BetaQuotaBadge({ used = 0, limit = 50 }: BetaQuotaBadgeProps) {
  return (
    <div
      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
      title="Hạn mức sử dụng trong giai đoạn beta"
    >
      <span>Beta quota</span>
      <strong className="text-slate-900">{used}/{limit}</strong>
    </div>
  );
}
