import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LUNCH_MENUS,
  RANKS,
  WATER_INTERVAL_OPTIONS,
  createPetState,
  drinkWater,
  getRankFromXp,
  giveLunch,
  maybeCreateRandomEvent,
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
  assert.equal(getRankFromXp(110), '본부장');
  assert.equal(getRankFromXp(170), 'CEO');
  assert.deepEqual(RANKS, ['인턴', '사원', '팀장', '본부장', 'CEO']);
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

test('lunch menus include four cuisine groups with actual menu names', () => {
  assert.deepEqual(Object.keys(LUNCH_MENUS), ['한식', '양식', '중식', '일식']);
  assert.ok(LUNCH_MENUS['한식'].includes('김치찌개'));
  assert.ok(LUNCH_MENUS['양식'].includes('파스타'));
  assert.ok(LUNCH_MENUS['중식'].includes('짜장면'));
  assert.ok(LUNCH_MENUS['일식'].includes('초밥'));
});
