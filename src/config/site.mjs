export const SITE = {
  name: '机场省钱网',
  shortName: '省钱网',
  tagline: '用理性账本拆解每一笔跨境网络预算',
  url: (process.env.SITE_URL || 'https://jichangshengqian.top').replace(/\/+$/, ''),
  description:
    '机场省钱网围绕机场推荐、2027机场推荐、机场排行榜、机场测评、便宜机场推荐、好用机场推荐、梯子推荐、2027梯子推荐、机场价格对比与机场线路推荐十大主题，提供 23 家统一档案、20 篇核心研究问题、低预算风险专题、IEPL/IPLC 与 VLESS/Reality 技术指南、AI 工具导航及六端客户端教程。',
  disclosure:
    '推广与数据披露：本站部分品牌入口包含商业合作推广链接，用户通过站内跳转完成订阅可能会为本站带来佣金支持，但不会增加您的标价成本。所有价格均为提交资料中的参考起步价（非实时报价），所有线路与协议标注尚未经独立实验室连续实测，请以各品牌官网实时页面为准。',
  footerIntro:
    '机场省钱网是一站式跨境网络选型与成本核算资料库，围绕 2027 机场推荐、梯子推荐、便宜梯子与高性价比方案对比、23 家品牌统一档案、专线协议技术、AI 工具导航与六端客户端教程持续更新，帮助用户避开营销话术、控制订阅成本。',
  email: 'contact@jichangshengqian.top',
  defaultOGImage: '/assets/logo.svg',
  googleVerification: process.env.GOOGLE_SITE_VERIFICATION || '',
  bingVerification: process.env.BING_SITE_VERIFICATION || '',
  stageNote: '全站 168 个可索引页面 · 客观披露与理性比价'
};

/**
 * 5 组 32 项全站导航（完整覆盖第二阶段要求的 29 个核心导航 + 3 个账本/站务项）
 */
export const NAV_GROUPS = [
  {
    id: 'archive',
    label: '研究与档案',
    icon: 'compass',
    items: [
      { label: '研究首页', href: '/' },
      { label: '机场推荐', href: '/recommend/' },
      { label: '2027机场排行榜', href: '/rankings/' },
      { label: '机场深度测评', href: '/reviews/' },
      { label: '最新文章', href: '/articles/' },
      { label: '23家机场品牌档案', href: '/brands/' },
      { label: '机场价格与套餐', href: '/pricing/' }
    ]
  },
  {
    id: 'specials',
    label: '专项筛选专题',
    icon: 'filter',
    items: [
      { label: '免费机场', href: '/specials/free-airport/' },
      { label: '一元机场', href: '/specials/one-yuan/' },
      { label: '一分机场', href: '/specials/one-cent/' },
      { label: '便宜机场', href: '/budget/' },
      { label: '高性价比机场', href: '/specials/best-value/' },
      { label: '好用机场推荐', href: '/specials/reliable-picks/' },
      { label: '2027梯子推荐', href: '/specials/2027-proxy-picks/' }
    ]
  },
  {
    id: 'tech',
    label: '专线与协议工程',
    icon: 'layers',
    items: [
      { label: '专线技术研究', href: '/tech/' },
      { label: 'IEPL技术', href: '/tech/iepl/' },
      { label: 'IPLC技术', href: '/tech/iplc/' },
      { label: 'VLESS协议研究', href: '/tech/vless/' },
      { label: 'Reality协议研究', href: '/tech/reality/' },
      { label: '跨境测速与稳态基准', href: '/tech/speed-stability/' }
    ]
  },
  {
    id: 'ai-clients',
    label: 'AI与客户端工具',
    icon: 'cpu',
    items: [
      { label: 'AI工具导航', href: '/ai-tools/' },
      { label: 'AI工具深度教程', href: '/ai-tutorials/' },
      { label: '客户端教程中心', href: '/clients/' },
      { label: 'Windows教程', href: '/clients/windows/' },
      { label: 'macOS教程', href: '/clients/macos/' },
      { label: 'Linux教程', href: '/clients/linux/' },
      { label: 'Android教程', href: '/clients/android/' },
      { label: 'iOS教程', href: '/clients/ios/' },
      { label: 'iPadOS教程', href: '/clients/ipados/' }
    ]
  },
  {
    id: 'about',
    label: '优惠核算与透明准则',
    icon: 'shield',
    items: [
      { label: '优惠码与成本核算', href: '/coupons/' },
      { label: '评测标准与推广披露', href: '/about/' },
      { label: '常见问题与免责说明', href: '/faq/' }
    ]
  }
];

