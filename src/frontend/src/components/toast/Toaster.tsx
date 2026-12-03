/**
 * App-wide toasts - short messages that appear bottom-right and dismiss
 * themselves ("Item deleted", "Saved").
 *
 * Mounted once in src/app/providers.tsx. Anywhere below it:
 *
 *   const toast = useToast()
 *   toast.success('Item deleted', 'SKU-001 - Drill')
 *   toast.error('Delete failed', err.message)
 *
 * Built on Base UI's Toast (@base-ui/react), which is unstyled - every look
 * comes from src/styles/toast.css - and provides:
 *
 *   - a live region: screen readers announce each toast (errors urgently)
 *   - the timer pauses while hovered or focused, so it can be read
 *   - swipe right / down to dismiss on touch, F6 jumps focus to the toasts
 *   - exit animation: kept mounted until [data-ending-style] finishes
 *
 * Because the provider sits above the router, a toast survives navigation:
 * save on /items/new, land on /items, the toast is still there.
 */
import { Toast } from '@base-ui/react/toast'
import { Check, ExclamationMark, X } from '@phosphor-icons/react'
import type { ReactNode } from 'react'

export function Toaster({ children }: { children: ReactNode }) {
  return (
    <Toast.Provider limit={4}>
      {children}
      <Toast.Portal>
        <Toast.Viewport className="toast-viewport">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}

function ToastList() {
  const { toasts } = Toast.useToastManager()

  return toasts.map((toast) => (
    <Toast.Root key={toast.id} toast={toast} className="toast">
      <span aria-hidden className="toast-icon">
        {toast.type === 'error' ? (
          <ExclamationMark weight="bold" />
        ) : (
          <Check weight="bold" />
        )}
      </span>
      <div className="toast-body">
        <Toast.Title className="toast-title" />
        <Toast.Description className="toast-description" />
      </div>
      <Toast.Close className="toast-close" aria-label="Dismiss">
        <X aria-hidden className="size-4" />
      </Toast.Close>
    </Toast.Root>
  ))
}
