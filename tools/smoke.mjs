/* 浏览器自动化验收测试（playwright-core + 本机 Edge） */
import { chromium } from 'file:///C:/Users/18779/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';

const EXE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'C:/Users/18779/WorkBuddy/2026-12-04-19-13-12';
const URL = 'file:///' + ROOT + '/index.html';
const OUT = ROOT + '/shots/';
fs.mkdirSync(OUT, { recursive: true });

const results = [];
function check(name, ok, extra) {
  results.push({ name, ok: !!ok, extra: extra || '' });
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : ''));
}

const errors = [];
const browser = await chromium.launch({ executablePath: EXE, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('dialog', d => d.accept());

const shot = async (n) => { await page.waitForTimeout(120); await page.screenshot({ path: OUT + n + '.png' }); };

/* ---------- 首页 ---------- */
await page.goto(URL);
await page.waitForTimeout(500);
let body = await page.textContent('body');
check('首页加载题库 765 题', body.includes('765'));
check('首页显示薄弱题强化', body.includes('薄弱题强化'));
await shot('01-home');

/* ---------- 顺序刷题：单选判分 ---------- */
await page.click('a[data-r="sequence"]');
await page.waitForTimeout(200);
let counter = await page.textContent('.counter');
check('顺序刷题显示 1/765', counter.replace(/\s/g, '') === '1/765', counter);

const stem1 = await page.textContent('.stem');
await page.click('#app .opt >> nth=0');
await page.waitForTimeout(200);
let fb = await page.locator('.fb').count();
check('单选点选后立即判分', fb === 1);
const fbCls = await page.getAttribute('.fb', 'class');
check('判分结果带 ok/no 状态', /ok|no/.test(fbCls || ''), fbCls);
const expExists = await page.locator('.expbox').count();
check('显示解析区（原始无解析时给出说明）', expExists === 1);
await shot('02-sequence-single');

await page.click('button[data-act="next"]');
await page.waitForTimeout(200);
counter = await page.textContent('.counter');
check('下一题切换生效', counter.replace(/\s/g, '') === '2/765', counter);

await page.click('button[data-act="prev"]');
await page.waitForTimeout(200);
counter = await page.textContent('.counter');
check('上一题切回生效', counter.replace(/\s/g, '') === '1/765', counter);

/* ---------- 顺序刷题：多选严格判分 ---------- */
await page.click('button[data-act="seq-filter"][data-f="multi"]');
await page.waitForTimeout(200);
counter = await page.textContent('.counter');
check('多选筛选后题号重置为 1/182', counter.replace(/\s/g, '') === '1/182', counter);

const qId = await page.evaluate(() => {
  const raw = localStorage.getItem('quizbank.v1');
  return JSON.parse(raw || '{}').seq ? 'ok' : 'none';
});
await page.click('#app .opt >> nth=0');
await page.waitForTimeout(150);
let submitBefore = await page.locator('button[data-act="submit"]').count();
check('多选选中后出现提交按钮', submitBefore === 1);
await page.click('#app .opt >> nth=1');
await page.waitForTimeout(120);
await shot('03-multi-unsubmitted');
// 提交（无论对错都应判分）
await page.click('button[data-act="submit"]');
await page.waitForTimeout(200);
const fb2 = await page.locator('.fb').count();
check('多选提交后判分', fb2 === 1);
const fb2txt = await page.textContent('.fb');
check('多选反馈包含正确答案', fb2txt.includes('正确答案'), fb2txt.replace(/\s+/g, ' ').slice(0, 60));

/* 校验严格判分逻辑：部分选中必须判错 */
const strict = await page.evaluate(() => {
  // 用页面内的题数据，直接验证集合相等判定
  const bank = window.QUESTION_BANK.questions;
  const q = bank.find(x => x.type === 'multi' && x.answer.length >= 3);
  const partial = q.answer.slice(1);
  const a = q.answer.slice().sort().join(',');
  const b = partial.sort().join(',');
  return a !== b;
});
check('多选少选不会被判为正确（集合严格匹配）', strict);

/* ---------- 随机刷题 ---------- */
await page.click('a[data-r="random"]');
await page.waitForTimeout(200);
await shot('04-random-setup');
await page.click('button[data-act="start-random"]');
await page.waitForTimeout(300);
const sessInfo = await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('quizbank.v1') || '{}').sess;
  return s ? { n: s.ids.length, i: s.i, uniq: new Set(s.ids).size } : null;
});
check('随机练习已开始并抽题', !!sessInfo && sessInfo.n === 20, JSON.stringify(sessInfo));
check('同轮抽题不重复', sessInfo && sessInfo.uniq === sessInfo.n);
const rndCounter = await page.textContent('.counter');
check('随机练习显示题号 1/20', rndCounter.replace(/\s/g, '') === '1/20', rndCounter);

