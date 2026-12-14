import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './theme.css'
import './mobile.css'
// Telugu fonts are bundled (no CDN) so titles and captions look the same everywhere, including exports
import '@fontsource/anek-telugu/400.css'
import '@fontsource/anek-telugu/600.css'
import '@fontsource/anek-telugu/800.css'
import '@fontsource/noto-sans-telugu/400.css'
import '@fontsource/noto-sans-telugu/700.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
