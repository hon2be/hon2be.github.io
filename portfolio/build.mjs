#!/usr/bin/env node
// portfolio.json → index.html (구조도는 SVG 로 직접 그려서 넣는다)
// 사용법: node portfolio/build.mjs   (저장소 어디서 실행해도 됨)

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join as pathJoin } from "node:path";
import { fileURLToPath } from "node:url";
import { portfolio as data, projects, caseHref } from "./projects.mjs";
import { carousel } from "./components/carousel.mjs";

const here = dirname(fileURLToPath(import.meta.url));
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
const section = (title, body) =>
  has(body) ? `<section class="section"><h2>${esc(title)}</h2>${body}</section>` : "";

/* ── 구조도 (SVG) ──────────────────────────────────────── */
// 칸 크기와 여백. 열 사이 64 는 간선 라벨이 들어갈 자리라는 뜻
const DW = 170, DH = 84, DGX = 64, DGY = 52, DPX = 24, DPT = 44, DPB = 24, DLOOP = 28;

// 24x24 선 아이콘. 획만 쓰고 채우지 않는다
const ICONS = {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
  doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  browser: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18"/>',
  code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12"/>',
  db: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
  terminal: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10l3 2-3 2M12 15h5"/>',
  spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
  plug: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4"/>',
  tree: '<circle cx="12" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/><path d="M12 7v4M6 17v-3h12v3"/>',
  branch: '<circle cx="7" cy="6" r="2"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="9" r="2"/><path d="M7 8v8M17 11c0 4-6 3-9 6"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  server: '<rect x="4" y="4" width="16" height="6" rx="1"/><rect x="4" y="14" width="16" height="6" rx="1"/><path d="M8 7h.01M8 17h.01"/>',
};

// 글자 폭 어림값. 마커 밑줄 길이를 잡는 데만 쓴다는 뜻
const textW = (s, size) =>
  [...s].reduce(
    (a, ch) => a + (/[ㄱ-힝一-鿿]/.test(ch) ? 1 : ch === " " ? 0.3 : /[A-Z0-9]/.test(ch) ? 0.65 : 0.55),
    0
  ) * size;

// 일반 보기용 간략 구조도 치수. 글자를 키우고 설명줄 · 간선 이름을 뺀다는 뜻
// turn 은 가로 · 세로를 맞바꿔 세로로 든 폰 폭에 맞춘다는 뜻
const briefMetrics = (d, turn) => {
  const hasGroup = arr(d.groups).length > 0;
  const loops = arr(d.edges).some((e) => e.route === "top");
  return {
    W: turn ? 120 : 140, H: 64, GX: turn ? (hasGroup ? 32 : 24) : 44, GY: hasGroup ? 60 : 40, LOOP: 26,
    PX: 16 + (turn && loops ? 26 : 0), PT: (hasGroup ? 36 : 14) + (!turn && loops ? 26 : 0), PB: 16, PR: 16,
  };
};

// 칸 안 글자가 넘치면 공백에서 두 줄로 나눈다는 뜻
const wrapLabel = (s, max, size) => {
  if (textW(s, size) <= max) return [s];
  const w = s.split(" ");
  let best = null;
  for (let i = 1; i < w.length; i++) {
    const a = w.slice(0, i).join(" "), b = w.slice(i).join(" ");
    const m = Math.max(textW(a, size), textW(b, size));
    if (!best || m < best.m) best = { m, l: [a, b] };
  }
  return best ? best.l : [s];
};