/**
 * 页脚四栏治理与内容体系（完整覆盖九大内容体系，严禁放置 sitemap.xml 前台点击入口）
 */
export const FOOTER_SECTIONS = [
  {
    title: '机场推荐与品牌档案',
    links: [
      { label: '2027机场推荐', href: '/recommend/' },
      { label: '机场排行榜', href: '/rankings/' },
      { label: '23家机场品牌档案', href: '/brands/' },
      { label: '机场深度测评', href: '/reviews/' },
      { label: '机场价格与套餐', href: '/pricing/' },
      { label: '便宜机场推荐', href: '/budget/' },
      { label: '优惠码与成本核算', href: '/coupons/' }
    ]
  },
  {
    title: '技术研究',
    links: [
      { label: 'IEPL技术', href: '/tech/iepl/' },
      { label: 'IPLC技术', href: '/tech/iplc/' },
      { label: 'VLESS协议', href: '/tech/vless/' },
      { label: 'Reality协议', href: '/tech/reality/' },
      { label: '跨境测速', href: '/tech/speed-stability/' },
      { label: '网络稳定性研究', href: '/tech/' },
      { label: '网络故障诊断', href: '/tech/troubleshooting/' }
    ]
  },
  {
    title: 'AI与客户端教程',
    links: [
      { label: 'AI工具导航', href: '/ai-tools/' },
      { label: 'AI深度教程', href: '/ai-tutorials/' },
      { label: 'Windows教程', href: '/clients/windows/' },
      { label: 'macOS教程', href: '/clients/macos/' },
      { label: 'Linux教程', href: '/clients/linux/' },
      { label: 'Android教程', href: '/clients/android/' },
      { label: 'iOS教程', href: '/clients/ios/' },
      { label: 'iPadOS教程', href: '/clients/ipados/' }
    ]
  },
  {
    title: '关于与治理',
    links: [
      { label: '最新原创文章', href: '/articles/' },
      { label: '免费/一元/一分专题', href: '/specials/free-airport/' },
      { label: '关于本站', href: '/about/' },
      { label: '评测标准', href: '/about/#data-rules' },
      { label: '商业合作声明', href: '/about/#disclosure' },
      { label: '隐私政策', href: '/privacy/' },
      { label: '免责声明', href: '/disclaimer/' },
      { label: '联系方式', href: '/about/#contact' }
    ]
  }
];

export const AI_CATEGORIES = [
  { id: 'chatgpt', name: 'ChatGPT', desc: '综合对话、多模态分析与联网检索场景下的网络连通性与账号区域风控核验。' },
  { id: 'claude', name: 'Claude', desc: '长文本研读、代码协同与 Projects 知识库工作流中的稳定出口配置要点。' },
  { id: 'gemini', name: 'Gemini', desc: '长上下文文档处理与 Google AI Studio 原型调试的地区校验与分流设置。' },
  { id: 'perplexity', name: 'Perplexity', desc: '带信源角标的学术与行业调研工具使用指南与跨语种检索技巧。' },
  { id: 'cursor', name: 'Cursor', desc: 'AI 原生代码编辑器的索引、补全与 HTTP/2 长连接稳定性排查。' },
  { id: 'github-copilot', name: 'GitHub Copilot', desc: 'IDE 插件多模型补全、企业代理环境变量与远程开发协同要点。' },
  { id: 'codex', name: 'Codex', desc: '命令行代码智能体与终端代理环境变量（HTTP_PROXY / NO_PROXY）配置说明。' },
  { id: 'ai-coding-tools', name: 'AI编程工具', desc: '横向对比原生编辑器、IDE 插件与 CLI Agent 的预算与订阅组合策略。' },
  { id: 'ai-image-tools', name: 'AI图像工具', desc: '文生图与图像编辑工具的 CDN 加载排查及低倍率流量控制思路。' },
  { id: 'ai-video-tools', name: 'AI视频工具', desc: '大文件上传下载、单线程上行吞吐与流量账单估算方法。' },
  { id: 'ai-voice-tools', name: 'AI语音工具', desc: '实时语音通话与多语种配音工具对 UDP/WebRTC 延迟和抖动的要求。' }
];
