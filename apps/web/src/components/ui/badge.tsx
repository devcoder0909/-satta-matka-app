import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default: 'border-[#1D4B7A] bg-[#004A77] text-[#C2E7FF]',
        secondary: 'border-[#3C4043] bg-[#282A2F] text-[#C4C7C5]',
        success: 'border-[#1F5A36] bg-[#0F3820] text-[#6DD58C]',
        warning: 'border-[#594414] bg-[#3A2C0F] text-[#FDD663]',
        destructive: 'border-[#69231F] bg-[#410E0B] text-[#F2B8B5]',
        outline: 'border-[#3C4043] bg-transparent text-[#E3E3E3]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
