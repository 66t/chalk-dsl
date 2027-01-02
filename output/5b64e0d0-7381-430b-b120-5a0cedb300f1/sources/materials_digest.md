# 资料关键信息（M1–M7 立项闸门审批材料）

来源：`output/CHALK-执行计划与验收标准.md` §T4.0「闸门材料清单（必交 7 项）」；权威依据为 `docs/adr/0029-product-delivery-decisions.md`、`docs/0.2/11-DECISIONS.md` DEC-18/DEC-28、`docs/spec/CHALK-SPEC-v0.4.md`（RULE-04/10、CON-03、QRY-05、S-07-01/02）、`AGENTS.md` §3。

- **M1 立项 ADR（必交）**：`docs/adr/0034-*.md`，格式同 ADR-0029（状态 Proposed、相关、性质、问题、选项、决定、理由、代价与风险、验证方式）；须明确选 DEC-18 的 B（分组派生关系）还是维持 A，并界定 T4.1 / T4.2 各自边界；项目方书面 Accepted 才算通过。
- **M2 语法与位置边界草案（必交）**：等值键分组 `COUNT(*)`、规则内 `ARGMAX` 的允许/拒绝形态；与 1 参聚合、2 参 `MAX/MIN` 标量分派（S-07-01/02）如何不冲突；不新增保留字与错误码。依据：CHALK-SPEC-v0.4.md S-07-01/02、RULE-10、CON-03、QRY-05。
- **M3 分组派生关系与不动点/分层语义草案（必交）**：分组键推导、派生关系在 SCC 拓扑序中的求值、非单调/递归聚合判 `E_SEM_UNSTRATIFIED`、收敛与终止条件；回答 F1 为什么失败。依据：RULE-04、RULE-09、DEC-18 F1。
- **M4 证明树与诊断草案（必交）**：`prove` 分组派生节点形态、`explain`/不可达解释是否受影响、沿用既有错误码与 `line/col`。依据：RULE-04 分层、`E_SEM_AGG_POSITION`。
- **M5 提交前检查时序与可见性草案（必交）**：聚合约束在「草稿 → 键唯一 → 约束 → 幂等 → revision」中的确切位置；actor/系统模式下聚合按全量求值、不受 `viewer` 裁剪。依据：CON-03、D-DEL-2、S-09-04.2。
- **M6 红线与版本门控对照表（必交）**：0 新错误码（104）/保留字（3）/Host 方法（21）/信封 13 字段；新 edition 号与 0.1–0.4 拒绝行为；卷 B 与逐字内嵌链不动。依据：AGENTS.md §3、DEC-28。
- **M7 项目方书面决策记录（必交）**：ADR 状态行 Accepted / Rejected / Deferred + `docs/VERSIONING.md` 口径同步；核心假设是否成立、是否准许进入 T4.1/T4.2；否决则明确维持 DEC-18/DEC-28 并直达 T5。依据：DEC-18「须单独立项按核心假设评估」。

闸门判定：闸门只审设计与立项依据，不交付实现代码；M1–M7 齐备且 M7 为 Accepted 才进入 T4.1 → T4.2；Rejected / Deferred 则维持 DEC-18/DEC-28 与 F3 两段式，直接跳至 T5。
