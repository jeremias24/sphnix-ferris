/**
 * A yes/no confirmation before a destructive or irreversible action.
 *
 *   <ConfirmDialog
 *     open={target !== null}
 *     tone="danger"
 *     title="Delete item?"
 *     description="You can restore it later from the Deleted filter."
 *     confirmLabel="Delete"
 *     onConfirm={() => deleteItem(target.id)}
 *     onClose={() => setTarget(null)}
 *   />
 *
 * Built on Base UI's AlertDialog (@base-ui/react), which differs from Dialog
 * in what matters here: a backdrop click does NOT dismiss it, and screen
 * readers announce it as an alert. Esc and Cancel close it. Styles live in
 * src/styles/confirm-dialog.css.
 *
 * onConfirm may return a promise. While it runs, both buttons are disabled
 * and the confirm button shows `pendingLabel`, so a double click cannot fire
 * the action twice. The dialog closes once it settles - handle errors in
 * onConfirm itself (e.g. set an alert on the page).
 *
 * Keep showing the same title/description while closing: the content stays
 * mounted for the exit animation, so clearing the caller's state on close
 * would blank the text mid-fade. Pass values captured when it opened.
 */
import { useState } from 'react'
import { AlertDialog } from '@base-ui/react/alert-dialog'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description?: React.ReactNode
  confirmLabel?: string
  pendingLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'default'
  onConfirm: () => void | Promise<unknown>
  onClose: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  pendingLabel = 'Working...',
  cancelLabel = 'Cancel',
  tone = 'default',
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const [pending, setPending] = useState(false)

  async function handleConfirm() {
    setPending(true)
    try {
      await onConfirm()
    } finally {
      setPending(false)
      onClose()
    }
  }

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        // Esc mid-request would close the dialog while the action still
        // runs; ignore it until the request settles.
        if (!next && !pending) onClose()
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="confirm-dialog-backdrop" />
        <AlertDialog.Popup
          className={`confirm-dialog ${tone === 'danger' ? 'confirm-dialog-danger' : ''}`}
        >
          <div className="confirm-dialog-intro">
            <span aria-hidden className="confirm-dialog-icon">
              !
            </span>
            <div>
              <AlertDialog.Title className="confirm-dialog-title">
                {title}
              </AlertDialog.Title>
              {description && (
                <AlertDialog.Description className="confirm-dialog-description">
                  {description}
                </AlertDialog.Description>
              )}
            </div>
          </div>

          <div className="confirm-dialog-actions">
            <AlertDialog.Close className="btn btn-outline" disabled={pending}>
              {cancelLabel}
            </AlertDialog.Close>
            <button
              type="button"
              className={`btn ${tone === 'danger' ? 'btn-destructive' : 'btn-primary'}`}
              disabled={pending}
              onClick={handleConfirm}
            >
              {pending ? pendingLabel : confirmLabel}
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
