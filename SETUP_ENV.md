# #01286 《深潜信标》 · 环境与复现

离线试玩仅需根目录 `sonar-01286.html`。开发和测试请在工程根目录使用 Node 22、npm 10、Chrome 或 Playwright Chromium。首次安装从 npm 获取锁定依赖，已有完整缓存时可给 npm ci 追加 --offline。没有浏览器时可在 03_solution 内执行 `npx playwright install chromium`。也可将 CHROME_PATH 设为兼容浏览器可执行文件。游戏和浏览器测试不访问外部服务。

~~~sh
npm ci --prefix 03_solution
npm run --prefix 03_solution typecheck
npm run --prefix 03_solution build
node 04_rubric/verify_rubric.mjs --strict --report 04_rubric/rubric_report.json
node 04_rubric/provenance_dedup_check.mjs --strict
node 04_rubric/verify_rubric.mjs --strict --offline
node 04_rubric/stress.mjs
~~~

构建生成 `03_solution/dist`，pack.mjs 将脚本、CSS 和图片嵌入根目录的离线 HTML。开发预览用 `npm run --prefix 03_solution preview -- --host 127.0.0.1`。请通过本地 HTTP 查看 dist。验收命令自行启停 127.0.0.1 上的 Vite preview。查看输入校验可在 02_inputs 里运行 `shasum -a 256 -c SHA256SUMS`。

浏览器报告写到 04_rubric，截图含桌面双视口、手机、全图、受阻、中途、路线和结算。任一断言失败进程返回非零。截图使用减少动态效果模式以固定装饰帧。请保留四个同级目录及相对路径。源码或输入被改动时，交付快照核验会主动失败，功能回归可单独运行。
