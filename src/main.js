import {
  WATER_INTERVAL_OPTIONS,
  applyEventReward,
  awardWorkXp,
  chooseRandomLunch,
  createPetState,
  drinkWater,
  getLunchTimeOptions,
  giveLunch,
  maybeCreateRandomEvent,
  tickState,
} from './gameLogic.js';

const STORAGE_KEY = 'office-hamster-state-v1';
const CLOCK_KEY = 'office-hamster-clock-v1';

const rankVisuals = {
  인턴: '🐹',
  사원: '🐹💼',
  팀장: '🐹🧑‍💼',
  본부장: '🐹👔',
  CEO: '🐹👑',
};

const els = {
  notificationButton: document.querySelector('#notification-button'),
  resetButton: document.querySelector('#reset-button'),
  avatar: document.querySelector('#hamster-avatar'),
  badge: document.querySelector('#hamster-badge'),
  name: document.querySelector('#hamster-name'),
  role: document.querySelector('#hamster-role'),
  xp: document.querySelector('#hamster-xp'),
  workMinutes: document.querySelector('#hamster-work-minutes'),
  message: document.querySelector('#hamster-message'),
  hungerBar: document.querySelector('#hunger-bar'),
  hungerValue: document.querySelector('#hunger-value'),
  hydrationBar: document.querySelector('#hydration-bar'),
  hydrationValue: document.querySelector('#hydration-value'),
  energyBar: document.querySelector('#energy-bar'),
  energyValue: document.querySelector('#energy-value'),
  lunchTimeSelect: document.querySelector('#lunch-time-select'),
  lunchRouletteButton: document.querySelector('#lunch-roulette-button'),
  lunchResult: document.querySelector('#lunch-result'),
  feedLunchButton: document.querySelector('#feed-lunch-button'),
  waterIntervalSelect: document.querySelector('#water-interval-select'),
  nextWaterReminder: document.querySelector('#next-water-reminder'),
  drinkWaterButton: document.querySelector('#drink-water-button'),
  workTimer: document.querySelector('#work-timer'),
  startWorkButton: document.querySelector('#start-work-button'),
  pauseWorkButton: document.querySelector('#pause-work-button'),
  resetWorkButton: document.querySelector('#reset-work-button'),
  eventTitle: document.querySelector('#event-title'),
  eventBody: document.querySelector('#event-body'),
  eventRewardButton: document.querySelector('#event-reward-button'),
};

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return createPetState();

  try {
    return { ...createPetState(), ...JSON.parse(saved) };
  } catch {
    return createPetState();
  }
}

function loadClockState() {
  const saved = localStorage.getItem(CLOCK_KEY);
  const defaults = {
    selectedLunch: null,
    activeEvent: null,
    workSessionSeconds: 0,
    timerRunning: false,
    lastWorkTickAt: null,
    lastStatTickAt: Date.now(),
    lastWaterReminderAt: Date.now(),
    lunchReminderSentForDate: '',
  };

  if (!saved) return defaults;
  try {
    return { ...defaults, ...JSON.parse(saved) };
  } catch {
    return defaults;
  }
}

let state = loadState();
let uiState = loadClockState();

function saveAll() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  localStorage.setItem(CLOCK_KEY, JSON.stringify(uiState));
}

