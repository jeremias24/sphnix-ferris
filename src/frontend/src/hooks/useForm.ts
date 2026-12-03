/**
 * A small controlled-form hook. This is the useState lesson in practice.
 *
 * No react-hook-form, no Formik. Those are good libraries, but they hide the
 * one thing worth understanding first: in React the INPUT DOES NOT OWN ITS
 * VALUE. Your state does. The input is told what to show and reports what was
 * typed. That is "controlled", and it is why `value` and `onChange` always
 * travel together.
 *
 * Generic over the field shape so `values.email` is typed, not `any`.
 */
import { useCallback, useState } from 'react'

export function useForm<T extends object>(initial: T) {
  const [values, setValues] = useState<T>(initial)

  /* Why the constraint is `object` and not `Record<string, string | boolean>`,
   * which is what this file said first:
   *
   * With that tighter constraint, inferring T from `{ remember: false }` gives
   * `remember: false` - the LITERAL, not `boolean`. `boolean` is really
   * `true | false`, so TypeScript keeps the narrower match. Then
   * `setField('remember', someBoolean)` fails with
   *
   *   Argument of type 'boolean' is not assignable to parameter of type 'false'
   *
   * which reads like nonsense until you know why. It also rejected a plain
   * `interface LoginFormValues`, because an interface has no index signature
   * and so does not satisfy Record<string, ...>.
   *
   * `object` fixes both: properties widen normally, and an interface fits.
   * The cost is that the hook no longer enforces string/boolean values - so
   * keep your form shapes flat. A nested object here would break the spread
   * in setField, which is shallow.
   */

  /**
   * Updates one field.
   *
   * The functional update - `prev => ...` - is not optional here. With
   * `setValues({ ...values, [name]: value })`, two updates in the same tick
   * both read the same stale `values` and the first one is lost. Typing fast
   * in two fields is enough to trigger it.
   */
  const setField = useCallback(<K extends keyof T>(name: K, value: T[K]) => {
    setValues((prev) => ({ ...prev, [name]: value }))
  }, [])

  /** Convenience for <input onChange={handleChange} name="email" />. */
  const handleChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const { name, type, value, checked } = event.target
    setValues((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }, [])

  const reset = useCallback(() => setValues(initial), [initial])

  return { values, setField, handleChange, reset, setValues }
}
