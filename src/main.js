import {
  WATER_INTERVAL_OPTIONS,
  applyEventReward,
  awardWorkXp,
  buildEventScreenEffect,
  canClaimEventReward,
  chooseRandomLunch,
  createEventProgress,
  createPetState,
  drinkWater,
  getLunchTimeOptions,
  getPromotionScreenEffect,
  giveLunch,
  maybeCreateRandomEvent,
  normalizePetState,
  tickState,
} from './gameLogic.js';

const STORAGE_KEY = 'office-hamjji-state-v2';
const CLOCK_KEY = 'office-hamjji-clock-v2';

const rankVisuals = {
  인턴: { src: './assets/hamjji-intern.png', alt: '사용자 제공 인턴 햄쮜 픽셀 아트' },
  사원: { src: './assets/hamjji-staff.png', alt: '사용자 제공 사원 햄쮜 픽셀 아트' },
  팀장: { src: './assets/hamjji-manager.png', alt: '사용자 제공 팀장 햄쮜 픽셀 아트' },
  CEO: { src: './assets/hamjji-ceo.png', alt: '사용자 제공 CEO 햄쮜 픽셀 아트' },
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
  screenWorkTimer: document.querySelector('#screen-work-timer'),
  message: document.querySelector('#hamster-message'),
  screenEffect: document.querySelector('#screen-effect'),
  screenEffectEmoji: document.querySelector('#screen-effect-emoji'),
  screenEffectTitle: document.querySelector('#screen-effect-title'),
  screenEffectBody: document.querySelector('#screen-effect-body'),
  screenChoiceRow: document.querySelector('#screen-choice-row'),
  screenConfirmYes: document.querySelector('#screen-confirm-yes'),
  screenConfirmNo: document.querySelector('#screen-confirm-no'),
  hungerBar: document.querySelector('#hunger-bar'),
  hungerValue: document.querySelector('#hunger-value'),
  hydrationBar: document.querySelector('#hydration-bar'),
  hydrationValue: document.querySelector('#hydration-value'),
  energyBar: document.querySelector('#energy-bar'),
  energyValue: document.querySelector('#energy-value'),
  lunchTimeSelect: document.querySelector('#lunch-time-select'),
  lunchRouletteButton: document.querySelector('#lunch-roulette-button'),
  lunchResult: document.querySelector('#lunch-result'),
  waterIntervalSelect: document.querySelector('#water-interval-select'),
  nextWaterReminder: document.querySelector('#next-water-reminder'),
  drinkWaterButton: document.querySelector('#drink-water-button'),
  workTimer: document.querySelector('#work-timer'),
  startWorkButton: document.querySelector('#start-work-button'),
  eggStartWorkButton: document.querySelector('#egg-start-work-button'),
  pauseWorkButton: document.querySelector('#pause-work-button'),
  eggPauseWorkButton: document.querySelector('#egg-pause-work-button'),
  resetWorkButton: document.querySelector('#reset-work-button'),
  eventTitle: document.querySelector('#event-title'),
  eventBody: document.querySelector('#event-body'),
  eventRewardButton: document.querySelector('#event-reward-button'),
};

function getLunchResultText() {
  if (!uiState.selectedLunch) return '아직 메뉴를 뽑지 않았어요.';
  return `${uiState.selectedLunch.cuisine} · ${uiState.selectedLunch.menu}`;
}

function renderScreenChoiceButtons() {
  if (uiState.selectedLunch) {
    els.screenChoiceRow.hidden = false;
    els.screenConfirmYes.textContent = '예';
    els.screenConfirmNo.textContent = '아니오';
    return;
  }

  if (uiState.activeEvent) {
    els.screenChoiceRow.hidden = false;
    els.screenConfirmYes.textContent = 'O';
    els.screenConfirmNo.textContent = 'X';
    return;
  }

  els.screenChoiceRow.hidden = true;
  els.screenConfirmYes.textContent = '예';
  els.screenConfirmNo.textContent = '아니오';
}

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return createPetState();

  try {
    return normalizePetState(JSON.parse(saved));
  } catch {
    return createPetState();
  }
}

function loadClockState() {
  const saved = localStorage.getItem(CLOCK_KEY);
  const defaults = {
    selectedLunch: null,
    activeEvent: null,
    activeEventProgress: null,
    screenEffect: null,
    workSessionSeconds: 0,
    timerRunning: false,
    lastWorkTickAt: null,
    lastStatTickAt: Date.now(),
    lastWaterReminderAt: Date.now(),
    lunchReminderSentForDate: '',
  };

  if (!saved) return defaults;
  try {
    const parsed = { ...defaults, ...JSON.parse(saved) };
    if (parsed.activeEvent && !parsed.activeEventProgress) {
      parsed.activeEventProgress = createEventProgress(parsed.activeEvent);
    }
    return parsed;
  } catch {
    return defaults;
  }
}

