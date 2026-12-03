/**
 * Card - a bordered surface with optional header, content and footer.
 *
 *   <CardGrid>
 *     <Card>
 *       <CardHeader>
 *         <CardTitle>Account</CardTitle>
 *         <CardDescription>Who is signed in</CardDescription>
 *         <CardAction><button>Edit</button></CardAction>
 *       </CardHeader>
 *       <CardContent>...</CardContent>
 *       <CardFooter>...</CardFooter>
 *     </Card>
 *   </CardGrid>
 *
 * Every part is optional; a bare <Card> with <CardContent> is fine.
 * Names and slots match shadcn's Card, so swapping to it later is a rename.
 *
 * Styles live in src/styles/card.css - including how the card responds to
 * its own width. Any utility passed as className overrides them.
 *
 * No state, context, effects or resize listeners: each part is one plain
 * element, so a card costs the same to render as the <div> it replaces.
 */
import type { CSSProperties, HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

type DivProps = HTMLAttributes<HTMLDivElement>

export function Card({ className, ...props }: DivProps) {
  return <div className={cn('card', className)} {...props} />
}

/** Title + description; an optional CardAction moves top-right on a wide card. */
export function CardHeader({ className, ...props }: DivProps) {
  return <div className={cn('card-header', className)} {...props} />
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  // h2: a page has one h1 (the page title) and cards are its sections.
  return <h2 className={cn('card-title', className)} {...props} />
}

export function CardDescription({
  className,
  ...props
}: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('card-description', className)} {...props} />
}

/** Buttons or links in the header. Placement is handled in card.css. */
export function CardAction({ className, ...props }: DivProps) {
  return <div className={cn('card-action', className)} {...props} />
}

export function CardContent({ className, ...props }: DivProps) {
  return <div className={cn('card-content', className)} {...props} />
}

/** Stacks full-width on a narrow card, a row on a wide one. */
export function CardFooter({ className, ...props }: DivProps) {
  return <div className={cn('card-footer', className)} {...props} />
}

interface CardGridProps extends DivProps {
  /** Narrowest a card may get before the grid drops a column. Default 16rem. */
  minCardWidth?: string
}

export function CardGrid({ minCardWidth, className, style, ...props }: CardGridProps) {
  return (
    <div
      className={cn('card-grid', className)}
      // Only set when overridden, so the common case passes no style object.
      style={
        minCardWidth ? ({ ...style, '--card-min': minCardWidth } as CSSProperties) : style
      }
      {...props}
    />
  )
}
