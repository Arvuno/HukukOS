import { type HTMLAttributes, type ReactNode } from 'react';
import { cn } from './cn.js';

export interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
}

export function Card({ title, description, footer, className, children, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-lg border border-neutral-200 bg-white shadow-sm',
        'dark:border-neutral-800 dark:bg-neutral-950',
        className,
      )}
      {...rest}
    >
      {(title || description) && (
        <div className="border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
          {title && <h3 className="text-base font-semibold">{title}</h3>}
          {description && <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">{description}</p>}
        </div>
      )}
      <div className="px-5 py-4">{children}</div>
      {footer && (
        <div className="border-t border-neutral-200 px-5 py-3 dark:border-neutral-800">{footer}</div>
      )}
    </div>
  );
}