let state = loadState();
let uiState = loadClockState();
let previewRole = null;
let promotionEffectTimeoutId = null;

function saveAll() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  localStorage.setItem(CLOCK_KEY, JSON.stringify(uiState));
}

function setScreenEffect(effect) {
  uiState.screenEffect = effect;
}

function syncScreenEffectFromEvent() {
  if (uiState.screenEffect?.kind === 'promotion') return;
  setScreenEffect(buildEventScreenEffect(uiState.activeEvent));
}

function queuePromotionEffect(effect) {
  if (promotionEffectTimeoutId) clearTimeout(promotionEffectTimeoutId);
  setScreenEffect(effect);
  promotionEffectTimeoutId = window.setTimeout(() => {
    promotionEffectTimeoutId = null;
    syncScreenEffectFromEvent();
    render();
  }, 8000);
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
  const label = els.notificationButton.querySelector('.button-label');

  if (!('Notification' in window)) {
    if (label) label.textContent = '지원X';
    els.notificationButton.dataset.notifyState = 'unsupported';
    els.notificationButton.setAttribute('aria-label', '알림 미지원');
    els.notificationButton.disabled = true;
    return;
  }

  if (Notification.permission === 'granted') {
    if (label) label.textContent = 'ON';
    els.notificationButton.dataset.notifyState = 'on';
    els.notificationButton.setAttribute('aria-label', '알림 켜짐');
    els.notificationButton.disabled = true;
    return;
  }

  if (label) label.textContent = '알림';
  els.notificationButton.dataset.notifyState = 'off';
  els.notificationButton.setAttribute('aria-label', '알림 켜기');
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
  els.eventRewardButton.disabled = !canClaimEventReward(event, uiState.activeEventProgress);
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
  els.previewResetButton.hidden = !previewRole;
}

function renderWorkActionButtons() {
  const isRunning = uiState.timerRunning;
  els.eggStartWorkButton.disabled = isRunning;
  els.eggPauseWorkButton.disabled = !isRunning;
  els.startWorkButton.disabled = isRunning;
  els.pauseWorkButton.disabled = !isRunning;
}

function render() {
  const displayRole = previewRole || state.role;
  const visual = rankVisuals[displayRole] || rankVisuals.사원;
  const screenEffect = uiState.screenEffect;
  els.avatar.src = visual.src;
  els.avatar.alt = visual.alt;
  els.name.textContent = state.name;
  els.role.textContent = displayRole;
  els.xp.textContent = String(state.xp);
  els.screenWorkTimer.textContent = formatSeconds(uiState.workSessionSeconds);
  els.message.textContent = state.message;
  els.screenEffect.hidden = !screenEffect;
  if (screenEffect) {
    els.screenEffectEmoji.textContent = screenEffect.emoji;
    els.screenEffectTitle.textContent = screenEffect.title;
    els.screenEffectBody.textContent = screenEffect.body;
  }
  els.nameInput.value = state.name;

  els.hungerBar.value = state.hunger;
  els.hungerValue.textContent = String(state.hunger);
  els.hydrationBar.value = state.hydration;
  els.hydrationValue.textContent = String(state.hydration);
  els.energyBar.value = state.energy;
  els.energyValue.textContent = String(state.energy);

  els.workTimer.textContent = formatSeconds(uiState.workSessionSeconds);
  els.lunchResult.textContent = getLunchResultText();
  renderScreenChoiceButtons();

  renderLunchOptions();
  renderWaterOptions();
  renderEvent();
  updateNextWaterReminderText();
  updateNotificationButton();
  renderPreviewControls(displayRole);
  renderWorkActionButtons();
  saveAll();
}

function updateState(nextState) {
  const promotionEffect = getPromotionScreenEffect(state.role, nextState.role);
  state = nextState;
  if (promotionEffect) {
    queuePromotionEffect(promotionEffect);
  } else {
    syncScreenEffectFromEvent();
  }
  render();
}

