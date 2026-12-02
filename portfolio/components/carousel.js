// 캐러셀 짝 스크립트. 점 표시 · 이전/다음 버튼 · 방향키만 맡고, 넘기는 건 브라우저 스크롤이 한다는 뜻.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("[data-carousel]").forEach((root) => {
    const track = root.querySelector(".car-track");
    const dots = [...root.querySelectorAll(".car-dot")];
    const nav = root.querySelector(".car-nav");
    if (!track || !dots.length || !nav) return;

    const at = () => Math.min(dots.length - 1, Math.max(0, Math.round(track.scrollLeft / track.clientWidth)));
    // 높이는 지금 보는 슬라이드에 맞춘다는 뜻 (안 맞추면 제일 큰 슬라이드 높이만큼 빈 칸이 남는다)
    const fit = () => { track.style.height = track.children[at()].offsetHeight + "px"; };
    const mark = () => { dots.forEach((d, k) => d.setAttribute("aria-current", String(k === at()))); fit(); };
    const go = (i) =>
      track.scrollTo({ left: Math.min(dots.length - 1, Math.max(0, i)) * track.clientWidth, behavior: reduce ? "auto" : "smooth" });

    track.addEventListener("scroll", mark, { passive: true });
    dots.forEach((d, k) => d.addEventListener("click", () => go(k)));
    root.querySelectorAll(".car-btn").forEach((b) => b.addEventListener("click", () => go(at() + Number(b.dataset.dir))));
    track.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); go(at() + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(at() - 1); }
    });
    addEventListener("resize", () => { go(at()); fit(); });

    nav.hidden = false; // 스크립트가 붙었을 때만 점을 보인다는 뜻
    mark();
  });
})();
