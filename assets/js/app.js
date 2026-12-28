/**
 * app.js
 * Application entry point: initializes SPA navigation, Electronic Tasbeeh,
 * Deceased Duas, and Authentic Daily Adhkar.
 * Also unregisters any legacy Service Workers if previously installed on localhost.
 */

import { initNavigation } from './navigation.js?v=11';
import { initTasbeeh } from './tasbeeh.js?v=11';
import { initDeceasedDuas } from './dua.js?v=11';
import { initAdhkar } from './adhkar.js?v=11';

async function bootstrapApp() {
  initNavigation();

  await Promise.all([
    initTasbeeh(),
    initDeceasedDuas(),
    initAdhkar()
  ]);

  cleanupLegacyServiceWorkers();
}

function cleanupLegacyServiceWorkers() {
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      registrations.forEach((reg) => reg.unregister());
    }).catch(() => {});
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapApp);
} else {
  bootstrapApp();
}
