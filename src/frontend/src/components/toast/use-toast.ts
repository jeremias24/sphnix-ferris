/**
 * Show a toast from any component below <Toaster> (see Toaster.tsx).
 *
 *   const toast = useToast()
 *   toast.success('Item saved')
 *   toast.error('Delete failed', err.message)
 *
 * A thin layer over Base UI's useToastManager: `type` drives the colour
 * (data-type in toast.css), and errors are announced urgently and stay a
 * little longer, since they usually need reading.
 *
 * Kept out of Toaster.tsx so that file exports only components - mixing in
 * a hook breaks Vite's fast refresh for it.
 */
import { Toast } from '@base-ui/react/toast'
import { useMemo } from 'react'

export function useToast() {
  // add/close are stable store methods; the manager object itself is not
  // (it changes with every toast), so depend on the methods only. That keeps
  // the result safe in a useCallback / useEffect dependency list.
  const { add, close } = Toast.useToastManager()

  return useMemo(
    () => ({
      success: (title: string, description?: string) =>
        add({ type: 'success', title, description }),
      error: (title: string, description?: string) =>
        add({
          type: 'error',
          title,
          description,
          priority: 'high',
          timeout: 8000,
        }),
      close,
    }),
    [add, close],
  )
}
