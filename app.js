/* 鑫火智汇运营案例库：GitHub Pages 静态前端 + Supabase Auth / Postgres RLS */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon={heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',ext:'<path d="M13 5h6v6m-8 2 8-8M19 14v5H5V5h5"/>',pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',ig:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/>',fb:'<path d="M14 21v-8h3l.5-4H14V7c0-1.1.4-1.5 1.5-1.5H18V2h-3c-3.5 0-5 1.7-5 5v2H7v4h3v8Z"/>',trash:'<path d="M3 6h18M9 6V4h6v2m4 0-1 15H6L5 6m5 4v7m4-7v7"/>'};
const svg=(name,size=16)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" aria-hidden="true">${icon[name]||icon.layers}</svg>`;
const palette={Instagram:['#bd3188','#f27a65'],Facebook:['#2262d0','#70a4ff'],TikTok:['#19243a','#456080'],YouTube:['#c3324f','#f47a68'],LinkedIn:['#13669c','#4c9cc6'],小红书:['#d5404d','#fa8f85'],X:['#242a36','#687789'],Reddit:['#e5682b','#ffaa75'],独立站:['#236c78','#64b3b3'],谷歌地图:['#21885c','#79bbaa'],其他:['#657b92','#abb9ce']};
const platforms=['全部','Instagram','Facebook','TikTok','YouTube','LinkedIn','小红书','X','Reddit','独立站','谷歌地图','其他'];
let customPlatforms=[]; // 仅授权用户共享查看。
let platformCatalogReady=false;
// 接受标准 Project URL，也兼容 Supabase 面板提供的 /rest/v1 链接。
// 使用 URL 解析而不是严格字符串正则，以防尾部斜杠、路径或空格导致误判。
const rawConfig=window.XINHUO_CONFIG||{};
function canonicalSupabaseUrl(raw){
  try {
    const value=String(raw??'').trim();
    if(!value) return '';
    const u=new URL(value);
    if(u.protocol!=='https:' || !/^[a-z0-9-]+\.supabase\.co$/i.test(u.hostname)) return '';
    return u.origin;
  } catch { return ''; }
}
const cfg={supabaseUrl:canonicalSupabaseUrl(rawConfig.supabaseUrl),publishableKey:String(rawConfig.publishableKey??'').trim()};
const configured=Boolean(cfg.supabaseUrl&&cfg.publishableKey);
const seed=[]; // 内部案例一律由获得授权的用户从数据库读取。
let cloud=null, connected=false, isAdmin=false, syncLoading=false, records=[], view='all', activePlatform='全部', visible=24, drawerId='', editingImage='', importRows=[], realtime=null, authUser=null;
let accessGranted=false, currentRequest=null, currentGate='login', accessEpoch=0, checkingAccess=false, applications=[];
const FAVORITES_KEY='xinhuo_shared_case_favorites_v1';
const favs=()=>{try{return new Set(JSON.parse(localStorage.getItem(FAVORITES_KEY))||[])}catch{return new Set()}};
let favoriteIds=favs();
const safeHref=x=>{if(!x)return '';try{let s=String(x).trim();if(s.startsWith('www.'))s='https://'+s;const u=new URL(s);return ['http:','https:'].includes(u.protocol)?u.href:''}catch{return ''}};
const parseFollowers=v=>{if(v==null||v==='')return null;if(typeof v==='number')return Number.isFinite(v)?Math.max(0,Math.round(v)):null;const s=String(v).replace(/[，,\s]/g,'').toLowerCase();const n=parseFloat(s);if(!Number.isFinite(n))return null;const mul=s.includes('万')||s.endsWith('w')?10000:s.endsWith('k')||s.includes('千')?1000:s.endsWith('m')?1000000:1;return Math.max(0,Math.round(n*mul))};
const fmt=n=>n==null?'未记录':n>=10000?(Math.round(n/1000)/10).toLocaleString('zh-CN')+'万':n.toLocaleString('zh-CN');
const norm=d=>({id:String(d.id||('new-'+(crypto.randomUUID?.()||Math.random().toString(36).slice(2)))),name:String(d.name||'').trim(),platform:String(d.platform||'其他').trim(),industry:String(d.industry||'其他').trim(),region:String(d.region||'').trim(),audience:String(d.audience||'未标注'),followers:parseFollowers(d.followers),rating:String(d.rating||''),url:safeHref(d.url),keywords:String(d.keywords||''),features:String(d.features||''),lessons:String(d.lessons||''),image:typeof d.image==='string'&&(/^(data:image\/(jpeg|png|webp);base64,|https:\/\/)/i).test(d.image)?d.image:'',origin:String(d.origin||'人工录入'),createdAt:d.createdAt||new Date().toISOString(),updatedAt:d.updatedAt||new Date().toISOString()});
const textMetric=r=>r.platform==='谷歌地图'?(r.rating||'未记录'):r.platform==='独立站'?'—':fmt(r.followers);
const metricLabel=r=>r.platform==='谷歌地图'?'谷歌地图评分':r.platform==='独立站'?'粉丝量不适用':'记录粉丝量';
function toast(msg,isError=false){const n=document.createElement('div');n.className='toast'+(isError?' error':'');n.textContent=msg;$('toastArea').appendChild(n);setTimeout(()=>n.remove(),4200)}
function notice(message){$('cloudNotice').textContent=message;$('cloudNotice').classList.toggle('visible',!!message)}
function status(text,type){$('syncStatus').textContent=text;$('syncStatus').classList.toggle('demo',type==='demo')}
function setRole(){ $('passwordChangeBtn').hidden=!authUser; $('authBtn').textContent='退出登录';$('authBtn').title='退出当前账号';$('accessManageBtn').hidden=!isAdmin;for(const id of ['addTop','importTop','sideImport'])$(id).hidden=!isAdmin;document.querySelectorAll('[data-view="manage"]').forEach(el=>el.hidden=!isAdmin);if(!configured)status('配置未完成','demo');else if(!accessGranted)status('尚未授权','demo');else if(!connected)status('正在同步','demo');else status(isAdmin?'管理员 · 已连接':'云端已同步','connected') }
function useData(items){records=items.filter(c=>c.name!=='老王来了').map(norm);render()}
function fillSelect(id,values,allLabel){const sel=$(id),old=sel.value;sel.innerHTML='';sel.add(new Option(allLabel,''));[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN')).forEach(v=>sel.add(new Option(v,v)));sel.value=[...sel.options].some(o=>o.value===old)?old:''}
function counts(){const all=records.length, b=records.filter(c=>c.audience.includes('B2B')).length;$('statTotal').textContent=all;$('statPlatforms').textContent=new Set([...records.map(c=>c.platform),...customPlatforms]).size;$('statIndustries').textContent=new Set(records.map(c=>c.industry)).size;$('statB2B').textContent=b;$('navCount').textContent=all;$('favCount').textContent=records.filter(c=>favoriteIds.has(c.id)).length}
function availablePlatforms(){const extras=[...new Set([...customPlatforms,...records.map(c=>c.platform)].filter(Boolean))].filter(p=>!platforms.includes(p)).sort((a,b)=>a.localeCompare(b,'zh-CN'));return [...platforms.filter(p=>p!=='全部'),...extras]}
function refreshPlatformOptions(preferValue){const sel=$('casePlatform'),previous=preferValue??sel.value;const names=availablePlatforms();sel.replaceChildren(...names.map(p=>new Option(p,p)));sel.value=names.includes(previous)?previous:(names.includes('Instagram')?'Instagram':names[0]||'其他');toggleRating()}
function renderTabs(){const counts={};for(const r of records)counts[r.platform]=(counts[r.platform]||0)+1;const tabs=['全部',...availablePlatforms().filter(p=>counts[p]||customPlatforms.includes(p))];$('platformTabs').innerHTML=tabs.map(p=>`<button class="tab ${p===activePlatform?'active':''}" data-platform="${escapeHTML(p)}" aria-pressed="${p===activePlatform}">${svg(p==='Instagram'?'ig':p==='Facebook'?'fb':'layers')}<span>${escapeHTML(p)}</span><span class="amount">${p==='全部'?records.length:counts[p]||0}</span></button>`).join('')}
function getFiltered(){let list=records.slice();const q=$('search').value.trim().toLowerCase(),i=$('industry').value,r=$('region').value,a=$('audience').value,f=$('followers').value;if(activePlatform!=='全部')list=list.filter(c=>c.platform===activePlatform);if(view==='favorites')list=list.filter(c=>favoriteIds.has(c.id));if(i)list=list.filter(c=>c.industry===i);if(r)list=list.filter(c=>c.region===r);if(a)list=list.filter(c=>c.audience===a||(a==='B2B'||a==='B2C')&&c.audience==='B2B+B2C');if(q)list=list.filter(c=>[c.name,c.platform,c.industry,c.region,c.audience,c.url,c.keywords,c.features,c.lessons].join(' ').toLowerCase().includes(q));if(f){list=list.filter(c=>{if(f==='unknown')return c.followers==null;const n=c.followers;if(n==null)return false;if(f==='0-5000')return n<5000;if(f==='5000-20000')return n>=5000&&n<20000;if(f==='20000-100000')return n>=20000&&n<100000;return n>=100000})}
const s=$('sort').value;if(s==='followersDesc')list.sort((x,y)=>(y.followers??-1)-(x.followers??-1));if(s==='followersAsc')list.sort((x,y)=>(x.followers??Infinity)-(y.followers??Infinity));if(s==='recent')list.sort((x,y)=>String(y.updatedAt).localeCompare(String(x.updatedAt)));if(s==='name')list.sort((x,y)=>x.name.localeCompare(y.name,'zh-CN'));return list}
function card(r,index){const colors=palette[r.platform]||palette.其他, url=safeHref(r.url), img=r.image?`background-image:linear-gradient(#00000015,#00000015),url('${r.image.replace(/'/g,'%27')}');background-position:center;background-size:cover;`:'';return `<article class="card"><div class="cover" data-letter="${escapeHTML(r.platform==='Instagram'?'IG':r.platform==='Facebook'?'FB':'XH')}" style="${escapeHTML(`--c1:${colors[0]};--c2:${colors[1]};${img}`)}"><div class="cover-info"><span class="platform-badge">${svg(r.platform==='Instagram'?'ig':r.platform==='Facebook'?'fb':'layers')}${escapeHTML(r.platform)}</span><button class="heart ${favoriteIds.has(r.id)?'active':''}" title="收藏案例" data-action="favorite" data-id="${escapeHTML(r.id)}">${svg('heart')}</button></div><div class="cover-index">CASE / ${String(index+1).padStart(3,'0')}</div></div><div class="card-body"><div class="card-title"><h3 title="${escapeHTML(r.name)}">${escapeHTML(r.name)}</h3><span class="audience ${r.audience==='B2C'?'c':''}">${escapeHTML(r.audience==='B2B'?'B端':r.audience==='B2C'?'C端':r.audience==='B2B+B2C'?'B+C':'待补')}</span></div><div class="card-sub">${svg('layers')}<span title="${escapeHTML(r.industry)}">${escapeHTML(r.industry)}</span><span class="dot">·</span>${svg('pin')}<span title="${escapeHTML(r.region)}">${escapeHTML(r.region||'地区未记录')}</span></div><div class="card-bottom"><div><div class="metric-label">${escapeHTML(metricLabel(r))}</div><div class="metric-value">${escapeHTML(textMetric(r))}</div></div><div class="card-acts"><button class="view-case" data-action="view" data-id="${escapeHTML(r.id)}">查看案例 →</button>${url?`<a class="ext-link" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer" title="打开原账号">${svg('ext')}</a>`:''}</div></div></div></article>`}
function render(){counts();refreshPlatformOptions();fillSelect('industry',records.map(c=>c.industry),'全部行业');fillSelect('region',records.map(c=>c.region),'全部地区');$('industrySuggestions').innerHTML=[...new Set(records.map(c=>c.industry))].filter(Boolean).map(x=>`<option value="${escapeHTML(x)}"></option>`).join('');renderTabs();const list=getFiltered();$('matched').textContent=list.length;$('cards').innerHTML=list.slice(0,visible).map((r,i)=>card(r,i)).join('');$('moreBtn').style.display=list.length>visible?'block':'none';$('moreBtn').textContent=`查看更多案例（剩余 ${Math.max(0,list.length-visible)}）`;$('empty').style.display=list.length?'none':'block';$('sectionTitle').textContent=view==='favorites'?'我的收藏案例':view==='manage'?'案例管理':'探索行业案例';document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view))}
function reset(){activePlatform='全部';visible=24;for(const k of ['search','industry','region','audience','followers'])$(k).value='';$('sort').value='original';render()}
function showDrawer(id){const r=records.find(x=>x.id===id);if(!r)return;drawerId=id;const colors=palette[r.platform]||palette.其他;const tags=r.keywords.split(/[,，、;；]/).map(x=>x.trim()).filter(Boolean);const url=safeHref(r.url);
$('drawerInner').innerHTML=`<div class="drawer-cover" style="--c1:${colors[0]};--c2:${colors[1]}"><div><div class="eyebrow" style="color:#ffe0cb">XINHUO · CASE DETAILS</div><h2>${escapeHTML(r.name)}</h2></div><button class="close" data-action="close">×</button></div><div class="drawer-content"><div class="pill-row"><span class="pill hot">${escapeHTML(r.platform)}</span><span class="pill">${escapeHTML(r.industry)}</span><span class="pill">${escapeHTML(r.region||'未记录地区')}</span><span class="pill">${escapeHTML(r.audience)}</span></div><div class="feature-box"><div><span>${escapeHTML(metricLabel(r))}</span><strong>${escapeHTML(textMetric(r))}</strong></div><span>非实时数据</span></div><div class="feature-section"><h4>账号内容特点</h4><p class="${r.features?'':'muted'}">${escapeHTML(r.features||'尚未补充内容分析。')}</p></div><div class="feature-section"><h4>值得借鉴的地方</h4><p class="${r.lessons?'':'muted'}">${escapeHTML(r.lessons||'尚未补充运营观察。')}</p></div>${tags.length?`<div class="feature-section"><h4>关键词标签</h4><div class="pill-row">${tags.map(x=>`<span class="pill">${escapeHTML(x)}</span>`).join('')}</div></div>`:''}<div class="feature-section"><h4>原账号链接</h4><p class="case-url">${escapeHTML(url||'暂无有效链接')}</p></div><div class="drawer-actions">${url?`<a class="btn primary" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${svg('ext')} 打开原账号</a>`:''}${isAdmin?`<button class="btn" data-action="edit" data-id="${escapeHTML(r.id)}">${svg('layers')} 编辑案例</button>`:''}<button class="btn" data-action="favorite" data-id="${escapeHTML(r.id)}">${svg('heart')} ${favoriteIds.has(r.id)?'取消收藏':'收藏'}</button>${isAdmin?`<button class="btn danger" data-action="delete" data-id="${escapeHTML(r.id)}">${svg('trash')} 删除</button>`:''}</div></div>`;$('drawerMask').classList.add('on');$('drawer').classList.add('on');document.body.style.overflow='hidden'}
function closeDrawer(){drawerId='';$('drawerMask').classList.remove('on');$('drawer').classList.remove('on');document.body.style.overflow=''}
function openModal(id){$(id+'Mask').classList.add('on');document.body.style.overflow='hidden'}
function closeModal(id){$(id+'Mask').classList.remove('on');document.body.style.overflow='';if(id==='accessManage')clearShownAccountPassword()}
function requireAdmin(){if(isAdmin&&connected&&accessGranted)return true;toast('仅已授权的管理员可以操作',true);return false}
function openForm(id=''){if(!requireAdmin())return;const r=records.find(x=>x.id===id);closePlatformAdd();closeDrawer();refreshPlatformOptions(r?.platform||'Instagram');$('formTitle').textContent=r?'编辑案例':'新增案例';$('caseForm').reset();$('caseId').value=r?.id||'';for(const [control,key] of [['caseName','name'],['casePlatform','platform'],['caseIndustry','industry'],['caseRegion','region'],['caseAudience','audience'],['caseFollowers','followers'],['caseRating','rating'],['caseUrl','url'],['caseKeywords','keywords'],['caseFeatures','features'],['caseLessons','lessons']])$(control).value=r?.[key]??(control==='casePlatform'?'Instagram':control==='caseAudience'?'B2C':'');editingImage=r?.image||'';$('caseImage').value='';$('imageHint').textContent=editingImage?'已有封面图片，可重新上传替换。':'';toggleRating();openModal('form')}
function toggleRating(){$('ratingField').style.display=$('casePlatform').value==='谷歌地图'?'block':'none'}
function closePlatformAdd(){$('newPlatformPanel').hidden=true;$('openPlatformAdd').setAttribute('aria-expanded','false');$('newPlatformName').value=''}
function openPlatformAdd(){if(!requireAdmin())return;$('newPlatformPanel').hidden=false;$('openPlatformAdd').setAttribute('aria-expanded','true');$('newPlatformName').focus();$('newPlatformPanel').scrollIntoView({block:'nearest',behavior:'smooth'})}
async function loadPlatforms(showError=false){if(!cloud||!accessGranted)return;try{const {data,error}=await cloud.from('case_platforms').select('name').order('name',{ascending:true}).limit(1000);if(error)throw error;platformCatalogReady=true;customPlatforms=(data||[]).map(row=>String(row.name||'').trim()).filter(Boolean);render()}catch(err){platformCatalogReady=false;if(showError)toast('自定义平台云端列表读取失败，请先运行升级包中的 SQL：'+(err.message||err),true);console.warn('平台列表暂不可用；案例主功能仍可正常使用',err)}}
async function addPlatform(){if(!requireAdmin())return;const name=$('newPlatformName').value.trim().replace(/\s+/g,' ');if(!name||name.length>40||/[<>\u0000-\u001f]/.test(name))return toast('平台名称为1–40个字符，不能含特殊控制字符或尖括号',true);if(name==='全部')return toast('“全部”是筛选项，不能用作平台名称',true);const existing=availablePlatforms().find(p=>p.toLocaleLowerCase()===name.toLocaleLowerCase());if(existing){refreshPlatformOptions(existing);closePlatformAdd();toast('平台“'+existing+'”已存在，已自动选中');return}if(!platformCatalogReady){await loadPlatforms(true);if(!platformCatalogReady)return}const btn=$('confirmPlatformAdd');btn.disabled=true;btn.textContent='保存中…';try{const {error}=await cloud.from('case_platforms').insert({name});if(error){if(error.code==='23505'){await loadPlatforms(false);const dup=availablePlatforms().find(p=>p.toLocaleLowerCase()===name.toLocaleLowerCase())||name;refreshPlatformOptions(dup);closePlatformAdd();toast('此平台已经存在，已选中');return}throw error}customPlatforms=[...new Set([...customPlatforms,name])];refreshPlatformOptions(name);closePlatformAdd();render();refreshPlatformOptions(name);toast('“'+name+'”已保存到云端，其他同事可直接使用')}catch(err){toast('新增平台失败：'+(err.message||err),true)}finally{btn.disabled=false;btn.textContent='保存平台'}}
async function imgToData(file){if(file.size>12*1024*1024)throw Error('图片文件过大，请选用小于 12 MB 的图片');return new Promise((resolve,reject)=>{const rd=new FileReader();rd.onerror=()=>reject(Error('图片读取失败'));rd.onload=()=>{const img=new Image();img.onerror=()=>reject(Error('图片不受支持'));img.onload=()=>{const sc=Math.min(1,800/Math.max(img.width,img.height));const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(img.width*sc));cv.height=Math.max(1,Math.round(img.height*sc));cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);resolve(cv.toDataURL('image/jpeg',.65))};img.src=rd.result};rd.readAsDataURL(file)})}
function cleanPayload(r){const payload={...r};delete payload.favorite;return payload}
async function saveForm(event){event.preventDefault();if(!requireAdmin())return;const old=records.find(x=>x.id===$('caseId').value),name=$('caseName').value.trim(),url=$('caseUrl').value.trim();if(!name||!$('caseIndustry').value.trim())return toast('请填写名称和行业',true);if(url&&!safeHref(url))return toast('账号链接必须是有效的 http(s) 地址',true);const now=new Date().toISOString(),id=old?.id||('case-'+(crypto.randomUUID?.()||Date.now()));const item=norm({id,name,platform:$('casePlatform').value,industry:$('caseIndustry').value,region:$('caseRegion').value,audience:$('caseAudience').value,followers:$('caseFollowers').value,rating:$('caseRating').value,url,keywords:$('caseKeywords').value,features:$('caseFeatures').value,lessons:$('caseLessons').value,image:editingImage,origin:old?.origin||'人工新增',createdAt:old?.createdAt||now,updatedAt:now});const btn=$('saveBtn');btn.disabled=true;btn.textContent='正在保存…';try{const {error}=await cloud.from('cases').upsert({id:item.id,payload:cleanPayload(item),updated_at:now},{onConflict:'id'});if(error)throw error;closeModal('form');await loadCloud(false);toast(old?'修改已同步，其他同事将自动看到更新':'新增成功，已写入共享案例库')}catch(err){toast('保存失败：'+String(err.message||err),true)}finally{btn.disabled=false;btn.textContent='保存到共享案例库'}}
async function removeCase(id){if(!requireAdmin())return;const r=records.find(x=>x.id===id);if(!r||!confirm(`确定删除「${r.name}」吗？此操作会从共享库中删除，对所有人立即生效。`))return;try{const {error}=await cloud.from('cases').delete().eq('id',id);if(error)throw error;closeDrawer();await loadCloud(false);toast('案例已从共享库删除')}catch(err){toast('删除失败：'+err.message,true)}}
function toggleFavorite(id){if(favoriteIds.has(id))favoriteIds.delete(id);else favoriteIds.add(id);try{localStorage.setItem(FAVORITES_KEY,JSON.stringify([...favoriteIds]))}catch{}render();if(drawerId===id)showDrawer(id)}
async function checkAdmin(){if(!cloud)return;try{const {data:{user},error}=await cloud.auth.getUser();if(error||!user){isAdmin=false;authUser=null;setRole();return}authUser=user;const res=await cloud.from('case_admins').select('user_id').eq('user_id',user.id).maybeSingle();isAdmin=!res.error&&!!res.data;setRole()}catch{isAdmin=false;setRole()}}

