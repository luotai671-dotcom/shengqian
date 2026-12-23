import { escapeHtml } from './components.mjs';

const TECH_DIAGRAMS = {
  iepl: {
    id: 'tech-diagram-iepl',
    badge: '架构示意 · IEPL',
    title: 'IEPL 国际以太网专线典型传输路径示意图',
    subtitle: '概念性链路拆解（仅说明网络原理，不代表任何特定品牌的实时节点拓扑或实测表现）',
    steps: [
      { tag: '终端层', name: '用户设备', desc: '客户端按分流规则将跨境域名送入代理端口或虚拟网卡' },
      { tag: '国内段', name: '多线聚合入口', desc: '经本地宽带抵达国内接入点，汇聚多用户加密流量' },
      { tag: '跨境段', name: 'IEPL 二层透传', desc: '理论上绕开拥塞公网国际出口，通过以太网帧透传过境' },
      { tag: '落地段', name: '境外对端机房', desc: '解包后由落地 IP 发起目标站点 HTTPS/HTTP2 请求' }
    ],
    pitfallTitle: '常见宣传误区与核验提醒',
    pitfalls: [
      '标注“IEPL”不等于每一条节点均为独享专线：平价订阅常见高复用共享入口，需结合晚间 20:00–23:30 连续体验核查超售程度。',
      '二层专线主要优化跨境传输段抖动，无法消除你家中 Wi-Fi 信号衰减或目标网站自身对机房 IP 的区域风控。'
    ]
  },
  iplc: {
    id: 'tech-diagram-iplc',
    badge: '架构示意 · IPLC',
    title: 'IPLC 国际私用出租电路与零售共享现实示意',
    subtitle: '区分企业级独享点对点电路与民用订阅常见多租户共享池（概念说明，非实测数据）',
    steps: [
      { tag: '本地段', name: '家庭/办公宽带', desc: '运营商城域网接入，第一跳受省份与时段路由影响' },
      { tag: '汇聚层', name: '国内入口网关', desc: '多用户共享同一批接入带宽与调度队列，按套餐并发管控' },
      { tag: '电路段', name: 'IPLC 点对点通道', desc: '逻辑隔离的跨境私用电路概念，成本通常显著高于普通公网中转' },
      { tag: '出口层', name: '境外落地出口', desc: '承担目标站点连接与 IP 归属呈现，影响解锁与验证码频率' }
    ],
    pitfallTitle: '常见宣传误区与核验提醒',
    pitfalls: [
      '低月费零售订阅中的“IPLC专线”标签通常指共享带宽池而非物理独享电路；购买前需重点对照流量倍率与并发上限。',
      '切勿只因标注 IPLC 就跳过月付测试：高价标注仍需核实单 GB 折算成本以及电信/联通/移动三网的晚间一致性。'
    ]
  },
  vless: {
    id: 'tech-diagram-vless',
    badge: '协议示意 · VLESS',
    title: 'VLESS 无状态轻量化协议封装与解耦流程',
    subtitle: '说明为何现代客户端（mihomo / sing-box / Xray）普遍收敛至 VLESS 底座',
    steps: [
      { tag: '应用层', name: '浏览器 / 终端流量', desc: 'HTTPS、Git 或 AI 接口请求经分流规则筛选后进入代理内核' },
      { tag: '协议层', name: 'VLESS 精简头', desc: '去除冗余内置加密与时间校验负担，只携带版本、UUID 与目标地址' },
      { tag: '传输层', name: '外层 TLS / Reality', desc: '将真实加密与握手伪装职责交由外层安全传输层统一承担' },
      { tag: '服务端', name: '鉴权与转发', desc: '核对 UUID 有效性与协议头合法性，转发至对应境外目标服务' }
    ],
    pitfallTitle: '常见认知误区与排查提示',
    pitfalls: [
      'VLESS 协议本身不含重加密，实际传输安全依赖外层 TLS 或 Reality 配置；因此务必确认客户端与内核保持官方较新版本。',
      '“支持 VLESS”只能说明工具生态兼容性良好，无法直接等同于晚高峰速度更快或线路不丢包。'
    ]
  },
  reality: {
    id: 'tech-diagram-reality',
    badge: '握手示意 · Reality',
    title: 'Reality 目标站握手借用与异常回落机制',
    subtitle: '展示正常授权客户端与非授权探测请求在服务端的分流处理逻辑',
    steps: [
      { tag: '握手层', name: 'ClientHello 伪装', desc: '携带借用 SNI、浏览器指纹（fp）、公钥（pbk）与 ShortID（sid）' },
      { tag: '校验层', name: '服务端身份核验', desc: '校验客户端生成的加密凭据是否与服务端私钥及 sid 白名单匹配' },
      { tag: '正常路径', name: '代理通道建立', desc: '校验通过后无缝进入加密转发，无需服务商自备域名证书' },
      { tag: '探测路径', name: '回落目标站点', desc: '校验失败或遭遇主动探测时，透传至指定目标站返回真实 TLS 响应' }
    ],
    pitfallTitle: '部署与客户端排障五项要点',
    pitfalls: [
      '出现“能拉取订阅但无法握手”时，请依次核查：客户端内核版本、SNI、publicKey（pbk）、shortId（sid）及 fingerprint（fp）是否完整一致。',
      'Reality 解决的是免自有证书与抗主动探测问题，若本地宽带到入口机房本身高丢包，单靠切换协议参数无法改善。'
    ]
  },
  speed: {
    id: 'tech-diagram-speed',
    badge: '基准流程 · 稳态测评',
    title: '可重复的跨境网络稳态自测四步闭环',
    subtitle: '用多时段、多指标记录替代单张峰值测速截图（无预设跑分数值）',
    steps: [
      { tag: '第 1 步', name: '控制变量准备', desc: '固定有线/稳定 Wi-Fi、关闭后台更新，记录测试地宽带运营商类型' },
      { tag: '第 2 步', name: '双时段采样', desc: '分别在白天低负载与晚间 20:00–23:30 采集同地区节点基线' },
      { tag: '第 3 步', name: '四维指标记录', desc: '同步记录延迟均值、抖动幅度、丢包率及单线程持续下载稳定性' },
      { tag: '第 4 步', name: '跨场景复核', desc: '验证 AI 长会话、文档仓库拉取与流媒体起播，再决定是否续费' }
    ],
    pitfallTitle: '读懂测速图的常见陷阱',
    pitfalls: [
      '多线程峰值图只反映短时并发上限，无法代表你浏览网页、SSH 保活或单文件下载时的真实顺滑度。',
      '单次测速偶然跑高没有统计意义；同一节点连续 3–5 晚波动幅度小，往往比瞬时高带宽更有实用价值。'
    ]
  },
  troubleshoot: {
    id: 'tech-diagram-troubleshoot',
    badge: '排障树 · 四层隔离',
    title: '连接异常四层隔离排查流程图',
    subtitle: '先本地后远端、先基础后规则，避免盲目更换节点浪费时间',
    steps: [
      { tag: '第 1 层', name: '本地宽带与时间', desc: '关闭代理直连国内网站，确认光猫正常且系统时间误差在 30 秒内' },
      { tag: '第 2 层', name: '代理接管与残留', desc: '检查系统代理端口、TUN 网卡与杀软/公司 VPN 是否存在路由冲突' },
      { tag: '第 3 层', name: 'DNS 与分流规则', desc: '排查 Fake-IP/DNS 缓存污染及误将目标域名划入直连列表' },
      { tag: '第 4 层', name: '订阅与节点状态', desc: '核验套餐是否过期、流量是否耗尽、订阅 Token 是否需要重置' }
    ],
    pitfallTitle: '排查过程中的高频误操作',
    pitfalls: [
      '不要在未确认直连网络正常前反复重置订阅链接，也不要把含鉴权参数的完整订阅 URL 发到公开群聊或在线转换站。',
      '遇到浏览器报错“无法连接到代理服务器”时，优先检查 Windows/macOS 系统代理开关是否残留了已退出客户端的旧端口。'
    ]
  },
  overview: {
    id: 'tech-diagram-overview',
    badge: '知识地图 · 工程总览',
    title: '跨境网络技术栈四层关联图谱',
    subtitle: '理清传输路线、协议封装、客户端分流与质量验证之间的职责边界',
    steps: [
      { tag: '传输层', name: 'IEPL / IPLC / 中转', desc: '决定数据跨越边界的路径组织、抗拥堵能力与线路成本结构' },
      { tag: '协议层', name: 'VLESS / Reality', desc: '负责轻量封装、鉴权、加密解耦及与目标站回落协同' },
      { tag: '终端层', name: '六端客户端与规则', desc: 'Clash Meta / sing-box / Shadowrocket 管理端口、TUN 与 DNS 分流' },
      { tag: '验收层', name: '稳态指标与排障', desc: '通过延迟、丢包、抖动与晚高峰连续性判断方案是否值得续期' }
    ],
    pitfallTitle: '避免混淆不同层级的宣传承诺',
    pitfalls: [
      '单一层面的升级不能替代整体短板：专线标注需要真实带宽冗余支撑，优秀协议也需要配合干净的客户端规则与系统时间同步。',
      '在缺乏独立连续采样前，应把所有公开技术标签当作购前核对线索，坚持先月付再长期的理性策略。'
    ]
  }
};