function maybeSpawnEvent(chance = 0.34) {
  if (uiState.activeEvent || Math.random() > chance) return;
  uiState.activeEvent = maybeCreateRandomEvent();
  uiState.activeEventProgress = createEventProgress(uiState.activeEvent);
  syncScreenEffectFromEvent();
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
    const promotionEffect = getPromotionScreenEffect(state.role, next.role);
    state = next;
    if (uiState.activeEventProgress?.kind === 'work-minutes') {
      uiState.activeEventProgress.completedMinutes += wholeMinutes;
    }
    if (promotionEffect) {
      queuePromotionEffect(promotionEffect);
    }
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
  state.message = `${uiState.selectedLunch.cuisine} 메뉴 ${uiState.selectedLunch.menu} 추천!\n화면에서 예/아니오를 골라 주세요.`;
  maybeSpawnEvent();
  render();
}

function handleLunchButton() {
  if (uiState.selectedLunch) {
    state.message = '추천 메뉴를 보고 화면에서 예/아니오를 골라 주세요.';
    render();
    return;
  }
  spinLunchRoulette();
}

function feedSelectedLunch() {
  if (!uiState.selectedLunch) {
    state.message = '먼저 점심 룰렛을 돌려 주세요!';
    render();
    return;
  }

  const selectedMenu = uiState.selectedLunch.menu;
  uiState.selectedLunch = null;
  updateState(giveLunch(state, selectedMenu));
  maybeSpawnEvent();
}

function declineSelectedLunch() {
  if (!uiState.selectedLunch) return;

  uiState.selectedLunch = null;
  state.message = '다른 메뉴가 좋겠어요. 점심 버튼을 다시 누르면 새로 추천해 드릴게요.';
  render();
}

function claimActiveEventReward() {
  if (!uiState.activeEvent) return;
  if (!canClaimEventReward(uiState.activeEvent, uiState.activeEventProgress)) {
    state.message = '아직 깜짝 이벤트 조건을 달성하지 못했어요.';
    render();
    return;
  }
  const event = uiState.activeEvent;
  uiState.activeEvent = null;
  uiState.activeEventProgress = null;
  updateState(applyEventReward(state, event));
}

function declineActiveEventReward() {
  if (!uiState.activeEvent) return;
  uiState.activeEvent = null;
  uiState.activeEventProgress = null;
  syncScreenEffectFromEvent();
  state.message = '깜짝 이벤트를 넘기고 다음 기회를 기다리고 있어요.';
  render();
}

function handleScreenConfirmYes() {
  if (uiState.selectedLunch) {
    feedSelectedLunch();
    return;
  }

  if (uiState.activeEvent) {
    claimActiveEventReward();
  }
}

function handleScreenConfirmNo() {
  if (uiState.selectedLunch) {
    declineSelectedLunch();
    return;
  }

  if (uiState.activeEvent) {
    declineActiveEventReward();
  }
}

function waterHamster() {
  if (uiState.activeEventProgress?.kind === 'drink-water') {
    uiState.activeEventProgress.completed = true;
  }
  updateState(drinkWater(state));
  uiState.lastWaterReminderAt = Date.now();
  maybeSpawnEvent(0.25);
}

function startWork() {
  if (uiState.timerRunning) return;
  uiState.timerRunning = true;
  uiState.lastWorkTickAt = Date.now();
  state.message = '업무 시작! 햄쮜가 키보드를 두드리기 시작했어요.';
  render();
}

function pauseWork() {
  if (!uiState.timerRunning) return;
  uiState.timerRunning = false;
  uiState.lastWorkTickAt = null;
  state.message = '잠깐 쉬는 중! 다시 누르면 이어서 일해요.';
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
  uiState.activeEventProgress = null;
  uiState.screenEffect = null;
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

els.lunchRouletteButton.addEventListener('click', handleLunchButton);
els.screenConfirmYes.addEventListener('click', handleScreenConfirmYes);
els.screenConfirmNo.addEventListener('click', handleScreenConfirmNo);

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
els.eggStartWorkButton.addEventListener('click', startWork);

els.pauseWorkButton.addEventListener('click', pauseWork);
els.eggPauseWorkButton.addEventListener('click', pauseWork);

els.resetWorkButton.addEventListener('click', () => {
  uiState.timerRunning = false;
  uiState.lastWorkTickAt = null;
  uiState.workSessionSeconds = 0;
  state.message = '업무 타이머를 리셋했어요.';
  render();
});

els.eventRewardButton.addEventListener('click', () => {
  if (!uiState.activeEvent) return;
  claimActiveEventReward();
});

render();
setInterval(() => {
  const now = new Date();
  handleStatDecay(now);
  handleLunchReminder(now);
  handleWaterReminder(now);
  handleWorkTimerTick();
}, 1000);