function formatMinutes(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}분`;
  return `${hours}시간 ${minutes}분`;
}

function formatSeconds(totalSeconds) {
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

function showNotification(title, body) {
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification(title, { body });
  }
}

function updateNotificationButton() {
  if (!('Notification' in window)) {
    els.notificationButton.textContent = '이 브라우저는 알림 미지원';
    els.notificationButton.disabled = true;
    return;
  }

  if (Notification.permission === 'granted') {
    els.notificationButton.textContent = '알림 권한 허용됨';
    els.notificationButton.disabled = true;
    return;
  }

  els.notificationButton.textContent = '알림 권한 켜기';
  els.notificationButton.disabled = false;
}

function renderLunchOptions() {
  const options = getLunchTimeOptions();
  els.lunchTimeSelect.innerHTML = options
    .map((time) => `<option value="${time}">${time}</option>`)
    .join('');
  els.lunchTimeSelect.value = state.lunchTime;
}

function renderWaterOptions() {
  els.waterIntervalSelect.innerHTML = WATER_INTERVAL_OPTIONS
    .map((hours) => `<option value="${hours}">${hours}시간마다</option>`)
    .join('');
  els.waterIntervalSelect.value = String(state.waterIntervalHours);
}

function renderEvent() {
  const event = uiState.activeEvent;
  if (!event) {
    els.eventTitle.textContent = '아직 이벤트가 없어요';
    els.eventBody.textContent = '업무를 하거나 햄스터를 챙기다 보면 랜덤 칭찬이나 미션이 등장합니다.';
    els.eventRewardButton.disabled = true;
    return;
  }

  els.eventTitle.textContent = event.title;
  els.eventBody.textContent = `${event.body} (+XP ${event.rewardXp})`;
  els.eventRewardButton.disabled = false;
}

function updateNextWaterReminderText() {
  const nextAt = new Date(uiState.lastWaterReminderAt + state.waterIntervalHours * 60 * 60 * 1000);
  els.nextWaterReminder.textContent = `다음 물 알림 예정: ${nextAt.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}`;
}

function render() {
  els.avatar.textContent = rankVisuals[state.role] || '🐹';
  els.badge.textContent = state.role;
  els.name.textContent = state.name;
  els.role.textContent = state.role;
  els.xp.textContent = String(state.xp);
  els.workMinutes.textContent = formatMinutes(state.workMinutes);
  els.message.textContent = state.message;

  els.hungerBar.value = state.hunger;
  els.hungerValue.textContent = String(state.hunger);
  els.hydrationBar.value = state.hydration;
  els.hydrationValue.textContent = String(state.hydration);
  els.energyBar.value = state.energy;
  els.energyValue.textContent = String(state.energy);

  els.workTimer.textContent = formatSeconds(uiState.workSessionSeconds);
  els.lunchResult.textContent = uiState.selectedLunch
    ? `${uiState.selectedLunch.cuisine} · ${uiState.selectedLunch.menu}`
    : '아직 메뉴를 뽑지 않았어요.';

  renderLunchOptions();
  renderWaterOptions();
  renderEvent();
  updateNextWaterReminderText();
  updateNotificationButton();
  saveAll();
}

function updateState(nextState) {
  state = nextState;
  render();
}

function maybeSpawnEvent(chance = 0.34) {
  if (uiState.activeEvent || Math.random() > chance) return;
  uiState.activeEvent = maybeCreateRandomEvent();
  render();
}

async function requestNotificationPermission() {
  if (!('Notification' in window)) return;
  await Notification.requestPermission();
  updateNotificationButton();
}

function handleLunchReminder(now) {
  const [hour, minute] = state.lunchTime.split(':').map(Number);
  const reminder = new Date(now);
  reminder.setHours(hour, minute - 5, 0, 0);
  const todayKey = now.toISOString().slice(0, 10);

  if (now >= reminder && uiState.lunchReminderSentForDate !== todayKey) {
    showNotification('몽실햄이 배고파요!', `${state.lunchTime} 점심 5분 전이에요. 룰렛을 돌려 메뉴를 골라 주세요.`);
    uiState.lunchReminderSentForDate = todayKey;
    state.message = '곧 점심시간이에요! 몽실햄이 도시락을 기다리고 있어요.';
    render();
  }
}

function handleWaterReminder(now) {
  const elapsed = now.getTime() - uiState.lastWaterReminderAt;
  const interval = state.waterIntervalHours * 60 * 60 * 1000;
  if (elapsed >= interval) {
    showNotification('물 마실 시간이에요!', `${state.waterIntervalHours}시간이 지났어요. 몽실햄에게 물을 주세요.`);
    uiState.lastWaterReminderAt = now.getTime();
    state.message = '수분 보충 시간이 왔어요! 물 한 잔 부탁해요.';
    render();
  }
}

function handleStatDecay(now) {
  const elapsed = now.getTime() - uiState.lastStatTickAt;
  if (elapsed < 5 * 60 * 1000) return;

  const hours = Math.floor(elapsed / (5 * 60 * 1000));
  uiState.lastStatTickAt = now.getTime();
  updateState(tickState(state, hours));
}

function handleWorkTimerTick() {
  if (!uiState.timerRunning) return;

  const now = Date.now();
  if (!uiState.lastWorkTickAt) {
    uiState.lastWorkTickAt = now;
    return;
  }

  const elapsedSeconds = Math.floor((now - uiState.lastWorkTickAt) / 1000);
  if (elapsedSeconds <= 0) return;

  uiState.workSessionSeconds += elapsedSeconds;
  uiState.lastWorkTickAt = now;

  const wholeMinutes = Math.floor(uiState.workSessionSeconds / 60);
  if (wholeMinutes > 0) {
    uiState.workSessionSeconds -= wholeMinutes * 60;
    const next = awardWorkXp(state, wholeMinutes);
    state = next;
    if (wholeMinutes >= 60 || next.message.includes('경험치')) {
      maybeSpawnEvent(0.5);
    }
  }

  render();
}

els.notificationButton.addEventListener('click', requestNotificationPermission);

els.resetButton.addEventListener('click', () => {
  state = createPetState();
  uiState = loadClockState();
  uiState.lastStatTickAt = Date.now();
  uiState.lastWaterReminderAt = Date.now();
  uiState.selectedLunch = null;
  uiState.activeEvent = null;
  uiState.workSessionSeconds = 0;
  uiState.timerRunning = false;
  uiState.lastWorkTickAt = null;
  render();
});

els.lunchTimeSelect.addEventListener('change', (event) => {
  updateState({
    ...state,
    lunchTime: event.target.value,
    message: `${event.target.value} 점심시간으로 설정했어요. 5분 전에 알려드릴게요!`,
  });
});

els.lunchRouletteButton.addEventListener('click', () => {
  uiState.selectedLunch = chooseRandomLunch();
  state.message = `${uiState.selectedLunch.cuisine} 메뉴 ${uiState.selectedLunch.menu} 당첨! 몽실햄이 좋아해요.`;
  maybeSpawnEvent();
  render();
});

els.feedLunchButton.addEventListener('click', () => {
  if (!uiState.selectedLunch) {
    state.message = '먼저 점심 룰렛을 돌려 주세요!';
    render();
    return;
  }

  updateState(giveLunch(state, uiState.selectedLunch.menu));
  maybeSpawnEvent();
});

els.waterIntervalSelect.addEventListener('change', (event) => {
  updateState({
    ...state,
    waterIntervalHours: Number(event.target.value),
    message: `${event.target.value}시간 간격으로 물 알림을 설정했어요.`,
  });
  uiState.lastWaterReminderAt = Date.now();
  render();
});

els.drinkWaterButton.addEventListener('click', () => {
  updateState(drinkWater(state));
  uiState.lastWaterReminderAt = Date.now();
  maybeSpawnEvent(0.25);
});

els.startWorkButton.addEventListener('click', () => {
  uiState.timerRunning = true;
  uiState.lastWorkTickAt = Date.now();
  state.message = '업무 시작! 몽실햄이 집중 모드에 들어갔어요.';
  render();
});

els.pauseWorkButton.addEventListener('click', () => {
  uiState.timerRunning = false;
  uiState.lastWorkTickAt = null;
  state.message = '잠깐 쉬는 중이에요. 다시 시작하면 이어서 측정돼요.';
  render();
});

els.resetWorkButton.addEventListener('click', () => {
  uiState.timerRunning = false;
  uiState.lastWorkTickAt = null;
  uiState.workSessionSeconds = 0;
  state.message = '업무 타이머를 리셋했어요.';
  render();
});

els.eventRewardButton.addEventListener('click', () => {
  if (!uiState.activeEvent) return;
  updateState(applyEventReward(state, uiState.activeEvent));
  uiState.activeEvent = null;
  render();
});

render();
setInterval(() => {
  const now = new Date();
  handleStatDecay(now);
  handleLunchReminder(now);
  handleWaterReminder(now);
  handleWorkTimerTick();
}, 1000);
