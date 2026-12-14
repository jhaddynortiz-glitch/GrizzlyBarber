import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
// Inicializa Firebase al arrancar y valida la configuración.
import { auth } from './config/firebase';
import { reloadOnce } from './app/chunkReload';
import { router } from './app/router';
import { initSession } from './store/session';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/space-grotesk';
import './index.css';

initSession(auth);

// Precarga fallida tras un despliegue: recarga una vez; si ya recargó, el error llega a la
// pantalla de error de la raíz (recuperar-error-de-version-tras-deploy D3).
window.addEventListener('vite:preloadError', (event) => {
  if (reloadOnce()) event.preventDefault();
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);
