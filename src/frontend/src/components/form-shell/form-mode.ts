/**
 * How a screen shows its create/edit form. Set per screen, where the screen
 * is routed (src/app/router.tsx):
 *
 *   { path: 'items', element: <ItemsPage formMode="drawer" /> }
 *
 *   'page'    its own URL (/items/new, /items/:id/edit). Best for long forms,
 *             and the only option that gets a full-width layout on a phone.
 *   'modal'   centred dialog over the list. Good for short forms.
 *   'drawer'  panel sliding in from the right; the list stays visible beside
 *             it on a wide screen.
 *
 * Kept apart from FormShell.tsx because React Fast Refresh only hot-updates
 * files that export components and nothing else.
 */
export type FormMode = 'page' | 'modal' | 'drawer'

export const DEFAULT_FORM_MODE: FormMode = 'modal'
