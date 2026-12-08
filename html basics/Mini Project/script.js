const STORAGE_KEY = 'habitpulse_data_v1';
const WEEKS_TO_SHOW = 16; // 112 days total

// State: { habits: [{ id, name, completedDates: { 'YYYY-MM-DD': true } }] }
let state = JSON.parse(localStorage.getItem(STORAGE_KEY)) || { habits: [] };
let selectedDateStr = getTodayStr();

// DOM Elements
const heatmapGrid = document.getElementById('heatmap-grid');
const heatmapTooltip = document.getElementById('heatmap-tooltip');
const selectedDateLabel = document.getElementById('selected-date-label');
const dailySummary = document.getElementById('daily-summary');
const prevDayBtn = document.getElementById('prev-day-btn');
const nextDayBtn = document.getElementById('next-day-btn');
const habitForm = document.getElementById('habit-form');
const habitInput = document.getElementById('habit-input');
const habitListEl = document.getElementById('habit-list');
const seedDataBtn = document.getElementById('seed-data-btn');
const clearDataBtn = document.getElementById('clear-data-btn');

// Date Helpers (Local Timezone Safe)
function formatDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTodayStr() {
  return formatDateKey(new Date());
}

function shiftDate(dateStr, offsetDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + offsetDays);
  return formatDateKey(date);
}

