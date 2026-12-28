/**
 * storage.js
 * Safe LocalStorage wrapper, Arabic numeral formatting, and reusable UI helpers
 * (swipe handler, toast notification, confirmation dialog).
 */

const STORAGE_PREFIX = 'sadaqah_hajj_ahmed_v1_';

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/**
 * Convert any number or numeric string into Eastern Arabic numerals (٠-٩).
 */
export function toArabicNumerals(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\d/g, (digit) => ARABIC_DIGITS[Number(digit)]);
}

/**
 * Normalize Arabic-Indic digits (٠-٩) or Persian digits (۰-۹) to standard ASCII digits
 * so user numeric inputs work seamlessly with Arabic keyboards.
 */
export function normalizeNumericInput(raw) {
  if (typeof raw !== 'string') return String(raw ?? '');
  return raw
    .trim()
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

/**
 * Parse a positive integer (> 0) safely. Returns null if invalid.
 */
export function parsePositiveInt(raw) {
  const normalized = normalizeNumericInput(raw);
  if (!/^[1-9]\d*$/.test(normalized)) return null;
  const num = Number.parseInt(normalized, 10);
  if (!Number.isSafeInteger(num) || num <= 0 || num > 1000000) return null;
  return num;
}

/**
 * Safely read and validate JSON data from LocalStorage.
 */
export function loadStorage(key, defaultValue, validator = null) {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
    if (raw === null) return structuredCloneFallback(defaultValue);
    const parsed = JSON.parse(raw);
    if (typeof validator === 'function' && !validator(parsed)) {
      return structuredCloneFallback(defaultValue);
    }
    return parsed;
  } catch {
    return structuredCloneFallback(defaultValue);
  }
}

/**
 * Safely write JSON data to LocalStorage.
 */
export function saveStorage(key, value) {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function structuredCloneFallback(val) {
  if (val === null || typeof val !== 'object') return val;
  return JSON.parse(JSON.stringify(val));
}

/**
 * Show a brief non-intrusive toast message at the top of the screen.
 */
let toastInstance = null;
export function showToast(message) {
  const toastEl = document.getElementById('appToast');
  const toastText = document.getElementById('appToastText');
  if (!toastEl || !toastText) return;

  toastText.textContent = message;
  if (window.bootstrap && window.bootstrap.Toast) {
    if (!toastInstance) {
      toastInstance = new window.bootstrap.Toast(toastEl, { delay: 2400 });
    }
    toastInstance.show();
  }
}

/**
 * Reusable confirmation modal returning a Promise<boolean>.
 */
let confirmModalInstance = null;
let pendingResolve = null;
let modalInitialized = false;

export function askConfirmation({ title = 'تأكيد الإجراء', message = 'هل أنت متأكد؟', confirmLabel = 'تأكيد' }) {
  const modalEl = document.getElementById('confirmModal');
  const titleEl = document.getElementById('confirmModalTitle');
  const msgEl = document.getElementById('confirmModalMessage');
  const acceptBtn = document.getElementById('confirmModalAcceptBtn');

  if (!modalEl || !window.bootstrap?.Modal) {
    return Promise.resolve(window.confirm(message));
  }

  if (!modalInitialized) {
    confirmModalInstance = new window.bootstrap.Modal(modalEl);

    acceptBtn.addEventListener('click', () => {
      if (pendingResolve) {
        const resolve = pendingResolve;
        pendingResolve = null;
        confirmModalInstance.hide();
        resolve(true);
      }
    });

    modalEl.addEventListener('hidden.bs.modal', () => {
      if (pendingResolve) {
        const resolve = pendingResolve;
        pendingResolve = null;
        resolve(false);
      }
    });

    modalInitialized = true;
  }

  if (pendingResolve) {
    pendingResolve(false);
    pendingResolve = null;
  }

  titleEl.textContent = title;
  msgEl.textContent = message;
  acceptBtn.textContent = confirmLabel;

  return new Promise((resolve) => {
    pendingResolve = resolve;
    confirmModalInstance.show();
  });
}

/**
 * Attach horizontal touch swipe gesture support to an element.
 * - Swipe from right to left (deltaX < 0): move to the next item.
 * - Swipe from left to right (deltaX > 0): move to the previous item.
 */
export function attachSwipeNavigation(element, { onNext, onPrev }) {
  if (!element) return;

  let startX = 0;
  let startY = 0;
  let tracking = false;

  element.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      if (e.target?.closest('button, select, input')) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      tracking = true;
    },
    { passive: true }
  );

  element.addEventListener(
    'touchend',
    (e) => {
      if (!tracking || e.changedTouches.length !== 1) return;
      tracking = false;

      const endX = e.changedTouches[0].clientX;
      const endY = e.changedTouches[0].clientY;
      const deltaX = endX - startX;
      const deltaY = endY - startY;

      if (Math.abs(deltaX) < 48 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.25) {
        return;
      }

      if (deltaX < 0) {
        if (typeof onNext === 'function') onNext();
      } else {
        if (typeof onPrev === 'function') onPrev();
      }
    },
    { passive: true }
  );
}
