import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import '@fontsource-variable/anybody/standard.css';
import '@fontsource-variable/rubik';
import './styles/base.css';
import './styles/chrome.css';
import './styles/pack.css';
import './styles/pages.css';
import { queryClient } from './lib/queries';
import { router } from './router';

const root = document.getElementById('root');
if (!root) throw new Error('The page has no #root element');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
