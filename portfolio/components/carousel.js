// 캐러셀 짝 스크립트. 점 · 이전/다음 · 방향키 · 보기 방식(일반/전체 화면) · 토스트를 맡고, 넘기는 건 브라우저 스크롤이 한다는 뜻.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root$ = document.documentElement;
  let open = null; // 지금 전체 화면인 캐러셀의 손잡이

  // 세로가 가로보다 길고 가로도 좁은 화면 (세로로 든 폰) 이라는 뜻
  const tooNarrow = () => innerHeight > innerWidth && innerWidth < 600;

  document.addEventListener("keydown", (e) => {
    if (!open) return;
    if (e.key === "Escape") open.close();
    if (e.key === "ArrowRight") { e.preventDefault(); open.go(open.at() + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); open.go(open.at() - 1); }
  });

  // 전체 화면 동안 오버레이 밖은 누르지도 읽지도 못하게 잠근다는 뜻 (Tab 이 뒤 페이지로 새지 않게)
  const lockOutside = (root) => {
    const locked = [];
    for (let el = root; el.parentElement; el = el.parentElement) {
      for (const sib of el.parentElement.children) {
        if (sib !== el && !sib.inert) { sib.inert = true; locked.push(sib); }
      }
    }
    return () => locked.forEach((x) => { x.inert = false; });
  };

  document.querySelectorAll("[data-carousel]").forEach((root) => {
    const track = root.querySelector(".car-track");
    const nav = root.querySelector(".car-nav");
    const toast = root.querySelector(".car-toast");
    if (!track || !nav) return;
    const slides = [...track.children];
    const dots = [...root.querySelectorAll(".car-dot")];
    const modes = [...root.querySelectorAll(".car-m")];
    const last = slides.length - 1;

    let idx = 0, still = false, full = false, fsOn = false, wasNarrow = false, timer = 0, back = null, unlock = null;

    const at = () => Math.min(last, Math.max(0, Math.round(track.scrollLeft / track.clientWidth)));
    // 일반 보기는 슬라이드 중 제일 큰 높이로 모두 맞춘다는 뜻 (넘길 때 아래 내용이 흔들리지 않게. 작은 슬라이드는 css 가 세로 가운데로 둔다)
    const fit = () => {
      root.style.removeProperty("--car-h");
      if (full) return;
      const h = Math.max(...slides.map((s) => s.offsetHeight));
      root.style.setProperty("--car-h", h + "px");
    };

    // 전체 화면의 가상 화면은 남는 자리에 맞춰 키운다는 뜻 (글씨가 작게 남지 않게)
    const grow = () => {
      root.querySelectorAll(".mock").forEach((m) => { m.style.zoom = ""; });
      if (!full) return;
      const m = slides[idx].querySelector(".car-body:not(.v-brief) .mock");
      if (!m) return;
      const box = m.parentElement;
      const cs = getComputedStyle(box);
      const w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      let z = Math.max(1, Math.min(2, w / 608)); // 608 = 가상 화면 최소 폭(38rem)
      m.style.zoom = String(z);
      const need = m.getBoundingClientRect().height;
      if (need > h) { z = Math.max(0.8, z * (h / need)); m.style.zoom = String(z); }
    };

    const mark = () => {
      dots.forEach((d, k) => d.setAttribute("aria-current", String(k === idx)));
      fit();
      grow();
    };
    // 폭이 바뀌면 보던 장에 다시 붙인다는 뜻. 그동안 나는 스크롤 이벤트는 무시한다
    const settle = () => {
      still = true;
      track.scrollTo({ left: idx * track.clientWidth, behavior: "auto" });
      requestAnimationFrame(() => requestAnimationFrame(() => { still = false; mark(); }));
    };
    const go = (i) => {
      idx = Math.min(last, Math.max(0, i));
      track.scrollTo({ left: idx * track.clientWidth, behavior: reduce ? "auto" : "smooth" });
      mark();
    };

    const hideToast = () => { clearTimeout(timer); toast.hidden = true; };
    const showToast = (msg) => {
      toast.textContent = msg;
      toast.hidden = false;
      clearTimeout(timer);
      timer = setTimeout(hideToast, 5000);
    };
    // 전체 화면은 가로가 기준이라, 세로로 좁게 들고 있으면 돌려 보라고 알린다는 뜻
    const check = () => {
      const now = tooNarrow();
      if (full && now && !wasNarrow) showToast("화면을 가로로 돌리면 더 크게 볼 수 있어요");
      if (!now) hideToast();
      wasNarrow = now;
    };

    const setFull = async (on) => {
      if (on === full) return;
      full = on;
      root.classList.toggle("is-full", on);
      root$.classList.toggle("car-lock", on);
      on ? root.setAttribute("aria-modal", "true") : root.removeAttribute("aria-modal");
      on ? root.setAttribute("role", "dialog") : root.setAttribute("role", "region");
      modes.forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.mode === "full") === on)));
      settle();
      if (on) {
        open = api;
        back = document.activeElement;
        unlock = lockOutside(root);
        wasNarrow = false;
        try { await root.requestFullscreen?.(); } catch {}
        try { await screen.orientation?.lock?.("landscape"); } catch {} // 되는 기기(안드로이드)만 가로로 눕힌다는 뜻
        track.focus({ preventScroll: true });
        check();
      } else {
        open = null;
        unlock?.();
        unlock = null;
        hideToast();
        try { screen.orientation?.unlock?.(); } catch {}
        if (document.fullscreenElement === root) { try { await document.exitFullscreen(); } catch {} }
        back?.focus?.({ preventScroll: true });
      }
    };
    const api = { go, at: () => idx, close: () => setFull(false) };

    track.addEventListener("scroll", () => { if (!still) { idx = at(); mark(); } }, { passive: true });
    dots.forEach((d, k) => d.addEventListener("click", () => go(k)));
    root.querySelectorAll(".car-btn").forEach((b) => b.addEventListener("click", () => go(idx + Number(b.dataset.dir))));
    modes.forEach((b) => b.addEventListener("click", () => setFull(b.dataset.mode === "full")));
    toast.addEventListener("click", hideToast);
    track.addEventListener("keydown", (e) => {
      if (full) return; // 전체 화면의 방향키는 위에서 한 번에 받는다는 뜻
      if (e.key === "ArrowRight") { e.preventDefault(); go(idx + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(idx - 1); }
    });
    // 브라우저 전체 화면을 Esc 로 빠져나오면 우리 쪽 상태도 같이 닫는다는 뜻
    document.addEventListener("fullscreenchange", () => {
      const inFs = document.fullscreenElement === root;
      if (full && fsOn && !inFs) setFull(false);
      fsOn = inFs;
    });
    addEventListener("resize", () => { settle(); check(); });

    nav.hidden = false; // 스크립트가 붙었을 때만 점과 보기 방식을 보인다는 뜻
    mark();
    document.fonts?.ready.then(mark); // 글꼴이 늦게 바뀌면 높이도 달라지니 한 번 더 잰다는 뜻
  });
})();
