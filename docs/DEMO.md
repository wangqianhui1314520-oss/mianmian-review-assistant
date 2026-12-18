# 五分钟演示与复测

[首页](../README.md) · [接口配置](API.md) · [Windows 下载](https://github.com/wangqianhui1314520-oss/mianmian-review-assistant/releases/latest)

## 从一个具体问题开始

“午高峰时，老板不一定有时间逐条看评价。我们先帮他找到该优先处理的投诉，再给出可编辑的回复，但最后一句话仍然由他决定。”

| 用时 | 操作 | 现场看什么 |
| --- | --- | --- |
| 0:00–0:50 | 在演示区点「录入评价」，请现场人员输入三条模拟评价 | 新差评置顶，数量与提醒同步更新 |
| 0:50–2:05 | 找到第 34 条「面是好吃，可汤全洒了」，核对发往 Kimi 的文本后请求生成 | 对照混合情绪、三个版本、具体核查办法；没联网时直接切换本地草稿 |
| 2:05–3:30 | 手改草稿，试填虚构的连续数字；删除后审核，先取消再确认 | 有风险的稿件被阻止，取消不发送，店主码与勾选确认后才显示模拟回执 |
| 3:30–4:10 | 在「经营洞察」点一个高频主题 | 由统计跳回原文，讨论封口、加料核对等可执行的改进 |
| 4:10–5:00 | 打开「分类验收」导入带参考标签的新批次 | 按全部样本算分、筛误判并导出，初判不会被人工纠正刷高 |

## 怎样复测

以下操作只使用自编模拟数据，不要输入真实顾客资料。测试脚本使用临时数据库。普通演示无需安装开发环境。

1. `python -X utf8 qa/offline.py`：本机模拟网关响应，验证无密钥、超时、隐私初筛与重复内容处理，不调用真实模型。
2. 下载对应版本 Windows 可执行包。复测需 Python、Chrome 和 Python Playwright。运行 `python -X utf8 qa/verify.py "解压后的程序目录"`；该目录应直接含有 `启动回评台-Kimi.exe`。脚本检查 50 条开发集、另拟 30 条、店主审核、重复提交和数据持久化。结果写入本地 proof 目录。
3. 选做：配置自己的密钥后运行 `python -X utf8 qa/live.py "解压后的程序目录/启动回评台-Kimi.exe"`。该项会发起一次可能计费的云端调用，测试内置第 34 条并覆盖本地演示截图与结果。模型输出和耗时会变化。

## 构建 Windows 程序

预编译前端已在 web 目录。激活已安装 requirements.txt 的 Python 3.14 环境，再在项目根目录执行：

```powershell
python -m pip install pyinstaller==6.22.3
python -m PyInstaller --onefile --name 启动回评台-Kimi --add-data "web;web" --add-data "samples.json;." --collect-data pydantic --hidden-import uvicorn.lifespan.on --hidden-import uvicorn.protocols.http.h11_impl --hidden-import uvicorn.loops.asyncio --hidden-import uvicorn.logging app.py
Copy-Item -LiteralPath '配置 Kimi 密钥.cmd' -Destination dist
```

应用读取同级可选的 `model/models/qwen.gguf` 和 `model/runtime/llama-server.exe`（需匹配的运行时依赖）。不提供模型权重，不配置也能使用本地规则与 Kimi。
