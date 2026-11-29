import React from 'react';
import { Star } from 'lucide-react';
import { LoyaltyTier } from '../types/crm';

export function LoyaltyBadgePill({ tier }: { tier: LoyaltyTier }) {
  const styles: Record<LoyaltyTier, string> = {
    Gold: 'holo-foil bg-amber-500/25 text-amber-300 border-amber-400/60 shadow-sm shadow-amber-500/20',
    Silver: 'holo-foil bg-slate-300/20 text-slate-100 border-slate-300/60 shadow-sm shadow-slate-300/15',
    Bronze: 'holo-foil bg-orange-700/30 text-orange-200 border-orange-500/60 shadow-sm shadow-orange-600/20',
    'Member Baru': 'bg-neutral-500/20 text-neutral-300 border-neutral-500/40',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${styles[tier]}`}
    >
      <Star className="w-3 h-3 fill-current" />
      {tier}
    </span>
  );
}
