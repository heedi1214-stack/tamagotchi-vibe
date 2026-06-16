const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, value));

export const RANKS = ['인턴', '사원', '팀장', '본부장', 'CEO'];
export const WATER_INTERVAL_OPTIONS = [1, 2, 3, 4];
export const LUNCH_MENUS = {
  한식: ['김치찌개', '비빔밥', '제육볶음', '된장찌개'],
  양식: ['파스타', '함박스테이크', '리조또', '샌드위치'],
  중식: ['짜장면', '짬뽕', '마파두부덮밥', '볶음밥'],
  일식: ['초밥', '가라아게동', '우동', '규동'],
};

const RANDOM_EVENTS = [
  {
    title: '칭찬 스티커 도착',
    body: '오늘도 성실햄! 집중력이 반짝반짝 빛나고 있어요.',
    rewardXp: 2,
    type: 'compliment',
  },
  {
    title: '수분 보너스 미션',
    body: '지금 물 한 잔 마시면 보너스 XP 3을 드려요!',
    rewardXp: 3,
    type: 'mission',
  },
  {
    title: '미니 집중 챌린지',
    body: '10분만 더 집중하면 간식 보상 대신 XP를 드릴게요!',
    rewardXp: 4,
    type: 'mission',
  },
];

const DEFAULT_MESSAGE = '출근 완료! 오늘도 몽실햄과 화이팅해요.';

export function getLunchTimeOptions() {
  return ['10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30'];
}

export function getRankFromXp(xp) {
  if (xp >= 160) return 'CEO';
  if (xp >= 100) return '본부장';
  if (xp >= 55) return '팀장';
  if (xp >= 25) return '사원';
  return '인턴';
}

export function createPetState() {
  return {
    name: '몽실햄',
    role: '인턴',
    hunger: 72,
    hydration: 68,
    energy: 78,
    xp: 0,
    workMinutes: 0,
    lunchTime: '12:00',
    waterIntervalHours: 1,
    lastLunchMenu: null,
    message: DEFAULT_MESSAGE,
  };
}

function withRank(state) {
  return {
    ...state,
    role: getRankFromXp(state.xp),
  };
}

export function tickState(currentState, hours = 1) {
  const next = {
    ...currentState,
    hunger: clamp(currentState.hunger - 5 * hours),
    hydration: clamp(currentState.hydration - 6 * hours),
    energy: clamp(currentState.energy - 4 * hours),
  };

  return {
    ...next,
    message: '조금 지쳤어요. 점심이랑 물을 챙겨 주세요!',
  };
}

export function giveLunch(currentState, menuName) {
  const next = withRank({
    ...currentState,
    hunger: clamp(currentState.hunger + 22),
    energy: clamp(currentState.energy + 6),
    xp: currentState.xp + 12,
    lastLunchMenu: menuName,
    message: `${menuName} 냠냠! 점심 먹고 일할 힘이 생겼어요.`,
  });

  return next;
}

export function drinkWater(currentState) {
  return {
    ...currentState,
    hydration: clamp(currentState.hydration + 18),
    energy: clamp(currentState.energy + 4),
    message: '꿀꺽꿀꺽! 물 마시고 다시 집중할 수 있어요.',
  };
}

export function awardWorkXp(currentState, addedMinutes) {
  const totalMinutes = currentState.workMinutes + addedMinutes;
  const completedHours = Math.floor(totalMinutes / 60) - Math.floor(currentState.workMinutes / 60);
  const gainedXp = completedHours * 18;

  const next = withRank({
    ...currentState,
    workMinutes: totalMinutes,
    xp: currentState.xp + gainedXp,
    energy: clamp(currentState.energy - completedHours * 5),
    message: completedHours > 0
      ? '집중 업무 1시간 달성! 경험치를 획득했어요.'
      : '차근차근 일하는 중이에요.',
  });

  return next;
}

export function maybeCreateRandomEvent(randomFn = Math.random) {
  const index = Math.min(RANDOM_EVENTS.length - 1, Math.floor(randomFn() * RANDOM_EVENTS.length));
  return RANDOM_EVENTS[index];
}

export function chooseRandomLunch(randomFn = Math.random) {
  const cuisines = Object.keys(LUNCH_MENUS);
  const cuisine = cuisines[Math.floor(randomFn() * cuisines.length)];
  const menus = LUNCH_MENUS[cuisine];
  const menu = menus[Math.floor(randomFn() * menus.length)];
  return { cuisine, menu };
}

export function applyEventReward(currentState, event) {
  return withRank({
    ...currentState,
    xp: currentState.xp + (event?.rewardXp ?? 0),
    message: event?.body ?? DEFAULT_MESSAGE,
  });
}
