# 机场省钱网 · 标题与视觉差异化清单（第一阶段）

> 依据《博客搭建永久规范》第一至三项编制，对照历史已建档博客基线进行全面区隔。

## 一、历史基线排查对象

- 机场 Lens / 机场 Pilot
- 机场 Scope（`Forest Editorial`：暖米灰 `#F1EFE7`、森林墨绿 `#202B27`、苔藓绿 `#477A68`、香槟铜 `#B77A4D`）
- 机场 Atlas（`Graphite & Amber`：石墨黑 `#1C1D22`、琥珀金 `#C98A1C`、暖沙色 `#F5F1EA`）
- 全球机场研究所（`Deep-Sea Petrol & Glacier`：深海墨绿 `#0D3538`、冰川银 `#EEF2F5`、琥珀橙 `#D97724`）
- 机场情报观察站（`Warm Sandstone & Signal Orange`：暖砂岩 `#F4F1EB`、深石墨 `#1F2124`、信号橙 `#E04F22`）
- 机场精选评测网（`Forest Jade & Warm Gold + Inner Mulberry`：深森林绿 `#16332E`、暖金 `#F2C166`、深梅紫 `#2A1926`）

## 二、全新视觉识别体系（Cobalt Ledger & Mint Paper · 钴蓝账本）

| 视觉维度 | 历史博客常见方案 | 机场省钱网全新方案 | 差异说明 |
| --- | --- | --- | --- |
| 全局底色 | 暖米灰 / 暖沙 / 冰川银 / 米白 | `#F3F6FA`（冷调清白） | 偏科技财务账本观感 |
| 左侧导航栏 | 森林墨绿 / 石墨黑 / 深梅紫 | `#0F213E`（深海钴蓝） | 选中态 `#1C3B6E` + `#38BDF8` 指示条 |
| 主品牌强调色 | 苔藓绿 / 琥珀金 / 信号橙 / 暖金 | `#1D4ED8`（理性钴蓝） | 突出数据、比价与工具属性 |
| 辅强调色 | 香槟铜 / 紫灰 / 琥珀橙 | `#0F766E`（薄荷青） | 用于省钱标签与状态徽章 |
| 页脚背景 | 深森林绿 / 石墨黑 | `#0B182E`（午夜靛蓝） | 与左侧深海钴蓝统一成系统 |
| 品牌标识 | 棱镜 / 罗盘 / 研究所印章 | 账本盾形 + 上行路由折线 SVG | 原创 `assets/logo.svg` 与 `favicon.svg` |

## 三、导航结构差异对照（5 组 25 项全新设计）

| 序号 | 机场省钱网一级分组 | 本站二级导航（25 项） | 历史近似栏目（已彻底重组/改写） |
| --- | --- | --- | --- |
| 1 | 省钱选型大厅 | 省钱网首页、2027 省钱推荐榜、23 家品牌比价库、平价与低预算专场、优惠码与成本核算 | 核心观测 / 图鉴主览 / 研究所首页 / 情报总览与名录 / 精选评鉴总览 |
| 2 | 深度评测与避坑 | 深度评测档案、核心省钱问答 20 篇、购前成本避坑指南、月付季付年付账本 | 品牌与市场研究 / 价格、套餐与选型 |
| 3 | 线路与协议知识库 | 技术知识总览、IEPL 以太网专线专栏、IPLC 独享电路专栏、VLESS 与 Reality 专栏、测速与稳态基准专栏、网络基础与故障排障 | 专线与网络技术 / 线路与协议 / 线路技术实验室 / 专线架构与协议实验室 |
| 4 | AI 工具与六端教程 | AI 工具效率导航、客户端教程总览、Windows 上手教程、macOS 上手教程、Linux 部署教程、iOS 配置教程、Android 配置教程、iPadOS 配置教程 | 全平台软件教程 / 六端使用手册 / 客户端与数字工具 / 六端客户端配置实操 |
| 5 | 透明准则与站务 | 评测方法与推广披露、常见问题与免责说明 | 研究资料 / 排障、研究与站务 / 评测动态与透明准则 |

