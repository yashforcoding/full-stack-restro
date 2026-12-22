import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface EyebrowProps {
  children: ReactNode;
  className?: string;
  align?: 'left' | 'center';
}

export function Eyebrow({ children, className, align = 'left' }: EyebrowProps) {
  return (
    <div
      className={cn(
        'flex items-center gap-4',
        align === 'center' && 'justify-center',
        className,
      )}
    >
      <span className="h-px w-8 bg-gold/60 sm:w-10" aria-hidden="true" />
      <span className="eyebrow">{children}</span>
      {align === 'center' && <span className="h-px w-8 bg-gold/60 sm:w-10" aria-hidden="true" />}
    </div>
  );
}
