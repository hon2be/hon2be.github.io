// PDF 가 어떤 원본에서 나왔는지 지문(해시)을 만드는 자리. make-pdf.mjs 가 찍고 check-built.mjs 가 대조한다는 뜻
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const root = dirname(fileURLToPath(import.meta.url));

// PDF 한 장의 모양을 바꾸는 파일 목록. 여기 없는 파일을 고쳐도 PDF 는 안 바뀐다는 뜻
const projectSources = ["about/resume.json", "portfolio/portfolio.json", "portfolio/decisions.json", "portfolio/projects.mjs"];

export const pdfs = {
  "about/resume.pdf": ["about/resume.print.json", "about/style.css", "about/build.mjs", ...projectSources],
  "portfolio/portfolio.pdf": [
    ...projectSources, "portfolio/build.mjs", "portfolio/style.css", "about/style.css",
    ...readdirSync(join(root, "portfolio/components")).sort().map((f) => `portfolio/components/${f}`),
  ],
};

export const stampOf = (files) => {
  const h = createHash("sha1");
  for (const f of files) h.update(f).update(readFileSync(join(root, f)));
  return h.digest("hex").slice(0, 12);
};

export const stampFile = join(root, ".pdf-stamp.json");
