# 作品格式 v0 与课内存档

2026-11-29（北京时间），CP-V4-01。格式初稿供后续玩法接入与评审。当前③为占位，不制造作品或通关记录；完整 P0 接入玩法后，成功时传作品给 `scene.api.win(work)`，由 `clearLevel` 同次写入进度和作品，再播结算。

## 存放位置与外层结构

唯一键为 `localStorage['apprentice:v1']`。旧键 `island2:v1` 不读取、不写入、不删除。不同浏览器与 App 各有自己的本地存储，不承诺互通。没有文件写入、跨应用打开或新的 Tauri 权限。

```json
{
  "version": 1,
  "progress": {
    "levels": {
      "bench": { "cleared": true, "stars": 2, "miss": 1, "hint": 0 }
    },
    "muted": false,
    "seenIntro": true
  },
  "works": []
}
```

这是完成玩法后的结构示例，首次启动 `levels` 是空对象，`works` 是空数组。节点 id 为 `materials`、`instructions`、`bench`、`works`。当前仅 `bench` 可进入；`available: false` 的节点即使打开调试解锁也不可进入。以后节点可用 `requires: [前置节点 id]` 声明依赖，前置完成后即时解锁。占位只负责往返，不保存中途步骤。

`stars` 是 1–3 的整数且保留历史最佳值，`miss` / `hint` 是本次非负整数，最大 999999。布尔字段只接受真实布尔值；无效字段回退默认值。截断 JSON、非对象、缺版本号按新档处理；未知版本不覆盖，转为本轮内存状态。正常冷启动即建立新键。Shift+R 和 `reset=1` 只将新键重置为初始结构，包括清空本课作品；其他键不受影响。

## 单件作品

```json
{
  "schema": "lucky-work/v0",
  "id": "work:cat:1",
  "lesson": "concept-playground-l1",
  "createdAt": "2026-11-29T01:00:00+08:00",
  "title": "小猫相框",
  "commissionId": "cat-frame",
  "slots": {
    "material": "photo-cat",
    "tool": "frame",
    "output": "framed-cat"
  },
  "instruction": ["clear"],
  "preview": { "type": "asset", "assetId": "prop-frame" }
}
```

示例 id 是格式说明，最终材料、工具、结果和指令 id 由 CP-V4-02 题目表统一登记；不代表占位已经做出该作品。

| 字段 | 约定 |
| --- | --- |
| `schema` | 必填，精确为 `lucky-work/v0`。 |
| `id` | 必填，作品稳定标识。由创建者产生，例如 `work:` 加随机唯一标识；不得依赖数组位置或学生身份。 |
| `lesson` | 必填，精确为 `concept-playground-l1`。 |
| `createdAt` | 必填，含时区的 ISO-8601 时间，精确到秒或毫秒。记录第一次创建时间；改同一件作品不改此值。 |
| `title` | 必填，预设委托名，非空、最多 20 字；不开放自由输入。 |
| `commissionId` | 必填，预设委托 id。 |
| `slots` | 必填对象，含 `material`、`tool`、`output` 三个 id；只存数据标识，不存场景对象。 |
| `instruction` | 必填，1–16 个指令卡 id 的有序数组。 |
| `preview` | 必填，包内素材引用或内嵌图片，详见下文。 |

所有 id 为 1–96 位 ASCII 字符，以字母或数字开头，后续可包含字母、数字、点、下划线、冒号、连字符。格式层验证形状，玩法层负责核对委托、槽位与指令是否属于当前题目。

预览支持两种形状：`{"type":"asset","assetId":"prop-frame"}` 引用离线包内素材；或 `{"type":"data-url","dataUrl":"data:image/png;base64,..."}`。后者只允许 PNG、JPEG、WebP 的 base64 data URL，**完整字符串最多 256 KiB（262144 个 ASCII 字符，含前缀）**；推荐不超过 640×400。禁止路径和远程地址。超限时调用者先缩小、压缩或改用包内素材引用，不把超限作品记作完成。总配额不足仍可能写入失败，不自动删除旧作品。

## 写入与失败规则

`store.clearLevel(id, stars, miss, hint, work)` 先验证作品，更新内存里的 `progress` 与 `works`，用一次 `setItem` 写入完整外层结构。无效作品返回 `false`，不记通关；有效但持久化失败仍返回 `true`，保留本轮结果继续玩。用 `store.persistence().lastWriteOK` 区分是否真正写入，不能把内存成功宣传成下次仍在。

同一 `id` 更新同一作品；新 `id` 追加。重新加载时逐项校验，损坏作品剔除，同 id 只取第一条，避免一条坏记录阻断整个课。`snapshot()` 返回深拷贝，外部改动不会偷偷改变存档。巡检模式完全不访问本地存储。

## 版本升级规则

外层整数 `version` 与单件 `schema` 分开管理。新外层结构先纯数据迁移、校验，再一次写回；不跨旧课程键迁移。作品结构不兼容时递增为 `lucky-work/v1`，显式提供 v0→v1 的转换与回归样例，不在 v0 名下改变字段含义。迁移必须保留作品 id、创建时间及旧版测试样例。

当前发现未知外层版本或未知作品 schema，保留原始存储且禁止自动写回，本轮可用临时进度继续玩。只有明确的 Shift+R / `reset=1` 才允许重置。不把未知版本悄悄当 v0 覆盖。

## 挑战扩展与后续接入

每个节点已有 `challenge: null`。结算组件返回隐藏的 `challengeSlot` 容器；本轮没有挑战按钮、占位按钮或孩子可见挑战说明。后续制作挑战时再填字段并挂入真实内容。

CP-V4-02 接入时取消 `bench.placeholder`，用真实判定调用 `api.win(work)`；连错三次沿用 `coach.js` 演示机制，但演示必须恢复到孩子可操作状态，由孩子重做才可通关。CP-V4-03 再将做偏、演示、结算加入截图巡检。本轮不模拟这些尚未完成的画面。