function formatReadableDate(dateStr) {
  const today = getTodayStr();
  const yesterday = shiftDate(today, -1);
  if (dateStr === today) return 'Today';
  if (dateStr === yesterday) return 'Yesterday';

  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

// Streak Calculation Engine
function calculateStreaks(completedDates) {
  const today = getTodayStr();
  const yesterday = shiftDate(today, -1);

  // 1. Current Streak (active if completed today or yesterday)
  let currentStreak = 0;
  let checkDate = completedDates[today] ? today : completedDates[yesterday] ? yesterday : null;

  while (checkDate && completedDates[checkDate]) {
    currentStreak++;
    checkDate = shiftDate(checkDate, -1);
  }

  // 2. Best All-Time Streak
  const sortedDates = Object.keys(completedDates)
    .filter((d) => completedDates[d])
    .sort();

  let bestStreak = 0;
  let running = 0;
  let prev = null;

  for (const dateStr of sortedDates) {
    if (prev && shiftDate(prev, 1) === dateStr) {
      running++;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prev = dateStr;
  }

  return { currentStreak, bestStreak };
}

// Save & Render Orchestrator
function saveAndRender() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  renderHeatmap();
  renderHabits();
  updateDateHeader();
}

function updateDateHeader() {
  selectedDateLabel.textContent = formatReadableDate(selectedDateStr);
  nextDayBtn.disabled = selectedDateStr >= getTodayStr();

  const total = state.habits.length;
  const doneCount = state.habits.filter((h) => h.completedDates[selectedDateStr]).length;
  dailySummary.textContent = `${doneCount} / ${total} completed`;
}

// Render 16-Week Consistency Heatmap
function renderHeatmap() {
  heatmapGrid.innerHTML = '';
  const today = new Date();
  const totalDays = WEEKS_TO_SHOW * 7;

  // Align grid so the rightmost column ends on Saturday of the current week
  const dayOfWeek = today.getDay(); // 0 (Sun) - 6 (Sat)
  const endDate = new Date(today);
  endDate.setDate(today.getDate() + (6 - dayOfWeek));

  for (let i = totalDays - 1; i >= 0; i--) {
    const cellDate = new Date(endDate);
    cellDate.setDate(endDate.getDate() - i);
    const dateKey = formatDateKey(cellDate);
    const isFuture = dateKey > getTodayStr();

    const totalHabits = state.habits.length;
    const completedCount = state.habits.filter((h) => h.completedDates[dateKey]).length;

    let level = 0;
    if (!isFuture && totalHabits > 0 && completedCount > 0) {
      const ratio = completedCount / totalHabits;
      if (ratio <= 0.25) level = 1;
      else if (ratio <= 0.5) level = 2;
      else if (ratio < 1) level = 3;
      else level = 4;
    }

    const cell = document.createElement('div');
    cell.className = `heat-cell level-${level} ${dateKey === selectedDateStr ? 'selected-day' : ''}`;
    if (isFuture) cell.style.opacity = '0.25';

    cell.addEventListener('mouseenter', () => {
      if (isFuture) {
        heatmapTooltip.textContent = `${dateKey}: Future date`;
      } else {
        heatmapTooltip.textContent = `${formatReadableDate(dateKey)} (${dateKey}): ${completedCount}/${totalHabits} habits completed`;
      }
    });

    cell.addEventListener('click', () => {
      if (isFuture) return;
      selectedDateStr = dateKey;
      saveAndRender();
    });

    heatmapGrid.appendChild(cell);
  }
}

// Render Habit List for Selected Date
function renderHabits() {
  habitListEl.innerHTML = '';

  if (state.habits.length === 0) {
    habitListEl.innerHTML = `<li class="empty-state">No habits yet. Add one above or click "Load Sample Data" to preview.</li>`;
    return;
  }

  state.habits.forEach((habit) => {
    const isDone = Boolean(habit.completedDates[selectedDateStr]);
    const { currentStreak, bestStreak } = calculateStreaks(habit.completedDates);

    const li = document.createElement('li');
    li.className = `habit-item ${isDone ? 'done' : ''}`;

    li.innerHTML = `
      <div class="habit-left">
        <input type="checkbox" class="habit-checkbox" ${isDone ? 'checked' : ''} />
        <span class="habit-name">${escapeHTML(habit.name)}</span>
      </div>
      <div class="habit-meta">
        <span class="streak-badge" title="Current / Best Streak">
          Streak: <strong>${currentStreak}d</strong> (Best: ${bestStreak}d)
        </span>
        <button class="delete-btn" title="Delete Habit">&times;</button>
      </div>
    `;

    li.querySelector('.habit-checkbox').addEventListener('change', (e) => {
      if (e.target.checked) {
        habit.completedDates[selectedDateStr] = true;
      } else {
        delete habit.completedDates[selectedDateStr];
      }
      saveAndRender();
    });

    li.querySelector('.delete-btn').addEventListener('click', () => {
      state.habits = state.habits.filter((h) => h.id !== habit.id);
      saveAndRender();
    });

    habitListEl.appendChild(li);
  });
}

function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// Event Listeners
habitForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = habitInput.value.trim();
  if (!name) return;

  state.habits.push({
    id: Date.now().toString(),
    name,
    completedDates: {},
  });

  habitInput.value = '';
  saveAndRender();
});

prevDayBtn.addEventListener('click', () => {
  selectedDateStr = shiftDate(selectedDateStr, -1);
  saveAndRender();
});

nextDayBtn.addEventListener('click', () => {
  if (selectedDateStr < getTodayStr()) {
    selectedDateStr = shiftDate(selectedDateStr, 1);
    saveAndRender();
  }
});

// Populate Sample History for Instant Preview
seedDataBtn.addEventListener('click', () => {
  const sampleHabits = [
    'Solve 2 DSA Problems',
    'Strength Training / Workout',
    'Read 15 Pages',
    'Practice Spoken English',
  ];

  const today = getTodayStr();
  state.habits = sampleHabits.map((name, idx) => {
    const completedDates = {};
    for (let i = 0; i < 90; i++) {
      // Create realistic consistency patterns
      if (Math.random() > 0.25 + idx * 0.05) {
        completedDates[shiftDate(today, -i)] = true;
      }
    }
    return { id: `${Date.now()}_${idx}`, name, completedDates };
  });

  selectedDateStr = today;
  saveAndRender();
});

clearDataBtn.addEventListener('click', () => {
  state = { habits: [] };
  selectedDateStr = getTodayStr();
  saveAndRender();
});

// Initialize
saveAndRender();