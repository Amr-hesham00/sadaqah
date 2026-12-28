/**
 * adhkar.js
 * Authentic Daily Adhkar and General Duas Module (الأذكار والأدعية الصحيحة)
 * Categories:
 * - أذكار الصباح (٢٠ ذكراً صحيحاً)
 * - أذكار المساء (١٩ ذكراً صحيحاً)
 * - أذكار بعد الصلاة
 * - أذكار النوم
 * - أدعية وأذكار عامة
 */

import {
  toArabicNumerals,
  loadStorage,
  saveStorage,
  showToast,
  attachSwipeNavigation
} from './storage.js?v=11';
import { copyTextToClipboard, shareContent } from './sharing.js?v=11';
import { animateCardTransition } from './dua.js?v=11';

const ADHKAR_STATE_KEY = 'adhkar_state';

const FALLBACK_CATEGORIES = [
  {
    id: 'morning',
    title: 'أذكار الصباح',
    items: [
      {
        id: 'morn-1',
        text: 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ.',
        source: 'رواه أبو داود (٥٠٦٨) والترمذي (٣٣٩١) — حديث صحيح',
        target: 1
      }
    ]
  }
];

let categories = FALLBACK_CATEGORIES;
let state = {
  activeCategoryId: 'morning',
  positions: {},
  counts: {}
};

let autoAdvanceTimer = null;

function isValidAdhkarState(obj) {
  return (
    obj &&
    typeof obj === 'object' &&
    typeof obj.activeCategoryId === 'string' &&
    obj.positions &&
    typeof obj.positions === 'object' &&
    obj.counts &&
    typeof obj.counts === 'object'
  );
}

function getActiveCategory() {
  return categories.find((c) => c.id === state.activeCategoryId) || categories[0];
}

function getCurrentIndex() {
  const cat = getActiveCategory();
  const raw = state.positions[cat.id] ?? 0;
  if (!Number.isInteger(raw) || raw < 0) return 0;
  if (raw >= cat.items.length) return cat.items.length - 1;
  return raw;
}

function persistAdhkarState() {
  saveStorage(ADHKAR_STATE_KEY, state);
}

export async function initAdhkar() {
  try {
    const res = await fetch('assets/data/adhkar.json');
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.categories) && json.categories.length > 0) {
        categories = json.categories;
      }
    }
  } catch {
    categories = FALLBACK_CATEGORIES;
  }

  const loaded = loadStorage(ADHKAR_STATE_KEY, state, isValidAdhkarState);
  state = {
    activeCategoryId: loaded.activeCategoryId,
    positions: loaded.positions || {},
    counts: loaded.counts || {}
  };

  if (!categories.some((c) => c.id === state.activeCategoryId)) {
    state.activeCategoryId = categories[0].id;
  }

  categories.forEach((cat) => {
    const pos = state.positions[cat.id] ?? 0;
    state.positions[cat.id] = Math.min(Math.max(0, pos), Math.max(0, cat.items.length - 1));
  });
  persistAdhkarState();

  renderCategoryTabs();
  bindAdhkarEvents();
  renderAdhkarCard();
}

function renderCategoryTabs() {
  const tabsContainer = document.getElementById('adhkarCategoryTabs');
  if (!tabsContainer) return;

  tabsContainer.innerHTML = '';
  categories.forEach((cat) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `category-tab ${cat.id === state.activeCategoryId ? 'active' : ''}`;
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', cat.id === state.activeCategoryId ? 'true' : 'false');
    btn.setAttribute('data-adhkar-cat', cat.id);
    btn.textContent = cat.title;

    btn.addEventListener('click', () => {
      if (cat.id === state.activeCategoryId) return;
      clearPendingAutoAdvance();
      state.activeCategoryId = cat.id;
      persistAdhkarState();
      renderCategoryTabs();
      animateCardTransition(document.getElementById('adhkarSwipeArea'), renderAdhkarCard);
    });

    tabsContainer.appendChild(btn);
  });
}

function renderAdhkarCard() {
  const cat = getActiveCategory();
  const list = cat.items;
  const idx = getCurrentIndex();
  const item = list[idx];
  const total = list.length;

  const posLabel = document.getElementById('adhkarPositionLabel');
  const progressContainer = document.getElementById('adhkarProgressBarContainer');
  const progressFill = document.getElementById('adhkarProgressFill');
  const sourceBadge = document.getElementById('adhkarSourceBadge');
  const textEl = document.getElementById('adhkarText');
  const repeatBtn = document.getElementById('adhkarRepeatBtn');
  const countBadge = document.getElementById('adhkarCountBadge');
  const targetBadge = document.getElementById('adhkarTargetBadge');
  const prevBtn = document.getElementById('adhkarPrevBtn');
  const nextBtn = document.getElementById('adhkarNextBtn');
  const restartBtn = document.getElementById('adhkarRestartListBtn');

  if (posLabel) {
    posLabel.textContent = `${cat.title} — ${toArabicNumerals(idx + 1)} من ${toArabicNumerals(total)}`;
  }

  const pct = total > 0 ? ((idx + 1) / total) * 100 : 100;
  if (progressFill) {
    progressFill.style.width = `${pct}%`;
  }
  if (progressContainer) {
    progressContainer.setAttribute('aria-valuemax', String(total));
    progressContainer.setAttribute('aria-valuenow', String(idx + 1));
  }

  if (sourceBadge) {
    sourceBadge.textContent = item.source || '';
  }

  if (textEl) {
    textEl.textContent = item.text;
  }

  const target = Number.isInteger(item.target) && item.target > 0 ? item.target : null;
  const currentCount = state.counts[item.id] || 0;

  if (countBadge) {
    countBadge.textContent = toArabicNumerals(currentCount);
  }

  if (targetBadge) {
    if (target !== null) {
      targetBadge.textContent = `/${toArabicNumerals(target)}`;
      targetBadge.classList.remove('d-none');
    } else {
      targetBadge.textContent = '';
      targetBadge.classList.add('d-none');
    }
  }

  if (repeatBtn) {
    const isCompleted = target !== null && currentCount >= target;
    repeatBtn.classList.toggle('target-completed', isCompleted);
  }

  if (prevBtn) {
    prevBtn.disabled = idx === 0;
  }

  const isLast = idx === total - 1;
  if (nextBtn) {
    nextBtn.disabled = isLast;
  }
  if (restartBtn) {
    restartBtn.classList.toggle('d-none', !isLast || total <= 1);
  }
}

