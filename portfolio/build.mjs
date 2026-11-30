#!/usr/bin/env node
// portfolio.json → index.html
// 사용법: node portfolio/build.mjs   (저장소 어디서 실행해도 됨)

import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join as pathJoin } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(readFileSync(pathJoin(here, "portfolio.json"), "utf8"));
// 사이드 프로젝트는 이력서 원본을 그대로 가져온다는 뜻 (두 군데 고치다 어긋나지 않게)
const resume = JSON.parse(readFileSync(pathJoin(here, "../about/resume.json"), "utf8"));

// css 내용 해시를 쿼리로 붙여 캐시를 무력화하는 자리
const hash = (file) =>
  createHash("sha1").update(readFileSync(pathJoin(here, file))).digest("hex").slice(0, 8);

/* ── 헬퍼 ──────────────────────────────────────────────── */
const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// ==형광펜== 문법. 헤드라인 한 곳에만 쓰는 게 원칙
const t = (s) => esc(s).replace(/==(.+?)==/g, "<mark>$1</mark>");

const has = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(String(v ?? "").trim()));
const arr = (v) => (Array.isArray(v) ? v.filter(has) : []);

const link = (url, label) => (has(url) ? `<a href="${esc(url)}">${label}</a>` : label);

const points = (list) =>
  arr(list).length
    ? `<ul class="points">${arr(list).map((p) => `<li>${t(p)}</li>`).join("")}</ul>`
    : "";

const section = (title, body) =>
  has(body) ? `<section class="section"><h2>${esc(title)}</h2>${body}</section>` : "";

/* ── 블록 ──────────────────────────────────────────────── */
// 문제 · 접근 · 결과 한 칸
const facet = (label, body) =>
  has(body) ? `<div class="facet"><h4>${esc(label)}</h4>${body}</div>` : "";

const caseStudy = (c) => `
    <article class="entry case">
      <h3>${t(c.name)} <span class="team">${t(c.role)}</span></h3>
      <p class="entry-meta">${t(c.period)}</p>
      ${has(c.lead) ? `<p class="entry-summary">${t(c.lead)}</p>` : ""}
      ${facet("문제", has(c.problem) ? `<p>${t(c.problem)}</p>` : "")}
      ${facet("접근", points(c.approach))}
      ${facet("결과", points(c.result))}
      ${arr(c.stack).length ? `<p class="stack">${arr(c.stack).map(t).join(" · ")}</p>` : ""}
    </article>`;

const brief = (e) => `
    <article class="entry">
      <h3>${link(e.url, t(e.name))}</h3>
      <p class="entry-meta">${t([e.period, e.role].filter(has).join(" · "))}</p>
      ${has(e.description) ? `<p class="entry-summary">${t(e.description)}</p>` : ""}
    </article>`;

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
  section("Selected Work", arr(data.cases).map(caseStudy).join("")),
  section("More", arr(data.more).map(brief).join("")),
  section("Side Projects", arr(resume.sideExperiences).map(brief).join("")),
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
<title>${esc(meta.title || p.name || "포트폴리오")}</title>
<meta name="description" content="${esc(meta.description || "")}" />
${meta.url ? `<link rel="canonical" href="${esc(meta.url)}" />` : ""}
<meta property="og:type" content="profile" />
<meta property="og:title" content="${esc(meta.title || p.name || "포트폴리오")}" />
<meta property="og:description" content="${esc(meta.description || "")}" />
${meta.url ? `<meta property="og:url" content="${esc(meta.url)}" />` : ""}
<link rel="stylesheet" href="../about/style.css?v=${hash("../about/style.css")}" />
<link rel="stylesheet" href="./style.css?v=${hash("style.css")}" />
</head>
<body>
<main>
${body}
</main>
</body>
</html>
`;

writeFileSync(pathJoin(here, "index.html"), html);
console.log("portfolio/index.html 생성 완료");
