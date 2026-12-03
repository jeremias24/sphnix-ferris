import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'

import { AppProviders } from '@/app/providers'
import { router } from '@/app/router'
import '@/index.css'

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('No #root element in index.html')

// No <StrictMode>: in development it runs every effect twice, so each fetch
// showed up as a cancelled request (nginx 499) followed by the real one.
// Production was never affected. To re-check effects for missing cleanup,
// wrap this in <StrictMode> from 'react' temporarily.
createRoot(rootElement).render(
  <AppProviders>
    <RouterProvider router={router} />
  </AppProviders>,
)
