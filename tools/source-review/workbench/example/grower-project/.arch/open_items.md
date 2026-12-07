<!-- arch-grower：本文件由 .arch/records.json 生成，请勿手改；用 arch verify / open / rescope / legacy 等命令维护 -->
# 待办项 (Open Items)

## 未关闭

- [OI-02] Which old readers outside local CLI and Action depend on the fixed path?
  - 作用域：core_transform · 调研 · 代理处理 · 登记：2026-12-06

## 已解决

- [OI-01] Keep the fixed analysis.json path or make downstream callers use the generator's returned path?
  - 作用域：core_transform · 解决：2026-12-06
  - 结论：Fixture selection only: returned-path; retain fallback for old readers.
