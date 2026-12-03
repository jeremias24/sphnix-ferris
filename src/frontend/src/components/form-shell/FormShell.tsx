/**
 * A form host shown as a modal or a drawer, over the current page.
 *
 *   <FormShell variant="drawer" open={open} title="Edit item" onClose={close}>
 *     <ItemForm ... />
 *   </FormShell>
 *
 * Built on Base UI's Dialog (@base-ui/react), which is unstyled - every look
 * comes from src/styles/form-shell.css - and provides:
 *
 *   - focus moved inside and trapped there, returned to the trigger on close
 *   - Esc to close, page scroll locked, background inert for screen readers
 *   - enter AND exit animations: it keeps the popup mounted until the CSS
 *     transition on [data-ending-style] has finished, then unmounts it. A
 *     native <dialog> cannot animate its close reliably across browsers.
 *
 * A click on the backdrop does NOT close it (disablePointerDismissal) - one
 * stray click would throw away a half-filled form. Esc and the × button do.
 *
 * The content unmounts once the close animation ends, so each open starts
 * with a fresh form.
 */
import { Dialog } from '@base-ui/react/dialog'
import { X } from '@phosphor-icons/react'

interface FormShellProps {
  variant: 'modal' | 'drawer'
  open: boolean
  title: string
  onClose: () => void
  children: React.ReactNode
}

export function FormShell({ variant, open, title, onClose, children }: FormShellProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      disablePointerDismissal
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="form-shell-backdrop" />
        <Dialog.Popup className={`form-shell form-shell-${variant}`}>
          <header className="form-shell-header">
            <Dialog.Title className="form-shell-title">{title}</Dialog.Title>
            <Dialog.Close className="btn btn-ghost btn-icon" aria-label="Close">
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </header>

          <div className="form-shell-body">{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