const diagram = (d, id, o = {}) => {
  const { brief = false, turn = false } = o;
  const { W, H, GX, GY, PX, PT, PB, LOOP, PR = PX } = brief ? briefMetrics(d, turn) : { W: DW, H: DH, GX: DGX, GY: DGY, PX: DPX, PT: DPT, PB: DPB, LOOP: DLOOP };
  const nodes = new Map(
    d.nodes.map((n) => {
      const c = turn ? n.r : n.c, r = turn ? n.c : n.r;
      return [n.id, { ...n, c, r, x: PX + c * (W + GX), y: PT + r * (H + GY) }];
    })
  );
  const list = [...nodes.values()];
  const cols = Math.max(...list.map((n) => n.c)) + 1;
  const rows = Math.max(...list.map((n) => n.r)) + 1;
  const width = PX + PR + cols * W + (cols - 1) * GX;
  const height = PT + PB + rows * H + (rows - 1) * GY;

  const cx = (n) => n.x + W / 2;
  const cy = (n) => n.y + H / 2;

  // 간선 경로. 같은 행/열은 직선, 아니면 꺾은선 (hv: 가로 먼저, vh: 세로 먼저)
  const route = (e) => {
    const a = nodes.get(e.from), b = nodes.get(e.to);
    if (e.route === "top")
      return turn
        ? [[a.x, cy(a)], [a.x - LOOP, cy(a)], [a.x - LOOP, cy(b)], [b.x, cy(b)]]
        : [[cx(a), a.y], [cx(a), a.y - LOOP], [cx(b), a.y - LOOP], [cx(b), b.y]];
    if (a.r === b.r) {
      const right = b.c > a.c;
      return [[right ? a.x + W : a.x, cy(a)], [right ? b.x : b.x + W, cy(b)]];
    }
    if (a.c === b.c) {
      const down = b.r > a.r;
      return [[cx(a), down ? a.y + H : a.y], [cx(b), down ? b.y : b.y + H]];
    }
    const right = b.c > a.c, down = b.r > a.r;
    // 가로 · 세로를 맞바꾼 그림은 꺾는 순서도 맞바꾼다는 뜻
    const vh = turn ? e.route !== "vh" : e.route === "vh";
    if (vh)
      return [[cx(a), down ? a.y + H : a.y], [cx(a), cy(b)], [right ? b.x : b.x + W, cy(b)]];
    return [[right ? a.x + W : a.x, cy(a)], [cx(b), cy(a)], [cx(b), down ? b.y : b.y + H]];
  };

  const edgeSvg = (e) => {
    const pts = route(e);
    const path = pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" ");
    let out = `<path class="d-edge${e.dash ? " dash" : ""}" d="${path}" marker-end="url(#ah-${id})"${
      e.bi ? ` marker-start="url(#ah-${id})"` : ""
    }/>`;
    if (!brief && has(e.label)) {
      // 라벨은 가장 긴 구간에 얹는다. seg 로 가로/세로를 지정할 수도 있다
      const segs = pts.slice(1).map((p, i) => {
        const q = pts[i];
        return { horiz: q[1] === p[1], mx: (p[0] + q[0]) / 2, my: (p[1] + q[1]) / 2, len: Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) };
      });
      const want = e.seg === "v" ? segs.filter((s) => !s.horiz) : e.seg === "h" ? segs.filter((s) => s.horiz) : segs;
      const s = [...want].sort((x, y) => y.len - x.len)[0];
      out += s.horiz
        ? `<text class="d-elabel" x="${s.mx}" y="${s.my - 7}" text-anchor="middle">${esc(e.label)}</text>`
        : `<text class="d-elabel" x="${s.mx + 8}" y="${s.my + 4}">${esc(e.label)}</text>`;
    }
    return out;
  };

  const groupSvg = (g) => {
    const ns = g.nodes.map((i) => nodes.get(i));
    const x1 = Math.min(...ns.map((n) => n.x)) - 14;
    const y1 = Math.min(...ns.map((n) => n.y)) - (brief ? 30 : 34);
    const x2 = Math.max(...ns.map((n) => n.x + W)) + 14;
    const y2 = Math.max(...ns.map((n) => n.y + H)) + 14;
    return `<rect class="d-group" x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" rx="12"/>
      <text class="d-glabel${brief ? " big" : ""}" x="${x1 + 12}" y="${y1 + (brief ? 18 : 19)}">${esc(g.label)}</text>`;
  };

  // 간략한 칸은 아이콘 · 설명줄 없이 이름만 가운데에 크게 둔다는 뜻
  const briefNodeSvg = (n) => {
    const lines = wrapLabel(n.label, W - 16, 16);
    const mid = n.y + H / 2;
    const ys = lines.length > 1 ? [mid - 3, mid + 17] : [mid + 6];
    const mark = n.hl
      ? `<rect class="d-mark" x="${n.x + W / 2 - textW(lines[lines.length - 1], 16) / 2 - 3}" y="${ys[ys.length - 1] - 9}" width="${textW(lines[lines.length - 1], 16) + 6}" height="11" rx="2"/>`
      : "";
    return `<g>
      <rect class="d-node${n.hl ? " hl" : ""}${n.kind === "store" ? " store" : ""}" x="${n.x}" y="${n.y}" width="${W}" height="${H}" rx="10"/>
      ${mark}
      ${lines.map((l, i) => `<text class="d-label big" x="${n.x + W / 2}" y="${ys[i]}" text-anchor="middle">${esc(l)}</text>`).join("")}
    </g>`;
  };

  const nodeSvg = (n) => {
    const lines = String(n.sub ?? "").split("\n").filter(Boolean);
    const mark = n.hl
      ? `<rect class="d-mark" x="${n.x + 12}" y="${n.y + 23}" width="${Math.min(W - 52, textW(n.label, 14.5) + 6)}" height="10" rx="2"/>`
      : "";
    return `<g>
      <rect class="d-node${n.hl ? " hl" : ""}${n.kind === "store" ? " store" : ""}" x="${n.x}" y="${n.y}" width="${W}" height="${H}" rx="10"/>
      ${mark}
      <g class="d-icon" transform="translate(${n.x + W - 30} ${n.y + 11}) scale(0.75)">${ICONS[n.icon] ?? ""}</g>
      <text class="d-label" x="${n.x + 14}" y="${n.y + 32}">${esc(n.label)}</text>
      ${lines.map((l, i) => `<text class="d-sub" x="${n.x + 14}" y="${n.y + 54 + i * 16}">${esc(l)}</text>`).join("")}
    </g>`;
  };

  const cls = brief ? `diagram-svg brief ${turn ? "d-port" : "d-land"}` : "diagram-svg";
  return `<svg class="${cls}"${brief ? ` style="max-width:${width}px"` : ""} viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(d.title)}">
    <defs><marker id="ah-${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path class="d-arrow" d="M1,1 L7,4 L1,7"/></marker></defs>
    ${arr(d.groups).map(groupSvg).join("")}
    ${arr(d.edges).map(edgeSvg).join("")}
    ${list.map(brief ? briefNodeSvg : nodeSvg).join("")}
  </svg>`;
};


