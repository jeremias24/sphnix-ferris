/**
 * A small panel that opens from a button - filters, a help note, a preview.
 *
 *   <Popover
 *     trigger={<button type="button" className="btn btn-outline btn-sm">Filters</button>}
 *     title="Filter items"
 *   >
 *     <SelectField ... />
 *   </Popover>
 *
 * Built on Base UI's Popover (@base-ui/react): click to open, Esc or a click
 * outside to close, focus returns to the button. Unlike a Tooltip it works
 * on touch screens and its content can be interactive.
 *
 * `trigger` must be a <button>; Base UI renders it in place of its own.
 * Styles: src/styles/popover.css.
 */
import { Popover as BasePopover } from '@base-ui/react/popover'
import { cn } from '@/lib/utils'

interface PopoverProps {
  trigger: React.ReactElement
  title?: string
  children: React.ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  className?: string
}

export function Popover({
  trigger,
  title,
  children,
  side = 'bottom',
  align = 'start',
  className,
}: PopoverProps) {
  return (
    <BasePopover.Root>
      <BasePopover.Trigger render={trigger} />
      <BasePopover.Portal>
        <BasePopover.Positioner
          side={side}
          align={align}
          sideOffset={8}
          className="popover-positioner"
        >
          <BasePopover.Popup className={cn('popover', className)}>
            {title && (
              <BasePopover.Title className="popover-title">{title}</BasePopover.Title>
            )}
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  )
}
