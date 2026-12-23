const REDIRECTS = {
  "shandianshu": "https://chenpin.shandianshuaff.com/#/?code=m28TvPVX",
  "dalaoyun": "https://chenpin01.dalaoyunaff.com/#/?code=GQ6CL6Km",
  "shenxingjiasu": "https://chenpingan01.shenxingaff.com/#/?code=RZ48f9wP",
  "huanqiuti": "https://chenpingan01.huanqiutiaff.com/#/?code=FGCcYdFo",
  "liulianyun": "https://chenpingan.liulianyunaff.com/#/?code=7pdjs9zt",
  "yunjiexian": "https://chenpinga.yunjiexianaff.com/#/?code=rTCMGvQT",
  "jilianyun": "https://haozevpn.jlyvipaff.com/#/?code=6h2TMD5b",
  "guangnianti": "https://gnt001.gntvipaff.cc/#/?code=rN3ybxa7",
  "ermaoyun": "https://server.ermaotztz3.homes/#/?code=Vf45aB7S",
  "guangsuyun": "https://hu8jnfv.gsyvipaff.com/#/?code=vELLETdq",
  "muguangjiasu": "https://njn.twilightaff.com/#/?code=AwUDlUfF",
  "xingdaomeng": "https://rweqr.xdmttt4.click/#/?code=lSVhHFnY",
  "feiv": "https://xz.flyvaff.com/#/?code=MfoDYZhb",
  "bianyuanjiedian": "https://wep.edgenovaaff.com/#/?code=papME7sh",
  "lingdongyun": "https://xv.lingdongaff.com/#/?code=o90hdEVFl",
  "shunyun": "https://ddd.jichang.best/#/register?code=weN73kGq",
  "sujie": "https://pygllc.speedworldaff.cc/#/?code=ll8LjYBJ",
  "langwang": "https://sa.wavenetaff.com/#/?code=SYKgKyc7",
  "tiziyun": "https://hz.ladderaff.com/#/?code=F0toRraB",
  "kunpengjiasu": "https://kunpengjiasu.com/#/register?code=oBWoiCcv",
  "shanyue": "https://koolykh88.flashleapaff.com/#/?code=vIqdvntr",
  "yinxingren": "https://lw.invisibleaff.com/#/?code=8msgQBgl",
  "yuntu": "https://super.ytjcok.org/#/register?code=BKvuyYJI"
};

export function onRequest(context) {
  const id = context.params && context.params.id ? String(context.params.id).trim() : '';
  const target = REDIRECTS[id];
  if (!target) {
    return new Response('Not Found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        'X-Robots-Tag': 'noindex, nofollow'
      }
    });
  }
  return new Response(null, {
    status: 302,
    headers: {
      Location: target,
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex, nofollow'
    }
  });
}
