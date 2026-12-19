
# 面面俱到 · 外卖评价回复助手（SAIG 2026 · #19）

> 差评先提醒，AI 写草稿，店主定稿。为忙着出餐的小店设计的中文回评工作台（演示场景：陶仙居鱼籽炸酱面）。

## 一、评委速览

| 检查项 | 状态 | 说明 |
| --- | --- | --- |
| 📱 手机适配 | ✅ 达标 | `src/style.css` 响应式（`@media` 断点），窄屏可用 |
| 🌗 白色 / 深色双主题 | ✅ 达标 | `web/theme-init.js` 首屏写入 + `src/style.css` 深色覆盖；页头 ☀/☾ 按钮，localStorage 记忆，跟随系统（本轮新增并重建 `web/`） |
| 🐙 提交到 GitHub | ✅ 达标 | 即本仓库（公开），Releases 提供 Windows x64 包 |
| 🧾 代码管理 | ✅ 达标 | Git 历史完整；前端源码 + 构建产物 + 测试证据齐全 |
| 🤖 AI 模型声明 | ✅ 已写明 | 默认本地规则/策略（离线可用）；可选 **Kimi**（云端，经 `配置 Kimi 密钥.cmd` 按需启用）；`proof/live.json` 为真实接口调用记录 |
| 🖥️ 前后端分离 | ✅ 达标 | 前端 React + TypeScript + Tailwind（`src/` → `web/` 构建产物）；后端 FastAPI（`app.py`） |
| 🗄️ 数据库 | ✅ 达标 | SQLite（后端持久化） |
| 🎬 演示视频 | ⚠️ 无独立视频 | `docs/DEMO.md` 5 分钟演示脚本 + `docs/screens/` 6 张截图 + Releases 可下载即用 |

## 二、项目亮点

- **差评先提醒 → AI 起草 → 店主审核**：三版草稿（亲切自然 / 简短直接 / 正式周到），六位码确认票，改稿后旧确认失效，防发错发重。
- **离线也能用**：本地策略直接给出三种风格；云端失败不替换原稿；重复或未过检的候选会隐藏。
- **经营洞察**：按漏装、配送、咸淡等主题统计中差评，点击可回看原话；逐条对照与误判筛选（含反讽漏判案例诚实披露）。
- **证据公开**：`proof/live.json`（Kimi 单条实测 HTTP 200，3 条草稿，约 12.5s）、`proof/regression.txt`、`qa/` 校验脚本。

## 三、文件清单与说明

| 文件 / 目录 | 说明 |
| --- | --- |
| `README.md` | 本文件 + 原说明 |
| `app.py` | FastAPI 主服务：路由、静态页、确认票校验 |
| `engine.py` | 本地规则初判：好/中/差评分类与问题标签 |
| `cloud_ai.py` | Kimi 云端调用（三版草稿） |
| `local_ai.py` | 本地策略草稿（离线兜底） |
| `vault.py` | 密钥 / 凭据保管 |
| `samples.json` | 演示样例数据 |
| `src/main.tsx` | React 前端全部界面（工作台 / 洞察 / 分类验收） |
| `src/style.css` | Tailwind 源样式 + 深色主题覆盖 |
| `web/` | 构建产物：`index.html`、`work.js`、`style.css`、`theme-init.js`、`logo.svg`、`noodles.svg` |
| `docs/` | `API.md`（Kimi 接入）、`DEMO.md`（5 分钟演示）、`screens/` 6 张截图 |
| `proof/` | `live.json`（真实 Kimi 调用）、`new-results.json`、`regression.txt` |
| `qa/` | `live.py` / `offline.py` / `verify.py` 质量验证脚本与 `new.tsv` |
| `legal/` | 第三方依赖许可证（React、FastAPI、Tailwind 等） |
| `package.json` / `requirements.txt` / `配置 Kimi 密钥.cmd` | 前端构建 / 后端依赖 / 密钥配置脚本 |

---

<!-- ===== 以下为原 README 正文 ===== -->

# 面面俱到 · 外卖评价回复助手

**差评先提醒，AI 写草稿，店主定稿。** 为忙着出餐的小店设计的中文回评工作台。以陶仙居鱼籽炸酱面为演示场景，支持离线处理、按需调用 Kimi 和本机审核。

