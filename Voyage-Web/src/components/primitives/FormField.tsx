import { useId, type ComponentProps } from 'react'
import { Input } from '@/components/ui/input'

interface FormFieldProps extends Omit<ComponentProps<typeof Input>, 'id'> {
  label: string
  /** Help shown under the field. */
  hint?: string
}

/** A label above a boxed field, with its hint tied to it for screen readers. */
export function FormField({ label, hint, ...input }: FormFieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="ui text-foreground">{label}</label>
      <Input id={id} aria-describedby={hint ? hintId : undefined} {...input} />
      {hint && <p id={hintId} className="caption text-muted-foreground">{hint}</p>}
    </div>
  )
}