## 四、命名与展示客观化检查

- 所有页面禁止使用：`固定第1名`、`固定第2名`、`固定席位`、`年度主推席位`、`永久主推` 等人为排位宣传标签。
- 所有品牌卡片与详情页严格保持统一视觉规范，按钮使用自然文案（`了解品牌详情`、`查看套餐`、`前往品牌官网`）。
- 全部价格标注为“参考起步价，非实时报价”；线路与协议标注为“基于建档资料，非独立实验室实测”。
- 独立保留商业合作与推广披露模块，前后端严格隔离原始推广地址（AFF 仅存于构建期数据源与服务端路由，不进入 `dist/`）。

## 五、后续阶段内容区隔计划

- 第一阶段已完成全站框架、51 个静态 HTML 页面（25 个导航页 + 23 个品牌档案页 + 隐私政策 + 免责声明 + 404）及 23 家统一核心数据源。
- 第二阶段起将围绕「省钱账本、真实单价核算、避坑实操、跨网体验」全新角度原创撰写：
  - 20 篇核心省钱研究问答独立长文（严格避开历史 `Q-01~Q-20`、`D-01~D-20`、`JX-01~JX-20` 标题与 URL）
  - 32 篇四大技术知识库独立长文（避开历史 `IEPL-01~08`、`IPLC-01~08`、`VLESS-01~08`、`SPEED-01~08`）
  - 22+ 篇 11 类 AI 工具独立深度文章（避开历史 `AI-01~AI-22`）
# 第二阶段差异化补充记录（导航与 20 篇核心问题）

## 一、导航结构扩展（5 组 32 项）

- **研究与档案（7 项）**：研究首页（`/`）、机场推荐（`/recommend/`）、2027机场排行榜（`/rankings/`）、机场深度测评（`/reviews/`）、最新文章（`/articles/`）、23家机场品牌档案（`/brands/`）、机场价格与套餐（`/pricing/`）
- **专项筛选专题（7 项）**：免费机场（`/specials/free-airport/`）、一元机场（`/specials/one-yuan/`）、一分机场（`/specials/one-cent/`）、便宜机场（`/budget/`）、高性价比机场（`/specials/best-value/`）、好用机场推荐（`/specials/reliable-picks/`）、2027梯子推荐（`/specials/2027-proxy-picks/`）
- **专线与协议工程（6 项）**：专线技术研究（`/tech/`）、IEPL技术（`/tech/iepl/`）、IPLC技术（`/tech/iplc/`）、VLESS协议研究（`/tech/vless/`）、Reality协议研究（`/tech/reality/`）、跨境测速与稳态基准（`/tech/speed-stability/`）
- **AI与客户端工具（9 项）**：AI工具导航（`/ai-tools/`）、AI工具深度教程（`/ai-tutorials/`）、客户端教程中心（`/clients/`）、Windows教程（`/clients/windows/`）、macOS教程（`/clients/macos/`）、Linux教程（`/clients/linux/`）、Android教程（`/clients/android/`）、iOS教程（`/clients/ios/`）、iPadOS教程（`/clients/ipados/`）
- **优惠核算与透明准则（3 项）**：优惠码与成本核算（`/coupons/`）、评测标准与推广披露（`/about/`）、常见问题与免责说明（`/faq/`）

保留第一阶段路由（`/guides/`、`/buying-guide/`、`/billing-cycles/`、`/tech/vless-reality/`、`/tech/troubleshooting/`、`/privacy/`、`/disclaimer/`）继续可访问并返回 HTTP 200。

## 二、20 篇核心问题差异化核对（避开历史 `Q-01~20`、`D-01~20`、`JX-01~20`）

