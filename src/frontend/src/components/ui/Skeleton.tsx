/**
 * Skeleton - a pulsing placeholder shown while content loads.
 *
 *   <Skeleton className="h-4 w-32" />            a block of any size
 *   <SkeletonText lines={3} />                   a paragraph
 *   <Skeleton variant="circle" className="size-8" />  an avatar
 *
 * Base UI has no Skeleton, so this is a plain element. Styles live in
 * src/styles/skeleton.css; size it with utilities at the call site.
 *
 * aria-hidden: a screen reader should hear "loading" once from the region
 * (aria-busy on the container), not one announcement per grey bar.
 */
import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'block' | 'text' | 'circle'
}

export function Skeleton({ variant = 'block', className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden
      className={cn(
        'skeleton',
        variant === 'text' && 'skeleton-text',
        variant === 'circle' && 'skeleton-circle',
        className,
      )}
      {...props}
    />
  )
}

/** Several text lines; the last is shorter so it reads as a paragraph. */
export function SkeletonText({
  lines = 3,
  className,
}: {
  lines?: number
  className?: string
}) {
  return (
    <div className={cn('space-y-2', className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton
          key={i}
          variant="text"
          className={i === lines - 1 ? 'w-2/3' : undefined}
        />
      ))}
    </div>
  )
}
