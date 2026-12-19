// Copies third-party browser assets from node_modules into /assets so the
// deployed site never depends on node_modules.
//   preline.js, aos.js, swiper-bundle.min.js  -> assets/js
//   aos.css, swiper-bundle.min.css            -> assets/css
//   self-hosted fonts (woff2)                 -> assets/fonts
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const nm = (...p) => path.join(root, "node_modules", ...p);
const out = (...p) => path.join(root, "assets", ...p);

const files = [
  [nm("preline", "dist", "preline.js"), out("js", "preline.js")],
  [nm("aos", "dist", "aos.js"), out("js", "aos.js")],
  [nm("aos", "dist", "aos.css"), out("css", "aos.css")],
  [nm("swiper", "swiper-bundle.min.js"), out("js", "swiper-bundle.min.js")],
  [nm("swiper", "swiper-bundle.min.css"), out("css", "swiper-bundle.min.css")],
  [nm("@fontsource-variable", "sora", "files", "sora-latin-wght-normal.woff2"), out("fonts", "sora.woff2")],
  [nm("@fontsource-variable", "dm-sans", "files", "dm-sans-latin-wght-normal.woff2"), out("fonts", "dm-sans.woff2")],
  [nm("@fontsource-variable", "geist-mono", "files", "geist-mono-latin-wght-normal.woff2"), out("fonts", "geist-mono.woff2")],
];

let missing = false;
for (const [src, dest] of files) {
  if (!fs.existsSync(src)) {
    console.error("Missing:", path.relative(root, src), "- run `npm install` first.");
    missing = true;
    continue;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}
if (missing) process.exit(1);
console.log(`Copied ${files.length} vendor files into assets/`);
