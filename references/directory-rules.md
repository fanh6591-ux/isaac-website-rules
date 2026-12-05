# 目录规则（前台文章目录 · 后台目录树 · Skill 目录）

规则ID对应 `rules.json`：N08–N13（前台目录）、B04–B08（后台目录）、N14（Skill 目录）。本文件是它们的合并说明，改任何一处目录前先读完。

## 1. 三处必须同一套规则

| 位置 | 作用 | 当前来源 | 状态 |
| --- | --- | --- | --- |
| 前台文章目录（`/strategy/`、`/writing/?channel=` 左侧） | 读者浏览 | `isaac-site-catalog.php`（tree/frame/sidebar） | 已实现 |
| 后台「文章管理」目录树 | 管理员增删改、移动 | `isaac-article-hub.php` + `article-hub/hub.js` | 已实现，与前台逐行一致 |
| 前台 Skill 目录（`/skills/`、`/skills/prompts/`） | 读者浏览 Skill | 写死在 `isaac-prompt-skills.php` 与 `membership/pages.php` | **未达标（N14，见第6节）** |

目标是同一套目录规则，而不是三套各自实现。前台目录是读者看到的事实；后台目录树必须镜像它（B04）。

## 2. 目录的数据模型（文章目录）

- **学习文章**：四组 `starter / app-dev / foundation / fde`（常量 `Isaac_Site_Catalog::LEARN_GROUPS`）。`fde` 下固定三个子类：企业 AI 落地与交付（major=FDE）、AI 落地 best practice（major=案例）、ontology（战略文章专用）。
- **文件夹**：就是文章的 `topic`。同名文件夹可以出现在不同组里，互不相干。
- **Marketing strategy**：major=销售 的文章按 topic 分文件夹，另可挂栏目子项。
- **栏目**（人生总论、新手交互教程等）：WordPress 分类法 `isaac_writing_channel`，层级即目录层级。栏目页 `/writing/?channel=slug`。
- **（无文件夹）占位**：topic = `Isaac_Site_Catalog::ROOT_TOPIC`，表示文章直接放在组下（B07）。
- **显式映射（后台设置，存 option）**：
  - `isaac_dir_group_v1`：学习资料 id → 前台分组（覆盖标题关键字规则）。
  - `isaac_dir_folders_v1`：还没有文章的空文件夹（只在后台显示）。
  - `isaac_dir_chan_v1`：放进栏目的学习资料 id → 栏目 id（B08）。
  - `isaac_dir_access_v1`：学习资料单篇公开(0)/会员(1)（B10）。
  - 文章放进学习目录的位置：post meta `_iah_lib`（`{g,c,f}`）。

## 3. 显示规则（N13，前后台共用）

1. 数字只算已上架文章；前台没有已上架文章的栏目/文件夹不显示，后台灰显但仍可操作。
2. 同级文件夹按字符码点顺序（PHP `ksort`），不用拼音排序；JS 里用 `a < b`。
3. 最外层顺序：学习文章 → Marketing strategy → 人生总论 → 其他栏目（逐个独立顶层）。不加「其他栏目」外壳，不加「原创」「学习资料」之类来源前缀。
4. 「学习文章」一行不显示数字；各组、子类、文件夹显示数字。
5. 教程系列：前台既有「新手交互教程」独立栏目，也在 `新手实用入门/视频特效实操` 出现；后台两处都显示（A13、B12）。
6. 目录是公开元数据，不把会员全文塞进首次 HTML；展开/选中状态分别保存；同页切换不整页重载（N08、N10、N12 继续有效）。

## 4. 操作语义（后台）

- 节点按钮只作用于节点：新增文件夹、新增子栏目、改名、**移动整个文件夹**、**移动栏目位置**、解散文件夹、删除。
- 文章按钮只作用于文章：勾选后用粘性操作条「移动选中的文章…」「上架/下架」「设为公开/会员」；已勾选时点节点移动，先问清楚（B06）。
- 移动到组/小类且不填文件夹 = 直接放在该组下（B07）；移动到栏目 = 放进栏目（B08）；原来的文件夹信息保留，移回时重新选位置。
- 固定栏目（前台引用的）可改名，不可删除/移动；教程系列固定（B05、B12）。
- 学习资料变动（移动、解散、改名）走学习库的 commit，进入「修改记录」，可恢复；栏目映射、显式分组为后台 option，恢复学习库修改不自动清它们，核对时要同时看。

## 5. 前台扩展点（最小改动原则）

改前台只通过这些点，且改前备份：

- `isaac_site_catalog_learning_rows`：给学习目录追加/过滤行（显式分组、栏目映射、放进目录的文章）。
- `isaac_site_catalog_channel_rows`：栏目下追加链接与数量（`Isaac_Site_Catalog::original_links` 内调用）。
- `isaac_writing_channel_items`：栏目页列表追加条目（`original-writing/reader.php::render_index` 内调用）。
- `Isaac_Site_Catalog::bucket()`：优先采用 `dir_group`。
- `ROOT_TOPIC` 在 `tree()` 的文件夹闭包、`library_item()`、`membership/pages.php` 手机列表中处理。
- 权限：`requires_membership()` 与 `Isaac_Membership::paid()` 读取 `isaac_dir_access_v1`。

任何新目录能力都先问：能不能用上面的点实现；不能再动目录渲染本体。

## 6. Skill 目录（N14，未达标）

现状（2026-11-27 现网）：

- `/skills/` 左侧有「Skill 目录」总开合，下分 工作包（4 项，锚点链接 `/skills/#...`）和 提示词（23，7 个分类）。
- 只有提示词一组和它的分类有数量；工作包一组没有数量。
- 分支没有 `data-directory-key`，没有目录开合状态的独立保存；不在后台「文章管理」里，名称和顺序写死在代码里。
- 页面加载过渡、搜索、权限按 N09 已有。

要达到文章目录同等规则需要：

1. 单一目录来源（一份数据，前台目录、页面内容、后台目录树都读它），而不是代码里写死。
2. 各级数量，只算已上架；空分支不显示。
3. `data-directory-key` 分支开合独立保存，同页切换。
4. 后台可增删改（至少名称、顺序、上下架），并在后台目录树里与前台逐行一致（复用 `compare-directory.js`，加上 Skill 部分）。
5. 保持 V06（外围精简）、N07（提示词归属）、N09（加载过渡）与全部权限不变。

做之前先在 `templates/change-plan.md` 写明范围，并取现网源码 hash；不要为了统一而把工作包下载权限、价格或会员规则一起改掉。

## 7. 验证（每次改目录必做）

1. `scripts/compare-directory.js`：在后台「文章管理」页的浏览器控制台运行，结果必须 `identical:true`。
2. `scripts/check-drift.py`：核对 `ui-baseline.json` 里记录的源码 hash 与现网是否一致；有变化要么回退要么更新基线并写入变更记录。
3. 写入类改动的真实验证按 P11：自建测试数据、备份、还原、比对基线。
4. 计算样式检查：绿色文字为 0；背景 `#000`、正文 `#eaeaea`、目录 228px 栏、页宽 1320px、搜索框 `#101010/#353535/9px`（见 `templates/ui/tokens.json`）。
