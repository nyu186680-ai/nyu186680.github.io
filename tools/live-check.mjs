import { chromium } from 'file:///C:/Users/18779/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';

const EXE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = 'C:/Users/18779/WorkBuddy/2026-12-04-19-13-12';
const URL = process.argv[2] || 'https://nyu186680-ai.github.io/nyu186680.github.io/';

const b = await chromium.launch({ executablePath: EXE, headless: true });
const out = [];

// 1) 桌面视口
const p = await b.newPage({ viewport: { width: 1280, height: 860 } });
const errs = [];
p.on('pageerror', (e) => errs.push(String(e)));
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL, { waitUntil: 'networkidle' });
await p.waitForTimeout(600);
out.push(['首页加载', await p.title()]);
out.push(['题库题数', await p.evaluate(() => window.QUESTION_BANK.questions.length)]);
out.push(['首页概览', (await p.locator('.hero').innerText()).replace(/\s+/g, ' ').slice(0, 80)]);
await p.click('a[data-r="sequence"]');
await p.waitForTimeout(300);
out.push(['顺序刷题题号', await p.locator('.qnav .qidx, .qidx').first().innerText().catch(() => '?')]);
await p.locator('.opt').first().click();
await p.waitForTimeout(300);
out.push(['提交后出现反馈', (await p.locator('.fb').count()) > 0]);
out.push(['解析区存在', (await p.locator('.expbox').count()) > 0]);
await p.screenshot({ path: ROOT + '/shots/live-desktop.png' });

// 2) iPhone 视口
const m = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
await m.goto(URL + '#/sequence', { waitUntil: 'networkidle' });
await m.waitForTimeout(600);
out.push(['手机端导航项', await m.locator('.mobnav a').count()]);
out.push(['手机端题目卡', (await m.locator('.qcard').count()) > 0]);
await m.locator('.opt').first().click();
await m.waitForTimeout(300);
out.push(['手机端点选判分', (await m.locator('.fb').count()) > 0]);
await m.screenshot({ path: ROOT + '/shots/live-iphone.png' });

out.push(['运行期报错', errs.length ? errs.slice(0, 3).join(' | ') : '无']);
for (const [k, v] of out) console.log(String(v).padEnd(10, ' '), k);
await b.close();
