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

const STORAGE_KEY = 'office-hamjji-state-v2';
const CLOCK_KEY = 'office-hamjji-clock-v2';

const rankVisuals = {
  인턴: { src: './assets/hamjji-intern.svg', alt: '단순 도트 인턴 캐릭터' },
  사원: { src: './assets/hamjji-staff.svg', alt: '조금 회사원 형태를 갖춘 사원 도트 캐릭터' },
  팀장: { src: './assets/hamjji-manager.svg', alt: '반쯤 사람 형태가 된 팀장 도트 캐릭터' },
  본부장: { src: './assets/hamjji-director.svg', alt: '정장 형태가 뚜렷한 본부장 도트 캐릭터' },
  CEO: { src: './assets/hamjji-ceo.svg', alt: '완성형 사람 실루엣의 CEO 도트 캐릭터' },
};

const els = {
  notificationButton: document.querySelector('#notification-button'),
  resetButton: document.querySelector('#reset-button'),
  avatar: document.querySelector('#hamster-avatar'),
  previewStatus: document.querySelector('#preview-status'),
  previewResetButton: document.querySelector('#preview-reset-button'),
  previewButtons: [...document.querySelectorAll('.preview-button')],
  name: document.querySelector('#hamster-name'),
  nameInput: document.querySelector('#hamster-name-input'),
  saveNameButton: document.querySelector('#save-name-button'),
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
  quickLunchButton: document.querySelector('#quick-lunch-button'),
  quickWaterButton: document.querySelector('#quick-water-button'),
  quickWorkButton: document.querySelector('#quick-work-button'),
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
let previewRole = null;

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
    els.notificationButton.textContent = '알림X';
    els.notificationButton.disabled = true;
    return;
  }

  if (Notification.permission === 'granted') {
    els.notificationButton.textContent = '알림ON';
    els.notificationButton.disabled = true;
    return;
  }

  els.notificationButton.textContent = '알림';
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
    .map((hours) => `<option value="${hours}">${hours}시간</option>`)
    .join('');
  els.waterIntervalSelect.value = String(state.waterIntervalHours);
}

function renderEvent() {
  const event = uiState.activeEvent;
  if (!event) {
    els.eventTitle.textContent = '아직 이벤트가 없어요';
    els.eventBody.textContent = '업무를 하거나 햄쮜를 챙기다 보면 랜덤 칭찬이나 미션이 등장합니다.';
    els.eventRewardButton.disabled = true;
    return;
  }

  els.eventTitle.textContent = event.title;
  els.eventBody.textContent = `${event.body} (+XP ${event.rewardXp})`;
  els.eventRewardButton.disabled = false;
}

function updateNextWaterReminderText() {
  const nextAt = new Date(uiState.lastWaterReminderAt + state.waterIntervalHours * 60 * 60 * 1000);
  els.nextWaterReminder.textContent = `다음 물 알림 ${nextAt.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}`;
}

function renderPreviewControls(activeRole) {
  els.previewButtons.forEach((button) => {
    const isActive = button.dataset.previewRank === activeRole;
    button.classList.toggle('is-active', isActive);
  });

  els.previewStatus.textContent = previewRole
    ? `${previewRole} 미리보기 보는 중`
    : '현재 성장 보기';
}

function render() {
  const displayRole = previewRole || state.role;
  const visual = rankVisuals[displayRole] || rankVisuals.사원;
  els.avatar.src = visual.src;
  els.avatar.alt = visual.alt;
  els.name.textContent = state.name;
  els.role.textContent = displayRole;
  els.xp.textContent = String(state.xp);
  els.workMinutes.textContent = formatMinutes(state.workMinutes);
  els.message.textContent = state.message;
  els.nameInput.value = state.name;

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
  renderPreviewControls(displayRole);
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
    showNotification(`${state.name} 배고파요!`, `${state.lunchTime} 점심 5분 전이에요. 룰렛을 돌려 메뉴를 골라 주세요.`);
    uiState.lunchReminderSentForDate = todayKey;
    state.message = '곧 점심시간! 도시락 생각에 햄쮜 눈이 반짝여요.';
    render();
  }
}

