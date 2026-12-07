<!-- arch-grower：本文件由 .arch/records.json 生成，请勿手改；用 arch verify / open / rescope / legacy 等命令维护 -->
# 已验证现实事实与硬约束 (Ground Truth)

## 作用域 · core_transform

- [GT-01] CLI_RENDER: Local full ignores the workflow return and reads the fixed analysis.json path for optional render. -> 架构约束：Optional render must keep working for old users.
  - 来源：https://github.com/CodeBoarding/CodeBoarding/blob/3d0a545c42a0293e055208c901d6181429daddd4/codeboarding_cli/main.py#L93-L112 · 日期：2026-12-06
- [GT-02] ACTION_RETURN: GitHub Action passes the workflow's returned analysis_path to its optional renderer. -> 架构约束：Preserve the Action handoff.
  - 来源：https://github.com/CodeBoarding/CodeBoarding/blob/3d0a545c42a0293e055208c901d6181429daddd4/codeboarding_cli/github_action.py#L132-L147 · 日期：2026-12-06
- [GT-03] ROLLBACK: Full and baseline workflows snapshot analysis.json and restore or remove it on an exception, then rethrow. -> 架构约束：Restore the prior JSON or remove the new JSON, and propagate the original error.
  - 来源：https://github.com/CodeBoarding/CodeBoarding/blob/3d0a545c42a0293e055208c901d6181429daddd4/codeboarding_workflows/analysis.py#L268-L289 · 日期：2026-12-06
- [GT-04] LEGACY_BASELINE: Action falls back to full on an unreadable, missing or empty baseline. -> 架构约束：Keep those fallback semantics and exercise them in tests.
  - 来源：https://github.com/CodeBoarding/CodeBoarding/blob/3d0a545c42a0293e055208c901d6181429daddd4/codeboarding_workflows/analysis.py#L225-L239 · 日期：2026-12-06
