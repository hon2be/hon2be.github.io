#!/usr/bin/env node
// resume.json → index.html
// 사용법: node about/build.mjs   (저장소 어디서 실행해도 됨)

import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join as pathJoin } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(readFileSync(pathJoin(here, "resume.json"), "utf8"));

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

const points = (list) =>
  arr(list).length
    ? `<ul class="points">${arr(list).map((p) => `<li>${t(p)}</li>`).join("")}</ul>`
    : "";

const section = (title, body) =>
  has(body) ? `<section class="section"><h2>${esc(title)}</h2>${body}</section>` : "";

/* ── 블록 ──────────────────────────────────────────────── */
const project = (p) => `
      <div class="project">
        <h4>${link(p.url, t(p.name))}</h4>
        ${has(p.period) ? `<p class="project-meta">${t(p.period)}</p>` : ""}
        ${has(p.description) ? `<p class="project-desc">${t(p.description)}</p>` : ""}
        ${points(p.highlights)}
        ${arr(p.stack).length ? `<p class="stack">${join(p.stack)}</p>` : ""}
      </div>`;

const experience = (e) => `
    <article class="entry">
      <h3>${link(e.url, t(e.company))}${
        has(e.team) ? ` <span class="team">${t(e.team)}</span>` : ""
      }</h3>
      <p class="entry-meta">${join([e.period, e.position])}</p>
      ${has(e.summary) ? `<p class="entry-summary">${t(e.summary)}</p>` : ""}
      ${arr(e.projects).map(project).join("")}
    </article>`;

const side = (s) => `
    <article class="entry">
      <h3>${link(s.url, t(s.name))}</h3>
      <p class="entry-meta">${join([s.period, s.role])}</p>
      ${has(s.description) ? `<p class="entry-summary">${t(s.description)}</p>` : ""}
      ${points(s.highlights)}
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

const body = [
  `  <header>
    ${has(p.name) ? `<p class="name">${t(p.name)}</p>` : ""}
    <h1 class="headline">${t(p.headline || p.name)}</h1>
    ${
      arr(p.intro).length
        ? `<div class="intro">${arr(p.intro).map((x) => `<p>${t(x)}</p>`).join("")}</div>`
        : ""
    }
    ${
      arr(p.links).length
        ? `<ul class="links">${arr(p.links)
            .map((l) => `<li>${link(l.url, t(l.text || l.label))}</li>`)
            .join("")}</ul>`
        : ""
    }
  </header>

  <hr />`,
  section("Work Experience", arr(data.experiences).map(experience).join("")),
  section("Personal Projects", arr(data.sideExperiences).map(side).join("")),
  section("Skills", skills(data.skills)),
  section("Education", arr(data.education).map(education).join("")),
  `  <footer>
    ${has(data.closing) ? `<p class="closing"><em>${t(data.closing)}</em></p>` : ""}
    ${has(meta.updated) ? `<p class="updated">최종 수정 ${esc(meta.updated)}</p>` : ""}
  </footer>`,
]
  .filter(has)
  .join("\n\n");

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
<main>
${body}
</main>
</body>
</html>
`;

writeFileSync(pathJoin(here, "index.html"), html);
console.log(`about/index.html 생성 완료 · 남은 TODO ${todoCount}개`);
