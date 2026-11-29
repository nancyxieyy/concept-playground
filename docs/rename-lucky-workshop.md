# V4-04 · Lucky 工坊改名记录

2026-11-29（北京时间），Codex。分支 `codex/v4-p0-04-rename`，按 `.codex-work/V4-04.md` 执行。改名及离线回归完成；未联网、安装、构建、签名、截图、提交或推送。

## 改动清单与原因

| 文件 | 结果 |
| --- | --- |
| `app/src-tauri/tauri.conf.json` | `productName` 和窗口标题为「Lucky 工坊」，identifier 为 `com.siliconaiedu.lucky-workshop`；权限、窗口尺寸和 CSP 保持不变。 |
| `app/package.json`、`app/package-lock.json`、`app/src-tauri/Cargo.toml`、`app/src-tauri/Cargo.lock` | npm 与 Cargo 本地包名统一为 `lucky-workshop`，锁文件只手工修改本地包名，不更新依赖。Cargo 描述同步为「Lucky 工坊」。 |
| `app/src-tauri/src/main.rs`、`src/lib.rs`（相对 `app/src-tauri/`） | Rust 库名及调用统一为 `lucky_workshop_lib`，启动失败消息使用新名称，避免改包名后入口仍引用旧库。 |
| `tests/helpers/polish-runtime.cjs` | QA 场景替身的初始页面标题同步为「Lucky 工坊」。原有 `qa:*` 巡检标题保留，没有旧名断言需要删除。 |
| 根 `README.md`、`app/README.md`、`app/SIGNING.md`、`app/IPAD.md` | 同步当前名称、包标识、构建产物及存档说明；App 验收指向当前 V4 玩法。 |
| `docs/m2-verification.md` | 增加「电脑小岛（现名 Lucky 工坊）」说明，保留历史产物路径和当时验证事实，不把旧结果写成新包已验证。 |
| `docs/v4-copy.txt` | 已有新名称及当前孩子可见文案保持完整，补齐数字 5–9，使字体输入覆盖数字 0–9；缺字报告放在本文，不混入游戏文案。 |

`index.html` 的标题、`src/levels/levels.js` 的工坊挂签和 `src/main.js` 的字体加载样本原本已是「Lucky 工坊」，无需重复修改。活动源码及 QA 脚本没有遗留旧名称。根目录早期课程页 `core.js`、`k0-*` 等保持原样。

新构建的 App 路径为 `app/src-tauri/target/aarch64-apple-darwin/release/bundle/macos/Lucky 工坊.app`；同级 `dmg/` 下的 DMG 名称由 `productName` 决定，使用「Lucky 工坊」并带版本和架构信息。路径含空格，命令中需加引号。本轮未生成或重命名已有 App/DMG。

## 存档影响

改包标识会让 Tauri WebView 的 localStorage 换目录，旧包里的 `apprentice:v1` 进度不会自动带过来。**旧标识 `com.siliconaiedu.computer-island` 的数据仍留在 `~/Library/WebKit/` 下，不会被删除。** 本轮没有迁移、读取或清理旧包数据。

新包继续使用 `apprentice:v1`，没有修改存档键或存储代码；`island2:v1` 不读、不写、不删除。网页入口和来源未变，本次包标识变化只涉及 App 的数据目录；网页与 App 仍各自保存。

## 验证与交接

`node --test tests/*.test.cjs`：**53 项通过，0 失败，0 跳过**，包含资源同步、当前文案覆盖和存档隔离回归。同步测试实际重建了被 Git 忽略的 `app/www/`，新名称已随入口和源码复制；没有运行 Tauri 构建。

完成配置与锁文件名称一致性核对、旧名残留检索、字体字符集比对和 `git diff --check`。这些检查不代表 Rust 编译、DMG 文件名、WKWebView 数据目录或真实字体显示已通过实机验收。

外部验收分两步：先用完整 `docs/v4-copy.txt` 重做字体子集并按 `app/README.md` 构建，确认 App、窗口与 DMG 使用新名；再断网打开新 App，完成③并退出重开，确认新包进度保留，同时旧包数据仍在原目录。网页可双击 `index.html` 确认标题和地图挂签。

任务记录留在本仓库。Harness 不在本轮可写范围内，未更新个人项目卡片或日记；遵守任务限制，未写 `.git`，未提交、推送或同步。

## 字体缺字情况

按 `assets/ui-v1/fonts/subset-chars.txt` 逐字符比对：新名称的 `L`、`u`、`c`、`k`、`y`、空格和「工」已包含，**「坊」缺失**。

完整 `docs/v4-copy.txt` 共缺 18 个字符：**刀、剪、哪、坊、将、弄、懂、挥、料、更、材、楚、槽、涂、笔、遍、颜、魔**。数字 0–9、文案内标点及其余字符已包含。本轮没有改字体二进制或子集清单；请外部按完整文案重做，不能只补「坊」。这是字符清单检查，不是字体实际字形检查。