[Windows x64 下载](https://github.com/wangqianhui1314520-oss/mianmian-review-assistant/releases/latest) · [Kimi API 接入](docs/API.md) · [5 分钟演示](docs/DEMO.md) · [查看测试结果](#实测结果)

![工作台：左侧按紧急程度查看评价，右侧对照原文编辑回复](docs/screens/workbench.png)

## 一条混合评价，怎么回？

> 面是好吃，可汤全洒了，袋子里都是，怎么吃？

系统把它排在差评队列，标出「全洒」。店主可以立即修改本地草稿，也可以确认后请 Kimi 写三版。下面是 [一次真实接口调用](proof/live.json) 返回的简短版：

> 对不起，汤洒满袋子影响用餐了。我们会核查汤面分装、封口和出餐交接，避免再出现类似情况。

回复明确说到漏汤、封口和交接，没有编造已退款或已处理。选中草稿并不等于发送。

![Kimi 返回三版回复：亲切自然、简短直接、正式周到](docs/screens/kimi.png)

## 项目亮点

| 店里遇到的问题 | 工作台怎么处理 |
| --- | --- |
| 午高峰来不及逐条看 | 粘贴多条评价或导入 TXT；本机分类并置顶差评，页内提醒，可开提示音。 |
| 一句评价既夸又骂 | 原文、命中词、问题主题同屏。单条调用 Kimi 时可对比两种判断，店主可以纠正，初判仍保留。 |
| 网络断了或模型返回不合适 | 本地策略直接给出三种风格。云端失败不替换原稿；重复或未通过检查的候选会隐藏。 |
| 怕发错、发重或泄露信息 | 先做常见隐私和敏感词检查，再由店主核对、输入六位码。后端校验草稿版本和限时确认票，改稿后旧确认失效。 |
| 同类投诉反复出现 | 经营洞察按漏装、配送、咸淡等主题统计中差评，点击条目可以回看原话，确定要先查哪一步。 |

| 新差评提醒 | 店主审核 |
| --- | --- |
| ![录入后弹出差评提醒](docs/screens/alert.png) | ![未核对前确认按钮禁用](docs/screens/approval.png) |
| **经营洞察** | **分类验收** |
| ![主题分布和门店建议](docs/screens/insights.png) | ![逐条对照和误判筛选](docs/screens/validation.png) |

## 快速开始

**Windows 用户**：从 [Releases](https://github.com/wangqianhui1314520-oss/mianmian-review-assistant/releases/latest) 下载 Windows 压缩包并完整解压到可写目录。双击 `启动回评台-Kimi.exe`，浏览器会打开工作台。首次审核由店主设置六位数字码。退出请点页面右上角电源键。

**可选云端功能**：双击 `配置 Kimi 密钥.cmd`，粘贴自己的网关密钥并回车，输入不显示。然后选择一条评价，点「Kimi 生成」→核对预览→「发送并生成」→选稿→「店主审核」。按需联网，可能产生调用费用。没有密钥也能用本地分类、草稿、审核和统计。

**两种模式**：演示区使用自编模拟评价，确认后只投递到本机模拟顾客页；店铺区只接收已去标识的评价，审核后由店主复制到原订单页面手动发布。没有接入外卖平台，不抓取订单，不自动发布，也不会在程序关闭后监听新差评。

## 实测结果

| 测试项 | 结果 | 如何核对 |
| --- | ---: | --- |
| 内置模拟开发集 | 50/50 | [原始样本](samples.json)，好评 18、中评 15、差评 17 |
| 另拟模拟集 | **28/30（93.3%）** | [测试输入](qa/new.tsv) · [逐条预测](proof/new-results.json) |
| Kimi 单条实测 | HTTP 200，3 条可选草稿 | [网关返回摘要](proof/live.json)；本次约 12.5 秒，非平均耗时 |
| 同一审核并发提交 3 次 | 1 次成功、2 次被拒 | [回归记录](proof/regression.txt)，另含取消、改稿、重启和隐私用例 |

上述准确率只统计本地初判，不混入人工修正或 Kimi 复核，也不代表真实门店准确率。漏判示例：「可真快，等到午休都结束了」出现反讽，规则误判为好评。现场可导入另一批带参考标签的模拟数据，独立算分并导出结果。

## 源码运行与复测

前端 React + TypeScript + Tailwind，后端 FastAPI + SQLite。已提交编译好的 `web/`，启动不需要 Node。以下命令在项目根目录执行，开发环境为 Windows x64、Python 3.14。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

- 源码版配置 Kimi：在交互终端运行 `python app.py --configure`，密钥由当前 Windows 用户的 DPAPI 保护。详情见 [API 说明](docs/API.md)。
- 修改前端：`npm ci` 后执行 `npm run build`，包含 TypeScript 检查。
- 离线测试：`python -X utf8 qa/offline.py`。发布包回归与真实接口测试见 [演示与复测](docs/DEMO.md)。
- 可选本地 Qwen 运行时、模型权重未打包。第三方组件声明见 [legal/](legal/)。

### 数据边界

只在可信的本机使用。数据库保存在程序同级 `data/`，包含草稿和处理记录，不要随项目转发。请在导入前移除姓名、电话、住址及订单标识；自动筛查可能漏检，发布前仍需逐字核对。所有示例均为模拟数据，不能作为真实顾客评价发布。
