import { clsx } from 'clsx';

export function Aquila({
  size = 64,
  className,
  glowing = false,
}: {
  size?: number;
  className?: string;
  glowing?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={clsx(
        'text-imperial-gold drop-shadow-[0_0_8px_rgba(201,161,74,0.4)]',
        glowing && 'animate-flicker',
        className
      )}
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g stroke="currentColor" strokeWidth="0.5">
        {/* 左翅 */}
        <path d="M60 40 C 50 35, 35 35, 20 40 C 25 42, 30 46, 32 50 C 22 48, 15 52, 10 58 C 18 58, 26 60, 32 64 C 22 68, 15 76, 12 82 C 22 76, 34 72, 44 72 C 42 76, 42 80, 44 84 L 60 68 Z" />
        {/* 右翅 */}
        <path d="M60 40 C 70 35, 85 35, 100 40 C 95 42, 90 46, 88 50 C 98 48, 105 52, 110 58 C 102 58, 94 60, 88 64 C 98 68, 105 76, 108 82 C 98 76, 86 72, 76 72 C 78 76, 78 80, 76 84 L 60 68 Z" />
        {/* 身体 */}
        <path d="M56 38 L 60 30 L 64 38 L 64 68 L 60 72 L 56 68 Z" />
        {/* 双头 */}
        <circle cx="52" cy="34" r="5" />
        <circle cx="68" cy="34" r="5" />
        <path d="M48 34 L 44 30 L 48 36 Z M72 34 L 76 30 L 72 36 Z" />
        {/* 中心骷髅（简化） */}
        <circle cx="60" cy="54" r="6" fill="#1a0808" stroke="currentColor" strokeWidth="1" />
        <circle cx="58" cy="53" r="1" fill="currentColor" />
        <circle cx="62" cy="53" r="1" fill="currentColor" />
      </g>
    </svg>
  );
}

export function InquisitionSigil({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={clsx('text-imperial-bloodBright', className)}
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M50 12 L 54 42 L 88 50 L 54 58 L 50 88 L 46 58 L 12 50 L 46 42 Z" />
      <circle cx="50" cy="50" r="8" fill="#0a0605" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function ChaosStar({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={clsx('text-chaos-khorne', className)}
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <line x1="50" y1="5" x2="50" y2="95" />
        <line x1="5" y1="50" x2="95" y2="50" />
        <line x1="15" y1="15" x2="85" y2="85" />
        <line x1="85" y1="15" x2="15" y2="85" />
        <line x1="50" y1="5" x2="25" y2="40" />
        <line x1="50" y1="5" x2="75" y2="40" />
        <line x1="50" y1="95" x2="25" y2="60" />
        <line x1="50" y1="95" x2="75" y2="60" />
      </g>
      <circle cx="50" cy="50" r="10" fill="#0a0605" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
