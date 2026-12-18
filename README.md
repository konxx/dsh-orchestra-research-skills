# Orchestra AI Research Skills · DeepSeek Harness 插件

把 [Orchestra Research 的 AI-Research-SKILLs](https://github.com/Orchestra-Research/AI-Research-SKILLs)（98 个 AI 科研/工程技能，MIT）打包成一个 **DeepSeek Harness（DSH）插件 bundle**。

它不是把 98 个 skill 塞进 DSH 的技能目录——那样每条描述每个会话都会注入。这个插件只原生注册 **1 个入口 skill** `autoresearch`，其余 97 个 skill 通过 **1 个按需检索/加载工具** `orchestra_skill` 访问。

## 为什么做成插件

| 做法 | 每个会话常驻的上下文 | 管理方式 |
|---|---|---|
| 98 个 skill 全装进 `~/.dsh/skills` | 98 条描述，约 27.5k 字符 | 98 个目录逐个管理 |
| **本插件** | **1 条 412 字符的 `autoresearch` 描述 + 1 个工具定义** | **Plugins 页一行，可整体开关** |

98 个技能的正文都在插件包内，**离线可用**；只有调用 `orchestra_skill` 的 `load` 时才会读取对应技能和它的 `references/`、`templates/`。`search` 只回名称、类别和截短描述（默认 8 条，最多 20），`list` 回 23 个类别与全部精确技能名。

## 它注册了什么

| 注册项 | 作用 |
|---|---|
| 原生 skill `autoresearch` | 全生命周期研究编排入口（双循环：内层实验迭代 + 外层综合）。正文仅在 `skill` 调用时加载 |
| 工具 `orchestra_skill` | `{"action":"list"}` 列 23 个类别和 98 个技能；`{"action":"search","query":"vLLM serving","limit":5}` 按任务搜索（可带 `category` 过滤）；`{"action":"load","name":"serving-llms-vllm"}` 取完整 SKILL.md 正文与资源目录 |
| 其余 97 个 skill | 不在 DSH 技能目录里，只存在于 `assets/library/`，用 `orchestra_skill` 按需 `load` |

## 安装（DeepSeek Harness 插件）

**环境要求**：DeepSeek Harness `0.3.0-rc.4`（已验证；`package.json` 声明 `engines.dsh: ^0.3.0-rc.4`）。插件本身零第三方依赖、无构建步骤、无安装脚本。

### 方式一：直接从 GitHub 仓库安装（推荐）

在 DSH 里对 agent 说“安装这个插件：https://github.com/konxx/dsh-orchestra-research-skills”，或让它调用插件管理工具：

```json
plugin_manager({
  "action": "install_bundle",
  "target": "https://github.com/konxx/dsh-orchestra-research-skills"
})
```

DSH 的插件管理器会执行包安装并把本 bundle 选入当前 profile。`target` 接受 git URL。安装完成以返回的 `application` 为准：`applied` 即已生效（本机实测）；如返回 `restart-required`，按提示重启 DSH。生效后 Plugins 页会出现一行 **Orchestra AI research skills**，可一键开关或移除。

### 方式二：克隆到本地，再用目录安装

```bash
git clone https://github.com/konxx/dsh-orchestra-research-skills.git
```

然后二选一：

- **图形界面**：DSH → **Plugins** → **Add plugin**（添加插件）→ 选择刚克隆的目录。
- **agent 工具**：把目录的绝对路径作为 `target`：

  ```json
  plugin_manager({
    "action": "install_bundle",
    "target": "C:\\path\\to\\dsh-orchestra-research-skills"
  })
  ```

本地目录是链接安装。适合要自己改代码的场景：改文件后重新启用/重新组合即可热加载；`git pull` 即可更新。注意**移动或删除该目录会让插件失效**。

### 方式三：用 `dsh plugin` 命令行

`dsh plugin` 把参数转给 pnpm，并自动选入声明的 bundle。例如：

```bash
dsh plugin --profile desktop add https://github.com/konxx/dsh-orchestra-research-skills
```

把 `desktop` 换成你的 profile 名。命令行安装是否立即生效取决于该 profile 是否启用 HMR；按退出提示处理（可能需要重启）。

### 卸载 / 停用

- **Plugins 页**：关掉 **Orchestra AI research skills** 这一行即停用；移除用对应操作。
- **agent 工具**：`plugin_manager({ "action": "remove_bundle", "target": "@local/orchestra-research-skills" })`。

### 其他 agent（上游原生安装）

本仓库是 DSH 插件；Claude Code、Codex、Cursor、Gemini CLI 等不用本仓库的插件格式。请按上游安装：

```bash
npx @orchestra-research/ai-research-skills
```

或在 Claude Code 里 `/plugin marketplace add orchestra-research/AI-research-SKILLs`，再按类别安装。注意上游原版 `autoresearch` 依赖 Claude Code 的 `/loop` / OpenClaw 的 cron；本仓库的 DSH 适配版才使用 Goal + Schedule。

## 使用

装好后，直接让 agent 做研究、训练、推理、评估等 AI/ML 任务；它会在需要时调用 `orchestra_skill`：

```json
{ "action": "list" }
{ "action": "search", "query": "fine-tune LoRA", "category": "03-fine-tuning", "limit": 5 }
{ "action": "load", "name": "ml-paper-writing" }
```

启动自主研究时，让 agent **调用原生 skill `autoresearch`**。它会：

1. 用 `create_goal` 建立带轮次上限和停止条件的持久目标（自动续跑），用 `schedule_create` 给当前会话建 20 分钟一次的 RRULE 提醒（`this_session`）；
2. 通过 `orchestra_skill` 查找并加载领域技能，用工作区的 `research-state.yaml`、`findings.md`、`research-log.md` 跨 tick 记忆；
3. 在完成、截止或预算耗尽时 `schedule_cancel` + `update_goal`，并加载 `ml-paper-writing`、`academic-plotting` 产出报告与论文。

`orchestra_skill load` 的返回里带 **Resource directory**，即该技能目录的绝对路径。技能正文引用的 `references/…`、`templates/…`、`scripts/…` 都相对于它；用 DSH 的 `read` 等工具按需读取文件。

## 为 DeepSeek Harness 做的适配

只有编排器 `autoresearch` 被改过，其余 97 个 skill 与上游逐字节一致。

- **连续性**：上游的 “Agent Continuity (MANDATORY — Set Up First)” 写死了 Claude Code `/loop 20m` 与 OpenClaw `cron.add`。插件内的副本改为 DSH 工具：`create_goal`（持久 Goal，带 `max_goal_rounds` 与停止条件）+ `schedule_create`（向 `this_session` 发 20 分钟 `RRULE` tick）；结论时 `schedule_cancel` / `update_goal`。重写了 `references/agent-continuity.md`。
- **路由**：`05-data-processing/` 这类目录路径改成 `orchestra_skill` 的类别 id + action，因为技能库打包在插件里而不是解压到工作区。
- **论文写作**：旧的 `20-ml-paper-writing` 调用改为 `orchestra_skill` 加载 `ml-paper-writing`。
- **进度交付**：报告写到 `to_human/`，可用 `present` 工具交付。
- **自主性的边界**：把上游 “Never stop” 收敛为“在用户授权的截止时间/预算/轮次内不停，到条件就干净收尾”，避免无限循环。

## 限制

- 实验需要你自己的算力（GPU 或云端账号/凭据）。技能库只教框架与流程，不包含运行时；98 个技能里的多模态、量化、RL、分布式训练等示例还可能需要相应 Python 包、CUDA、模型权重或 API key。
- 20 分钟 Schedule 是宿主级持久任务：**DSH 进程在运行且机器未休眠**时才会触发；停机后只补最近一次错过的触发。
- 其余 97 个技能是上游原文，个别地方可能仍假设其他宿主的工具（如 Exa MCP、某些 shell 工具、特定 pip 包），按当前环境实际能力取舍。
- 这个插件让工作流可用，但不保证产出论文级质量——取决于模型、算力与实验本身。
- DSH 版本范围按实测的 `0.3.0-rc.4` 声明；高版本 DSH 若改了插件 API，可能需要升级再验证。

## 仓库结构

```
dsh-orchestra-research-skills/
├── package.json          DSH bundle 清单（dsh.bundle.patch、engines.dsh、exports）
├── cordis.patch.yml      插入 orchestra-research-skills 插件行
├── index.js              Host 插件：单 skill provider + orchestra_skill 工具
├── locale/{en,zh}.json   Plugins 页标题/描述
├── icon.svg              插件图标（原创）
├── assets/
│   ├── index.json        生成的清单：23 类 / 98 技能的名称、描述、路径
│   └── library/          上游 98 个技能（保留 category/skill 原始布局）
├── build/                适配脚本、插入段落、冒烟测试（不随 npm files 发布）
├── README.md
└── LICENSE               上游 MIT 许可
```

开发与自测：

```bash
node build/smoke.mjs      # 用 DSH 自带 Node 22+ 运行；全部通过
node build/apply-adaptation.mjs   # 重新拷贝上游 autoresearch 后重新应用 DSH 适配
```

更新上游技能：重新 vendor 各 category 目录到 `assets/library/`、重新生成 `assets/index.json`，再运行适配脚本并执行冒烟测试。

## 来源与许可

- 技能内容：[Orchestra-Research/AI-Research-SKILLs](https://github.com/Orchestra-Research/AI-Research-SKILLs)，固定在上游提交 `773a52944ba4747a18bd4ae9ade53fff041adcbc`（对应 npm `@orchestra-research/ai-research-skills` v1.7.2），MIT 许可。`LICENSE` 保留了上游版权声明。
- 插件封装、`orchestra_skill` 工具、DSH 适配后的 `autoresearch` 文本与图标为本仓库新增；同样按 MIT 提供，原文技能引用的第三方框架（vLLM、TRL、DeepSpeed 等）遵循各自许可。
