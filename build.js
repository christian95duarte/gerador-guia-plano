// Junta src/ em um único index.html (funciona offline e no GitHub Pages)
const fs = require("fs");
const r = (f) => fs.readFileSync(__dirname + "/src/" + f, "utf8");
const out = r("template.html")
  .replace("/*__DATA__*/", () => r("data.js"))
  .replace("/*__LOGO__*/", () => r("logo.js"))
  .replace("/*__XLSX__*/", () => r("xlsx.js"))
  .replace("/*__APP__*/", () => r("app.js"));
fs.writeFileSync(__dirname + "/index.html", out);
console.log("index.html gerado:", (out.length / 1024).toFixed(1), "KB");