function clearPendingAutoAdvance() {
  if (autoAdvanceTimer) {
    clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = null;
  }
}

function goToAdhkarIndex(newIndex, resetTargetCount = false) {
  clearPendingAutoAdvance();
  const cat = getActiveCategory();
  if (newIndex < 0 || newIndex >= cat.items.length) return;

  state.positions[cat.id] = newIndex;
  if (resetTargetCount) {
    const nextItem = cat.items[newIndex];
    state.counts[nextItem.id] = 0;
  }
  persistAdhkarState();
  animateCardTransition(document.getElementById('adhkarSwipeArea'), renderAdhkarCard);
}

function bindAdhkarEvents() {
  const swipeCard = document.getElementById('adhkarSwipeArea');
  const repeatBtn = document.getElementById('adhkarRepeatBtn');
  const prevBtn = document.getElementById('adhkarPrevBtn');
  const nextBtn = document.getElementById('adhkarNextBtn');
  const restartBtn = document.getElementById('adhkarRestartListBtn');
  const resetCurrentBtn = document.getElementById('adhkarResetCurrentBtn');
  const copyBtn = document.getElementById('adhkarCopyBtn');
  const shareBtn = document.getElementById('adhkarShareBtn');

  repeatBtn?.addEventListener('click', () => {
    if (autoAdvanceTimer) return;

    const cat = getActiveCategory();
    const list = cat.items;
    const idx = getCurrentIndex();
    const item = list[idx];
    const target = Number.isInteger(item.target) && item.target > 0 ? item.target : null;

    const nextCount = (state.counts[item.id] || 0) + 1;
    state.counts[item.id] = nextCount;
    persistAdhkarState();

    renderAdhkarCard();
    const countBadge = document.getElementById('adhkarCountBadge');
    if (countBadge) {
      countBadge.classList.remove('pulse');
      void countBadge.offsetWidth;
      countBadge.classList.add('pulse');
      setTimeout(() => countBadge.classList.remove('pulse'), 130);
    }

    if (target !== null && nextCount >= target) {
      if (idx < list.length - 1) {
        autoAdvanceTimer = setTimeout(() => {
          autoAdvanceTimer = null;
          goToAdhkarIndex(idx + 1, true);
        }, 340);
      } else {
        showToast(`أتممت ${cat.title}؛ تقبل الله منك وجعله في ميزان الحسنات`);
      }
    }
  });

  resetCurrentBtn?.addEventListener('click', () => {
    clearPendingAutoAdvance();
    const cat = getActiveCategory();
    const item = cat.items[getCurrentIndex()];
    if ((state.counts[item.id] || 0) === 0) {
      showToast('العدّاد مصفّر بالفعل');
      return;
    }
    state.counts[item.id] = 0;
    persistAdhkarState();
    renderAdhkarCard();
    showToast('تم تصفير عدّاد هذا الذكر');
  });

  prevBtn?.addEventListener('click', () => {
    const idx = getCurrentIndex();
    if (idx > 0) goToAdhkarIndex(idx - 1, false);
  });

  nextBtn?.addEventListener('click', () => {
    const cat = getActiveCategory();
    const idx = getCurrentIndex();
    if (idx < cat.items.length - 1) goToAdhkarIndex(idx + 1, false);
  });

  restartBtn?.addEventListener('click', () => {
    goToAdhkarIndex(0, true);
  });

  copyBtn?.addEventListener('click', () => {
    const item = getActiveCategory().items[getCurrentIndex()];
    copyTextToClipboard(item.text, 'تم نسخ الذكر');
  });

  shareBtn?.addEventListener('click', () => {
    const item = getActiveCategory().items[getCurrentIndex()];
    shareContent({ text: item.text, source: item.source });
  });

  attachSwipeNavigation(swipeCard, {
    onNext: () => {
      const cat = getActiveCategory();
      const idx = getCurrentIndex();
      if (idx < cat.items.length - 1) {
        goToAdhkarIndex(idx + 1, false);
      }
    },
    onPrev: () => {
      const idx = getCurrentIndex();
      if (idx > 0) {
        goToAdhkarIndex(idx - 1, false);
      }
    }
  });
}
