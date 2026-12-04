# 进阶参考

[快速上手](../README.zh-CN.md) · [English](advanced.md)

## 直接调用派工工具

在开启 Agent Teams 的主会话中调用 `spawn_teammate`。选择专家角色，填写交付物、可读写路径、验收负责人和停止条件。可选填 `allowed_tools` 来收窄可用工具。要把 `bash` 限定在指定检查上（验收员常见），列出它可以运行的完整命令。验收后由主代理负责整合改动。火力全开模式下，主代理改为把提交和推送命令派给验收员执行。

名称须唯一，并以所选角色开头，例如 `researcher-read-docs`。使用小写英文字母和数字，各段用单个连字符连接，最长 32 个字符。如果创建时提示名称有误，检查角色前缀、格式，以及团队里是否已用了同一个名字。

需要共享主会话的对话记录时，使用 `context: fork`。省略可选模型字段时，优先使用角色设置，没有角色设置则沿用主代理的模型。空白模型字段按省略处理。直接指定模型时，同时传入 `provider` 和 `model`。如需传入 `reasoning_effort`，请使用该组合支持的推理强度。

工具和路径限制只约束已注册的工具调用。指派验收命令前，检查命令及其子进程能读取或修改哪些文件，以及是否会访问网络。专家和组长按自己会话的沙箱模式运行，`sandbox_permissions` 可以等于或窄于当前模式，更宽的模式会被插件拒绝。专家可以使用除固定黑名单以外的所有工具，黑名单为：`subagent`、`subagent_fork`、`spawn_teammate`、`spawn_specialist_coordinator`、`workflow`、`team_task_create`、`team_task_update`、`ask_user_question`、`plugin_manager`、`schedule_create`、`schedule_edit`、`create_goal`、`update_goal` 和 `create_worktree`。`allowed_tools` 为可选项：省略或为空时，黑名单之外的工具都可用；填写非空列表时，只允许列表中的工具。`commands` 非空时，`bash` 只能运行这些完整命令；为空时，`bash` 不限定具体命令。读写路径范围始终约束文件、搜索和 shell 类工具（`read`、`write`、`edit`、`read_image`、`glob`、`grep` 和 `bash`），其他工具不受路径限制。`bash` 只能前台运行的规则和沙箱升级检查同样始终生效。所有专家和组长始终可以通过只读的 `skill` 工具加载技能，即使指派的 `allowed_tools` 没有列出它。

专家或组长连续 3 次工具调用被拒绝时，插件会中断它这一轮的运行，并把最后被拒绝的工具和原因发给它的直接上级。中间只要有一次调用被放行，计数就清零。先排除阻碍或调整指派，再发消息让它继续。

## 会话历史工具

`session_search`、`session_event_search`、`session_event_read`、`session_trace` 和 `session_event_trace` 只读访问 DSH 会话历史。专家（除非指派的 `allowed_tools` 把它们排除在外）可以直接调用，无需派工；火力全开模式下的主代理和组长也一样。

## 任务卡与验收回执

通过插件启动的每个专家和组长，都在原生任务板上有一张自己负责的卡：

- **填了任务 ID**：先建原生任务卡，再把任务 ID 填入 `spawn_teammate` 的 `assignment.task_id`。任务的依赖须已完成。专家启动后，插件把这张卡指派给它。
- **没填任务 ID**：插件用派工的描述和交付物新建一张卡，指派给新成员。

完成后，专家调用 `report_specialist_result`，填写 `status`、`summary`，以及适用的 `checks` 和 `limits`。`expected_failure`、`passed` 和 `failed` 由验收员使用，须列出实际执行的检查。其他状态为 `delivered`、`not_run` 和 `blocked`。回执注明成员自己的卡，通过原生消息发给直接上级。

卡由谁完成，取决于是谁建的。插件建的卡，成员报告 `delivered`、`passed` 或 `expected_failure` 时由插件自动完成；报告 `failed`、`not_run` 或 `blocked` 时保持进行中。主代理建的卡，由主代理审阅回执后完成。

