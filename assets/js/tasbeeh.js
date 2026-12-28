/**
 * tasbeeh.js
 * Electronic Tasbeeh Module:
 * - Unified Large Circular Counter + Tap Button showing Count and '/١٠٠' when target is set
 * - Compact Bottom Toolbar: Minus Icon Only (−), Reset Icon Only (↺), and Target Field (10, 11, 33, 100, Custom)
 * - Single-row Dhikr Selector with adjacent '+' button for Custom Dhikr
 * - Full LocalStorage persistence
 */

import {
  toArabicNumerals,
  parsePositiveInt,
  loadStorage,
  saveStorage,
  showToast,
  askConfirmation
} from './storage.js?v=11';

const TASBEEH_STATE_KEY = 'tasbeeh_state';
const CUSTOM_DHIKR_KEY = 'custom_dhikr';
const PRESET_TARGETS = [0, 10, 11, 33, 100];

const DEFAULT_PREDEFINED = [
  { id: 'subhan-allah', text: 'سبحان الله' },
  { id: 'alhamdulillah', text: 'الحمد لله' },
  { id: 'allahu-akbar', text: 'الله أكبر' },
  { id: 'astaghfirullah', text: 'أستغفر الله' },
  { id: 'la-ilaha-illa-allah', text: 'لا إله إلا الله' },
  { id: 'la-hawla-wala-quwwata', text: 'لا حول ولا قوة إلا بالله' },
  { id: 'salat-ala-nabi', text: 'اللهم صل وسلم على نبينا محمد' }
];

let predefinedList = [];
let customList = [];
let isCustomTargetMode = false;
let state = {
  count: 0,
  target: 0, // 0 means open (no target limit)
  selectedId: 'subhan-allah'
};

let lastActionTimestamp = 0;

function isValidState(obj) {
  return (
    obj &&
    typeof obj === 'object' &&
    Number.isInteger(obj.count) &&
    obj.count >= 0 &&
    typeof obj.selectedId === 'string' &&
    obj.selectedId.length > 0
  );
}

function isValidCustomList(arr) {
  return (
    Array.isArray(arr) &&
    arr.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        item.id.startsWith('custom-') &&
        typeof item.text === 'string' &&
        item.text.trim().length > 0
    )
  );
}

function getAllDhikr() {
  return [
    ...predefinedList.map((d) => ({ ...d, isCustom: false })),
    ...customList.map((d) => ({ ...d, isCustom: true }))
  ];
}

function findSelectedDhikr() {
  const all = getAllDhikr();
  return all.find((d) => d.id === state.selectedId) || all[0];
}

function persistState() {
  saveStorage(TASBEEH_STATE_KEY, state);
}

function persistCustomList() {
  saveStorage(CUSTOM_DHIKR_KEY, customList);
}

export async function initTasbeeh() {
  try {
    const res = await fetch('assets/data/predefined-dhikr.json');
    if (res.ok) {
      const json = await res.json();
      predefinedList = Array.isArray(json) && json.length > 0 ? json : DEFAULT_PREDEFINED;
    } else {
      predefinedList = DEFAULT_PREDEFINED;
    }
  } catch {
    predefinedList = DEFAULT_PREDEFINED;
  }

  customList = loadStorage(CUSTOM_DHIKR_KEY, [], isValidCustomList);
  const loaded = loadStorage(
    TASBEEH_STATE_KEY,
    {
      count: 0,
      target: 0,
      selectedId: predefinedList[0].id
    },
    isValidState
  );

  state = {
    count: loaded.count,
    target: Number.isInteger(loaded.target) && loaded.target >= 0 ? loaded.target : 0,
    selectedId: loaded.selectedId
  };

  isCustomTargetMode = state.target > 0 && !PRESET_TARGETS.includes(state.target);

  const active = findSelectedDhikr();
  state.selectedId = active.id;
  persistState();

  bindTasbeehEvents();
  renderDhikrOptions();
  renderTasbeehUI({ syncTargetControls: true });
}

function renderDhikrOptions() {
  const selectEl = document.getElementById('dhikrSelect');
  const deleteBtn = document.getElementById('deleteCustomDhikrBtn');
  if (!selectEl) return;

  selectEl.innerHTML = '';

  const predefinedGroup = document.createElement('optgroup');
  predefinedGroup.label = 'الأذكار الأساسية';
  predefinedList.forEach((item) => {
    const opt = document.createElement('option');
    opt.value = item.id;
    opt.textContent = item.text;
    predefinedGroup.appendChild(opt);
  });
  selectEl.appendChild(predefinedGroup);

  if (customList.length > 0) {
    const customGroup = document.createElement('optgroup');
    customGroup.label = 'أذكاري المخصصة';
    customList.forEach((item) => {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.text;
      customGroup.appendChild(opt);
    });
    selectEl.appendChild(customGroup);
  }

  selectEl.value = state.selectedId;

  const current = findSelectedDhikr();
  if (deleteBtn) {
    deleteBtn.classList.toggle('d-none', !current.isCustom);
  }
}

