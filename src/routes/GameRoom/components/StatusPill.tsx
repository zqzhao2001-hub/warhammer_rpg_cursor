import { clsx } from 'clsx';

export function StatusPill({
  label,
  value,
  tone = 'gold',
}: {
  label: string;
  value: string;
  tone?: 'gold' | 'blood' | 'steel';
}) {
  return (
    <div className="flex items-center gap-1 border border-imperial-gold/30 rounded-sm px-2 py-0.5 bg-imperial-black/60">
      <span className="text-[9px] text-imperial-gold/60 tracking-widest">{label}</span>
      <span
        className={clsx(
          'text-sm font-mono',
          tone === 'gold' && 'text-imperial-gold',
          tone === 'blood' && 'text-red-400',
          tone === 'steel' && 'text-imperial-parchment'
        )}
      >
        {value}
      </span>
    </div>
  );
}