用 `subagent` 启动的普通队友不经过插件，不会自动获得卡片，由主代理为它们建卡并指派。

## 提问与消息

专家只能给直接上级发消息，组长还能给自己的直属成员发消息。成员有疑问先问上级，上级能答就答，答不了再往上转，只有主代理才会问用户。

## 多级派工

多级派工的前提：

- **深度。** DSH 默认的子代理深度（`maxDepth`）是 1，只允许直接子代理。要形成「主代理 → 组长 → 专家」，需要在子代理插件（`@deepseek-ai/dsh-subagent`）上把 `maxDepth` 设为 2 或更大。
- **名额。** 整棵代理树共享的活动名额（`maxActiveSubagents`，默认 8）至少为 2，插件会留出一个名额给专家。
- **你的请求。** 火力全开模式之外，需要你在该任务里要求多级派工。火力全开模式下，主代理默认采用多级派工，并自行把两项上限调到深度 3、子代理 100，无需你设置。

深度可在子代理插件的设置里改，也可以写进当前配置的 `cordis.patch.yml`（见[手动修改配置文件](#手动修改配置文件)）。补丁会替换该条目的整个 `config`，没写的键沿用默认值：

```yaml
- id: subagent
  config:
    maxDepth: 2
```

层数跟随 DSH 的子代理深度：深度为 2 时是「主代理 → 组长 → 专家」，深度每多 1，组长就可以再开一层下级组长。若深度只有 1，主代理应说明限制，征得用户同意后再改用单层直派。

1. **主代理**为每个组建一张原生任务卡。依赖完成后，用 `spawn_specialist_coordinator` 启动组长。插件把组卡指派给组长，组长自行开始工作。
2. **组长**按获准的读写路径和验收命令拆解工作，用 `spawn_teammate` 启动专家。`max_specialists` 是该组整棵子树累计可启动的人数。专家只向本组组长回执。
   深度允许时，组长可以用 `spawn_specialist_coordinator` 分出下级组。下级组长沿用同一张组卡，读写路径和验收命令不能超出上级组长的范围，回执交给上级组长。开一个下级组长占 1 加它自己的 `max_specialists`，不能超过上级剩下的额度。如果下级组长开出来后已没有深度派专家，组长就不能再分组。
3. **组长**汇总实际检查、覆盖范围和阻塞项，发一份组回执。**主代理**审阅后完成组卡。

**名额紧张时**，插件在能读取上限的情况下，会限制新组长和下级组长的启动，给专家留一个名额。只有两个名额时，等当前组卡完成、组长退出，再启动下一组。其他队友也占用共享名额，DSH 会在每次启动时检查剩余容量。

**启动报错时**，先查看原生团队列表。已有组长就沿用它，必要时重新打开会话恢复组卡绑定。团队列表中没有该组长时，排除报错原因后可用同一张组卡重试。

## 手动修改配置文件

在当前配置的 `cordis.patch.yml` 中添加或更新 `dsh-team` 条目。把示例中的 ID 换成 DSH 允许使用的提供方和模型。

```yaml
- id: dsh-team
  config:
    coordinatorMode: 'off'  # off | full-power（旧值 strict 按 full-power 处理）
    models:
      researcher: { provider: YOUR_PROVIDER, model: YOUR_MODEL }
```

角色键可用 `designer`、`researcher`、`engineer`、`architect` 或 `verifier`。每个角色还可设置 `reasoningEffort`。通过设置页保存可能会移除所编辑 YAML 块中的注释。

## 恢复程序化工具调用

火力全开模式开启时，主代理使用原生工具调用。本插件只在该模式开启期间切换为原生工具调用，关闭该模式时不会恢复程序化工具调用（PTC）。

## 验证源码

在源码目录先运行 `npm install`，再运行 `npm test`。
