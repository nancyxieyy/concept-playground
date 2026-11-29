# Lucky 工坊

第一课「魔法台学徒」v4，CP-V4-03 的 P0 代码已收口：③题1支持拖放和先点再点，含糊指令固定做偏，清楚指令配相框可通关。结算分「通关 / 没用提示」两档，返回工坊后保留完成状态与一件作品；字体子集、五种比例截图和 Mac 离线实机验收待外部完成。

## 打开与当前内容

双击根目录 `index.html`，或在仓库运行 `python3 -m http.server` 后用浏览器打开本地页面。图片内嵌在 `src/pack.js`，字体与 Phaser 3.90 都在本地。Mac 工程见 [App 使用说明](app/README.md)，根目录仍是游戏源文件，构建时才复制到 `app/www/`。

工坊里有四个节点：①整理材料、②指挥 Lucky、④我的作品显示锁定与「即将到来」；③材料·工具·作品可点圆牌或「出发」进入。把小猫照片放进材料槽，把相框放进工具槽，再选一句指令按「开始」。画笔、剪刀也可试，会固定做偏；连错三次自动演示，演示后要自己重新放材料、选工具和指令才算过关。通关自动记录一件作品并显示结算卡，可再玩或回工坊；左上返回或 Esc 可中途退出。没用提示得两星，用过提示得一星，重玩保留历史最佳，星豆只增加提升的部分。喇叭可切换静音，设置保存在本机。

继续采用 1280×800、FIT、安全区与可见区域 HUD 布局，Retina 内部画布密度上限 2 倍。竖屏只显示「请横过来」，暂停玩法并取消未松开的拖动，横回后继续。字体授权位于 `assets/ui-v1/fonts/`；完整文案汇总在 [v4-copy.txt](docs/v4-copy.txt)，需重做正文字体子集。

## 给大人的开关

| 操作 | 效果 |
| --- | --- |
| Shift+R 或 `?reset=1` | 只重置 `apprentice:v1`，包含本课进度、静音与作品。 |
| `?unlock=all` 或 Shift+Option+U | 忽略已制作节点的前置条件，不能打开①②④等未制作节点，不伪造通关。 |
| `?calm=1` 或 Shift+Option+C | 减少位移、缩放和粒子，不静音；始终尊重系统减少动效设置。 |
| `?debug=1` 或 Shift+Option+D | 显示调试帧率。 |
| `?debug=1&qa=tour` | 依次巡检 `qa:map`、`qa:bench-start`、`qa:bench-vague`、`qa:bench-demo`、`qa:bench-result`（2.5–7 秒/屏），不访问任何存档。 |

组合键切换会重载页面。普通刷新保留存档；旧键 `island2:v1` 不读、不写、不删除。浏览器和 App 各自独立存储，不迁移旧四关进度。

## 验证与交接

V4-04 已将 App 名称统一为「Lucky 工坊」，包标识为 `com.siliconaiedu.lucky-workshop`。改包标识后旧 App 的 `apprentice:v1` 进度不会自动带入，旧数据保留；改动清单、字体缺字和验证边界见 [改名记录](docs/rename-lucky-workshop.md)。

完整检查运行 `node --test tests/*.test.cjs`，其中一项会同步资源到 `app/www`。只跑非构建检查可用 `node --test --test-skip-pattern='同步可从任意目录' tests/*.test.cjs`。本机 Node 22 不接受 `node --test tests/` 的目录写法，通配符覆盖同一批测试。

本轮改动清单、A1–A11 自查与外部验收步骤见 [V4 P0 交接记录](docs/v4-p0.md)。作品结构见 [work-format-v0.md](docs/work-format-v0.md)。M1、M2、UI polish、V4-01/02 文档保留历史记录，当前状态以 V4 P0 记录为准。

旧四关脚本及素材留作复用，入口不再加载旧四关；`core.js`、`k0-*`、`k1-*`、`k2-*`、`g01-*` 到 `g12-*` 同样不由当前入口加载。
