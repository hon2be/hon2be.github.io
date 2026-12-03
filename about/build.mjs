#!/usr/bin/env node
// resume.json (화면용 자세한 판) + resume.print.json (인쇄 · PDF 용 2쪽 요약판) → index.html
// 사용법: node about/build.mjs   (저장소 어디서 실행해도 됨)

import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join as pathJoin } from "node:path";
import { fileURLToPath } from "node:url";

import { resume as data, projectFor, caseHref } from "../portfolio/projects.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const printData = JSON.parse(readFileSync(pathJoin(here, "resume.print.json"), "utf8"));

// style.css 내용 해시를 쿼리로 붙여 브라우저 캐시를 무력화한다
const cssVersion = createHash("sha1")
  .update(readFileSync(pathJoin(here, "style.css")))
  .digest("hex")
  .slice(0, 8);

/* ── 헬퍼 ──────────────────────────────────────────────── */
const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// ==형광펜== 문법 → <mark>. 어떤 필드에서도 쓸 수 있다.
const marker = (s) => s.replace(/==(.+?)==/g, "<mark>$1</mark>");

let todoCount = 0;
// "TODO — ..." 로 시작하는 값은 흐리게 표시 (채우면 자동으로 평범해짐)
const t = (s) => {
  const v = String(s ?? "").trim();
  if (!v) return "";
  if (/^TODO\b/i.test(v)) {
    todoCount++;
    return `<span class="todo">${marker(esc(v))}</span>`;
  }
  return marker(esc(v));
};

const has = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(String(v ?? "").trim()));
const arr = (v) => (Array.isArray(v) ? v.filter(has) : []);
const join = (parts, sep = " · ") => parts.filter(has).map(t).join(sep);

const link = (url, label) =>
  has(url) && !/^TODO\b/i.test(url)
    ? `<a href="${esc(url)}">${label}</a>`
    : label;

const section = (title, body) =>
  has(body) ? `<section class="section"><h2>${esc(title)}</h2>${body}</section>` : "";

/* ── 블록 ──────────────────────────────────────────────── */
const project = (p, print) => {
  const c = projectFor(p.name);
  if (!c) return `<div class="project"><h4>${link(p.url, t(p.name))}</h4><p class="project-desc">${t(p.description)}</p></div>`;

  if (print) return `<div class="project"><h4>${t(c.title)}</h4><p class="project-meta">${t(c.period)}</p><p class="project-desc">${t(p.description)}</p></div>`;

  return `<div class="project">
    <h4>${t(c.title)}</h4>
    <p class="project-meta">${join([p.name, c.period, c.role])}</p>
    ${c.problem ? `<p class="project-desc">${t(c.problem)}</p>` : ""}
    <p class="project-desc">${t(c.decision ?? c.implementation)}</p>
    <p class="project-desc"><strong>결과</strong> ${t(c.impact)}</p>
    <p class="project-meta"><a href="${caseHref(c)}" aria-label="${esc(c.name)} 상세 사례 보기">상세 사례 보기 →</a></p>
    ${c.stack.length ? `<p class="stack">${join(c.stack)}</p>` : ""}
  </div>`;
};

const experience = (e, print) => `
    <article class="entry">
      <h3>${link(e.url, t(e.company))}${
        has(e.team) ? ` <span class="team">${t(e.team)}</span>` : ""
      }</h3>
      <p class="entry-meta">${join([e.period, e.position])}</p>
      ${has(e.summary) ? `<p class="entry-summary">${t(e.summary)}</p>` : ""}
      ${arr(e.projects).map((item) => project(item, print)).join("")}
    </article>`;

const side = (s, print, c = projectFor(s.name)) => `
    <article class="entry">
      <h3>${c ? t(c.title) : link(s.url, t(s.name))}</h3>
      <p class="entry-meta">${join(print ? [s.period] : [s.name, s.period, s.role])}</p>
      ${has(s.description) ? `<p class="entry-summary">${t(s.description)}</p>` : ""}
      ${!print && c ? `<p class="project-meta"><a href="${caseHref(c)}" aria-label="${esc(s.name)} 상세 사례 보기">상세 사례 보기 →</a></p>` : ""}
    </article>`;

const education = (e) => `
    <article class="entry">
      <h3>${link(e.url, t(e.name))}</h3>
      <p class="entry-meta">${t(e.period)}</p>
      ${has(e.detail) ? `<p class="entry-summary">${t(e.detail)}</p>` : ""}
    </article>`;

const skills = (list) =>
  arr(list).length
    ? `<dl class="skills">${arr(list)
        .map(
          (s) =>
            `<div><dt>${t(s.category)}</dt><dd>${join(s.items)}</dd></div>`
        )
        .join("")}</dl>`
    : "";

/* ── 문서 ──────────────────────────────────────────────── */
const meta = data.meta ?? {};
const p = data.profile ?? {};

// 한 판의 본문. 화면용과 인쇄용이 같은 틀을 쓴다는 뜻
const render = (d, print = false) => {
  const pr = d.profile ?? {};
  const m = d.meta ?? {};
  return [
  `  <header>
    ${has(pr.name) ? `<p class="name">${t(pr.name)}</p>` : ""}
    <h1 class="headline">${t(pr.headline || pr.name)}</h1>
    ${
      arr(pr.intro).length
        ? `<div class="intro">${arr(pr.intro).map((x) => `<p>${t(x)}</p>`).join("")}</div>`
        : ""
    }
    ${
      arr(pr.links).length
        ? `<ul class="links">${arr(pr.links)
            .map((l) => `<li>${link(l.url, t(l.text || l.label))}</li>`)
            .join("")}</ul>`
        : ""
    }
  </header>

  <hr />`,
  section("Work Experience", arr(d.experiences).map((e) => experience(e, print)).join("")),
  section("Personal Projects", arr(d.sideExperiences).map((item) => side(item, print)).join("")),
  section("Skills", skills(d.skills)),
  section("Education", arr(d.education).map(education).join("")),
  `  <footer>
    ${has(d.closing) ? `<p class="closing"><em>${t(d.closing)}</em></p>` : ""}
    ${has(m.updated) ? `<p class="updated">최종 수정 ${esc(m.updated)}</p>` : ""}
  </footer>`,
]
  .filter(has)
  .join("\n\n");
};

const printBody = render(printData, true);
todoCount = 0; // 같은 TODO 를 두 번 세지 않게 화면판 기준으로만 센다는 뜻
const body = render(data);

const html = `<!DOCTYPE html>
<html lang="${esc(meta.lang || "ko")}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(meta.title || p.name || "이력서")}</title>
<meta name="description" content="${esc(meta.description || "")}" />
${meta.url ? `<link rel="canonical" href="${esc(meta.url)}" />` : ""}
<meta property="og:type" content="profile" />
<meta property="og:title" content="${esc(meta.title || p.name || "이력서")}" />
<meta property="og:description" content="${esc(meta.description || "")}" />
${meta.url ? `<meta property="og:url" content="${esc(meta.url)}" />` : ""}
<link rel="stylesheet" href="./style.css?v=${cssVersion}" />
</head>
<body>
<a class="pdf-btn" href="./resume.pdf" download="현가람_이력서.pdf">PDF 다운로드</a>
<main class="web">
${body}
</main>
<main class="print-sheet" aria-hidden="true">
${printBody}
</main>
</body>
</html>
`;

writeFileSync(pathJoin(here, "index.html"), html.replace(/[ \t]+$/gm, ""));
console.log(`about/index.html 생성 완료 · 남은 TODO ${todoCount}개`);