/* ── 시퀀스 다이어그램 (SVG) ───────────────────────────── */
// 참여자는 위에 상자, 아래로 점선 생명선. 메시지는 위에서 아래로 한 줄씩이라는 뜻
const SEQ = { pad: 24, width: 920, top: 16, boxH: 40, boxW: 150, first: 76, step: 46, bottom: 28 };

const sequence = (s, id) => {
  const n = s.participants.length;
  const colW = (SEQ.width - SEQ.pad * 2) / n;
  const px = (i) => SEQ.pad + colW * (i + 0.5);
  const ry = (r) => SEQ.top + SEQ.boxH + SEQ.first - 40 + r * SEQ.step;
  const rows = s.messages.length;
  const height = ry(rows - 1) + SEQ.bottom + 10;

  const frames = arr(s.frames).map(
    (f) => `<rect class="d-group" x="${SEQ.pad}" y="${ry(f.from) - 40}" width="${SEQ.width - SEQ.pad * 2}" height="${ry(f.to) - ry(f.from) + 54}" rx="10"/>
      <text class="d-glabel" x="${SEQ.pad + 12}" y="${ry(f.from) - 25}">${esc(f.label)}</text>`
  );

  const heads = s.participants.map(
    (name, i) => `<rect class="d-node" x="${px(i) - SEQ.boxW / 2}" y="${SEQ.top}" width="${SEQ.boxW}" height="${SEQ.boxH}" rx="10"/>
      <text class="d-label" x="${px(i)}" y="${SEQ.top + 25}" text-anchor="middle">${esc(name)}</text>
      <line class="d-life" x1="${px(i)}" y1="${SEQ.top + SEQ.boxH}" x2="${px(i)}" y2="${height - 8}"/>`
  );

  const msgs = s.messages.map((m, r) => {
    const y = ry(r), x1 = px(m.from), x2 = px(m.to);
    const cls = `d-edge${m.dash ? " dash" : ""}${m.hl ? " strong" : ""}`;
    if (m.self) {
      const w = 44;
      return `<path class="${cls}" d="M${x1},${y} L${x1 + w},${y} L${x1 + w},${y + 16} L${x1},${y + 16}" marker-end="url(#ah-${id})"/>
        ${m.hl ? `<rect class="d-mark" x="${x1 + w + 6}" y="${y + 4}" width="${textW(m.label, 12) + 4}" height="7" rx="2"/>` : ""}
        <text class="d-elabel${m.hl ? " nohalo" : ""}" x="${x1 + w + 8}" y="${y + 12}">${esc(m.label)}</text>`;
    }
    const mid = (x1 + x2) / 2;
    return `<path class="${cls}" d="M${x1},${y} L${x2},${y}" marker-end="url(#ah-${id})"${m.bi ? ` marker-start="url(#ah-${id})"` : ""}/>
      ${m.hl ? `<rect class="d-mark" x="${mid - textW(m.label, 12) / 2 - 2}" y="${y - 12}" width="${textW(m.label, 12) + 4}" height="7" rx="2"/>` : ""}
      <text class="d-elabel${m.hl ? " nohalo" : ""}" x="${mid}" y="${y - 7}" text-anchor="middle">${esc(m.label)}</text>`;
  });

  return `<svg class="diagram-svg" viewBox="0 0 ${SEQ.width} ${height}" role="img" aria-label="${esc(s.title)}">
    <defs><marker id="ah-${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path class="d-arrow" d="M1,1 L7,4 L1,7"/></marker></defs>
    ${heads.join("")}${frames.join("")}${msgs.join("")}
  </svg>`;
};