export function renderTechDiagram(key) {
  const data = TECH_DIAGRAMS[key];
  if (!data) return '';

  const stepsHtml = data.steps
    .map(
      (st, idx) => `<div class="diagram-node">
  <div class="diagram-node-top">
    <span class="diagram-tag">${escapeHtml(st.tag)}</span>
    <span class="diagram-num">0${idx + 1}</span>
  </div>
  <div class="diagram-name">${escapeHtml(st.name)}</div>
  <p class="diagram-desc">${escapeHtml(st.desc)}</p>
</div>`
    )
    .join('<div class="diagram-arrow" aria-hidden="true">→</div>');

  const pitfallsHtml = data.pitfalls.map((p) => `<li>${escapeHtml(p)}</li>`).join('');

  return `<section class="tech-diagram-box" id="${escapeHtml(data.id)}" aria-label="${escapeHtml(data.title)}">
  <div class="tech-diagram-head">
    <span class="tech-diagram-badge">${escapeHtml(data.badge)}</span>
    <h2>${escapeHtml(data.title)}</h2>
    <p class="tech-diagram-sub">${escapeHtml(data.subtitle)}</p>
  </div>
  <div class="diagram-flow">${stepsHtml}</div>
  <div class="pitfall-box">
    <h3>${escapeHtml(data.pitfallTitle)}</h3>
    <ul>${pitfallsHtml}</ul>
  </div>
</section>`;
}

export function getTechDiagramKeyForRoute(route) {
  switch (route) {
    case '/tech/':
      return 'overview';
    case '/tech/iepl/':
      return 'iepl';
    case '/tech/iplc/':
      return 'iplc';
    case '/tech/vless/':
      return 'vless';
    case '/tech/reality/':
    case '/tech/vless-reality/':
      return 'reality';
    case '/tech/speed-stability/':
      return 'speed';
    case '/tech/troubleshooting/':
      return 'troubleshoot';
    default:
      return null;
  }
}

export function getTechDiagramKeyForPost(postId) {
  switch (postId) {
    case 'P-11':
      return 'iepl';
    case 'P-12':
    case 'P-13':
      return 'iplc';
    case 'P-14':
      return 'vless';
    case 'P-15':
    case 'P-16':
      return 'reality';
    case 'P-17':
      return 'overview';
    case 'P-18':
    case 'P-19':
    case 'P-20':
      return 'speed';
    default:
      return null;
  }
}