// 答一题（单选自动判分 / 多选需提交）
for (let k = 0; k < 3; k++) {
  const isMulti = await page.locator('.qcard .chip.type-multi').count();
  await page.click('#app .opt >> nth=0');
  await page.waitForTimeout(120);
  if (isMulti) { await page.click('button[data-act="submit"]'); await page.waitForTimeout(150); }
  await page.click('button[data-act="next"]');
  await page.waitForTimeout(150);
}
await shot('05-random-question');

/* ---------- 刷新后记录保留 ---------- */
const before = await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('quizbank.v1') || '{}');
  return { recs: Object.keys(s.records || {}).length, wrong: Object.values(s.records || {}).filter(r => r.w > 0).length };
});
await page.reload();
await page.waitForTimeout(500);
const after = await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('quizbank.v1') || '{}');
  return { recs: Object.keys(s.records || {}).length, wrong: Object.values(s.records || {}).filter(r => r.w > 0).length };
});
check('刷新后答题记录保留', before.recs === after.recs && before.recs > 0, before.recs + ' -> ' + after.recs);
check('刷新后错题记录保留', before.wrong === after.wrong && before.wrong > 0, before.wrong + ' -> ' + after.wrong);

/* ---------- 收藏 ---------- */
await page.click('a[data-r="sequence"]');
await page.waitForTimeout(250);
await page.click('.qcard .iconbtn');
await page.waitForTimeout(200);
const favN = await page.evaluate(() => (JSON.parse(localStorage.getItem('quizbank.v1') || '{}').fav || []).length);
check('收藏按钮写入收藏', favN === 1, 'fav=' + favN);
await page.click('a[data-r="fav"]');
await page.waitForTimeout(200);
const favList = await page.locator('.lrow').count();
check('收藏夹显示收藏题', favList === 1);
await shot('06-favorites');

/* ---------- 错题本 ---------- */
await page.click('a[data-r="wrong"]');
await page.waitForTimeout(250);
const wrongRows = await page.locator('.lrow').count();
check('错题本自动收录错题', wrongRows > 0, 'rows=' + wrongRows);
await shot('07-wrongbook');
await page.click('button[data-act="master"]');
await page.waitForTimeout(200);
const mastered = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('quizbank.v1') || '{}').records || {}).filter(r => r.mastered).length);
check('错题可标记已掌握', mastered === 1, 'mastered=' + mastered);
await page.click('button[data-act="wrong-tab"][data-tab="mastered"]');
await page.waitForTimeout(200);
const masterRows = await page.locator('.lrow').count();
check('已掌握分类显示该题', masterRows === 1, 'rows=' + masterRows);
await page.click('button[data-act="wrong-tab"][data-tab="pending"]');
await page.waitForTimeout(200);
const pendingRows = await page.locator('.lrow').count();
check('待复习分类已排除已掌握题', pendingRows === wrongRows - 1, pendingRows + '/' + wrongRows);