// 일반 보기용 시퀀스. 폭이 좁아도 읽히게 "누가 → 누구에게 / 무엇을" 단계 목록으로 푼다는 뜻
const sequenceBrief = (s) => {
  const caps = new Map(arr(s.frames).map((f) => [f.from, f]));
  const inFrame = (k) => arr(s.frames).some((f) => k >= f.from && k <= f.to);
  return `<ol class="steps" aria-label="${esc(s.title)}">${s.messages
    .map((m, k) => {
      const who = m.self
        ? esc(s.participants[m.from])
        : `${esc(s.participants[m.from])} <i aria-hidden="true">${m.dash ? "⇢" : "→"}</i> ${esc(s.participants[m.to])}`;
      const cap = caps.has(k) ? `<li class="st-cap" aria-hidden="true">${esc(caps.get(k).label)}</li>` : "";
      return `${cap}<li class="${[m.dash ? "back" : "", m.hl ? "hl" : "", inFrame(k) ? "in" : ""].filter(Boolean).join(" ")}"><span class="st-n">${k + 1}</span><span class="st-who">${who}</span><span class="st-what">${m.hl ? `<mark>${esc(m.label)}</mark>` : esc(m.label)}</span></li>`;
    })
    .join("")}</ol>`;
};

/* ── 의사 코드 ─────────────────────────────────────────── */
const KEYWORDS = /\b(function|if|else|for|in|repeat|break|return|not|and|or|retry|while)\b/g;

// 줄 앞 ">> " 는 핵심 줄(형광펜), "//" 뒤는 주석이라는 뜻
const codeLine = (raw) => {
  const hl = raw.startsWith(">> ");
  const line = hl ? raw.slice(3) : raw;
  const i = line.indexOf("//");
  const code = esc(i < 0 ? line : line.slice(0, i)).replace(KEYWORDS, '<span class="kw">$1</span>');
  const note = i < 0 ? "" : `<span class="cm">${esc(line.slice(i))}</span>`;
  const body = hl ? `<mark>${code.trimEnd()}</mark>${code.slice(code.trimEnd().length)}` : code;
  return `<span class="line">${body}${note}</span>`;
};

const pseudo = (p) => `<pre class="code"><code>${arr(p.lines).map(codeLine).join("")}</code></pre>`;

/* ── 블록 ──────────────────────────────────────────────── */
const num = (i) => String(i + 1).padStart(2, "0");

/* ── 가상 화면 (HTML) ─────────────────────────────────────
   실제 사내 화면이 아니라 예시 문장으로 새로 그린 것이라는 뜻. 글자 위치가 저절로 맞게 SVG 가 아니라 HTML 로 둔다. */
const chunk = (text, label, cls = "") =>
  `<span class="ck ${cls}"><span class="ck-t">${esc(text)}</span><span class="ck-l">${esc(label)}</span></span>`;

