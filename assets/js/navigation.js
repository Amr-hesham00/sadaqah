/**
 * navigation.js
 * Single-Page Application view router between:
 * - home
 * - tasbeeh
 * - deceased (with optional subtab: 'individual' | 'allMuslims')
 * - adhkar
 */

import { loadStorage, saveStorage } from './storage.js?v=11';

const VALID_VIEWS = ['home', 'tasbeeh', 'deceased', 'adhkar'];
const UI_PREFS_KEY = 'ui_prefs';

let currentView = 'home';
const viewChangeListeners = [];

export function onViewChange(callback) {
  if (typeof callback === 'function') {
    viewChangeListeners.push(callback);
  }
}

export function syncActiveNav(targetView = currentView, subtab = null) {
  document.querySelectorAll('.nav-pill[data-nav], .bottom-nav-item[data-nav]').forEach((btn) => {
    const btnNav = btn.getAttribute('data-nav');
    const btnSubtab = btn.getAttribute('data-subtab');
    let isMatch = btnNav === targetView;
    if (isMatch && targetView === 'deceased' && btnSubtab) {
      isMatch = btnSubtab === (subtab || 'individual');
    }
    btn.classList.toggle('active', isMatch);
    if (isMatch) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  });
}

export function navigateTo(viewName, options = {}) {
  const targetView = VALID_VIEWS.includes(viewName) ? viewName : 'home';
  currentView = targetView;

  // Toggle view sections
  VALID_VIEWS.forEach((id) => {
    const section = document.getElementById(`view-${id}`);
    if (!section) return;
    if (id === targetView) {
      section.classList.remove('d-none');
      section.classList.add('active');
    } else {
      section.classList.add('d-none');
      section.classList.remove('active');
    }
  });

  // Highlight active navigation buttons (desktop + mobile bottom nav)
  syncActiveNav(targetView, options.subtab || null);

  // Persist last active view in UI preferences
  const prefs = loadStorage(UI_PREFS_KEY, { lastView: 'home' }, (v) => v && typeof v === 'object');
  prefs.lastView = targetView;
  saveStorage(UI_PREFS_KEY, prefs);

  // Update URL hash cleanly without adding noisy history entries unless changed
  if (options.updateHash !== false) {
    const targetHash = `#${targetView}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  }

  // Scroll smoothly to top on view switch
  window.scrollTo({ top: 0, behavior: 'instant' });

  // Notify subscribers (e.g., switching sub-tab on deceased section)
  viewChangeListeners.forEach((fn) => fn(targetView, options));
}

export function initNavigation() {
  // Delegate clicks on any [data-nav] trigger
  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-nav]');
    if (!trigger) return;

    event.preventDefault();
    const targetView = trigger.getAttribute('data-nav');
    const subtab = trigger.getAttribute('data-subtab') || null;
    navigateTo(targetView, { subtab });
  });

  // Respond to manual URL hash edits or back/forward navigation
  window.addEventListener('hashchange', () => {
    const hashView = window.location.hash.replace('#', '').trim();
    if (VALID_VIEWS.includes(hashView) && hashView !== currentView) {
      navigateTo(hashView, { updateHash: false });
    }
  });

  // Determine initial view from hash or saved preference
  const hashView = window.location.hash.replace('#', '').trim();
  if (VALID_VIEWS.includes(hashView)) {
    navigateTo(hashView, { updateHash: false });
  } else {
    const prefs = loadStorage(UI_PREFS_KEY, { lastView: 'home' }, (v) => v && typeof v === 'object');
    const initialView = VALID_VIEWS.includes(prefs.lastView) ? prefs.lastView : 'home';
    navigateTo(initialView);
  }
}
