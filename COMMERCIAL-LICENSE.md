# 星云白泽 商业许可 / COMMERCIAL LICENSE

> **本文件是「企业轨」授权模板**，与仓库根 `LICENSE`（AGPL-3.0「公众轨」）并行。
>
> 星云白泽采用 **AGPL-3.0 + 商业授权 双许可（Dual Licensing）** 模式：
> - **公众轨**：公众与个人自托管按 `LICENSE`（AGPL-3.0-only）免费使用，衍生/网络托管须开源回馈。
> - **企业轨**（本文件）：需要把星云白泽用于**闭源产品 / 托管服务 / 不希望触发 AGPL 网络条款**的企业，向著作权人取得**单独的付费商业授权**，免除 AGPL 传染义务。
>
> 著作权人（时空象容）对自研代码同时拥有两条轨的授权权利，二者相互独立。
> 这是 Qt / MySQL / MongoDB 等 AGPL 项目通行的盈利模式。
> 🔧 **CLA 前置清单「可执行版」已落地**：门禁脚本 `Nebula-agent/tools/cla_gate.py`（CI 工作流 `.github/workflows/cla-gate.yml`，本地/CI/测试三处同源）。当前全部提交作者均为著作权人本人或其授权的本地代提交（**零外部贡献者**），门禁自举全绿；未来合并未签 CLA 的外部作者即判红。
> 
> 🔧 **Executable version of the CLA pre-check is in place**: gate script `Nebula-agent/tools/cla_gate.py` (CI workflow `.github/workflows/cla-gate.yml`; local/CI/tests share one source of truth). All current commit authors are the copyright holder or his authorized local co-commits (**zero external contributors**), so the gate self-boots ALL GREEN; an un-signed external author turning up later turns it RED.

---

## 谁需要商业授权？

满足任一即建议取得商业授权，否则你须遵守 AGPL-3.0（含 §13 网络服务开源义务）：

- 想把星云白泽**嵌入闭源 / 专有产品**对外发布，且不愿开源自家代码；
- 想把（含修改的）星云白泽作为 **SaaS / 云托管服务**对公众提供，且不愿向你的终端用户提供对应源码；
- 想要**书面版权与专利保证、SLA 支持、免责与责任上限**等企业合规条款；
- 商标 / 品牌 / OEM 白标等超出 AGPL 范围的合作。

> 纯自托管、个人使用、或愿意遵守 AGPL 开源义务者，**无需**商业授权，用 `LICENSE` 即可。

---

## 商业授权书（模板 / Commercial License Agreement — TEMPLATE）

> 以下为可填空模板，正式签署前请由专业法律人士审阅定稿。本模板不构成法律意见。

**商业许可协议 / Commercial License Agreement**

甲方（许可方 / Licensor）：时空象容（Shikong Xiangrong），星云白泽（Nebula Baize）原创应用层著作权人。
乙方（被许可方 / Licensee）：`＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿`（企业全称与注册信息）
协议日期 / Effective Date：`＿＿＿＿＿＿`
版本 / 标的代码：星云白泽 `v＿＿＿＿＿`（commit / tag `＿＿＿＿＿`）

**1. 授权范围 / Grant.** 在乙方履行本协议（含付款）的前提下，甲方授予乙方一项**非独占、不可转让、不可再许可**的许可，允许乙方：
   (a) 在其内部业务及向乙方客户提供的产品/服务中**运行、集成、修改**标的代码；
   (b) 以**对象码 / 源码形式再分发**包含标的代码的产品，**免除 AGPL-3.0 的 copyleft 与 §13 网络服务开源义务**；
   (c) 在标的设计用途范围内使用，不受公开版许可证限制。

**2. 免除 AGPL 义务 / AGPL Waiver.** 在本协议范围内，乙方无需就标的代码（及其修改版）向任何第三方提供对应源码，亦不受 AGPL §13 约束。此免除仅覆盖甲方拥有权利的部分；**第三方依赖仍受各自许可证约束**（见 `THIRD-PARTY-NOTICES`），乙方须遵守之。

**3. 范围界定 / Scope.** 本协议**不转让版权**，标的代码版权归甲方。乙方不得声称对标的代码拥有所有权。

**4. 上游引擎 / Upstream Engine.** 标的代码不含 Strata 推理引擎；乙方自行部署 Strata（MIT）并遵守其 MIT 条款。甲方不授予 Strata 商标使用权；乙方须以「powered by / based on Strata」署名，不得呈现为官方 Strata。

**5. 费用 / Fees.** 授权费 `＿＿＿＿＿＿`，计费模式（一次性 / 按年 / 按席位 / 按营收分成）：`＿＿＿＿＿＿`。逾期付款构成实质违约。

**6. 来源与版权保证 / Origin & IP Warranty.** 甲方保证其为标的代码的著作权人或已获合法授权（含外部贡献者 CLA）；乙方获授权部分不含第三方专有代码侵权。

**7. 商标 / Trademarks.** 甲方授予乙方在授权范围内使用「星云白泽 / Nebula Baize」名称的方式：`＿＿＿＿＿＿`。本协议不授予任何商标所有权。

**8. 保证与责任 / Warranty & Liability.** 标的代码「按现状」提供，甲方作（a）权利来源（b）不侵犯第三方知识产权的有限保证；其余无明示保证。双方责任上限：`＿＿＿＿＿＿`；甲方不担保不间断运行。

**9. 期限与终止 / Term & Termination.** 期限：`＿＿＿＿＿＿`。乙方实质违约且未在 `＿＿` 日内治愈，甲方可终止；终止后乙方应停止使用并删除标的代码副本。

**10. 适用法律 / Governing Law.** 本协议适用 `＿＿＿＿＿＿`（建议中国大陆法律 / 其它）。争议解决：`＿＿＿＿＿＿`（协商/仲裁/法院地）。

签署 / Signatures：

甲方（许可方）：`＿＿＿＿＿＿＿＿`  日期：`＿＿＿＿＿＿`
乙方（被许可方）：`＿＿＿＿＿＿＿＿` 日期：`＿＿＿＿＿＿`

---

## 甲方内部前置清单（发商业授权前自查）

- [ ] **确认代码全部自研**，或外部贡献者已签 **CLA / 版权转让**——否则不能单方商用授权他人贡献部分。
- [ ] 核对 `THIRD-PARTY-NOTICES`：依赖全宽松（Pillow HPND / pip MIT / psutil BSD-3 / PySocks BSD-3），允许闭源再分发，须在分发包中保留其声明。
- [ ] **不得越权授权 Strata**：Strata 是 MIT，谁都可免费商用；只授权你自己写的部分，商业包里保留其 MIT 声明即可。
- [ ] 商标：只授权你自己拥有的商标；「Strata」未随 MIT 授予你，不得作为商用品牌卖给企业。
- [ ] 建议用 GitHub Sponsors / 合同 + 发票落地收费，与公开捐赠入口并存、互不干扰。