const screenSyntax = () => `
  <div class="mock" role="img" aria-label="예시 문장을 끊어 읽고 성분을 표시한 뒤 핵심 문법 3개를 뽑아 낸 분석 화면">
    <div class="mock-bar"><b>구문 분석</b><span class="mock-tabs"><i class="on">분석</i><i>직독직해</i><i>도식</i><i>어휘</i></span></div>
    <div class="mock-body">
      <div class="mock-main">
        <p class="mock-cap">문장 3</p>
        <div class="chunks">
          ${chunk("The students", "주어 S")}
          ${chunk("who studied hard for the exam", "관계절 · The students 수식", "mod")}
          ${chunk("were pleased", "동사 V")}
          ${chunk("with the results", "전명구")}
        </div>
        <p class="mock-ko">시험을 위해 열심히 공부한 학생들은 결과에 만족했다.</p>
        <p class="mock-legend"><span class="lg solid"></span>성분 <span class="lg dash"></span>앞말을 꾸미는 절 <br>규칙이 세운 뼈대에서 모델이 보완한 곳은 <mark>모델 보완</mark> 으로 표시</p>
      </div>
      <div class="mock-side">
        <p class="mock-cap">핵심 문법 3</p>
        <ol class="gram">
          <li><b>주격 관계대명사 who</b><span>선행사 The students 를 꾸미는 절</span><em>규칙</em></li>
          <li><b>be pleased with + 명사</b><span>감정 형용사 뒤에 전치사가 짝으로 온다</span><em>규칙</em></li>
          <li><b>were pleased 는 수동태가 아니다</b><span>be + 형용사라서 행위자 by 가 오지 않는다</span><em class="ai"><mark>모델 보완</mark></em></li>
        </ol>
      </div>
    </div>
  </div>`;

const screenMarking = () => `
  <div class="mock" role="img" aria-label="자동 분석이 끊은 곳을 사람이 고쳐 저장하는 수기 마킹 화면">
    <div class="mock-bar"><b>수기 마킹</b><span class="mock-tabs"><i class="on">문장 목록</i><i>내보내기</i></span></div>
    <div class="mock-body">
      <div class="mock-side list">
        <p class="mock-cap">문장</p>
        <ul class="rows">
          <li class="sel"><span>3</span><span class="tx">The students who studied hard…</span><em class="done">사람이 고침</em></li>
          <li><span>4</span><span class="tx">Some of them said that…</span><em>자동</em></li>
          <li><span>5</span><span class="tx">It was the first time…</span><em>자동</em></li>
        </ul>
      </div>
      <div class="mock-main">
        <p class="mock-cap">자동 분석</p>
        <div class="chunks">
          ${chunk("The students", "주어 S", "faint")}
          ${chunk("who studied hard", "관계절", "faint")}
          ${chunk("for the exam", "전명구", "faint")}
          ${chunk("were pleased", "동사 V", "faint")}
        </div>
        <p class="mock-cap">고친 값</p>
        <div class="chunks">
          ${chunk("The students", "주어 S")}
          ${chunk("who studied hard for the exam", "관계절 · The students 수식", "mod edit")}
          ${chunk("were pleased", "동사 V")}
        </div>
        <p class="mock-note">관계절이 끝나는 곳을 사람이 한 칸 뒤로 옮겼다. 저장한 값은 같은 문장이 다시 들어오면 파서와 모델보다 먼저 쓴다. 사람이 고친 값만 쓰고, 에이전트가 단 표식은 쓰지 않는다.</p>
      </div>
    </div>
  </div>`;

const SCREENS = { syntax: screenSyntax, marking: screenMarking };

const stats = (list) =>
  arr(list).length
    ? `<dl class="stats">${arr(list)
        .map((s) => `<div><dt>${t(s.k)}</dt><dd>${t(s.v)}</dd></div>`)
        .join("")}</dl>`
    : "";

// 구조도 · 시퀀스 · 가상 화면을 한 줄로 이어 캐러셀에 담는다는 뜻 (한 장뿐이어도 보기 방식 스위치는 쓴다)
// brief = 일반 보기(모바일에서도 읽히게 간략), body = 전체 화면 · 인쇄(자세하게)
const figures = (c, i) => {
  const n = i + 1;
  const slides = [
    {
      title: "구조도",
      cap: c.diagram.title,
      brief: `<div class="diagram">${diagram(c.diagram, `${n}l`, { brief: true })}${diagram(c.diagram, `${n}p`, { brief: true, turn: true })}</div>`,
      body: `<div class="diagram">${diagram(c.diagram, n)}</div>`,
    },
    ...(c.sequence
      ? [
          {
            title: "시퀀스",
            note: c.sequence.title,
            brief: `<div class="detail-body">${sequenceBrief(c.sequence)}</div>`,
            body: `<div class="detail-body">${sequence(c.sequence, `${n}s`)}</div>`,
          },
        ]
      : []),
    ...arr(c.screens).map((sc) => ({
      title: sc.title,
      note: "예시 문장으로 새로 그린 가상 화면",
      body: `<div class="detail-body">${SCREENS[sc.kind]()}</div>`,
    })),
  ];
  return carousel({ id: `case-${n}-figs`, label: `${c.name} 그림`, slides }, esc);
};

