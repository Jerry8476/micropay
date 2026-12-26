"use strict";
const $=s=>document.querySelector(s),dialog=$('#reader'),audio=$('audio');
const hosts=['Bob','Carol','David','Emma','Frank'],people=['Alice','Lin','Sam'];
const titles=['链上世界','看得见的经济学','金融实验室','商业观察局','未来进行时'];
const colors=['#dc6946','#9baf92','#efbf68','#91aaba','#c69994'];
const tags=['区块链与数字货币','生活中的经济学','金融与投资','商业案例','科技与创新'];
const intro=['从第一笔付款到最后一次结算，跟着小艾走一遍。前三集可免费试听。','一杯免费咖啡，一张半价电影票。日常选择里藏着哪些成本？','从一百元存款开始，聊聊利息、物价和购买力。','从街角的小店出发，看一门生意如何运转。','从耳机到卫星，看看今天的技术怎样改变明天。'];
const labels={direct:'逐笔支付',open:'开通通道',sign:'链下签名',add:'追加资金',close:'商家结算',refund:'到期退款'};
const methods={direct:'pay',open:'openChannel',sign:'verifyPayment · EIP-712',add:'topUpChannel',close:'closeChannel',refund:'refund'};
let u=0,m=0,n=3,gwei=5,data,mode='',busy=false,loaded=0,timer,track,filter='owned',stats=[],selected=0;
const STATIC_MODE=location.protocol==='file:' || location.hostname.endsWith('github.io');
const staticOwned=new Set(JSON.parse(localStorage.getItem('mp-static-owned')||'[]'));
const staticKey=(a,b)=>a+'-'+b;
function staticState(){const rows=[];for(let a=0;a<people.length;a++)for(let b=0;b<hosts.length;b++){const own=[...staticOwned].filter(x=>x.startsWith(staticKey(a,b)+'-')).map(x=>Number(x.split('-')[2]));rows.push({u:a,m:b,owned:own,archive:[],active:null,events:[],paid:0n,returned:0n,signed:0n})}const current=rows.find(r=>r.u===u&&r.m===m);return {version:'static-demo',deploy:'github-pages-demo',list:window.MP_CATALOG.map(p=>({...p,audio:[1,2,3,21,41].includes(p.id)})),rows,current:{...current,channel:null,history:[],now:0,rec:{action:'direct',direct:0,channel:0,feasible:false},locked:0n, signed:0n,available:0n,paid:0n,returned:0n,contract:'在线演示',direct:'在线演示'}}}
function saveStatic(){localStorage.setItem('mp-static-owned',JSON.stringify([...staticOwned]))}
const fmt=v=>(Number(v||0)/1e18).toFixed(10).replace(/0+$/,'').replace(/\.$/,'');
const milli=v=>(Number(v)/1e15).toFixed(5);
const short=v=>v?.slice(0,8)+'…'+v?.slice(-5);
const btn=(key,title,style='text-button')=>`<button class="${style}" data-do="${key}">${title}</button>`;
const link=(key,title)=>btn(key,title,'button secondary');
const main=(key,title)=>btn(key,title,'button');
const row=(a,b)=>`<div class="line"><span>${a}</span><strong>${b}</strong></div>`;
const pair=(a=u,b=m)=>data.rows.find(r=>r.u===a&&r.m===b);
const owned=p=>pair(u,p.m).owned.includes(p.id);
const events=r=>[...r.archive.flatMap(a=>a.history),...r.events];
const getKey=(k,i)=>'mp2:'+u+':'+k+':'+i;
const has=(k,i)=>localStorage.getItem(getKey(k,i));
const toggle=(k,i)=>has(k,i)?localStorage.removeItem(getKey(k,i)):localStorage.setItem(getKey(k,i),'1');
const route=()=>['mine','channel','seller','ledger'].includes(location.hash.slice(1))?location.hash.slice(1):'shop';
const timeLeft=()=>Number(data.current.channel?.expiresAt)-Number(data.current.now)-Math.floor((Date.now()-loaded)/1000);
const active=()=>data.current.channel?.status===1;
function toast(t){clearTimeout(timer);$('#status').textContent=t;timer=setTimeout(()=>$('#status').textContent='',4000)}
function modal(title,body){
 dialog.innerHTML=`<div class="dialog-top"><b class="eyebrow">MICROPAY / ${hosts[m]}</b>${btn('dismiss','关闭 ×')}</div><h2>${title}</h2>${body}`;
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0
}
async function sync(op,id,units){
 if(STATIC_MODE){ if(op==='direct'||op==='sign'){staticOwned.add(staticKey(u,m)+'-'+id);saveStatic()} data=staticState();loaded=Date.now();render();return true }
 if(busy)return false;
 busy=true;document.body.classList.add('busy');
 try{
 const r=await fetch('/market',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({u,m,n,gwei,op,id,units,version:data?.version})});
 const d=await r.json();if(!r.ok)throw Error(d.error);
 data=d;loaded=Date.now();render();return true
 }catch(e){dialog.close();toast(e.message);return false}
 finally{busy=false;document.body.classList.remove('busy')}
}
function switches(){return hosts.map((v,i)=>btn('show:'+i,`${v} · ${titles[i]}`,i===m?'picked':'tab')).join('')}
function episode(p){
 let yes=owned(p),idx=(p.id-1)%20+1;
 return `<article class="episode"><div class="cover cover-${1+(idx-1)%3}" style="background-color:${p.m?colors[p.m]:''}">${hosts[p.m]} / ${String(idx).padStart(2,'0')}</div>
 <div><h3>${btn('read:'+p.id,p.title,'plain')} ${btn('fav:'+p.id,has('fav',p.id)?'♥':'♡')}</h3><p>${p.description}</p></div>
 <div class="episode-actions">${p.audio?btn('play:'+p.id,yes?'▶ 播放':'▶ 试听'):''}${yes?link('read:'+p.id,'已解锁'):main('buy:'+p.id,'解锁')}</div></article>`
}
function list(){
 const q=$('#search').value.trim().toLowerCase();
 const ps=data.list.filter(p=>q?[hosts[p.m],titles[p.m],tags[p.m],p.title].join(' ').toLowerCase().includes(q):p.m===m);
 $('#list-title').textContent=(q?'搜索结果':'节目列表')+' · '+ps.length+' 集';
 $('#episode-list').innerHTML=ps.map(episode).join('')||'没有找到节目'
}
function advice(){
 const a=data.current.rec,d=Number(a.direct),c=Number(a.channel);
 return `<p class="hint">推荐${labels[a.action]} · ${!a.feasible?'通道临近到期或预算不足':a.action==='sign'?'可直接使用现有额度':a.action==='direct'?'少量购买更省手续费':a.action==='add'?'保留已有通道':'多集分摊开通和结算费'}</p>
 ${row('逐笔估算',milli(d)+' mETH')}${row('通道估算',a.feasible?milli(c)+' mETH':'暂不可用')}
 <small>${a.feasible?'较低方案省 '+milli(Math.abs(d-c))+' mETH · '+(100*Math.abs(d-c)/Math.max(d,c)).toFixed(1)+'%<br>':''}双方新增费用，含年化 3% 锁资估算，按需存入。1 mETH = 0.001 ETH，本金另计。</small>`
}
function checkout(){
 let a=data.current,r=a.rec,choice=mode||(r.action==='direct'?'direct':'channel');
 return `<div class="checkout-title"><h2>支付方式</h2><span>${people[u]} → ${hosts[m]}</span></div>
 <div class="line">每集 0.001 测试 ETH ${btn('auto',mode?'恢复推荐':'自动推荐 ✓')}</div>
 <div class="mode-switch">${['direct','channel'].map((v,i)=>`<button data-do="mode:${v}" aria-pressed="${v===choice}">${i?'支付通道':'逐笔支付'}</button>`).join('')}</div>
 <div class="line"><label>预计购买 <input type="number" id="count" min="1" max="20" value="${n}"> 集</label><label>Gas <input id="gas" type="number" min="1" max="500" value="${gwei}"> Gwei</label></div>${advice()}
 ${active()?row('通道可用',fmt(a.available)+' ETH')+link('tochannel','查看通道'):link('open','预存并开通通道')}`
}
function log(r){
 return events(r).slice().reverse().map(e=>{
 const p=e.product||e.order,t=e.voucher||e.event;
 return `<details><summary>${labels[e.stage]} ${p?' · '+data.list[p-1].title:''} <small>${methods[e.stage]} · ${e.txHash?Number(e.gasUsed).toLocaleString()+' Gas':'累计 '+fmt(t.cumulativeWei)+' ETH'}</small></summary>
 ${e.txHash?row('实际手续费',fmt(e.feeWei)+' ETH'):''}<pre>${JSON.stringify(e,null,2)}</pre></details>`
 }).join('')||'<p>暂无交易，去节目页解锁一集吧。</p>'
}
function balance(){
 const s=data.current,c=s.channel;
 return `<div class="paper"><h2>${people[u]} → ${hosts[m]}</h2>
 ${c?row('通道 '+short(c.channelId),active()?'<span id="clock"></span>':c.status===2?'已结算':'已退款')+
 row('累计存入',fmt(c.depositWei))+row('合约锁定',fmt(s.locked))+row('累计授权',fmt(s.signed))+row('剩余额度',fmt(s.available))+
 row('商家结算到账 / 听众退款',fmt(s.paid)+' / '+fmt(s.returned)):'<p>还没有开通过通道。</p>'}
 ${row('本轮链上交易 / 链下签名',s.history.filter(e=>e.txHash).length+' 笔 / '+s.count+' 次')}
 <div class="bar">${active()?(timeLeft()<=0?main('refund','到期退款'):timeLeft()>60?main('add','追加资金'):'进入结算保护期')+'<a href="#seller">去商家中心 →</a>':main('open','开通通道')} ${btn('flow','查看资金流 ↗')}</div>
 </div>`
}
function merchant(){
 const rs=data.rows.filter(r=>r.m===m);
 let paid=0n,fee=0n,due=0n,lost=0n;
 const block=rs.map(r=>{
 const es=events(r);
 for(const e of es){
 if(e.stage==='direct')paid+=BigInt(e.event.amountWei);
 if(e.stage==='close'){paid+=BigInt(e.event.paidWei);fee+=BigInt(e.feeWei)}
 }
 const left=Number(r.active?.expiresAt)-Number(data.current.now);
 const pending=r.active?.status===1&&left>0;
 if(pending)due+=BigInt(r.signed);else if(r.active?.status!==2)lost+=BigInt(r.signed);
 for(const a of r.archive)if(a.channel?.status===3)lost+=BigInt(a.signed);
 return `<div class="paper"><h2>${people[r.u]} · ${r.owned.length} 集</h2>
 ${pending?row('最新凭证',fmt(r.signed)+' ETH · '+(left<300?'即将到期':Math.ceil(left/60)+' 分钟后到期')):''}
 ${pending&&Number(r.signed)?main('settle:'+r.u,'核验凭证并结算'):''}${log(r)}</div>`
 }).join('');
 return `<div class="paper"><h2>${hosts[m]} 的收款簿</h2>${row('销售额',fmt(paid+due+lost))}${row('已收货款',fmt(paid))}${row('待结算',fmt(due))}${row('已交付未收回（过期）',fmt(lost))}${row('结算手续费',fmt(fee))}${row('净到账',fmt(paid-fee))}</div>${block}`
}
function chart(){
 const s=stats.filter(a=>[1,3,4,5,10].includes(+a[1]));
 return `<h2>历史实验 · 平均 Gas</h2><p>单通道，每组 10 轮。棕红为逐笔，青绿为通道。</p>${s.map(a=>`<div class="meter"><span>${a[2]==='direct'?a[1]+' 集':''}</span><i style="width:${+a[4]/6000}%;background:${a[2]==='direct'?'#b95239':'#558273'}"></i>${Math.round(+a[4]).toLocaleString()}</div>`).join('')}<a href="/paired.csv" download>实验数据 CSV ↓</a>`
}
function ledger(){
 const fees=k=>events(pair()).filter(e=>e.txHash&&(e.stage==='direct')===k).reduce((a,e)=>a+BigInt(e.feeWei),0n);
 return `<div class="split"><div><div class="paper"><h2>${people[u]} → ${hosts[m]} · 交易记录</h2>
 ${row('通道合约',short(data.current.contract))}${row('逐笔合约',short(data.direct))}${row('逐笔手续费合计',fmt(fees(true))+' ETH')}${row('通道手续费合计',fmt(fees(false))+' ETH')}
 ${btn('csv','导出此次记录 CSV ↓')} ${btn('flow','资金流回放 ↗')}${log(pair())}</div></div>
 <div><div class="paper">${chart()}</div><div class="paper"><h2>异常验证</h2><p>独立测试链，可模拟提前退款、篡改金额、签名错误、重复结算与到期退款。不会影响商店订单。</p><a class="button secondary" href="/lab/" target="_blank">打开隔离实验室 ↗</a></div></div></div>`
}
function mine(){
 const ps=data.list.filter(p=>filter==='owned'?owned(p):filter==='fav'?has('fav',p.id):has('sub',p.m));
 return `<div class="bar">${['已购节目','收藏','订阅'].map((t,i)=>{let f=['owned','fav','sub'][i];return btn('filter:'+f,t,filter===f?'picked':'tab')}).join('')}</div>${ps.map(episode).join('')||'<p>这里还没有节目。<a href="#shop">去发现播客 →</a></p>'}`
}
function render(){
 if(!data)return;
 sessionStorage.setItem('mp-role',JSON.stringify([u,m]));const page=route();$('#shop').hidden=page!=='shop';$('#page').hidden=page==='shop';
 document.querySelectorAll('nav a').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+page?'page':'false'));
 if(page==='shop'){
 $('#shop-title').innerHTML=hosts[m]+' 的<br>'+['区块链播客','经济学播客','金融实验室','商业观察局','未来进行时'][m];
 $('.intro p:nth-of-type(2)').textContent=intro[m];
 $('.sleeve').style.backgroundColor=colors[m];$('.sleeve-top span:last-child').textContent='VOL. 0'+(m+1);
 $('.sleeve-bottom span').innerHTML=['BLOCKCHAIN<br>& DIGITAL MONEY','EVERYDAY<br>ECONOMICS','FINANCE<br>LAB','BUSINESS<br>NOTES','FUTURE<br>TENSE'][m];
 $('#shows').innerHTML=switches()+link('sub',has('sub',m)?'已订阅 ✓':'＋ 订阅');
 list();$('#checkout').innerHTML=checkout()
 }else{
 $('#page').innerHTML=`<div class="page-title"><div><h1>${({mine:'我的播客',seller:'商家中心',channel:'我的支付通道',ledger:'合约实验室'})[page]}</h1><p>${page==='seller'?'商家视角 · 全部听众':people[u]} · 本地测试 ETH</p></div></div>`+(page==='mine'?mine():`<div class="bar">${switches()}</div>`+(page==='channel'?`<div class="split">${balance()}<div class="paper"><h2>凭证与回执</h2>${log(pair())}</div></div>`:page==='seller'?merchant():ledger()))
 }
 tick()
}
function tick(){
 const clock=$('#clock');if(!clock)return;
 let t=timeLeft();clock.textContent=t>0?'剩余 '+Math.floor(t/60)+' 分 '+t%60+' 秒':'已到期 · 刷新账单退款'
}
setInterval(tick,1000);
function flow(){
 const s=data.current,es=s.history;
 if(!es.length)return toast('完成一笔操作后即可回放');
 dialog.style.width='min(720px,94vw)';dialog.addEventListener('close',()=>dialog.style.width='', {once:true});modal('资金与凭证流转',`<div id="film"><div class="bar">${btn('replay','从头播放')} ${btn('pause','暂停')} ${btn('full','全屏')}</div><div id="scene"></div></div>`);
 let i=0,paused=false;
 const box=$('#scene');
 function next(){
 if(!box.isConnected||!dialog.open)return;
 if(!paused&&i<es.length){
 const e=es[i++],t=e.stage,sign=t==='sign',out=['close','refund'].includes(t);
 const path=(a,b,label)=>`<div class="path"><b>${a}</b><div>${label}<i></i></div><b>${b}</b></div>`;
 box.innerHTML=`<h3>${i} / ${es.length}　${labels[t]}</h3>`+(out?
 (t==='close'?path('合约',hosts[m],fmt(e.event.paidWei)+' ETH'):'')+path('合约',people[u],fmt(e.event.refundWei)+' ETH'):
 path(people[u],sign||t==='direct'?hosts[m]:'合约',sign?'凭证 · 累计 '+fmt(e.voucher.cumulativeWei):fmt(t==='direct'?1e15:t==='add'?e.addedWei:e.event.depositWei)+' ETH'))+
 `<p>${sign?'链下授权，合约锁定的本金不变。':methods[t]+' · '+short(e.txHash)}</p>`
 }}
 next();let last=performance.now();const id=setInterval(()=>{const now=performance.now();if(!box.isConnected||!dialog.open)clearInterval(id);else if(!paused){elapsed+=now-last;if(elapsed>=2800){elapsed=0;next()}}last=now},100);let elapsed=0;
 $('[data-do=replay]').onclick=()=>{i=0;elapsed=0;paused=false;box.classList.remove('paused');$('[data-do=pause]').textContent='暂停';next()};
 $('[data-do=pause]').onclick=e=>{paused=!paused;box.classList.toggle('paused',paused);e.target.textContent=paused?'继续':'暂停'};
 $('[data-do=full]').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('#film').requestFullscreen()
}
function confirmPay(action,id=0){
 const a=data.current,deposit=['open','add'].includes(action),p=data.list[id-1];
 const amount=action==='open'?Math.max(10,n):Math.max(1,n-Math.round(Number(a.available)/1e15));
 modal(p?.title||labels[action],`<p>${people[u]} → ${hosts[m]} · ${labels[action]}${deposit&&id?'，确认后签名购买 1 集':''}</p>
 ${p?row('单集价格','0.001 测试 ETH')+row('类型',p.audio?'音频和文字稿':'实验商品 · 不含音频或正文'):''}
 ${active()?row('累计存入 / 已授权 / 可用', [a.channel.depositWei,a.signed,a.available].map(fmt).join(' / ')):''}
 ${deposit?`<p>${action==='open'?'开通后 1 小时到期':'追加不改变通道编号和到期时间'}</p>
 <div class="bar">${[1,5,10].map(k=>link('preset:'+k,k+' 集')).join('')}<label>自定义 <input id="units" type="number" min="1" max="500" value="${amount}"> 集</label></div><p id="deposit"></p>`:''}
 ${p?`<small>推荐${labels[a.rec.action]} · 预计购买 ${n} 集</small><div class="bar">${link('choose:direct','逐笔支付')}${link('choose:channel','支付通道')}</div>`:''}
 ${action==='sign'?'<p>仅签署累计凭证，商家结算前不会收到货款。</p>':action==='close'?row('商家将收取',fmt(a.signed))+row('听众将收回',fmt(a.available))+'<p>商家另付结算手续费。</p>':action==='refund'?'<p>已到期，锁定本金将全部退还听众。</p>':''}
 ${main('pay:'+action+':'+id,'确认'+labels[action]+(deposit&&id?'并购买':''))}`);
 if(deposit){
 const input=$('#units');
 input.oninput=()=>$('#deposit').textContent='存入 '+fmt(+input.value*1e15)+' ETH · 估算'+(action==='open'?'开通及结算':'追加')+'手续费 '+milli((action==='open'?226600:39000)*gwei*1e9)+' mETH';
 input.oninput()
 }
}
function choose(id,how){
 const op=how==='direct'?'direct':!active()?'open':+data.current.available>=1e15?'sign':'add';
 if(op!=='direct'&&active()&&timeLeft()<=60){dialog.close();return toast('通道临近到期，请改用逐笔支付或先结算')}
 confirmPay(op,id)
}
async function read(p){
 const r=(!STATIC_MODE&&owned(p))?await fetch('/listen/'+u+'/'+p.id+'/body'):null;
 const body=STATIC_MODE?(p.body||[p.description]):r?.ok?(await r.json()).body:[p.description];
 modal(p.title,`<div id="reader-body">${body.map(t=>'<p>'+t+'</p>').join('')}</div><div class="bar">${p.audio?link('play:'+p.id,r?'▶ 继续收听':'▶ 免费试听'):''}${r?link('ledger','查看合约记录'):main('buy:'+p.id,'解锁 · 0.001 ETH')}</div>`)
}
function stop(){audio.pause();audio.removeAttribute('src');audio.load();track=null;$('#player').hidden=true}
function play(p){
 dialog.close();stop();
 const full=owned(p),key=getKey('time'+data.deploy,p.id);
 track=full?key:null;
 $('#player').hidden=false;$('#player strong').textContent=p.title+(full?'':' · 试听');
 audio.src=STATIC_MODE?'audio/'+p.id+(full?'':'-sample')+'.wav':'/listen/'+u+'/'+p.id+'/'+(full?'full':'sample');
 const at=Number(localStorage.getItem(key)||0);
 audio.onloadedmetadata=()=>{if(full&&at<audio.duration-.5)audio.currentTime=at};
 audio.play().catch(()=>toast('请点击播放或刷新页面'))
}
audio.ontimeupdate=()=>{if(track&&audio.currentTime)localStorage.setItem(track,String(audio.currentTime))};
audio.onended=()=>{if(track)localStorage.removeItem(track)};
$('#stop').onclick=stop;
function download(){
 const lines=events(pair()).map(e=>[data.deploy,people[u],hosts[m],e.stage,e.order||e.product,e.orderId||e.voucher?.orderId,e.txHash,e.gasUsed,e.feeWei,e.voucher?.cumulativeWei,e.event?.paidWei,e.event?.refundWei].join(','));
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeffdeployment,user,merchant,stage,product,order,hash,gas,feeWei,cumulativeWei,paidWei,refundWei\n'+lines.join('\n')],{type:'text/csv'}));
 a.download=people[u]+'-'+hosts[m]+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-do]');if(!b||busy||!data)return;
 const [act,v,arg]=b.dataset.do.split(':'),id=Number(v);
 if(act==='dismiss')return dialog.close();
 if(act==='show'){m=id;mode='';$('#search').value='';await sync();return}
 if(act==='mode'||act==='auto'){mode=v||'';return render()}
 if(act==='filter'){filter=v;return render()}
 if(act==='fav'||act==='sub'){toggle(act,act==='sub'?m:id);return render()}
 if(act==='csv')return download();
 if(act==='flow')return flow();
 if(act==='tochannel'||act==='ledger'){dialog.close();location.hash=act==='ledger'?'ledger':'channel';return}
 if(act==='preset'){$('#units').value=v;return $('#units').oninput()}
 if(act==='choose')return choose(selected,v);
 if(act==='settle'){u=id;$('#user').selectedIndex=u;stop();if(await sync())confirmPay('close');return}
 if(['open','add','refund'].includes(act))return confirmPay(act);
 if(['read','play','buy'].includes(act)){
 const p=data.list[id-1];selected=id;
 if(p.m!==m){m=p.m;mode='';if(!await sync())return}
 if(act==='play')return play(p);
 if(act==='read'||owned(p))return read(p);
 choose(id,mode||(data.current.rec.action==='direct'?'direct':'channel'));return
 }
 if(act==='pay'){
 const input=$('#units');if(input&&(!input.value||!input.reportValidity()))return;
 const product=+arg;dialog.close();
 const upfront=v==='add'||v==='open';
 if(!await sync(v,upfront?undefined:product||undefined,input?Number(input.value):undefined)){await sync();return}
 if(upfront&&product&&!await sync('sign',product)){await sync();return}
 if(product){toast('购买成功 · '+data.list[product-1].title);if(data.list[product-1].audio)await read(data.list[product-1])}
 else if(v==='close'||v==='refund')modal('交易已确认',row('商家收到',fmt(data.current.paid)+' ETH')+row('听众收回',fmt(data.current.returned)+' ETH')+btn('flow','查看资金流 ↗'));
 else toast(labels[v]+'成功')
 }
});
$('#search').oninput=()=>data&&list();
$('#user').onchange=async e=>{if(busy){e.target.selectedIndex=u;return}stop();u=e.target.selectedIndex;mode='';await sync()};
document.addEventListener('change',e=>{
 if(!['count','gas'].includes(e.target.id))return;
 if(!e.target.value||!e.target.checkValidity()){toast('请输入范围内的整数');render();return}
 n=Number($('#count').value);gwei=Number($('#gas').value);mode='';sync()
});
$('#refresh').onclick=()=>sync();
window.onhashchange=()=>{dialog.close();render();if(location.hash!=='#episodes')window.scrollTo(0,0);sync()};
const saved=JSON.parse(sessionStorage.getItem('mp-role')||'null');if(saved&&people[saved[0]]&&hosts[saved[1]]){[u,m]=saved;$('#user').selectedIndex=u}
fetch('/paired.csv').then(r=>r.text()).then(t=>{stats=t.split(/\r?\n/).filter(l=>l.startsWith('base,')).map(l=>l.split(','));render()});
sync();