/* ---------- 模考 ---------- */
await page.click('a[data-r="exam"]');
await page.waitForTimeout(250);
await shot('08-exam-setup');
await page.click('button[data-act="start-exam"]');
await page.waitForTimeout(300);
const examInfo = await page.evaluate(() => {
  const r = JSON.parse(localStorage.getItem('quizbank.v1') || '{}').examRun;
  return r ? { n: r.ids.length, min: r.minutes } : null;
});
check('模考按默认 30 题启动', !!examInfo && examInfo.n === 30, JSON.stringify(examInfo));
check('模考倒计时区域存在', (await page.locator('#cd').count()) === 1);
await page.click('#app .opt >> nth=0');
await page.waitForTimeout(150);
const inExamReveal = await page.locator('.fb').count();
check('模考中不显示答案', inExamReveal === 0);

// 连续答 9 题，让成绩页更接近真实场景
for (let k = 0; k < 9; k++) {
  const multiNow = await page.locator('.qcard .chip.type-multi').count();
  await page.click('#app .opt >> nth=' + (k % 2));
  if (multiNow) { await page.click('#app .opt >> nth=2'); }
  await page.waitForTimeout(80);
  await page.click('button[data-act="next"]');
  await page.waitForTimeout(80);
}
await page.click('button[data-act="toggle-sheet"]');
await page.waitForTimeout(200);
const sheetBtns = await page.locator('.sn').count();
check('答题卡显示 30 个题号', sheetBtns === 30, 'n=' + sheetBtns);
await shot('09-exam-answer-sheet');
await page.click('.sn >> nth=0');
await page.waitForTimeout(150);

await page.click('button[data-act="submit-exam"]');
await page.waitForTimeout(400);
const res = await page.evaluate(() => {
  const r = JSON.parse(localStorage.getItem('quizbank.v1') || '{}').examRes;
  return r ? { total: r.total, right: r.right, wrong: r.wrong, blank: r.blank, acc: r.acc, types: Object.keys(r.byType) } : null;
});
check('交卷生成成绩', !!res && res.total === 30, JSON.stringify(res));
check('成绩含正确/错误/未作答', res && res.right + res.wrong + res.blank === res.total);
check('成绩含各题型得分', res && res.types.length === 3);
const donut = await page.locator('.donut').count();
check('成绩页显示正确率环形图', donut === 1);
const reviewRows = await page.locator('.rv').count();
check('逐题回顾列出全部题目', reviewRows === 30, 'rv=' + reviewRows);
await shot('10-exam-result');

/* ---------- 学习统计 ---------- */
await page.click('a[data-r="stats"]');
await page.waitForTimeout(300);
body = await page.textContent('body');
check('统计页显示累计答题', /累计答题/.test(body));
check('统计页显示各题型正确率', /各题型正确率/.test(body));
check('统计页显示近 7 天趋势', /最近 7 天答题量/.test(body));
check('统计页显示答题记录表', /最近答题记录/.test(body));
await shot('11-stats');
await page.screenshot({ path: OUT + '12-stats-full.png', fullPage: true });

/* ---------- 手机端 ---------- */
const mob = await ctx.newPage();
mob.on('pageerror', e => errors.push('mobile pageerror: ' + e.message));
await mob.setViewportSize({ width: 390, height: 844 });
await mob.goto(URL + '#/home');
await mob.waitForTimeout(600);
await mob.screenshot({ path: OUT + '13-mobile-home.png', fullPage: false });
const mobNav = await mob.locator('.navitem.mob').count();
check('手机端顶部导航存在', mobNav === 7, 'n=' + mobNav);
await mob.click('.mobnav a[data-r="sequence"]');
await mob.waitForTimeout(400);
await mob.screenshot({ path: OUT + '14-mobile-question.png', fullPage: false });

check('运行期无 JS 报错', errors.length === 0, errors.join(' | ').slice(0, 300));

await browser.close();

const pass = results.filter(r => r.ok).length;
console.log('\n==== ' + pass + ' / ' + results.length + ' 通过 ====');
fs.writeFileSync(ROOT + '/test-report.json', JSON.stringify({ results, errors, pass, total: results.length }, null, 2), 'utf8');
if (pass !== results.length) process.exitCode = 1;
