# ISAAC 网站规则 Skill · 2.2.0

用于网站改版、修复与发布。网站的视觉、菜单、文章、权限、会员、后台和知识库遵守同一套可追溯要求。

调用示例：

> 按 isaac-website-rules 检查这个改动。先核对相关历史要求、网站入口和权限关系，修复后把验证结果与新规则一起记录。

- SKILL.md：每次改站入口和核心约束。
- rules.json：78条规则、当前状态、来源和替代关系。
- references/site-rules.md：按业务分组的人类可读规则。
- references/performance.md：全站加载与3D性能规则P03–P10、共享perf-guard用法、验收口径与回退位置（2.1.0）。
- scripts/perf-check.py：性能验收脚本（Playwright+系统Chrome）。
- templates/perf-guard.js：弱设备降精度/退回图片的共享模块源码。
- references/mission.md：网站宗旨与连续阅读原则。
- references/verification.md：菜单、灰阶、文章、会员、登录和发布验收。
- references/ui-templates.md：现有排版、搜索状态与权限层契约。
- references/ui-baseline.json：实际源码与样式核对记录。
- templates/ui/：18个HTML组件、6份样式基线、3份脚本快照、组件变量/用途/依赖索引。
- templates/change-plan.md：每次变更的最小记录。

规则区分现行要求、历史废止和未完成项；不宣称所有历史想法已经上线。证据来自本Solid工作区可访问历史，原始聊天和凭据不会打包。

安装到代理skills目录，并让网站维护入口指向同版本副本。生产副本在私有维护树，避免把架构文档误当公开读者页面。现有文章和支付系统不会因安装此Skill自动改变。

调用示例：按网站原有模板制作这篇文章；先用正文排版模板，再按真实权益选择全文或无权限分支，搜索框使用所属目录模板，最后核对手机与键盘状态。

1.1.1仅更新C05后台整合为已发布验收，并记录统一入口与测试边界；15个界面模板、6份样式及其他规则保持。

1.1.2同步正式原生付费提示层的按钮对比度样式、来源SHA、life-map访客样本及手机截图；当时71条规则不变。

1.1.3回填首页赛车唯一入口、个人记录fetch绑定修复及Vite循环导入/真实浏览器验证边界，当时71条规则与界面模板不变。

1.2.0新增同页目录与网站宗旨（N08/G03），补人生专题扩充要求（A11）；旧N03由N08替代。网站宗旨见references/mission.md。同页目录运行时、样式和正式浏览器证据已回填ui-baseline；保留原搜索与权限组件。K04按H073去可见播放/暂停控件，保留减弱动态。

N09/H074的Skill与提示词左侧目录和无新增说明的加载过渡已在1.2.1发布，样式、脚本、模板与正式验收均已回填。

1.2.1：N09已上线；Skill左侧目录/手机折叠及无文字加载反馈，新增skill-shell模板与对应JS快照。既有目录与权限规则保持。

2.0.0：N10逐级目录与人生展开，N11移除最新文章模块，N12首尾/相邻数字页码及省略号；G03同步网站宗旨。沿用1.2.1的Skill目录/加载与各权限模板。

2.0.0交付WordPress统一治理、私有多格式导入、视频发布与管理员测试、可配置HTML首页、可复用空站安装。详见`references/release-2.0.0.md`和`references/portable-template.md`；完整运行源码在配套isaac-site-template包。

2.2.0：合并11-27的1.4.0分支——新增后台文章管理与目录规则B01–B12、N13、N14（Skill页目录目标，未实现）、A13、P11（原1.4.0的A12/P03改号）；新增references/directory-rules.md、references/admin-hub.md、templates/ui/tokens.css；新增三个核对脚本：scripts/compare-directory.js、scripts/check-drift.py、scripts/visual-baseline.py，以及references/visual-baseline/（10个页面×电脑/手机的基准截图、pages.json、manifest.json）。源码基线同步到2026-12-03现网。规则共110条，其中现行93条。
