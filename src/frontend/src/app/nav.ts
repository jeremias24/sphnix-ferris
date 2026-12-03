/**
 * The app's pages, as data. Built from this: the sidebar, the phone menu
 * (AppLayout) and the command palette's "Pages" group - so adding a page is
 * one entry here plus its route in router.tsx.
 *
 * When you add role-based access, filter this array in one place.
 */
import { Package, SquaresFour, type Icon } from '@phosphor-icons/react'

export interface NavItem {
  to: string
  label: string
  icon: Icon
  /** `end` stops the index route matching every URL - see below. */
  end?: boolean
  /** Extra words the command palette matches, e.g. "products" for Items. */
  keywords?: string
}

export const NAV_ITEMS: NavItem[] = [
  // Without `end`, a NavLink to "/" is "active" on EVERY page, because every
  // path starts with "/". This is the single most common NavLink bug.
  {
    to: '/',
    label: 'Dashboard',
    icon: SquaresFour,
    end: true,
    keywords: 'home overview kpi',
  },
  {
    to: '/items',
    label: 'Items',
    icon: Package,
    keywords: 'products sku inventory stock',
  },
]
