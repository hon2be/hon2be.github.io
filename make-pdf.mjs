#!/usr/bin/env node
// 이력서 · 포트폴리오를 다시 빌드하고 헤드리스 Chrome 으로 PDF 를 뽑는다는 뜻. 내용을 고친 뒤 꼭 한 번 돌릴 것.
// 사용법: node make-pdf.mjs   (결과: about/resume.pdf · portfolio/portfolio.pdf)

import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const jobs = [
  ["about/build.mjs", "about/index.html", "about/resume.pdf"],
  ["portfolio/build.mjs", "portfolio/index.html", "portfolio/portfolio.pdf"],
];

for (const [build, page, out] of jobs) {
  execFileSync("node", [join(root, build)], { stdio: "inherit" });
  // 글꼴(CDN)이 다 내려온 뒤에 찍도록 가상 시간을 넉넉히 준다는 뜻
  execFileSync(CHROME, [
    "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
    "--virtual-time-budget=20000",
    `--print-to-pdf=${join(root, out)}`,
    pathToFileURL(join(root, page)).href,
  ], { stdio: "ignore" });
  console.log(`${out} 생성 완료`);
}
