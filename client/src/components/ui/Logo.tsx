import { useId } from 'react';
import { cn } from '../../lib/utils';

interface LogoProps {
  className?: string;
  showTagline?: boolean;
}

export function FlameMark({ className }: { className?: string }) {
  const gradientId = `flame-${useId().replace(/:/g, '')}`;
  return (
    <svg
      viewBox="0 0 36 44"
      aria-hidden="true"
      className={cn('shrink-0', className)}
      fill="none"
    >
      <defs>
        <linearGradient id={gradientId} x1="8" y1="2" x2="30" y2="42" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E9B872" />
          <stop offset="0.55" stopColor="#C56B3D" />
          <stop offset="1" stopColor="#8B3B1F" />
        </linearGradient>
      </defs>
      <path
        d="M20.6 2.5c1.6 7 11.6 11.8 11.6 23.8 0 9.8-5.4 16-12.2 16s-12.2-6.2-12.2-16c0-5.5 2.2-8.8 5-12.2.3 4 1.9 6.2 3.8 7.4C16.7 14.3 18 7 20.6 2.5Z"
        fill={`url(#${gradientId})`}
      />
      <path
        d="M20 25.4c2.2 3.4 4.8 5.4 4.8 9.4 0 4.3-2.1 7-4.8 7s-4.8-2.7-4.8-7c0-4 2.6-6 4.8-9.4Z"
        fill="#080706"
        fillOpacity="0.84"
      />
      <circle cx="31" cy="9" r="1.2" fill="#E9B872" />
    </svg>
  );
}

export function Logo({ className, showTagline = true }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-3', className)}>
      <FlameMark className="h-9 w-auto" />
      <span className="flex flex-col leading-none">
        <span className="whitespace-nowrap font-serif text-[1.35rem] font-medium tracking-[0.12em] text-cream sm:text-[1.5rem]">
          EMBER <span className="text-copper">&amp;</span> SPICE
        </span>
        {showTagline && (
          <span className="mt-1.5 hidden text-[7.5px] font-medium uppercase tracking-ultra text-smoke xs:block sm:text-[8px]">
            Wood-Fired Kitchen · Mumbai
          </span>
        )}
      </span>
    </span>
  );
}
