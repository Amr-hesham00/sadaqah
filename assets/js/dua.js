/**
 * dua.js
 * Dua for the Deceased Module (الدعاء للحاج أحمد علي عبد الجليل والدعاء لأموات المسلمين)
 * - Open repetition counter (no artificial suggested repetition limit)
 * - Easy-to-use reset buttons directly below the counter
 * - Manual Prev/Next & RTL swipe gestures
 */

import {
  toArabicNumerals,
  loadStorage,
  saveStorage,
  showToast,
  attachSwipeNavigation
} from './storage.js?v=11';
import { copyTextToClipboard, shareContent } from './sharing.js?v=11';
import { onViewChange, syncActiveNav } from './navigation.js?v=11';

const DECEASED_STATE_KEY = 'deceased_state';

const FALLBACK_DECEASED_DATA = {
  individual: [
    {
      id: 'dec-1',
      text: 'اللَّهُمَّ اغْفِرْ لَهُ وَارْحَمْهُ، وَعَافِهِ وَاعْفُ عَنْهُ، وَأَكْرِمْ نُزُلَهُ، وَوَسِّعْ مُدْخَلَهُ، وَاغْسِلْهُ بِالْمَاءِ وَالثَّلْجِ وَالْبَرَدِ، وَنَقِّهِ مِنَ الْخَطَايَا كَمَا نَقَّيْتَ الثَّوْبَ الْأَبْيَضَ مِنَ الدَّنَسِ.',
      source: 'صحيح مسلم (٩٦٣)'
    }
  ],
  allMuslims: [
    {
      id: 'mus-1',
      text: '﴿رَبَّنَا اغْفِرْ لَنَا وَلِإِخْوَانِنَا الَّذِينَ سَبَقُونَا بِالْإِيمَانِ وَلَا تَجْعَلْ فِي قُلُوبِنَا غِلًّا لِّلَّذِينَ آمَنُوا رَبَّنَا إِنَّكَ رَءُوفٌ رَّحِيمٌ﴾',
      source: 'القرآن الكريم — سورة الحشر: ١٠'
    }
  ]
};

/**
 * Format repetition badge text consistently in Eastern Arabic numerals.
 */
export function formatRepetitionBadge(count, target = null) {
  const arabicCount = toArabicNumerals(count);
  if (Number.isInteger(target) && target > 0) {
    return `${arabicCount} / ${toArabicNumerals(target)}`;
  }
  return arabicCount;
}

/**
 * Trigger a gentle transition effect on a Dua/Dhikr card when moving between entries.
 */
export function animateCardTransition(cardEl, renderCallback) {
  if (!cardEl) {
    renderCallback();
    return;
  }
  cardEl.classList.add('card-transition');
  setTimeout(() => {
    renderCallback();
    cardEl.classList.remove('card-transition');
  }, 140);
}

let deceasedData = FALLBACK_DECEASED_DATA;
let state = {
  activeTab: 'individual', // 'individual' | 'allMuslims'
  positions: {
    individual: 0,
    allMuslims: 0
  },
  counts: {}
};

function isValidDeceasedState(obj) {
  return (
    obj &&
    typeof obj === 'object' &&
    (obj.activeTab === 'individual' || obj.activeTab === 'allMuslims') &&
    obj.positions &&
    typeof obj.positions === 'object' &&
    obj.counts &&
    typeof obj.counts === 'object'
  );
}

function getCurrentList() {
  const list = deceasedData[state.activeTab];
  return Array.isArray(list) && list.length > 0 ? list : FALLBACK_DECEASED_DATA.individual;
}

function getCurrentIndex() {
  const list = getCurrentList();
  const rawIndex = state.positions[state.activeTab] ?? 0;
  if (!Number.isInteger(rawIndex) || rawIndex < 0) return 0;
  if (rawIndex >= list.length) return list.length - 1;
  return rawIndex;
}

function persistDeceasedState() {
  saveStorage(DECEASED_STATE_KEY, state);
}

export async function initDeceasedDuas() {
  try {
    const res = await fetch('assets/data/deceased-duas.json');
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.individual) && Array.isArray(json?.allMuslims)) {
        deceasedData = json;
      }
    }
  } catch {
    deceasedData = FALLBACK_DECEASED_DATA;
  }

  const loaded = loadStorage(DECEASED_STATE_KEY, state, isValidDeceasedState);
  state = {
    activeTab: loaded.activeTab,
    positions: {
      individual: loaded.positions.individual ?? 0,
      allMuslims: loaded.positions.allMuslims ?? 0
    },
    counts: loaded.counts || {}
  };

  state.positions.individual = Math.min(
    Math.max(0, state.positions.individual),
    deceasedData.individual.length - 1
  );
  state.positions.allMuslims = Math.min(
    Math.max(0, state.positions.allMuslims),
    deceasedData.allMuslims.length - 1
  );
  persistDeceasedState();

  bindDeceasedEvents();
  renderDeceasedTabs();
  renderDeceasedCard();

  onViewChange((viewName, options) => {
    if (viewName === 'deceased' && (options?.subtab === 'individual' || options?.subtab === 'allMuslims')) {
      if (state.activeTab !== options.subtab) {
        switchDeceasedTab(options.subtab);
      }
    }
  });
}

