// 캐러셀 + 점 인디케이터 컴포넌트. 포트폴리오에서 그림을 여러 장 보여 줄 때 쓰는 하나의 표현 방식이라는 뜻.
// 웹은 한 장씩 넘겨 보고, 인쇄는 "1 / 3" 번호를 붙여 세로로 펼친다.
//
// 쓰는 법:
//   carousel({ id: "case-5-figs", label: "...그림", slides: [{ title, note, body, hint }] }, esc)
//   title · note 는 글자(여기서 이스케이프), body 는 이미 만든 HTML, hint 는 안쪽 스크롤 안내 문구(선택)
// 짝: carousel.css (모양) · carousel.js (점·버튼·키보드). 자바스크립트가 없어도 옆으로 밀어서 넘길 수 있다.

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
  if (list.length < 2) return list.map((s) => s.body).join(""); // 한 장이면 캐러셀이 필요 없다는 뜻
  const n = list.length;
  return `
        <div class="carousel" id="${esc(id)}" data-carousel role="region" aria-roledescription="carousel" aria-label="${esc(label)}">
          <div class="car-track" tabindex="0">
            ${list
              .map(
                (s, k) => `<section class="car-slide" role="group" aria-roledescription="slide" aria-label="${k + 1} / ${n} ${esc(s.title)}">
              <h4 class="car-h"><span class="car-no">${k + 1} / ${n} · </span>${esc(s.title)}${s.note ? ` <small>${esc(s.note)}</small>` : ""}</h4>
              ${s.body}
              ${s.hint ? `<p class="scroll-hint">${esc(s.hint)}</p>` : ""}
            </section>`
              )
              .join("")}
          </div>
          <div class="car-nav" hidden>
            ${btn(-1, "이전 그림")}
            <div class="car-dots">${list
              .map((s, k) => `<button type="button" class="car-dot" aria-label="${k + 1}번째 그림 · ${esc(s.title)}" aria-current="${k === 0}"></button>`)
              .join("")}</div>
            ${btn(1, "다음 그림")}
          </div>
        </div>`;
};
