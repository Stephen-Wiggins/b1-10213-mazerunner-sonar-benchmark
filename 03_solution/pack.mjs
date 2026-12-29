import fs from "node:fs";
const name = JSON.parse(fs.readFileSync("package.json")).name;
const read = (p) => fs.readFileSync("dist/" + p, "utf8");
const assets = fs.readdirSync("dist/assets");
const input = (ext) => read("assets/" + assets.find((f) => f.endsWith(ext)));
let html = read("index.html")
  .replace(/<script[^>]+><\/script>/, "")
  .replace(
    /<link[^>]+rel="stylesheet"[^>]*>/,
    () => "<style>" + input(".css") + "</style>",
  )
  .replace(
    "</body>",
    () => '<script type="module">' + input(".js") + "</script></body>",
  );
for (const img of assets.filter((f) => f.endsWith(".png"))) {
  const data =
    "data:image/png;base64," +
    fs.readFileSync("dist/assets/" + img).toString("base64");
  if (!html.includes("/assets/" + img)) throw Error("Missing " + img);
  html = html.replaceAll("/assets/" + img, () => data);
}
fs.writeFileSync("../" + name + ".html", html);
