import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'

type Ask = { title: string; text: string; go: string; danger?: boolean }
const Ctx = createContext<(ask: Ask) => Promise<boolean>>(async () => false)

/** confirm({ title, text, go }) puts the question to the person and answers true to go on. */
export const useConfirm = () => useContext(Ctx)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [ask, setAsk] = useState<Ask | null>(null)
  const [open, setOpen] = useState(false)
  const resolve = useRef<(v: boolean) => void>(() => {})
  const confirm = useCallback((a: Ask) => new Promise<boolean>((res) => { resolve.current = res; setAsk(a); setOpen(true) }), [])
  const answer = (v: boolean) => { setOpen(false); resolve.current(v) }
  return (
    <Ctx.Provider value={confirm}>
      {children}
      <AlertDialog open={open} onOpenChange={(o) => { if (!o) answer(false) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{ask?.title}</AlertDialogTitle>
            <AlertDialogDescription>{ask?.text}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant={ask?.danger ? 'destructive' : 'default'} onClick={() => answer(true)}>{ask?.go}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Ctx.Provider>
  )
}
