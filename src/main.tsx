import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

// Diagnostic logging for initialization
console.log('[HRMS] main.tsx loaded');

const rootElement = document.getElementById('root');
console.log('[HRMS] Root element found:', !!rootElement);

if (!rootElement) {
  throw new Error('Root element #root not found in DOM');
}

console.log('[HRMS] Starting React root creation');

try {
  const root = ReactDOM.createRoot(rootElement);
  console.log('[HRMS] React root created successfully');

  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
  console.log('[HRMS] React app rendered successfully');
} catch (error) {
  console.error('[HRMS] Fatal error during app initialization:', error);
  rootElement.innerHTML = `<div style="padding: 20px; color: red; font-family: monospace;">
    <h1>Application Initialization Error</h1>
    <pre>${String(error)}</pre>
  </div>`;
}
