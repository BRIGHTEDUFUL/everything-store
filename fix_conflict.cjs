const fs = require("fs");
const p = "src/routes/checkout.tsx";
let s = fs.readFileSync(p, "utf8");
const re = /<<<<<<< HEAD[\s\S]*?>>>>>>> [^\n]*\n/;
const repl = [
  '    meta: [',
  '      { name: "description", content: "Complete your Everyday order and choose your payment and delivery details." },',
  '      { property: "og:title", content: "Checkout \u2014 Everyday" },',
  '      { property: "og:description", content: "Complete your Everyday order and choose your payment and delivery details." },',
  '      { property: "og:type", content: "website" },',
  '      { name: "twitter:card", content: "summary_large_image" },',
  '      { title: "Checkout \u2014 Everyday" },',
  '      { name: "robots", content: "noindex" },',
  '    ],',
  '',
].join("\n");
s = s.replace(re, repl);
fs.writeFileSync(p, s);
console.log("done");
