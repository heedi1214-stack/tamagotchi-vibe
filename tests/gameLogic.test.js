import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LUNCH_MENUS,
  RANKS,
  WATER_INTERVAL_OPTIONS,
  buildEventScreenEffect,
  canClaimEventReward,
  createEventProgress,
  createPetState,
  drinkWater,
  getPromotionScreenEffect,
  getRankFromXp,
  giveLunch,
  maybeCreateRandomEvent,
  normalizePetState,
  tickState,
  awardWorkXp,
  getLunchTimeOptions,
} from '../src/gameLogic.js';

test('createPetState returns the default office hamster state', () => {
  const pet = createPetState();

  assert.deepEqual(pet, {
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
    message: '출근 완료! 오늘도 몽실햄과 화이팅해요.',
  });
});

test('getLunchTimeOptions returns 30-minute lunch slots between 10:30 and 13:30', () => {
  assert.deepEqual(getLunchTimeOptions(), ['10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30']);
});

test('water interval options are 1-hour based', () => {
  assert.deepEqual(WATER_INTERVAL_OPTIONS, [1, 2, 3, 4]);
});

test('tickState reduces hunger, hydration, and energy over time', () => {
  const next = tickState(createPetState(), 2);

  assert.equal(next.hunger, 62);
  assert.equal(next.hydration, 56);
  assert.equal(next.energy, 70);
  assert.equal(next.message, '조금 지쳤어요. 점심이랑 물을 챙겨 주세요!');
});

test('giveLunch raises hunger, xp, and stores the chosen menu', () => {
  const fed = giveLunch({ ...createPetState(), hunger: 84, xp: 18 }, '김치찌개');

  assert.equal(fed.hunger, 100);
  assert.equal(fed.xp, 30);
  assert.equal(fed.role, '사원');
  assert.equal(fed.lastLunchMenu, '김치찌개');
  assert.equal(fed.message, '김치찌개 냠냠! 점심 먹고 일할 힘이 생겼어요.');
});

test('drinkWater increases hydration and gives a small boost', () => {
  const next = drinkWater({ ...createPetState(), hydration: 74, energy: 80 });

  assert.equal(next.hydration, 92);
  assert.equal(next.energy, 84);
  assert.equal(next.message, '꿀꺽꿀꺽! 물 마시고 다시 집중할 수 있어요.');
});

test('awardWorkXp gives xp for each completed work hour and tracks minutes', () => {
  const next = awardWorkXp({ ...createPetState(), xp: 10, workMinutes: 50 }, 75);

  assert.equal(next.workMinutes, 125);
  assert.equal(next.xp, 46);
  assert.equal(next.role, '사원');
  assert.equal(next.message, '집중 업무 1시간 달성! 경험치를 획득했어요.');
});

test('getRankFromXp promotes the hamster through office ranks', () => {
  assert.equal(getRankFromXp(0), '인턴');
  assert.equal(getRankFromXp(25), '사원');
  assert.equal(getRankFromXp(60), '팀장');
  assert.equal(getRankFromXp(110), 'CEO');
  assert.equal(getRankFromXp(170), 'CEO');
  assert.deepEqual(RANKS, ['인턴', '사원', '팀장', 'CEO']);
});

test('normalizePetState recalculates saved legacy roles from xp', () => {
  const normalized = normalizePetState({ ...createPetState(), xp: 110, role: '본부장' });

  assert.equal(normalized.role, 'CEO');
  assert.equal(normalized.xp, 110);
  assert.equal(normalized.name, '몽실햄');
});

test('maybeCreateRandomEvent returns one of the recommended surprise events', () => {
  const event = maybeCreateRandomEvent(() => 0.51);

  assert.deepEqual(event, {
    title: '수분 보너스 미션',
    body: '지금 물 한 잔 마시면 보너스 XP 3을 드려요!',
    rewardXp: 3,
    type: 'mission',
  });
});

test('getPromotionScreenEffect returns a celebration effect only when the rank increases', () => {
  assert.deepEqual(getPromotionScreenEffect('인턴', '사원'), {
    kind: 'promotion',
    emoji: '🎉',
    title: '사원 승진!',
    body: '레벨 업을 축하해요! 햄쮜가 한 단계 성장했어요.',
  });

  assert.equal(getPromotionScreenEffect('팀장', '팀장'), null);
  assert.equal(getPromotionScreenEffect('CEO', '팀장'), null);
});

test('buildEventScreenEffect creates a tamagotchi screen notice for surprise events', () => {
  assert.deepEqual(buildEventScreenEffect({
    title: '미니 집중 챌린지',
    body: '10분만 더 집중하면 간식 보상 대신 XP를 드릴게요!',
    rewardXp: 4,
    type: 'mission',
  }), {
    kind: 'event',
    emoji: '✨',
    title: '깜짝 이벤트',
    body: '미니 집중 챌린지 · 10분만 더 집중하면 간식 보상 대신 XP를 드릴게요!',
  });
});

test('event rewards are only claimable after the matching condition is actually completed', () => {
  const complimentEvent = {
    title: '칭찬 스티커 도착',
    body: '오늘도 성실햄! 집중력이 반짝반짝 빛나고 있어요.',
    rewardXp: 2,
    type: 'compliment',
  };
  const waterMission = {
    title: '수분 보너스 미션',
    body: '지금 물 한 잔 마시면 보너스 XP 3을 드려요!',
    rewardXp: 3,
    type: 'mission',
  };
  const focusMission = {
    title: '미니 집중 챌린지',
    body: '10분만 더 집중하면 간식 보상 대신 XP를 드릴게요!',
    rewardXp: 4,
    type: 'mission',
  };

  assert.deepEqual(createEventProgress(waterMission), { kind: 'drink-water', completed: false });
  assert.equal(canClaimEventReward(complimentEvent, createEventProgress(complimentEvent)), true);
  assert.equal(canClaimEventReward(waterMission, createEventProgress(waterMission)), false);
  assert.equal(canClaimEventReward(waterMission, { kind: 'drink-water', completed: true }), true);
  assert.equal(canClaimEventReward(focusMission, createEventProgress(focusMission)), false);
  assert.equal(canClaimEventReward(focusMission, { kind: 'work-minutes', completedMinutes: 9, requiredMinutes: 10 }), false);
  assert.equal(canClaimEventReward(focusMission, { kind: 'work-minutes', completedMinutes: 10, requiredMinutes: 10 }), true);
});

test('lunch menus include four cuisine groups with actual menu names', () => {
  assert.deepEqual(Object.keys(LUNCH_MENUS), ['한식', '양식', '중식', '일식']);
  assert.ok(LUNCH_MENUS['한식'].includes('김치찌개'));
  assert.ok(LUNCH_MENUS['양식'].includes('파스타'));
  assert.ok(LUNCH_MENUS['중식'].includes('짜장면'));
  assert.ok(LUNCH_MENUS['일식'].includes('초밥'));
});
