#!/usr/bin/env node
// 커밋 직전 검사: 화면에서 인포그래픽이 실제로 보이는지, 인쇄에서 그림이 안 빠지는지 확인한다는 뜻.
// CSS 클래스 이름이 겹쳐서 그림이 통째로 숨겨진 사고(.sheet)를 막는 자리. 직접 돌려도 된다: node check-visible.mjs
// Chrome 이 없으면 경고만 하고 넘어간다 (CHROME=경로 로 지정 가능)

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { root } from "./pdf-sources.mjs";

const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
if (!existsSync(CHROME)) {
  console.warn("△ Chrome 이 없어서 화면 표시 검사는 건너뛰었어요");
  process.exit(0);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9400 + Math.floor(Math.random() * 400);
const profile = mkdtempSync(join(tmpdir(), "check-visible-"));
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
// Chrome 이 아직 파일을 쓰는 중일 수 있어서 정리는 재시도하고, 실패해도 검사 결과는 그대로 낸다는 뜻
const done = async (code) => {
  try { chrome.kill(); } catch {}
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
  process.exit(code);
};

let tabs;
for (let i = 0; i < 60; i++) {
  try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.length) break; } catch {}
  await sleep(250);
}
if (!tabs?.length) { console.warn("△ Chrome 에 붙지 못해서 화면 표시 검사는 건너뛰었어요"); done(0); }

const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let seq = 0;
const waiting = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const id = ++seq; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const run = async (expr) => (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
const view = (w, h, mobile) => send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile });
const media = (m) => send("Emulation.setEmulatedMedia", { media: m });
const open = async (file) => { await send("Page.navigate", { url: "file://" + join(root, file) }); await sleep(1500); };
await send("Page.enable");

const problems = [];
const must = (ok, msg) => { if (!ok) problems.push(msg); };

// 페이지 안에서 쓰는 도우미: 실제로 그려져 크기가 있는지 본다는 뜻
const HELP = `const vis=e=>{if(!e)return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).visibility!=="hidden"};const all=s=>[...document.querySelectorAll(s)];`;

// ── 포트폴리오 ──
await open("portfolio/index.html");
for (const [name, w, h, mobile] of [["데스크톱", 1280, 900, false], ["폰", 390, 844, true]]) {
  await view(w, h, mobile);
  await media("screen");
  await sleep(500);
  const r = JSON.parse(await run(`(()=>{${HELP}
    const cars=all("[data-carousel]");
    return JSON.stringify({
      cars:cars.length,
      empty:cars.filter(c=>!c.querySelector(".car-slide .car-body svg, .car-slide .car-body .mock, .car-slide .car-body .code")).length,
      noGraphic:cars.filter(c=>![...c.querySelectorAll(".car-slide")].some(s=>[...s.querySelectorAll(".diagram-svg, .mock, .code, .steps")].some(vis))).map(c=>c.id),
      works:all(".work").filter(e=>!vis(e)).length
    })})()`));
  must(r.cars > 0, `포트폴리오(${name}): 캐러셀이 하나도 없어요`);
  must(r.noGraphic.length === 0, `포트폴리오(${name}): 그림이 안 보이는 캐러셀이 있어요 → ${r.noGraphic.join(", ")} (클래스 이름이 다른 CSS 와 겹치지 않았는지 확인)`);
  must(r.works === 0, `포트폴리오(${name}): 화면에서 숨겨진 작업 카드가 ${r.works}개 있어요`);

  // 슬라이드를 넘겨도 높이가 안 변해야 한다 (스크롤이 흔들리지 않게)
  const jump = JSON.parse(await run(`(async()=>{${HELP}
    const bad=[];
    for(const c of all("[data-carousel]")){
      const dots=[...c.querySelectorAll(".car-dot")];
      if(dots.length<2)continue;
      const t=c.querySelector(".car-track");
      const hs=[];
      for(const d of dots){d.click();await new Promise(r=>setTimeout(r,120));hs.push(Math.round(t.getBoundingClientRect().height))}
      dots[0].click();await new Promise(r=>setTimeout(r,120));
      if(new Set(hs).size>1)bad.push(c.id+":"+hs.join("/"));
    }
    return JSON.stringify(bad)})()`));
  must(jump.length === 0, `포트폴리오(${name}): 슬라이드를 넘기면 높이가 바뀌는 캐러셀이 있어요 → ${jump.join(", ")}`);
}

// 인쇄는 슬라이드를 전부 펼쳐 그림이 하나도 안 빠져야 한다
await view(1280, 900, false);
await media("print");
await sleep(500);
const pr = JSON.parse(await run(`(()=>{${HELP}
  const s=all(".car-slide");
  return JSON.stringify({total:s.length,shown:s.filter(vis).length,svg:all(".diagram-svg").filter(vis).length})})()`));
must(pr.total > 0 && pr.shown === pr.total, `포트폴리오(인쇄): 슬라이드 ${pr.total}장 중 ${pr.shown}장만 보여요 (그림이 빠지고 있어요)`);

// ── 이력서: 화면은 자세한 판, 인쇄는 요약판만 보여야 한다 ──
await open("about/index.html");
await view(1280, 900, false);
await media("screen");
await sleep(300);
let a = JSON.parse(await run(`(()=>{${HELP}return JSON.stringify({web:vis(document.querySelector(".web")),sheet:vis(document.querySelector(".print-sheet"))})})()`));
must(a.web && !a.sheet, `이력서(화면): 자세한 판(.web)이 보이고 요약판(.print-sheet)은 숨겨져야 해요 (web=${a.web}, sheet=${a.sheet})`);
await media("print");
await sleep(300);
a = JSON.parse(await run(`(()=>{${HELP}return JSON.stringify({web:vis(document.querySelector(".web")),sheet:vis(document.querySelector(".print-sheet"))})})()`));
must(!a.web && a.sheet, `이력서(인쇄): 요약판(.print-sheet)만 보여야 해요 (web=${a.web}, sheet=${a.sheet})`);

if (problems.length) {
  console.error("✖ 화면 표시 검사에서 막혔어요\n" + problems.map((p) => "  · " + p).join("\n"));
  await done(1);
}
console.log("✔ 화면 · 인쇄에서 그림이 제대로 보여요");
await done(0);