1. `sq-01-monthly-cost-per-gb-audit` — 8元月付机场真的更省钱吗？按倍率与有效配额折算真实单GB成本
2. `sq-02-2027-budget-selection-blueprint` — 2027机场推荐如何按预算分层？从8元入门到30元档的理性筛选路线
3. `sq-03-coupon-first-order-vs-renewal` — 机场优惠码省了多少钱？首单立减、循环折扣与满减门槛核算细则
4. `sq-04-billing-cycle-sunk-cost-control` — 月付试错还是季付年付？跨境订阅周期的现金流与沉没风险账本
5. `sq-05-twenty-three-brands-price-bands` — 23家建档机场参考价横评：8元、15元、20元与24-30元档配置边界
6. `sq-06-free-proxy-hidden-time-risk` — 免费机场为什么总限速断流？公共节点运营逻辑与隐私成本拆解
7. `sq-07-one-yuan-one-cent-renewal-gap` — 一元机场与一分体验怎么避坑？低价拉新后的续费价差与条款核验
8. `sq-08-iepl-worth-paying-extra-check` — IEPL标注线路值不值得加预算？二层传输优势与超售辨别实务
9. `sq-09-iplc-premium-necessity-boundary` — IPLC独享电路适合普通个人吗？共享复用现实与高预算临界点分析
10. `sq-10-vless-client-migration-cost` — VLESS协议普及后如何省心配置？无状态架构与跨端内核兼容清单
11. `sq-11-reality-sni-handshake-troubleshooting` — Reality握手失败怎么排查？免证书回落机制与参数校验操作指南
12. `sq-12-single-thread-vs-peak-speed-trap` — 测速图跑满百兆看视频仍转圈？单线程持续吞吐与首字节耗时实测法
13. `sq-13-evening-peak-bottleneck-isolation` — 晚高峰20点到23点卡顿怎么办？区分本地宽带拥堵与跨境节点的四步法
14. `sq-14-hidden-terms-before-checkout` — 购买机场前容易漏看的7条细则：重置日、并发设备与退款红线
15. `sq-15-windows-proxy-tun-conflict-fix` — Windows代理怎么配不冲突？系统代理残留清理与TUN接管切换实务
16. `sq-16-macos-sleep-reconnect-terminal` — macOS合盖唤醒后代理断流怎么修？网络扩展放行与终端按需代理
17. `sq-17-linux-split-proxy-traffic-saving` — Linux桌面与命令行怎么省流量？按域分流与本地端口隔离部署指南
18. `sq-18-ios-ipados-battery-rule-trim` — iOS与iPadOS用代理耗电快怎么办？规则集瘦身与防内存超限设置
19. `sq-19-android-per-app-bypass-guide` — Android手机怎样避免网银报错与跑流量？分应用绕过与保活实操
20. `sq-20-ai-tools-region-risk-and-billing` — 用ChatGPT、Claude与Cursor总遇风控？出口区域一致性与流量节省策略

60 个小节标题（20 × 3）均结合各自搜索意图独立命名，杜绝通用模板重复；所有 FAQ 与正文中均不编造未经独立实测的速度、丢包或节点数量。

## 三、第五阶段 SEO、GEO 与全站技术优化记录

- **图片 CLS 防偏移**：全站 146 个 HTML 页面中所有 `<img>` 显式补齐 `width`、`height` 与 `decoding="async"`（页脚 Logo 加 `loading="lazy"`）。
- **404 与验证元标签**：`404.html`（`noindex`）不再输出异常 `/404.html/` canonical；全站补充 `theme-color`、`twitter:card`、`skip-link` 及 `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION` 环境变量接口。
- **结构化数据**：23 个品牌详情页新增客观合规的 `Service` JSON-LD（不含虚构评分/评论）；全站所有 JSON-LD 经 `JSON.parse()` 实测验证。
- **页脚四栏治理重组**：按「机场推荐与品牌档案 / 技术研究 / AI与客户端教程 / 关于与治理」重组，完整保留全部真实站内入口并隐藏 `sitemap.xml` 前台点击入口。
- **抓取与缓存策略**：`robots.txt` 增补 `Disallow: /server/`；`_headers` 为 `/assets/*` 与 `/favicon.svg` 配置 7 天缓存头，`/go/*` 维持 `no-store`、`no-referrer` 与 `noindex, nofollow`。
