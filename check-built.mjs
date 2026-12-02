#!/usr/bin/env node
// 커밋 직전 검사: index.html 이 원본과 맞는지, PDF 가 원본에서 나온 건지 확인한다는 뜻. 어긋나면 막는다.
// 직접 돌려 봐도 된다: node check-built.mjs

import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pdfs, root, stampOf, stampFile } from "./pdf-sources.mjs";

const problems = [];

// 1) index.html 은 빌드 결과라서, 다시 빌드했을 때 달라지면 옛날 것이라는 뜻
for (const build of ["about/build.mjs", "portfolio/build.mjs"]) {
  execFileSync("node", [join(root, build)], { stdio: "ignore" });
}
for (const page of ["about/index.html", "portfolio/index.html"]) {
  const r = spawnSync("git", ["diff", "--quiet", "--", page], { cwd: root });
  if (r.status !== 0) problems.push(`${page} 이 원본과 달라서 다시 만들었어요. git add 후 다시 커밋하세요`);
}

// 2) PDF 지문이 지금 원본과 같은지
const stamp = existsSync(stampFile) ? JSON.parse(readFileSync(stampFile, "utf8")) : {};
for (const [pdf, files] of Object.entries(pdfs)) {
  if (stamp[pdf] !== stampOf(files)) problems.push(`${pdf} 가 원본보다 옛날 거예요. node make-pdf.mjs 를 돌린 뒤 PDF 와 .pdf-stamp.json 을 같이 add 하세요`);
}

// 3) 지문은 맞는데 정작 PDF 파일이 이번 커밋에 안 담긴 경우(지문만 고친 경우)도 잡는다는 뜻
const staged = spawnSync("git", ["diff", "--cached", "--name-only"], { cwd: root, encoding: "utf8" }).stdout.split("\n");
if (staged.includes(".pdf-stamp.json")) {
  for (const pdf of Object.keys(pdfs)) {
    const changedSinceStamp = spawnSync("git", ["diff", "--quiet", "--", pdf], { cwd: root }).status !== 0;
    if (changedSinceStamp) problems.push(`${pdf} 를 다시 뽑았는데 add 가 안 됐어요`);
  }
}

if (problems.length) {
  console.error("✖ 빌드 결과가 원본과 맞지 않아 커밋을 막았어요\n" + problems.map((p) => "  · " + p).join("\n"));
  process.exit(1);
}
console.log("✔ index.html · PDF 가 원본과 맞아요");