const work = (c, i) => `
    <article class="work">
      <div class="work-head">
        <span class="num">${num(i)}</span>
        <h3>${t(c.title)}</h3>
        <p class="work-meta">${t(c.name)} · ${t(c.role)} · ${t(c.period)}${has(c.url) ? ` · ${link(c.url, "저장소")}` : ""}</p>
      </div>
      <p class="work-lead">${t(c.decision)} ${t(c.impact)}</p>
      <div class="sheet">
        ${figures(c, i)}
        ${
          c.pseudo
            ? `<div class="detail"><h4>의사 코드 · ${t(c.pseudo.title)} <small>실제 코드가 아니라 동작 규칙을 옮긴 것</small></h4>${pseudo(c.pseudo)}</div>`
            : ""
        }
        ${stats(c.stats)}
      </div>
      ${arr(c.stack).length ? `<p class="stack">${arr(c.stack).map(t).join(" · ")}</p>` : ""}
    </article>`;

const paragraphs = (...items) => items.filter(has).map((item) => `<p>${t(item)}</p>`).join("");
const projectMeta = (c) => [c.name, c.period, c.status].filter(has).map(t).join(" · ");
const groups = [
  ["work", "회사 프로젝트"],
  ["experiment", "사내 실험 및 중단 프로젝트"],
  ["personal", "개인 프로젝트와 오픈소스"],
];

const projectList = (items) => `<ul class="case-list">${items.map((c) => `
  <li${c.legacyIndex < 0 ? "" : ` id="case-${c.legacyIndex + 1}"`}>
    <p class="case-category">${t(c.category)}</p>
    <h3>${link(caseHref(c), t(c.title))}</h3>
    <p class="case-meta">${projectMeta(c)}</p>
    ${paragraphs(c.problem, c.decision ?? c.implementation)}
    <p class="case-outcome">${t(c.impact)}</p>
    <a class="case-link" href="${caseHref(c)}" aria-label="${esc(c.name)} 상세 사례 보기">상세 사례 보기 <span aria-hidden="true">→</span></a>
  </li>`).join("")}</ul>`;

const meta = data.meta ?? {};
const p = data.profile ?? {};
const profileLinks = `<ul class="links">${arr(p.links).map((l) => `<li>${link(l.url, t(l.text || l.label))}</li>`).join("")}</ul>`;
const indexBody = `
  <header>
    <p class="name">${t(p.name)} · Engineering Case Studies</p>
    <h1 class="headline">운영을 지키며 구조를 바꾸고, 반복 작업을 검증 가능한 흐름으로 만듭니다</h1>
    <div class="intro">${paragraphs("CMS 이관, 공통 라이브러리, 브라우저 호환성에서 개발 도구와 자동화까지. 프로젝트마다 어떤 제약에서 무엇을 선택했고, 그 선택으로 어떤 변화가 있었는지 정리했습니다.")}</div>
    ${profileLinks}
  </header>
  <hr />
  <div class="portfolio-index">
    ${groups.map(([id, title]) => section(title, projectList(projects.filter((c) => c.group === id)))).join("")}
  </div>
  <div class="portfolio-print">
    ${section("추가 사례", `<ul>${projects.filter((c) => !c.diagram).map((c) => `<li>${t(c.name)} · ${t(c.impact)}</li>`).join("")}</ul>`)}
    ${section("대표 사례", projects.filter((c) => c.diagram).map((c) => work(c, c.legacyIndex)).join(""))}
  </div>`;

const alternativesTable = (items, caption) => arr(items).length ? `
  <table class="case-alternatives">
    <caption>${t(caption ?? "행동 검사 모델의 생성 방식 비교")}</caption>
    <thead><tr><th scope="col">접근</th><th scope="col">구현 결과</th></tr></thead>
    <tbody>${items.map((item) => `<tr><th scope="row">${t(item.option)}</th><td>${t(item.result)}</td></tr>`).join("")}</tbody>
  </table>` : "";

