// 캐러셀 + 점 인디케이터 + 보기 방식(일반 · 전체 화면) 컴포넌트. 포트폴리오에서 그림을 보여 주는 하나의 표현 방식이라는 뜻.
// 보이는 정도는 세 단계: 간략(폰 폭 일반 보기) → 자세히(태블릿 이상 일반 보기) → 완전자세히(전체 화면, 가로 화면 기준).
// 인쇄는 자세한 쪽으로 "1 / 3" 번호를 붙여 세로로 펼친다.
//
// 쓰는 법:
//   carousel({ id, label, slides: [{ title, note, cap, body, brief }] }, esc)
//   title · note · cap 은 글자(여기서 이스케이프), body · brief 는 이미 만든 HTML
//   body = 자세히 · 완전자세히 · 인쇄에 쓰는 그림, brief = 간략(폰 폭 일반 보기)에 쓰는 그림 (없으면 body 를 그대로 쓴다)
//   note = 늘 보이는 짧은 설명, cap = 완전자세히(전체 화면)에서만 보이는 긴 설명
// 짝: carousel.css (모양) · carousel.js (점 · 버튼 · 방향키 · 전체 화면 · 토스트). 자바스크립트가 없어도 옆으로 밀어서 넘길 수 있다.

const CHEV = {
  prev: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
};

const btn = (dir, label) =>
  `<button type="button" class="car-btn" data-dir="${dir > 0 ? 1 : -1}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true">${
    dir > 0 ? CHEV.next : CHEV.prev
  }</svg></button>`;

export const carousel = ({ id, label, slides }, esc) => {
  const list = (slides || []).filter((s) => s && s.body);
  if (!list.length) return "";
  const n = list.length;

  const bodies = (s) =>
    s.brief
      ? `<div class="car-body v-brief">${s.brief}</div>\n              <div class="car-body v-full">${s.body}</div>`
      : `<div class="car-body">${s.body}</div>`;

  return `
        <div class="carousel" id="${esc(id)}" data-carousel role="region" aria-roledescription="carousel" aria-label="${esc(label)}">
          <div class="car-track" tabindex="0">
            ${list
              .map(
                (s, k) => `<section class="car-slide" role="group" aria-roledescription="slide" aria-label="${k + 1} / ${n} ${esc(s.title)}">
              <h4 class="car-h">${n > 1 ? `<span class="car-no">${k + 1} / ${n} · </span>` : ""}${esc(s.title)}${
                  s.note ? ` <small>${esc(s.note)}</small>` : ""
                }${s.cap ? ` <small class="full-only">${esc(s.cap)}</small>` : ""}</h4>
              ${bodies(s)}
            </section>`
              )
              .join("")}
          </div>
          <div class="car-nav" hidden>
            ${
              n > 1
                ? `<div class="car-ctl">
              ${btn(-1, "이전 그림")}
              <div class="car-dots">${list
                .map((s, k) => `<button type="button" class="car-dot" aria-label="${k + 1}번째 그림 · ${esc(s.title)}" aria-current="${k === 0}"></button>`)
                .join("")}</div>
              ${btn(1, "다음 그림")}
            </div>`
                : ""
            }
            <div class="car-mode" role="group" aria-label="보기 방식">
              <button type="button" class="car-m" data-mode="normal" aria-pressed="true">일반 보기</button>
              <button type="button" class="car-m" data-mode="full" aria-pressed="false">전체 화면</button>
            </div>
          </div>
          <div class="car-toast" role="status" hidden></div>
        </div>`;
};