function renderTasbeehUI({ animatePulse = false, syncTargetControls = false } = {}) {
  const activeDhikrEl = document.getElementById('activeDhikrDisplay');
  const incBtn = document.getElementById('tasbeehIncrementBtn');
  const counterEl = document.getElementById('tasbeehCounterValue');
  const targetBadgeEl = document.getElementById('tasbeehTargetBadge');
  const progressWrapEl = document.getElementById('tasbeehTargetProgressWrap');
  const progressFillEl = document.getElementById('tasbeehTargetProgressFill');
  const targetSelect = document.getElementById('tasbeehTargetSelect');
  const targetInput = document.getElementById('tasbeehTargetInput');

  const current = findSelectedDhikr();
  if (activeDhikrEl) {
    activeDhikrEl.textContent = current.text;
  }

  const arabicCount = toArabicNumerals(state.count);
  const hasTarget = state.target > 0;
  const targetReached = hasTarget && state.count >= state.target;

  if (counterEl) {
    counterEl.textContent = arabicCount;
    if (animatePulse) {
      counterEl.classList.remove('pulse');
      void counterEl.offsetWidth;
      counterEl.classList.add('pulse');
      setTimeout(() => counterEl.classList.remove('pulse'), 130);
    }
  }

  if (incBtn) {
    incBtn.classList.toggle('target-completed', targetReached);
  }

  // Show only '/١٠٠' inside the circle when a target > 0 is active; hide completely when open
  if (targetBadgeEl) {
    if (hasTarget) {
      targetBadgeEl.textContent = `/${toArabicNumerals(state.target)}`;
      targetBadgeEl.classList.remove('d-none');
    } else {
      targetBadgeEl.textContent = '';
      targetBadgeEl.classList.add('d-none');
    }
  }

  if (progressWrapEl && progressFillEl) {
    if (hasTarget) {
      const pct = Math.min(100, (state.count / state.target) * 100);
      progressFillEl.style.width = `${pct}%`;
      progressWrapEl.classList.remove('d-none');
    } else {
      progressFillEl.style.width = '0%';
      progressWrapEl.classList.add('d-none');
    }
  }

  if (targetSelect) {
    if (isCustomTargetMode) {
      targetSelect.value = 'custom';
    } else if (PRESET_TARGETS.includes(state.target)) {
      targetSelect.value = String(state.target);
    } else {
      targetSelect.value = 'custom';
    }
  }

  if (targetInput) {
    targetInput.classList.toggle('d-none', !isCustomTargetMode);
    if (syncTargetControls) {
      targetInput.value = isCustomTargetMode && hasTarget ? toArabicNumerals(state.target) : '';
    }
  }
}

function canProcessClick() {
  const now = performance.now();
  if (now - lastActionTimestamp < 45) {
    return false;
  }
  lastActionTimestamp = now;
  return true;
}

