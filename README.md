# jq Workbench for Dopame OS

在 Dopame OS 中粘贴或打开 JSON，使用 jq 表达式实时筛选和转换数据。表达式可以保存在本应用中供下次使用。

## 原项目

- [jqlang/jq](https://github.com/jqlang/jq)，[jq 1.8.2](https://github.com/jqlang/jq/releases/tag/jq-1.8.2)，MIT。
- 仓库中的 `LICENSE` 和随包的 `vendor/jq/COPYING` 均保留上游署名及第三方依赖声明。

## 迁移与运行

- 随包带 jq 1.8.2 的官方 Linux x86-64 静态可执行文件和 Windows x64 调试文件。应用在 Windows 选择 Windows 版，其余比赛目标环境使用 Linux x86-64 版。
- 页面通过同源 `POST /api/filter` 把输入交给 Bun 后端。后端直接启动随包的 jq，用标准输入传入 JSON，从标准输出和错误输出读取结果。表达式按参数传入，无须 Shell。
- 文件选择使用 Dopame 系统文件对话框。表达式保存在应用私有目录的 `saved-filters.json`，通过 Dopame 文件 API 按版本写入。随包只有 jq，现场无需安装其他服务。
- 输入上限 2 MiB，表达式上限 8 KiB，单次运行上限 5 秒，子进程输出上限 4 MiB。

使用 [acdev 1.2.3](https://docs.dopame.ai/zh/start/install/) 和 Bun 1.4.5。

```sh
bun install --frozen-lockfile
acdev check --platform linux
acdev build
acdev dev
```

运行 `acdev test` 可在开发运行时里回放核心流程。Linux CI 在打包后针对包内后端运行冒烟测试。

## 核心功能怎么验

1. 在「输入 JSON」中粘贴 `{"items":[2,7]}`。也可以将该内容保存为 `sample.json`，用「打开 JSON 文件」选取。
2. 将过滤表达式改为 `.items | add`。不需要点击按钮，结果会显示 `9`。改为 `.items | length` 后应更新为 `2`。
3. 输入不完整的 `.items |`。输出区会显示 jq 的语法错误。改回有效表达式后恢复正常。
4. 将表达式改为 `.items | add`，点「保存表达式」，关掉应用窗口后重新打开。下拉列表中仍有这条表达式，选择后会把它填回编辑框。

## 新功能

- **固定输出用于对照。** 用 `.items | add` 得到 `9` 后点「固定结果」，再用 `.items | length` 得到 `2`。固定区域仍展示 `9` 及其表达式。点击「清除固定结果」可收起。

## 总管

- 操作界面时可通过具名按钮、带标签的输入、下拉列表和状态提示完成核心流程。
- `load_json` 将输入文本填入编辑区并按当前表达式运行，`run_filter` 运行指定表达式并返回输出或诊断，`save_filter` 把表达式加入可复用的本地列表。

## AI 工具

使用 OpenAI Codex 实现界面、适配 jq 子进程、配置打包并编写验证脚本。
