import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { toast } from 'sonner'
import './index.css'
import App from './App'
import { SignedOut } from '@/lib/api'

// light or dark by the browser's own setting
const dark = matchMedia('(prefers-color-scheme: dark)')
const paint = () => document.documentElement.classList.toggle('dark', dark.matches)
paint()
dark.addEventListener('change', paint)

addEventListener('unhandledrejection', (e) => {
  if (e.reason?.message && !(e.reason instanceof SignedOut)) toast.error(e.reason.message, { duration: 6000 })
})

createRoot(document.getElementById('app')!).render(<StrictMode><App /></StrictMode>)
