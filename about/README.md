# 이력서 (about)

`resume.json` 하나만 고치면 `index.html` 이 다시 만들어지는 구조. 공개 주소는
<https://hon2be.github.io/about/>.

## 파일

| 파일 | 역할 |
|---|---|
| `resume.json` | **여기만 고치면 됨.** 경력·프로젝트·스킬 원본 데이터 |
| `build.mjs` | JSON → HTML 렌더러. 의존성 없음 (Node 18+) |
| `style.css` | 스타일. Pretendard · 다크모드 · 인쇄(PDF) 대응 |
| `index.html` | 생성 결과물. 직접 고치지 말 것 (다음 빌드에 덮어써짐) |

## 쓰는 법

```bash
cd ~/projects/hon2be.github.io
node about/build.mjs          # → about/index.html 생성, 남은 TODO 개수 출력
open about/index.html         # 브라우저로 확인
```

배포는 커밋 후 push 하면 끝 (GitHub Pages 가 알아서 반영).

```bash
git add about && git commit -m "about: 이력서 페이지" && git push
```

## resume.json 규칙

- **빈 값은 알아서 사라진다.** 안 쓸 항목은 `""` 나 `[]` 로 두거나 통째로 지우면
  그 줄·그 섹션이 렌더링되지 않는다. (`sideExperiences`, `skills`, `education` 전부 선택)
- **`TODO —` 로 시작하는 값**은 주황색 점선으로 표시되고, 빌드할 때 남은 개수가 출력된다.
  다 채우면 자동으로 평범한 본문이 된다.
- `url` 이 비어 있거나 `TODO` 면 링크 없이 텍스트만 나온다.
- `stack` 과 `skills[].items` 는 배열. 화면에는 ` · ` 로 이어 붙는다.
- 순서는 배열 순서 그대로. 최신 경력을 위에 둔다.

### 경력 한 칸 구조

```json
{
  "company": "회사명", "url": "https://...", "team": "소속 조직",
  "period": "2024.03 ~ 재직 중", "position": "직책",
  "summary": "역할 한두 문장",
  "projects": [
    { "name": "프로젝트명", "period": "2026.01 ~ 진행 중",
      "description": "문제와 해결 2~3문장",
      "highlights": ["숫자가 들어간 성과 한 줄"],
      "stack": ["React", "TypeScript"] }
  ]
}
```

## PDF 로 뽑기

브라우저에서 `⌘P` → 배경 그래픽 끄기 → PDF 로 저장. 인쇄용 스타일이 따로 있어서
흑백 · 10.5pt 로 떨어지고, 경력 한 칸이 페이지 중간에서 잘리지 않는다.