const caseSections = (c) => {
  const evidence = [...arr(c.evidence)];
  if (c.url) evidence.unshift({ url: c.url, text: c.group === "personal" && c.url.includes("github.com") ? "공개 저장소" : "관련 서비스" });

  return [
    ["problem", "배경과 문제", paragraphs(c.problem, c.investigation)],
    ["decision", "판단과 선택", paragraphs(c.decision) + alternativesTable(c.alternatives, c.alternativesCaption) + paragraphs(c.tradeOff)],
    ["implementation", "구현과 기여", paragraphs(c.implementation) + (c.diagram
      ? `<div class="sheet">${figures(c, c.legacyIndex)}</div>` : "") + (c.pseudo
      ? `<details class="case-code"><summary>의사 코드 · ${t(c.pseudo.title)}</summary>${pseudo(c.pseudo)}</details>` : "")],
    ["impact", "결과와 근거", paragraphs(c.impact, c.evidenceNote) + (evidence.length
      ? `<ul>${evidence.map((item) => `<li>${link(item.url, t(item.text))}</li>`).join("")}</ul>` : "")],
    ["reflection", "회고", paragraphs(c.learning)],
  ].filter(([, , content]) => has(content));
};

const detailBody = (c) => {
  const sections = caseSections(c);
  const related = projects.find((item) => item.slug === c.related);
  return `
    <nav class="case-nav" aria-label="상위 페이지"><a href="../">← 전체 사례</a><a href="/about/">이력서</a></nav>
    <header class="case-header">
      <p class="case-category">${t(c.category)} · ${t(groups.find(([id]) => id === c.group)[1])}</p>
      <h1>${t(c.title)}</h1>
      <p class="case-meta">${projectMeta(c)} · ${t(c.role)}</p>
      <p class="case-summary">${t(c.impact)}</p>
      ${c.url ? `<p>${link(c.url, "프로젝트 링크")}</p>` : ""}
    </header>
    <div class="case-layout">
      <nav class="case-toc" aria-label="이 사례의 목차"><ul>${sections.map(([id, title]) => `<li><a href="#${id}">${title}</a></li>`).join("")}</ul></nav>
      <article class="case-article">
        ${sections.map(([id, title, content]) => `<section id="${id}" aria-labelledby="${id}-title"><h2 id="${id}-title">${title}</h2>${content}</section>`).join("")}
        ${arr(c.stack).length ? `<p class="stack">${c.stack.map(t).join(" · ")}</p>` : ""}
        <footer class="case-footer">
          ${related ? `<p>관련 사례 · ${link(caseHref(related), t(related.title))}</p>` : ""}
          <a href="../">전체 사례</a> · <a href="/about/">이력서</a>
        </footer>
      </article>
    </div>`;
};

const page = ({ title, description, url, body, depth = "" }) => `<!doctype html>
<html lang="${esc(meta.lang || "ko")}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="canonical" href="${esc(url)}" />
<meta property="og:type" content="${depth ? "article" : "website"}" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:url" content="${esc(url)}" />
<link rel="stylesheet" href="${depth}../about/style.css?v=${hash("../about/style.css")}" />
<link rel="stylesheet" href="${depth}style.css?v=${hash("style.css")}" />
<link rel="stylesheet" href="${depth}components/carousel.css?v=${hash("components/carousel.css")}" />
<script src="${depth}components/carousel.js?v=${hash("components/carousel.js")}" defer></script>
</head>
<body>
${depth ? "" : '<a class="pdf-btn" href="./portfolio.pdf" download="현가람_포트폴리오.pdf">PDF 다운로드</a>'}
<main${depth ? ' class="case-page"' : ""}>
${body}
</main>
</body>
</html>
`;

const writePage = (file, options) => writeFileSync(file, page(options).replace(/[ \t]+$/gm, ""));

writePage(pathJoin(here, "index.html"), {
  title: meta.title, description: "현가람의 프론트엔드 아키텍처, 브라우저 엔지니어링, 개발 생산성 기술 사례집.",
  url: meta.url, body: indexBody,
});
for (const project of projects) {
  const folder = pathJoin(here, project.slug);
  mkdirSync(folder, { recursive: true });
  writePage(pathJoin(folder, "index.html"), {
    title: `${project.title} | 현가람`,
    description: project.decision ?? project.impact,
    url: new URL(caseHref(project), meta.url).href,
    body: detailBody(project),
    depth: "../",
  });
}
console.log(`portfolio/index.html과 상세 사례 ${projects.length}개 생성 완료`);
