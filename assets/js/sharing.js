/**
 * sharing.js
 * Copy to clipboard and native Web Share API integration with clipboard fallback.
 */

import { showToast } from './storage.js?v=11';

const DEDICATION_SIGNATURE = 'صدقة جارية على روح المغفور له بإذن الله الحاج / أحمد علي عبد الجليل';

/**
 * Copy raw text to clipboard with fallback for older/non-HTTPS contexts.
 */
export async function copyTextToClipboard(text, customSuccessMessage = 'تم نسخ النص إلى الحافظة') {
  if (!text) return false;

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      showToast(customSuccessMessage);
      return true;
    }
  } catch {
    // Fall through to textarea fallback
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);

    if (ok) {
      showToast(customSuccessMessage);
      return true;
    }
  } catch {
    // Ignore
  }

  showToast('تعذر نسخ النص تلقائياً');
  return false;
}

/**
 * Share a Dua or Dhikr using Web Share API when available,
 * falling back cleanly to copying to clipboard with confirmation.
 */
export async function shareContent({ text, source = '' }) {
  if (!text) return;

  const currentUrl =
    window.location.protocol.startsWith('http') ? window.location.href.split('#')[0] : '';

  const lines = [text];
  if (source) {
    lines.push(`[${source}]`);
  }
  lines.push(`— ${DEDICATION_SIGNATURE}`);

  const formattedText = lines.join('\n');

  if (typeof navigator.share === 'function') {
    const sharePayload = {
      title: DEDICATION_SIGNATURE,
      text: formattedText
    };
    if (currentUrl) {
      sharePayload.url = currentUrl;
    }

    try {
      await navigator.share(sharePayload);
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return;
      }
    }
  }

  const fullFallbackText = currentUrl ? `${formattedText}\n${currentUrl}` : formattedText;
  await copyTextToClipboard(fullFallbackText, 'تم نسخ النص للمشاركة');
}
