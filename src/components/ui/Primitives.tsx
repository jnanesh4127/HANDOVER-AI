import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', type = 'button', ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary: 'bg-[#4338CA] text-white hover:bg-[#3730A3] shadow-xs',
      secondary: 'bg-[#2563EB] text-white hover:bg-[#1D4ED8] shadow-xs',
      outline: 'bg-white text-[#111827] border border-slate-200 hover:bg-slate-50',
      ghost: 'bg-transparent text-[#64748B] hover:text-[#111827] hover:bg-slate-100',
      danger: 'bg-[#DC2626] text-white hover:bg-[#B91C1C] shadow-xs',
    };
    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-8 px-3 text-xs',
      md: 'h-9 px-4 text-sm',
      lg: 'h-11 px-6 text-sm',
    };
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA] disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
          variants[variant],
          sizes[size],
          className,
        )}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)]',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#111827] placeholder:text-slate-400 focus:outline-none focus:border-[#4338CA] focus:ring-2 focus:ring-[#4338CA]/15 transition-colors',
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-slate-400 focus:outline-none focus:border-[#4338CA] focus:ring-2 focus:ring-[#4338CA]/15 transition-colors',
        className,
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-[#111827] focus:outline-none focus:border-[#4338CA] focus:ring-2 focus:ring-[#4338CA]/15 transition-colors',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function ProgressBar({
  value,
  tone = 'indigo',
  className,
}: {
  value: number;
  tone?: 'indigo' | 'green' | 'amber' | 'red';
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const color =
    tone === 'green'
      ? 'bg-[#16A34A]'
      : tone === 'amber'
        ? 'bg-[#F59E0B]'
        : tone === 'red'
          ? 'bg-[#DC2626]'
          : 'bg-[#4338CA]';

  return (
    <div className={cn('w-full h-2 bg-slate-100 rounded-full overflow-hidden', className)}>
      <div
        className={cn('h-full rounded-full transition-all duration-300', color)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
      <div className="w-11 h-11 rounded-lg bg-slate-100 text-[#4338CA] flex items-center justify-center mb-3">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[#111827] mb-1">{title}</h3>
      <p className="text-sm text-[#64748B] max-w-md mb-4">{description}</p>
      {action}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 animate-pulse">
      <div className="h-3 w-24 bg-slate-200 rounded mb-3" />
      <div className="h-7 w-16 bg-slate-200 rounded" />
    </div>
  );
}
