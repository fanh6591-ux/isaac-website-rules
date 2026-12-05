import asyncio, json, sys, time, statistics
from playwright.async_api import async_playwright
URL=sys.argv[1]; CPU=float(sys.argv[2]); GPU=sys.argv[3]=='gpu'; NET=sys.argv[4]=='slow'
async def run(p):
    args=['--no-proxy-server']+(['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist'] if GPU else ['--disable-gpu'])
    b=await p.chromium.launch(channel='chrome',headless=True,args=args)
    ctx=await b.new_context(viewport={'width':1440,'height':900},device_scale_factor=2)
    pg=await ctx.new_page(); cdp=await ctx.new_cdp_session(pg)
    await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled',{'cacheDisabled':True})
    if NET: await cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':40,'downloadThroughput':1.5*1048576,'uploadThroughput':1048576})
    if CPU>1: await cdp.send('Emulation.setCPUThrottlingRate',{'rate':CPU})
    by={};urls={}
    cdp.on('Network.loadingFinished',lambda e:by.__setitem__(e['requestId'],e['encodedDataLength']))
    cdp.on('Network.requestWillBeSent',lambda e:urls.__setitem__(e['requestId'],e['request']['url']))
    await pg.add_init_script("""window.__lt=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>__lt.push([Math.round(e.startTime),Math.round(e.duration)]))).observe({type:'longtask',buffered:true});
    window.__fr=[];window.__rec=0;(function f(t){if(window.__rec)__fr.push(t);requestAnimationFrame(f)})(0);""")
    t0=time.time()
    await pg.goto(URL,wait_until='load',timeout=120000)
    t_load=time.time()-t0
    mb=lambda:sum(by.values())/1048576
    first=mb()
    # 首屏可见：首屏文字/图像出现的时间（FCP/LCP）
    await pg.wait_for_timeout(3000)
    paint=await pg.evaluate("()=>Object.fromEntries(performance.getEntriesByType('paint').map(p=>[p.name,Math.round(p.startTime)]))")
    lcp=await pg.evaluate("()=>new Promise(r=>{new PerformanceObserver(l=>{const e=l.getEntries();r(Math.round(e[e.length-1].startTime))}).observe({type:'largest-contentful-paint',buffered:true});setTimeout(()=>r(-1),500)})")
    first_settled=mb()
    # 空闲重绘
    await cdp.send('Page.startScreencast',{'format':'jpeg','quality':20,'everyNthFrame':1})
    n=[0]
    cdp.on('Page.screencastFrame',lambda e:(n.__setitem__(0,n[0]+1),asyncio.ensure_future(cdp.send('Page.screencastFrameAck',{'sessionId':e['sessionId']}))))
    await pg.wait_for_timeout(1000); n[0]=0
    await pg.wait_for_timeout(5000); idle=n[0]/5
    await cdp.send('Page.stopScreencast')
    # 滚动
    H=await pg.evaluate('document.documentElement.scrollHeight')
    await pg.evaluate('window.__rec=1;window.__fr.length=0;window.__lt.length=0')
    await pg.mouse.move(700,450)
    y=0
    while y<H-900:
        await pg.mouse.wheel(0,120); y+=120; await pg.wait_for_timeout(33)
    await pg.wait_for_timeout(500)
    r=await pg.evaluate("""()=>{window.__rec=0;const fr=__fr;const d=fr.slice(1).map((t,i)=>t-fr[i]);const s=[...d].sort((a,b)=>a-b);
      return {fps:Math.round(1000/(d.reduce((a,b)=>a+b,0)/d.length)),worst:Math.round(Math.max(...d)),p95:Math.round(s[Math.floor(s.length*.95)]),long200:__lt.filter(x=>x[1]>200).length,longAll:__lt.length,longMax:Math.max(0,...__lt.map(x=>x[1]))}}""")
    await pg.wait_for_timeout(6000)
    total=mb()
    game=sum(v for k,v in by.items() if '/play/' in urls.get(k,'') or '/race-assets/' in urls.get(k,''))/1048576
    await b.close()
    return dict(load_s=round(t_load,2),firstMB=round(first,2),firstSettledMB=round(first_settled,2),fcp=paint.get('first-contentful-paint'),lcp=lcp,idle_redraw_per_s=idle,totalMB=round(total,2),gameMB=round(game,2),**r)
async def main():
    async with async_playwright() as p:
        rs=[await run(p) for _ in range(3)]
    med={k:round(statistics.median([r[k] for r in rs if r[k] is not None]),2) for k in rs[0]}
    print(json.dumps({'url':URL,'cpu':CPU,'gpu':GPU,'slow':NET,'median':med,'runs':rs},ensure_ascii=False))
asyncio.run(main())