function handleWaterReminder(now) {
  const elapsed = now.getTime() - uiState.lastWaterReminderAt;
  const interval = state.waterIntervalHours * 60 * 60 * 1000;
  if (elapsed >= interval) {
    showNotification('물 마실 시간!', `${state.name}에게 물 한 잔을 주세요.`);
    uiState.lastWaterReminderAt = now.getTime();
    state.message = '수분 충전 시간이 왔어요!';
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

function saveHamsterName() {
  const nextName = els.nameInput.value.trim();
  if (!nextName) {
    state.message = '이름을 한 글자 이상 입력해 주세요.';
    render();
    return;
  }

  updateState({
    ...state,
    name: nextName,
    message: `${nextName}(으)로 이름을 바꿨어요!`,
  });
}

function spinLunchRoulette() {
  uiState.selectedLunch = chooseRandomLunch();
  state.message = `${uiState.selectedLunch.cuisine} 메뉴 ${uiState.selectedLunch.menu} 당첨! ${state.name} 기분이 좋아 보여요.`;
  maybeSpawnEvent();
  render();
}

function feedSelectedLunch() {
  if (!uiState.selectedLunch) {
    state.message = '먼저 점심 룰렛을 돌려 주세요!';
    render();
    return;
  }

  updateState(giveLunch(state, uiState.selectedLunch.menu));
  maybeSpawnEvent();
}

function waterHamster() {
  updateState(drinkWater(state));
  uiState.lastWaterReminderAt = Date.now();
  maybeSpawnEvent(0.25);
}

function startWork() {
  uiState.timerRunning = true;
  uiState.lastWorkTickAt = Date.now();
  state.message = '업무 시작! 햄쮜가 키보드를 두드리기 시작했어요.';
  render();
}

function setPreviewRole(role) {
  previewRole = role;
  state.message = `${role} 단계 모습을 미리 보고 있어요.`;
  render();
}

function clearPreviewRole() {
  previewRole = null;
  state.message = '현재 성장 단계로 돌아왔어요.';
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

els.saveNameButton.addEventListener('click', saveHamsterName);
els.nameInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') saveHamsterName();
});

els.previewButtons.forEach((button) => {
  button.addEventListener('click', () => {
    setPreviewRole(button.dataset.previewRank);
  });
});

els.previewResetButton.addEventListener('click', clearPreviewRole);

els.lunchTimeSelect.addEventListener('change', (event) => {
  updateState({
    ...state,
    lunchTime: event.target.value,
    message: `${event.target.value} 점심시간으로 설정했어요. 5분 전에 알려드릴게요!`,
  });
});

els.lunchRouletteButton.addEventListener('click', spinLunchRoulette);
els.feedLunchButton.addEventListener('click', feedSelectedLunch);

els.waterIntervalSelect.addEventListener('change', (event) => {
  updateState({
    ...state,
    waterIntervalHours: Number(event.target.value),
    message: `${event.target.value}시간 간격으로 물 알림을 설정했어요.`,
  });
  uiState.lastWaterReminderAt = Date.now();
  render();
});

els.drinkWaterButton.addEventListener('click', waterHamster);
els.startWorkButton.addEventListener('click', startWork);

els.pauseWorkButton.addEventListener('click', () => {
  uiState.timerRunning = false;
  uiState.lastWorkTickAt = null;
  state.message = '잠깐 쉬는 중! 다시 누르면 이어서 일해요.';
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

els.quickLunchButton.addEventListener('click', spinLunchRoulette);
els.quickWaterButton.addEventListener('click', waterHamster);
els.quickWorkButton.addEventListener('click', startWork);

render();
setInterval(() => {
  const now = new Date();
  handleStatDecay(now);
  handleLunchReminder(now);
  handleWaterReminder(now);
  handleWorkTimerTick();
}, 1000);
