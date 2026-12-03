/**
 * `cn` - the one helper every shadcn component imports.
 *
 * The shadcn CLI creates this file for you. It is here so you can see what it
 * does, because it solves a problem Tailwind has that is not obvious:
 *
 *   <Button className="bg-red-500" />   // Button already has bg-primary
 *
 * Both classes land on the element, and which one wins is decided by their
 * order in the compiled CSS file - not by the order you wrote them. So the
 * override silently does nothing, or works until you add an unrelated class
 * somewhere else.
 *
 * clsx           joins class names, skipping false/null/undefined
 * twMerge        resolves CONFLICTS, last one winning: "bg-red-500" beats
 *                "bg-primary" because it knows both set background-color
 *
 * That is why `<Button className="w-full">` works predictably below.
 */
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** "Warehouse Admin" -> "WA", "admin" -> "A". For avatars. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = words.at(0)?.charAt(0) ?? ''
  const last = words.length > 1 ? (words.at(-1)?.charAt(0) ?? '') : ''
  return (first + last).toUpperCase() || '?'
}
