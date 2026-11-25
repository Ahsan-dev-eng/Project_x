import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import reportWebVitals from './reportWebVitals';

const container = document.getElementById('root');
const root = createRoot(container);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Core Web Vitals: reported to the configured endpoint, or logged in development.
const vitalsEndpoint = process.env.REACT_APP_WEB_VITALS_ENDPOINT;

reportWebVitals((metric) => {
  if (vitalsEndpoint) {
    const body = JSON.stringify({
      name: metric.name,
      value: metric.value,
      rating: metric.rating,
      id: metric.id,
      path: window.location.pathname,
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon(vitalsEndpoint, body);
    } else {
      fetch(vitalsEndpoint, { method: 'POST', body, keepalive: true }).catch(() => {});
    }
  } else if (process.env.NODE_ENV !== 'production') {
    // eslint-disable-next-line no-console
    console.info(`[web-vitals] ${metric.name}: ${metric.value} (${metric.rating})`);
  }
});
