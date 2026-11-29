# 作品格式 v0 与课内存档

2026-11-29（北京时间），CP-V4-03 更新。③题1已接入：只有孩子亲手做出正确作品时调用 `scene.api.win(work)`，由 `clearLevel` 同次写入进度和作品，再播结算。格式初稿仍供后续评审。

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

这是完成玩法后的结构示例，首次启动 `levels` 是空对象，`works` 是空数组。节点 id 为 `materials`、`instructions`、`bench`、`works`。当前仅 `bench` 可进入；`available: false` 的节点即使打开调试解锁也不可进入。以后节点可用 `requires: [前置节点 id]` 声明依赖，前置完成后即时解锁。中途返回不保存槽位与指令，重新进入从空台面开始。

③ P0 的 `maxStars: 2`：`stars` 是 1–2 的整数且保留历史最佳值；本次用过提示为 1，没用提示为 2，失误次数不直接扣星。主动灯泡、连错自动提示、闲置提示与演示都计入 `hint`。`miss` / `hint` 是本次非负整数，最大 999999；因此最佳星级与最后一轮的提示次数可能不同。重玩结算展示本轮星级，星豆仅增加超过历史最佳的差值，不重复奖励。

01/02 的开发存档仍是同一新键，原来的 3 星按当前上限收为 2 星，保留作品、完成标记和其余有效字段；不是迁移旧课程进度。通用存储对未指定 `maxStars` 的后续关卡仍允许最多 3 星，P1 如改评分规则需明确转换策略。布尔字段只接受真实布尔值；无效字段回退默认值。截断 JSON、非对象、缺版本号按新档处理；未知版本不覆盖，转为本轮内存状态。正常冷启动即建立新键。Shift+R 和 `reset=1` 只将新键重置为初始结构，包括清空本课作品；其他键不受影响。

## 单件作品

```json
{
  "schema": "lucky-work/v0",
  "id": "work:cat-frame:1",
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

③题1固定使用 `work:cat-frame:1`；重玩更新同一件作品并保留首次 `createdAt`，避免练习次数让列表不断增长。材料 id 为 `photo-cat`，工具为 `frame / brush / scissors`，指令为 `vague / clear`，结果为 `framed-cat / tilted-cat / painted-cat / cut-cat`。只有 `photo-cat + frame + clear → framed-cat` 写入作品，做偏和演示不写入。实际时间使用 ISO-8601 的 UTC `Z` 时区标记。

P0 的 `preview` 使用包内相框素材占位，并非完整小猫成品缩略图；实际台面和目标样张均用同一画法合成照片与蓝框。P1 作品列表接入时可按 `slots.output` 重建，或再生成符合大小限制的图片。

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

每个节点已有 `challenge: null`；以后可填稳定的挑战 id，初始化不会覆盖已填写的字段。`Island.ui.concept` 返回隐藏的 `challengeSlot` 容器，关卡外壳保留到 `scene.resultCard.challengeSlot`；本轮没有挑战按钮、占位按钮或孩子可见挑战说明。P1 制作挑战时再实现 id 对应的玩法、挂入真实控件并显式展示；单填字段不会自动放出入口。

CP-V4-02 已取消占位，沿用 `coach.js` 的三次连错演示。演示跑完整个正确制作流程后清空材料、工具和指令，由孩子重做才可通关。巡检使用真实玩法覆盖做偏、演示和结算，不写入持久存档。CP-V4-03 已补两档结算、横竖屏处理与回归；五种比例截图、离线壳实机检查仍待外部完成，详见 [v4-p0.md](v4-p0.md)。