function switchDeceasedTab(tabName) {
  state.activeTab = tabName;
  persistDeceasedState();
  renderDeceasedTabs();
  animateCardTransition(document.getElementById('deceasedSwipeArea'), renderDeceasedCard);
}

function renderDeceasedTabs() {
  document.querySelectorAll('[data-deceased-tab]').forEach((btn) => {
    const isActive = btn.getAttribute('data-deceased-tab') === state.activeTab;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });

  const headingEl = document.getElementById('deceasedHeading');
  if (headingEl) {
    headingEl.textContent =
      state.activeTab === 'allMuslims'
        ? 'الدعاء لأموات المسلمين'
        : 'الدعاء للمتوفى';
  }

  const hashView = window.location.hash.replace('#', '').trim();
  if (hashView === 'deceased') {
    syncActiveNav('deceased', state.activeTab);
  }
}

function renderDeceasedCard() {
  const list = getCurrentList();
  const idx = getCurrentIndex();
  const item = list[idx];
  const total = list.length;

  const posLabel = document.getElementById('deceasedPositionLabel');
  const progressContainer = document.getElementById('deceasedProgressBarContainer');
  const progressFill = document.getElementById('deceasedProgressFill');
  const sourceBadge = document.getElementById('deceasedSourceBadge');
  const textEl = document.getElementById('deceasedText');
  const countBadge = document.getElementById('deceasedCountBadge');
  const prevBtn = document.getElementById('deceasedPrevBtn');
  const nextBtn = document.getElementById('deceasedNextBtn');
  const restartBtn = document.getElementById('deceasedRestartListBtn');

  if (posLabel) {
    posLabel.textContent = `الدعاء ${toArabicNumerals(idx + 1)} من ${toArabicNumerals(total)}`;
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

  if (countBadge) {
    countBadge.textContent = idx === total - 1 ? 'البداية' : 'التالي';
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

function goToDeceasedIndex(newIndex) {
  const list = getCurrentList();
  if (newIndex < 0 || newIndex >= list.length) return;

  state.positions[state.activeTab] = newIndex;
  persistDeceasedState();
  animateCardTransition(document.getElementById('deceasedSwipeArea'), renderDeceasedCard);
}

function bindDeceasedEvents() {
  const swipeCard = document.getElementById('deceasedSwipeArea');
  const repeatBtn = document.getElementById('deceasedRepeatBtn');
  const prevBtn = document.getElementById('deceasedPrevBtn');
  const nextBtn = document.getElementById('deceasedNextBtn');
  const restartBtn = document.getElementById('deceasedRestartListBtn');
  const resetCurrentBtn = document.getElementById('deceasedResetCurrentBtn');
  const copyBtn = document.getElementById('deceasedCopyBtn');
  const shareBtn = document.getElementById('deceasedShareBtn');

  document.querySelectorAll('[data-deceased-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-deceased-tab');
      if (tab && tab !== state.activeTab) {
        switchDeceasedTab(tab);
      }
    });
  });

  repeatBtn?.addEventListener('click', () => {
    const list = getCurrentList();
    const idx = getCurrentIndex();
    if (idx < list.length - 1) {
      goToDeceasedIndex(idx + 1);
    } else {
      showToast('أتممت جميع الأدعية — تقبل الله دعاءك');
      goToDeceasedIndex(0);
    }
  });

  resetCurrentBtn?.addEventListener('click', () => {
    if (getCurrentIndex() === 0) {
      showToast('أنت بالفعل عند الدعاء الأول');
      return;
    }
    goToDeceasedIndex(0);
    showToast('تمت العودة إلى الدعاء الأول');
  });

  prevBtn?.addEventListener('click', () => {
    const idx = getCurrentIndex();
    if (idx > 0) goToDeceasedIndex(idx - 1);
  });

  nextBtn?.addEventListener('click', () => {
    const list = getCurrentList();
    const idx = getCurrentIndex();
    if (idx < list.length - 1) goToDeceasedIndex(idx + 1);
  });

  restartBtn?.addEventListener('click', () => {
    goToDeceasedIndex(0);
  });

  copyBtn?.addEventListener('click', () => {
    const item = getCurrentList()[getCurrentIndex()];
    copyTextToClipboard(item.text, 'تم نسخ الدعاء');
  });

  shareBtn?.addEventListener('click', () => {
    const item = getCurrentList()[getCurrentIndex()];
    shareContent({ text: item.text, source: item.source });
  });

  attachSwipeNavigation(swipeCard, {
    onNext: () => {
      const list = getCurrentList();
      const idx = getCurrentIndex();
      if (idx < list.length - 1) {
        goToDeceasedIndex(idx + 1);
      }
    },
    onPrev: () => {
      const idx = getCurrentIndex();
      if (idx > 0) {
        goToDeceasedIndex(idx - 1);
      }
    }
  });
}