function bindTasbeehEvents() {
  const incBtn = document.getElementById('tasbeehIncrementBtn');
  const decBtn = document.getElementById('tasbeehDecrementBtn');
  const resetBtn = document.getElementById('tasbeehResetBtn');
  const selectEl = document.getElementById('dhikrSelect');
  const toggleAddBtn = document.getElementById('toggleAddDhikrBtn');
  const cancelAddBtn = document.getElementById('cancelCustomDhikrBtn');
  const customForm = document.getElementById('customDhikrForm');
  const customInput = document.getElementById('customDhikrInput');
  const customFeedback = document.getElementById('customDhikrFeedback');
  const deleteCustomBtn = document.getElementById('deleteCustomDhikrBtn');
  const targetSelect = document.getElementById('tasbeehTargetSelect');
  const targetInput = document.getElementById('tasbeehTargetInput');

  // Unified Counter + Increment Button (+1 per tap)
  incBtn?.addEventListener('click', () => {
    if (!canProcessClick()) return;
    const prevCount = state.count;
    state.count += 1;
    persistState();
    renderTasbeehUI({ animatePulse: true });

    if (state.target > 0 && prevCount < state.target && state.count >= state.target) {
      if (navigator.vibrate) {
        try {
          navigator.vibrate(60);
        } catch {}
      }
      showToast(`أتممت ${toArabicNumerals(state.target)} — تقبل الله منك`);
    }
  });

  // Decrement (-1, never negative)
  decBtn?.addEventListener('click', () => {
    if (!canProcessClick()) return;
    if (state.count === 0) return;
    state.count = Math.max(0, state.count - 1);
    persistState();
    renderTasbeehUI({ animatePulse: true });
  });

  // Reset with confirmation dialog
  resetBtn?.addEventListener('click', async () => {
    if (state.count === 0) {
      showToast('العدّاد مصفّر بالفعل');
      return;
    }

    const confirmed = await askConfirmation({
      title: 'تصفير العدّاد',
      message: 'هل تريد تصفير عدّاد التسبيح الحالي والبدء من الصفر؟',
      confirmLabel: 'نعم، تصفير'
    });

    if (confirmed) {
      state.count = 0;
      persistState();
      renderTasbeehUI({ animatePulse: true });
      showToast('تم تصفير العدّاد');
    }
  });

  // Target selector dropdown (مفتوح, ١٠, ١١, ٣٣, ١٠٠, مخصص)
  targetSelect?.addEventListener('change', () => {
    const raw = targetSelect.value;
    if (raw === 'custom') {
      isCustomTargetMode = true;
      const existingCustom = !PRESET_TARGETS.includes(state.target) && state.target > 0 ? state.target : 0;
      state.target = existingCustom;
      persistState();
      renderTasbeehUI({ syncTargetControls: true });
      targetInput?.focus();
      return;
    }

    isCustomTargetMode = false;
    const num = Number.parseInt(raw, 10);
    state.target = Number.isInteger(num) && num >= 0 ? num : 0;
    persistState();
    renderTasbeehUI({ syncTargetControls: true });
  });

  // Instant custom target input
  targetInput?.addEventListener('input', () => {
    const raw = targetInput.value.trim();
    if (!raw) {
      state.target = 0;
      persistState();
      renderTasbeehUI({ syncTargetControls: false });
      return;
    }

    const parsed = parsePositiveInt(raw);
    if (parsed !== null) {
      state.target = parsed;
      persistState();
      renderTasbeehUI({ syncTargetControls: false });
    }
  });

  // Switching Dhikr selection
  selectEl?.addEventListener('change', async () => {
    const nextId = selectEl.value;
    if (nextId === state.selectedId) return;

    if (state.count > 0) {
      const confirmed = await askConfirmation({
        title: 'تغيير الذكر',
        message: 'تغيير الذكر سيؤدي إلى تصفير العدّاد الحالي. هل ترغب بالمتابعة؟',
        confirmLabel: 'تغيير وتصفير'
      });

      if (!confirmed) {
        selectEl.value = state.selectedId;
        return;
      }
    }

    state.selectedId = nextId;
    state.count = 0;
    persistState();
    renderDhikrOptions();
    renderTasbeehUI({ animatePulse: true });
  });

  // Show/hide Add Custom Dhikr form
  toggleAddBtn?.addEventListener('click', () => {
    const isHidden = customForm.classList.contains('d-none');
    customForm.classList.toggle('d-none', !isHidden);
    hideFeedback(customFeedback);
    if (isHidden) {
      customInput.value = '';
      customInput.focus();
    }
  });

  cancelAddBtn?.addEventListener('click', () => {
    customForm.classList.add('d-none');
    customInput.value = '';
    hideFeedback(customFeedback);
  });

  // Add Custom Dhikr
  customForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const rawText = customInput.value.replace(/\s+/g, ' ').trim();

    if (!rawText) {
      showFeedback(customFeedback, 'يرجى كتابة نص الذكر أولاً قبل الإضافة.', true);
      customInput.focus();
      return;
    }

    const normalizedCandidate = normalizeArabicComparison(rawText);
    const duplicate = getAllDhikr().some(
      (item) => normalizeArabicComparison(item.text) === normalizedCandidate
    );

    if (duplicate) {
      showFeedback(customFeedback, 'هذا الذكر موجود بالفعل في القائمة.', true);
      customInput.focus();
      return;
    }

    if (state.count > 0) {
      const confirmed = await askConfirmation({
        title: 'إضافة واختيار الذكر الجديد',
        message: 'سيتم اختيار الذكر الجديد وتصفير العدّاد الحالي. هل تريد المتابعة؟',
        confirmLabel: 'متابعة'
      });
      if (!confirmed) return;
    }

    const newEntry = {
      id: `custom-${Date.now()}`,
      text: rawText
    };

    customList.push(newEntry);
    persistCustomList();

    state.selectedId = newEntry.id;
    state.count = 0;
    persistState();

    customInput.value = '';
    customForm.classList.add('d-none');
    hideFeedback(customFeedback);

    renderDhikrOptions();
    renderTasbeehUI({ animatePulse: true });
    showToast('تمت إضافة الذكر المخصص بنجاح');
  });

  // Delete currently selected Custom Dhikr
  deleteCustomBtn?.addEventListener('click', async () => {
    const current = findSelectedDhikr();
    if (!current.isCustom) return;

    const confirmed = await askConfirmation({
      title: 'حذف الذكر المخصص',
      message: `هل تريد حذف «${current.text}» من قائمة أذكارك المخصصة؟`,
      confirmLabel: 'حذف'
    });

    if (!confirmed) return;

    customList = customList.filter((item) => item.id !== current.id);
    persistCustomList();

    state.selectedId = predefinedList[0].id;
    state.count = 0;
    persistState();

    renderDhikrOptions();
    renderTasbeehUI({ animatePulse: true });
    showToast('تم حذف الذكر المخصص');
  });
}

function normalizeArabicComparison(str) {
  return str
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/\s+/g, ' ');
}

function showFeedback(el, message, isError) {
  if (!el) return;
  el.textContent = message;
  el.classList.remove('d-none', 'is-error', 'is-success');
  el.classList.add(isError ? 'is-error' : 'is-success');
}

function hideFeedback(el) {
  if (!el) return;
  el.textContent = '';
  el.classList.add('d-none');
}
