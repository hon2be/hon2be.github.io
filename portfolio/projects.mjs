import { readFileSync } from "node:fs";

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
export const resume = read("../about/resume.json");
export const portfolio = read("./portfolio.json");

const aliases = {
  "비개발 직군 에이전트 협업 하네스": ["비개발 직군 에이전트 협업 환경 (바이브코딩 하네스)", "비개발 직군 AI 협업 환경"],
  "CMS 에이전트 도구화 (MCP)": ["CMS 에이전트 연동 (MCP)"],
  "영어 지문 분석 자료 생성 (구문 분석기)": ["영어 지문 분석 자료 제공 · 협업 (구문 분석기)", "영어 지문 분석 자료 제공 · 협업"],
  "디지털교과서 CMS 코어 리팩토링": ["디지털교과서 CMS 코어 리팩토링 · 부분 이관", "디지털교과서 CMS 개편"],
  "AI 디지털교과서(AIDT) 공통 문항 라이브러리": ["AI 디지털교과서 공통 라이브러리"],
  "AllviA 글로벌 학습 솔루션 — 콘텐츠 · 실행기 · 배포": ["AllviA 학습 솔루션", "AllviA 글로벌 학습 솔루션"],
  "AIDT 수학 조작 콘텐츠 — iOS 캡처 대응": ["AIDT 수학 조작 콘텐츠 iOS 캡처 대응"],
};

const workplaces = resume.experiences.flatMap(({ company, projects = [] }) =>
  projects.map((project) => ({ ...project, company }))
);
export const projects = read("./decisions.json").map((decision) => {
  const names = [decision.name, ...(aliases[decision.name] ?? [])];
  const legacyIndex = portfolio.cases.findIndex((item) => names.includes(item.name));
  const original = portfolio.cases[legacyIndex];
  const work = workplaces.find((item) => names.includes(item.name));
  const personal = resume.sideExperiences.find((item) => names.includes(item.name));
  const source = work ?? personal;
  if (!source) throw new Error(`이력서에서 프로젝트를 찾지 못했어요: ${decision.name}`);

  return {
    ...original,
    ...decision,
    names,
    legacyIndex,
    period: source.period,
    role: original?.role ?? source.role ?? source.company,
    group: personal ? "personal" : source.period.includes("중단") || decision.slug === "cms-sandbox" ? "experiment" : "work",
    status: source.period.endsWith("~") ? "진행 중" : "",
    stack: source.stack ?? original?.stack ?? [],
    url: original?.url ?? source.url,
  };
});

export const projectFor = (name) => projects.find((item) => item.names.includes(name));
export const caseHref = (project) => `/portfolio/${project.slug}/`;
