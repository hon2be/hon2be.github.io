# hon2be.github.io

허니비의 GitHub Pages · 랜딩 페이지 모음.

## 페이지

- `/` · 채널·프로젝트 안내 홈
- `/about/` · 이력서 (`resume.json` → `node about/build.mjs`)
- `/portfolio/` · 포트폴리오 (`portfolio.json` → `node portfolio/build.mjs`, 스타일은 about 것을 재사용)
- `/tv/` · AI독학꿀벌 (구 허니비TV) 유튜브 채널 앱 직행 랜딩 (카톡 인앱 브라우저 뚫는 리다이렉트)

## 관련

- [AI독학꿀벌 (구 허니비TV)](https://youtube.com/@hon2bee_kr) · 유튜브 채널
- [k-novice-ui-kit](https://github.com/hon2be/k-novice-ui-kit) · Remotion UI 컴포넌트 라이브러리

## 이력서 · 포트폴리오 고칠 때

```bash
node make-pdf.mjs    # index.html 과 PDF 를 다시 만들고 .pdf-stamp.json 을 찍는다
git add -A && git commit
```

- 커밋 직전 훅(`.githooks/pre-commit` → `check-built.mjs`)이 `index.html` 과 PDF 가 원본에서 나온 것인지 검사하고, 어긋나면 커밋을 막는다.
- 같은 훅이 `check-visible.mjs` 도 돌린다. 헤드리스 Chrome 으로 포트폴리오 인포그래픽이 화면(데스크톱·폰)에서 보이는지, 캐러셀을 넘겨도 높이가 안 변하는지, 인쇄에서 그림이 안 빠지는지, 이력서가 화면은 자세한 판 · 인쇄는 요약판만 보이는지 확인한다. 클래스 이름이 겹쳐 그림이 숨겨지는 사고를 막는 자리다. Chrome 이 없으면 경고만 하고 넘어간다.
- 새로 clone 했다면 한 번만: `git config core.hooksPath .githooks`
- PDF 모양을 바꾸는 파일 목록은 `pdf-sources.mjs` 에 있다. 새 파일이 PDF 에 영향을 주면 거기에 추가할 것.
