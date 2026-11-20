const fs = require("fs");
const p = "src/routes/order.$id.tsx";
let s = fs.readFileSync(p, "utf8");
const re = /<<<<<<< HEAD[\s\S]*?>>>>>>> [^\n]*\n/;
const repl = [
  '    meta: [',
  '      { name: "description", content: "View your Everyday order confirmation, payment details and delivery status." },',
  '      { property: "og:title", content: "Your order \u2014 Everyday" },',
  '      { property: "og:description", content: "View your Everyday order confirmation, payment details and delivery status." },',
  '      { property: "og:type", content: "website" },',
  '      { name: "twitter:card", content: "summary_large_image" },',
  '      { title: "Your order \u2014 Everyday" },',
  '      { name: "robots", content: "noindex" },',
  '    ],',
  '',
].join("\n");
s = s.replace(re, repl);
fs.writeFileSync(p, s);
console.log("done");
