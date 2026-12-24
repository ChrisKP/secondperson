import { AlertTriangle, CheckCircle2, Dices, Flame, ShieldAlert } from 'lucide-react';
import type { DiceRoll, OutcomeTier } from '../engine/types';

interface DiceRollToastProps {
  roll: DiceRoll;
  variant?: 'crt' | 'noir' | 'veil' | 'tactical';
  compact?: boolean;
}

function getTierIcon(tier: OutcomeTier) {
  switch (tier) {
    case 'Critical Failure':
      return <Flame className="h-3.5 w-3.5 shrink-0" />;
    case 'Failure':
      return <AlertTriangle className="h-3.5 w-3.5 shrink-0" />;
    case 'Partial Success':
      return <ShieldAlert className="h-3.5 w-3.5 shrink-0" />;
    case 'Success':
    case 'Critical Success':
      return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />;
  }
}

export function DiceRollToast({
  roll,
  variant = 'crt',
  compact = false,
}: DiceRollToastProps) {
  const isBad = roll.tier === 'Critical Failure' || roll.tier === 'Failure';
  const isPartial = roll.tier === 'Partial Success';

  let containerClass = '';
  if (variant === 'crt') {
    containerClass = isBad
      ? 'border-red-500/60 bg-red-950/60 text-red-300 font-mono-crt'
      : isPartial
        ? 'border-amber-400/60 bg-amber-950/50 text-amber-300 font-mono-crt'
        : 'border-emerald-400/60 bg-emerald-950/50 text-emerald-300 font-mono-crt';
  } else if (variant === 'noir') {
    containerClass = isBad
      ? 'border-[#8b261d]/70 bg-[#f6e3df] text-[#781f17] font-noir-body'
      : isPartial
        ? 'border-[#8a611c]/60 bg-[#f7ecd2] text-[#6d4b12] font-noir-body'
        : 'border-[#2f5238]/60 bg-[#e4eee6] text-[#23412b] font-noir-body';
  } else if (variant === 'tactical') {
    containerClass = isBad
      ? 'border-red-500/70 bg-red-950/60 text-red-200 font-mono-crt rounded-[2px]'
      : isPartial
        ? 'border-amber-500/60 bg-amber-950/45 text-amber-200 font-mono-crt rounded-[2px]'
        : 'border-emerald-500/50 bg-[#0d1412] text-emerald-300 font-mono-crt rounded-[2px]';
  } else {
    containerClass = isBad
      ? 'border-[#7a2f32]/50 bg-[#efe0df]/90 text-[#682124] font-veil-serif'
      : isPartial
        ? 'border-[#6f5732]/45 bg-[#eee6d8]/90 text-[#544023] font-veil-serif'
        : 'border-[#334b3c]/45 bg-[#e5ece7]/90 text-[#263a2e] font-veil-serif';
  }

  return (
    <div
      className={`inline-flex items-center gap-2 rounded border ${containerClass} ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1.5 text-xs shadow-sm'
      }`}
      role="status"
      aria-live="polite"
    >
      <Dices className={compact ? 'h-3 w-3 shrink-0 opacity-80' : 'h-3.5 w-3.5 shrink-0 opacity-80'} />
      <span className="font-semibold tracking-wide">
        d20: {roll.die}
      </span>
      <span className="opacity-50">|</span>
      <span className="uppercase tracking-wider opacity-80">
        {roll.risk} ({roll.threshold}+)
      </span>
      <span className="opacity-50">|</span>
      <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-wide">
        {getTierIcon(roll.tier)}
        {roll.tier}
      </span>
    </div>
  );
}
