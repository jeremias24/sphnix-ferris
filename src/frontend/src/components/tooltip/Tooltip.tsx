/**
 * A short hint shown on hover or keyboard focus.
 *
 *   <Tooltip content="Delete item">
 *     <button type="button" className="btn btn-danger btn-sm" aria-label="Delete">✕</button>
 *   </Tooltip>
 *
 * Built on Base UI's Tooltip (@base-ui/react). The child becomes the trigger
 * through Base UI's `render` prop, so no extra wrapper element is added -
 * pass a real <button> (or <a>) so it can take keyboard focus.
 *
 * Tooltips never open on touch screens. Keep them for extra clarity only:
 * an icon-only button still needs its own aria-label, and anything a user
 * must read belongs on the page or in a <Popover>.
 *
 * Styles: src/styles/tooltip.css.
 */
import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip'

interface TooltipProps {
  content: React.ReactNode
  /** The trigger. Must be a single element that can hold focus. */
  children: React.ReactElement
  side?: 'top' | 'right' | 'bottom' | 'left'
}

export function Tooltip({ content, children, side = 'top' }: TooltipProps) {
  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger render={children} />
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner side={side} sideOffset={6} className="tooltip-positioner">
          <BaseTooltip.Popup className="tooltip">{content}</BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  )
}