// 读取权限和数据一律在登录后进行，数据库 RLS 再做最终授权。
function showGate(mode='login', message=''){
 currentGate=mode; document.body.classList.add('access-locked');$('accessGate').hidden=false;
 $('gateLoginForm').hidden=mode!=='login';$('gateRegisterForm').hidden=mode!=='register';
 $('gateApplyForm').hidden=mode!=='apply';$('gateStatusPanel').hidden=mode!=='status';
 $('gateSwitch').hidden= !['login','register'].includes(mode);
 $('gateLoginTab').classList.toggle('selected',mode==='login');$('gateRegisterTab').classList.toggle('selected',mode==='register');
 $('gateTitle').textContent=mode==='register'?'首次申请访问':mode==='apply'?'提交访问申请':mode==='status'?'访问权限状态':'员工登录';
 $('gateInfo').textContent=message||'仅获批账号可查看案例。';
 if(mode==='status'){$('gateStatusDetail').textContent=message||'申请审核中';}
}
function lockPortal(mode='login', message=''){
 accessGranted=false;accessEpoch++;connected=false;isAdmin=false;
 records=[];customPlatforms=[];closeDrawer();['form','import','accessManage'].forEach(id=>{if($(id+'Mask')?.classList.contains('on'))closeModal(id)});
 useData([]);showGate(mode,message);setRole();
}
function unlockPortal(){accessGranted=true;document.body.classList.remove('access-locked');$('accessGate').hidden=true;setRole()}
function showApplicantStatus(st,msg){
 showGate('status',msg);
 $('gateStatusTitle').textContent=st==='pending'?'申请已提交，等待审批':st==='rejected'?'申请已被拒绝':st==='revoked'?'权限已撤销':st==='email'?'请确认邮箱':'当前无法访问';
 $('gateStatusRetry').hidden=!['rejected','revoked'].includes(st);
 $('gateStatusLogin').hidden=!!authUser;
 $('gateStatusLogout').hidden=!authUser;
 $('gateStatusDot').style.color=st==='pending'?'#f19b60':'#ca6060';
}
function stageApply(req=null){
 $('gateApplyName').value=req?.full_name||'';$('gateApplyDepartment').value=req?.department||'';
 $('gateApplyReason').value=req?.reason||'';
 $('gateApplySubmit').textContent=req?'重新提交审批':'提交访问申请';showGate('apply','请填写申请资料，由管理员审核后开通。');
}
async function syncAccess(refreshRecords=false){
 if(!cloud||checkingAccess)return;
 checkingAccess=true;
 try{
  const {data:{user},error:userError}=await cloud.auth.getUser();
  if(userError||!user){authUser=null;currentRequest=null;lockPortal('login','请输入邮箱密码登录；首次使用请先申请账号。');return}
  authUser=user;
  const {data:adminRow,error:adminError}=await cloud.from('case_admins').select('user_id').eq('user_id',user.id).maybeSingle();
  if(adminError)throw adminError;
  isAdmin=!!adminRow;
  if(isAdmin){currentRequest=null;if(!accessGranted)unlockPortal();if(refreshRecords||!connected){await loadCloud(false);await loadPlatforms(false)}setRole();return}
  const {data:req,error:reqError}=await cloud.from('case_access_requests').select('user_id,email,full_name,department,reason,status,created_at,updated_at').eq('user_id',user.id).maybeSingle();
  if(reqError)throw reqError;
  currentRequest=req||null;
  if(req?.status==='approved'){
   if(!accessGranted)unlockPortal();
   if(refreshRecords||!connected){await loadCloud(false);await loadPlatforms(false)}setRole();return;
  }
  const old=req?.status;
  lockPortal(old==='pending'||old==='rejected'||old==='revoked'?'status':'apply');
  if(old==='pending')showApplicantStatus('pending','已向管理员提交访问申请。管理员审批通过后，登录即可长期使用。');
  else if(old==='rejected')showApplicantStatus('rejected','管理员拒绝了上次申请。如需使用，请重新提交。');
  else if(old==='revoked')showApplicantStatus('revoked','管理员已撤销访问权限。如需再次访问，请重新提交申请。');
  else {
    const saved=sessionStorage.getItem('xinhuo_pending_application');
    if(saved){try{const data=JSON.parse(saved);$('gateApplyName').value=data.full_name||'';$('gateApplyDepartment').value=data.department||'';$('gateApplyReason').value=data.reason||''}catch{}}
  }
 }catch(e){lockPortal('status','无法验证访问权限，请检查数据库升级是否完成，以及网络是否正常。'+(e.message?'（'+e.message+'）':''));showApplicantStatus('error','无法验证访问权限，请检查数据库升级及网络连接。');}
 finally{checkingAccess=false}
}
async function gateLogin(event){
 event.preventDefault();if(!cloud)return alert('云端服务不可用，请联系管理员');
 const button=event.submitter;button.disabled=true;
 try{
  const {error}=await cloud.auth.signInWithPassword({email:$('gateLoginEmail').value.trim(),password:$('gateLoginPassword').value});if(error)throw error;
  $('gateLoginPassword').value='';await syncAccess(true);
 }catch(e){alert('登录失败：'+e.message)}finally{button.disabled=false}
}
async function submitApplication(data){
 if(!cloud||!authUser)throw Error('请先登录再申请');
 const row={user_id:authUser.id,email:authUser.email||data.email,full_name:data.full_name.trim(),department:(data.department||'').trim(),reason:(data.reason||'').trim(),status:'pending',updated_at:new Date().toISOString(),approved_at:null,approved_by:null,revoked_at:null,revoked_by:null};
 if(!row.full_name)throw Error('请填写姓名');
 let result;
 if(currentRequest) result=await cloud.from('case_access_requests').update(row).eq('user_id',authUser.id);
 else result=await cloud.from('case_access_requests').insert(row);
 if(result.error)throw result.error;
 sessionStorage.removeItem('xinhuo_pending_application');await syncAccess(false);
}
async function gateRegister(event){
 event.preventDefault();if(!cloud)return alert('云端服务不可用，请联系管理员');
 const btn=event.submitter;btn.disabled=true;
 const details={full_name:$('gateRegisterName').value,department:$('gateRegisterDepartment').value,reason:$('gateRegisterReason').value};
 try{
  const {data,error}=await cloud.auth.signUp({email:$('gateRegisterEmail').value.trim(),password:$('gateRegisterPassword').value,options:{emailRedirectTo:location.origin+location.pathname}});if(error)throw error;
  $('gateRegisterPassword').value='';
  if(data.session&&data.user){authUser=data.user;await submitApplication(details)}
  else {sessionStorage.setItem('xinhuo_pending_application',JSON.stringify(details));showApplicantStatus('email','注册已提交，请按邮箱里的验证邮件完成验证。验证后返回网页登录，会提示你完成访问申请。')}
 }catch(e){alert('注册申请失败：'+e.message)}finally{btn.disabled=false}
}
async function gateApply(event){
 event.preventDefault();const btn=event.submitter;btn.disabled=true;
 try{await submitApplication({full_name:$('gateApplyName').value,department:$('gateApplyDepartment').value,reason:$('gateApplyReason').value})}
 catch(e){alert('提交申请失败：'+e.message)}finally{btn.disabled=false}
}
async function signOutPortal(){
 if(cloud)await cloud.auth.signOut();authUser=null;currentRequest=null;lockPortal('login','已退出当前账号。');
}
// 服务端 Edge Function 负责校验管理员身份，浏览器内绝不使用 secret/service_role 密钥。
async function runAdminAccountAction(payload){
 if(!cloud||!isAdmin||!authUser)throw Error('仅已登录的超级管理员可以执行此操作');
 const {data:sessionData,error:sessionError}=await cloud.auth.getSession();
 if(sessionError||!sessionData?.session?.access_token)throw Error('登录已过期，请重新登录');
 const {data,error}=await cloud.functions.invoke('case-admin-users',{body:payload,headers:{Authorization:'Bearer '+sessionData.session.access_token}});
 if(error){let message=error.message||'服务端请求失败';try{if(error.context){const detail=await error.context.json();message=detail.error||detail.message||message}}catch{}throw Error(message)}
 if(!data?.ok)throw Error(data?.error||'开通未成功');
 return data;
}
function showInitialPassword(result,title){
 $('accountCreatedResult').hidden=false;
 $('accountResultTitle').textContent=title;
 $('accountResultEmail').textContent='账号：'+(result.email||'');
 $('accountResultPassword').value=result.initialPassword||'';
 $('accountCreatedResult').scrollIntoView({block:'nearest',behavior:'smooth'});
}
function syncAccountPasswordInputs(){
 const manual=$('accountPasswordManual').checked;
 $('accountPasswordField').hidden=!manual;
 $('accountConfirmField').hidden=!manual;
 for(const id of ['accountCustomPassword','accountCustomPasswordConfirm']){
  $(id).required=manual;
  if(!manual)$(id).value='';
 }
 const existing=$('accountCreateMode').value==='activate_existing';
 $('accountCreateHint').textContent=existing
  ?'仅适用于已注册并提交待审申请的员工；开通后覆盖该员工原登录密码。已撤销员工必须先重新申请，不能直接越过审批。'
  :'新账号将直接授权；员工登录后可以自行修改密码。密码不存入案例表。';
 $('accountCreateSubmit').textContent=existing?'开通已有账号并设置密码':'创建账号并直接授权';
}
function clearShownAccountPassword(){
 $('accountResultPassword').value='';$('accountResultEmail').textContent='';$('accountCreatedResult').hidden=true;
}
async function createEmployeeAccount(event){
 event.preventDefault();if(!isAdmin)return;
 const button=$('accountCreateSubmit');
 const action=$('accountCreateMode').value;
 const manual=$('accountPasswordManual').checked;
 let initialPassword='';
 if(manual){
  initialPassword=$('accountCustomPassword').value;
  if(initialPassword.length<12||initialPassword.length>128||!/[A-Za-z]/.test(initialPassword)||!/\d/.test(initialPassword))return toast('密码需12至128位，且至少包含字母和数字',true);
  if(initialPassword!==$('accountCustomPasswordConfirm').value)return toast('两次输入的密码不一致',true);
 }
 button.disabled=true;button.textContent='正在保存账号…';
 try{
  const result=await runAdminAccountAction({action,full_name:$('accountFullName').value.trim(),department:$('accountDepartment').value.trim(),email:$('accountEmail').value.trim(),password:manual?initialPassword:undefined});
  clearShownAccountPassword();showInitialPassword(result,action==='activate_existing'?'已开通待审核员工账号并设置密码':'已创建员工账号并长期授权');
  $('accountCreateForm').reset();$('accountCreateForm').hidden=true;$('accountAddToggle').textContent='＋ 新增员工账号';syncAccountPasswordInputs();
  await loadRequests();toast('员工账号已授权，可直接使用设置的密码登录');
 }catch(e){toast('开通账号失败：'+e.message,true)}finally{button.disabled=false;syncAccountPasswordInputs()}
}
async function resetEmployeeAccountPassword(userId){
 if(!isAdmin)return;const row=applications.find(x=>x.user_id===userId);if(!row||row.status!=='approved')return;
 if(!confirm('确定重置「'+row.full_name+'」的登录密码吗？旧密码将立即失效。'))return;
 try{const result=await runAdminAccountAction({action:'reset_password',user_id:userId});showInitialPassword(result,'已重置员工密码');toast('密码已重置，请安全地发给对应员工')}
 catch(e){toast('重置密码失败：'+e.message,true)}
}
async function changeOwnPassword(event){
 event.preventDefault();if(!cloud||!authUser)return;
 const p=$('newAccountPassword').value;
 if(p.length<12)return toast('新密码至少12位',true);
 if(p!==$('confirmAccountPassword').value)return toast('两次输入的密码不一致',true);
 const b=$('passwordChangeSubmit');b.disabled=true;
 try{const {error}=await cloud.auth.updateUser({password:p});if(error)throw error;$('passwordForm').reset();closeModal('password');toast('登录密码已修改')}
 catch(e){toast('修改密码失败：'+e.message,true)}finally{b.disabled=false}
}
async function loadRequests(){
 if(!isAdmin)return;const {data,error}=await cloud.from('case_access_requests')
 .select('user_id,email,full_name,department,reason,status,created_at,updated_at,approved_at,revoked_at')
 .order('updated_at',{ascending:false}).limit(1000);
 if(error){$('approvalRows').textContent='申请列表读取失败：'+error.message;return}
 applications=data||[];renderRequests();
}
function statusLabel(s){return ({pending:'待审核',approved:'已授权',rejected:'已拒绝',revoked:'已撤销'})[s]||'未知'}
function renderRequests(){
 const filter=$('approvalFilter').value;
 const list=applications.filter(x=>filter==='all'||x.status===filter);
 $('approvalCount').textContent=`${list.length} 条申请`;
 $('approvalRows').innerHTML=list.length?list.map(x=>{
  const acts=x.status==='pending'?`<button class="btn primary" data-review="approved" data-user="${escapeHTML(x.user_id)}">批准访问</button><button class="btn" data-review="rejected" data-user="${escapeHTML(x.user_id)}">拒绝申请</button>`:x.status==='approved'?`<button class="btn danger" data-review="revoked" data-user="${escapeHTML(x.user_id)}">撤销权限</button><button class="btn" data-reset-user="${escapeHTML(x.user_id)}">重置密码</button>`:`<span class="approval-sub">等待员工重新提交申请</span>`;
  return `<div class="approval-row"><div class="approval-row-header"><strong>${escapeHTML(x.full_name)}</strong><span class="approval-tag ${escapeHTML(x.status)}">${statusLabel(x.status)}</span></div><div class="approval-sub">${escapeHTML(x.email)} · ${escapeHTML(x.department||'未填写部门')} · ${escapeHTML(new Date(x.updated_at).toLocaleString('zh-CN'))}</div><div class="approval-reason">${escapeHTML(x.reason||'未填写申请用途')}</div><div class="approval-controls">${acts}</div></div>`
 }).join(''):'<div class="approval-row">目前没有符合条件的申请。</div>';
}
async function reviewRequest(userId,status){
 if(!isAdmin||!cloud)return;
 const req=applications.find(x=>x.user_id===userId);if(!req)return;
 const confirmText=status==='revoked'?`确定撤销「${req.full_name}」的访问权限吗？此后该员工必须重新申请。`:status==='rejected'?`拒绝「${req.full_name}」的申请？`:`确认批准「${req.full_name}」的访问权限？`;
 if(!confirm(confirmText))return;
 const now=new Date().toISOString(),updates={status,updated_at:now,approved_at:status==='approved'?now:null,approved_by:status==='approved'?authUser.id:null,revoked_at:status==='revoked'?now:null,revoked_by:status==='revoked'?authUser.id:null};
 const {error}=await cloud.from('case_access_requests').update(updates).eq('user_id',userId);
 if(error){toast('审批操作失败：'+error.message,true);return}
 toast(status==='revoked'?'已撤销权限，后续云端读取立即受限制':'审批状态已更新');await loadRequests();
}
async function loadCloud(showError=true){
 if(!cloud||syncLoading||!accessGranted)return;
 const epoch=accessEpoch;syncLoading=true;
 try{
  const {data,error}=await cloud.from('cases').select('id,payload,updated_at').order('id',{ascending:true}).limit(3000);
  if(error)throw error;
  if(!accessGranted||epoch!==accessEpoch)return;
  connected=true;notice('');useData((data||[]).map(row=>({...row.payload,id:row.id,updatedAt:row.updated_at||row.payload.updatedAt})));setRole();
 }catch(err){connected=false;useData([]);setRole();notice('数据暂时无法安全读取，请检查网络及审批权限。');if(showError)toast('读取案例失败：'+err.message,true)}
 finally{syncLoading=false}
}
function subscribeChanges(){ /* 内部资料禁用旧版公开 Realtime 流；由带身份验证的定时读取同步。 */ }
async function authClick(){await signOutPortal()}
function fromCSV(src){src=src.replace(/^\uFEFF/,'');const rows=[];let row=[],str='',quoted=false;for(let i=0;i<src.length;i++){let c=src[i];if(quoted){if(c==='"'&&src[i+1]==='"'){str+='"';i++}else if(c==='"')quoted=false;else str+=c}else if(c==='"'){quoted=true}else if(c===','){row.push(str);str=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&src[i+1]==='\n')i++;row.push(str);if(row.some(Boolean))rows.push(row);row=[];str=''}else str+=c}row.push(str);if(row.some(Boolean))rows.push(row);if(rows.length<2)throw Error('CSV 无有效数据');const keys=['name','platform','url','industry','followers','region','audience','rating','keywords','features','lessons'],aliases={name:['账号名称','案例名称','name'],platform:['平台','platform'],url:['链接','原账号链接','url'],industry:['所属行业','行业','industry'],followers:['粉丝体量','粉丝量','followers'],region:['地区','region'],audience:['市场','目标客群','目标客户','audience'],rating:['地图评分','rating'],keywords:['关键词','标签','keywords'],features:['账号内容特点','内容特点','features'],lessons:['适合参考的地方','适合借鉴的地方','lessons']};const hdr=rows[0].map(x=>x.trim().toLowerCase()),idx={};for(const key of keys)idx[key]=hdr.findIndex(h=>aliases[key].some(alias=>h===alias.toLowerCase()));if(idx.name<0||idx.platform<0)throw Error('至少需要「账号名称」「平台」两列');return rows.slice(1).map(cols=>Object.fromEntries(keys.map(key=>[key,idx[key]<0?'':String(cols[idx[key]]||'').trim()]))) }
function mapAudience(s){s=String(s||'').toLowerCase().replace(/\s/g,'');if(!s||s==='未标注'||s==='待确认')return'未标注';if(/(b2b.*b2c|b2c.*b2b|toc.*tob|b端.*c端|b\/c)/.test(s))return'B2B+B2C';return/(b2b|tob|b端|企业|批发)/.test(s)?'B2B':'B2C'}
async function readImport(file){if(!file)return;try{const content=await file.text();const parsed=/\.json$/i.test(file.name)?JSON.parse(content):fromCSV(content);const rows=Array.isArray(parsed)?parsed:parsed.records;if(!Array.isArray(rows))throw Error('JSON 必须是数组或包含 records 数组');importRows=rows.filter(r=>(r.name||r['账号名称'])&&(r.platform||r['平台'])).map(r=>({name:r.name||r['账号名称'],platform:r.platform||r['平台'],url:r.url||r['链接']||'',industry:r.industry||r['所属行业']||r['行业']||'其他',followers:r.followers??r['粉丝体量']??r['粉丝量']??null,region:r.region||r['地区']||'',audience:mapAudience(r.audience||r['市场']||r['目标客户']),rating:r.rating||r['地图评分']||'',keywords:r.keywords||r['关键词']||'',features:r.features||r['账号内容特点']||'',lessons:r.lessons||r['适合参考的地方']||'',image:r.image||'',id:r.id||''})).filter(r=>r.name!=='老王来了');$('importPreview').style.display='block';$('importPreview').textContent=`已读取 ${importRows.length} 条案例。\n${importRows.slice(0,5).map(x=>x.name+' · '+x.platform).join('、')}\n确认后将直接写入云端。`;$('confirmImport').disabled=!importRows.length}catch(err){importRows=[];$('confirmImport').disabled=true;$('importPreview').style.display='block';$('importPreview').textContent='读取失败：'+err.message;toast(err.message,true)}}
async function importCases(){if(!requireAdmin()||!importRows.length)return;const btn=$('confirmImport');btn.disabled=true;btn.textContent='正在同步…';let created=0,updated=0;try{let lookup=records.slice(),changes=[];const now=new Date().toISOString();for(const raw of importRows){const inUrl=safeHref(raw.url),existing=lookup.find(r=>r.platform===raw.platform&&((inUrl&&r.url===inUrl)||(!inUrl&&r.name===raw.name)));const base=existing?{...existing}:{};const d={...base,...raw,id:existing?.id||raw.id||('case-'+(crypto.randomUUID?.()||Math.random().toString(36).slice(2))),origin:existing?.origin||'批量导入',createdAt:existing?.createdAt||now,updatedAt:now};for(const key of ['image','features','lessons','keywords','url','region'])if(!raw[key]&&existing)d[key]=existing[key];const item=norm(d);changes.push(item);lookup=lookup.filter(c=>c.id!==item.id);lookup.push(item);existing?updated++:created++}
// 同一个文件里若出现重复账号 ID，只提交最终版本，避免冲突。
changes=[...new Map(changes.map(item=>[item.id,item])).values()];
// 每批上载后立刻校验错误，绝不在远端写入失败时提示成功。
for(let i=0;i<changes.length;i+=40){const block=changes.slice(i,i+40).map(item=>({id:item.id,payload:cleanPayload(item),updated_at:item.updatedAt}));const {error}=await cloud.from('cases').upsert(block,{onConflict:'id'});if(error)throw error}
closeModal('import');await loadCloud(false);toast(`已同步：新增 ${created} 条，更新 ${updated} 条`);importRows=[];$('importFile').value=''}catch(err){await loadCloud(false);toast('批量导入未全部完成：'+err.message,true)}finally{btn.disabled=false;btn.textContent='确认并同步'}}
function downloadTemplate(){const head='账号名称,平台,链接,所属行业,粉丝体量,地区,市场,地图评分,关键词,账号内容特点,适合参考的地方';const sample='珠宝展示架,Facebook,https://www.facebook.com/example,珠宝包装,1.2万,美国,to b,,展示架与陈列道具,实际观察后填写,实际观察后填写';const blob=new Blob(['\uFEFF'+head+'\r\n'+sample+'\r\n'],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='鑫火智汇_案例导入模板.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),500)}
function bind(){ $('menuBtn').onclick=()=>{$('sidebar').classList.add('on');$('sidebarMask').classList.add('on')};$('sidebarMask').onclick=()=>{$('sidebar').classList.remove('on');$('sidebarMask').classList.remove('on')};document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;visible=24;render();$('sidebar').classList.remove('on');$('sidebarMask').classList.remove('on');scrollTo({top:0,behavior:'smooth'})});$('platformTabs').onclick=e=>{const b=e.target.closest('[data-platform]');if(!b)return;activePlatform=b.dataset.platform;visible=24;render()};for(const id of ['search','industry','region','audience','followers','sort'])$(id).addEventListener(id==='search'?'input':'change',()=>{visible=24;render()});$('clearFilter').onclick=reset;$('moreBtn').onclick=()=>{visible+=24;render()};$('cards').onclick=e=>{const t=e.target.closest('[data-action]');if(!t)return;if(t.dataset.action==='view')showDrawer(t.dataset.id);if(t.dataset.action==='favorite')toggleFavorite(t.dataset.id)};$('drawer').onclick=e=>{const t=e.target.closest('[data-action]');if(!t)return;const {action,id}=t.dataset;if(action==='close')closeDrawer();if(action==='edit')openForm(id);if(action==='favorite')toggleFavorite(id);if(action==='delete')removeCase(id)};$('drawerMask').onclick=closeDrawer;document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closeModal(b.dataset.close));for(const id of ['auth','form','import','accessManage','password'])$(id+'Mask').addEventListener('click',e=>{if(e.target===$(id+'Mask'))closeModal(id)});$('addTop').onclick=()=>openForm();$('sideImport').onclick=$('importTop').onclick=()=>{if(!requireAdmin())return;openModal('import')};$('caseForm').addEventListener('submit',saveForm);$('casePlatform').onchange=toggleRating;$('openPlatformAdd').onclick=openPlatformAdd;$('cancelPlatformAdd').onclick=closePlatformAdd;$('confirmPlatformAdd').onclick=addPlatform;$('newPlatformName').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addPlatform()}});$('caseImage').onchange=async e=>{try{const file=e.target.files?.[0];if(!file)return;editingImage=await imgToData(file);$('imageHint').textContent='封面图片已处理，点击保存后上传。';toast('图片已压缩')}catch(err){toast(err.message,true)}};$('removeImage').onclick=()=>{editingImage='';$('caseImage').value='';$('imageHint').textContent='已移除封面（保存后生效）'};$('importFile').onchange=e=>readImport(e.target.files?.[0]);$('templateBtn').onclick=downloadTemplate;$('confirmImport').onclick=importCases;$('authBtn').onclick=authClick;
 $('gateLoginTab').onclick=()=>showGate('login');$('gateRegisterTab').onclick=()=>showGate('register');
 $('gateLoginForm').onsubmit=gateLogin;$('gateRegisterForm').onsubmit=gateRegister;$('gateApplyForm').onsubmit=gateApply;
 $('gateStatusRetry').onclick=()=>stageApply(currentRequest);$('gateStatusLogin').onclick=()=>showGate('login');$('gateStatusLogout').onclick=signOutPortal;$('gateApplyLogout').onclick=signOutPortal;
 $('accessManageBtn').onclick=async()=>{if(!isAdmin)return;openModal('accessManage');await loadRequests()};
 $('accountAddToggle').onclick=()=>{$('accountCreateForm').hidden=!$('accountCreateForm').hidden;clearShownAccountPassword();$('accountAddToggle').textContent=$('accountCreateForm').hidden?'＋ 新增员工账号':'收起新增表单'};$('accountCreateMode').onchange=syncAccountPasswordInputs;$('accountPasswordManual').onchange=syncAccountPasswordInputs;$('accountPasswordAuto').onchange=syncAccountPasswordInputs;$('accountHidePassword').onclick=clearShownAccountPassword;
 $('accountCreateForm').onsubmit=createEmployeeAccount;
 $('accountCopyPassword').onclick=async()=>{const value=$('accountResultPassword').value;if(!value)return;try{await navigator.clipboard.writeText(value);toast('初始密码已复制，请私下发送给对应员工')}catch{ $('accountResultPassword').select();toast('请手动复制选中的密码',true)}};
 $('passwordChangeBtn').onclick=()=>{if(!authUser)return;openModal('password')};$('passwordForm').onsubmit=changeOwnPassword;
 $('approvalFilter').onchange=renderRequests;$('approvalRefresh').onclick=loadRequests;
 $('approvalRows').onclick=e=>{const b=e.target.closest('[data-review]');if(b){reviewRequest(b.dataset.user,b.dataset.review);return}const reset=e.target.closest('[data-reset-user]');if(reset)resetEmployeeAccountPassword(reset.dataset.resetUser)};document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('authMask').classList.contains('on'))closeModal('auth');else if($('formMask').classList.contains('on'))closeModal('form');else if($('importMask').classList.contains('on'))closeModal('import');else closeDrawer()}})}
async function start(){
 bind();setRole();showGate('login','请先登录；首次访问需要申请并等待管理员审核。');
 if(!configured){showApplicantStatus('error','没有找到有效的 Supabase 项目 URL 和 Publishable Key，请联系管理员。');return}
 if(!window.supabase?.createClient){showApplicantStatus('error','无法加载 Supabase 云端组件，请检查网络或联系管理员。');return}
 try{
  cloud=window.supabase.createClient(cfg.supabaseUrl,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  await syncAccess(true);
  setInterval(async()=>{if(!document.hidden){await syncAccess(false);if(accessGranted){await loadCloud(false);await loadPlatforms(false)}if(isAdmin&&$('accessManageMask').classList.contains('on'))await loadRequests()}},15000);
  document.addEventListener('visibilitychange',async()=>{if(!document.hidden){await syncAccess(true)}});
  window.addEventListener('focus',async()=>{await syncAccess(false)});
 }catch(e){showApplicantStatus('error','连接初始化失败，请联系管理员。')}
}
start();
})();
