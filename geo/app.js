(function(){
'use strict';
const $ = s => document.querySelector(s);
const panelResult = $('#result'), intro = $('#intro');
const map = L.map('map', {zoomControl:false, attributionControl:true, minZoom:3, maxZoom:18, preferCanvas:true}).setView([35.5,104.5], 4);
function fitChina(){ const mobile=innerWidth<640; map.fitBounds([[18,73],[54,135]], {paddingTopLeft:[0, mobile?46:20], paddingBottomRight:[0, mobile?Math.min(innerHeight*0.38,340):0]}); }
setTimeout(fitChina, 250); window.addEventListener('resize', ()=>{ if(map.getZoom()<=5) fitChina(); });
L.control.zoom({position:'bottomright'}).addTo(map);
window.__diandiMap = map;

// ---------- 底图 ----------
const sat = L.tileLayer('https://webst0{s}.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}', {subdomains:'1234', maxZoom:18, attribution:'影像 © 高德地图'}).addTo(map);
const road = L.tileLayer('https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}', {subdomains:'1234', maxZoom:18, attribution:'地图 © 高德地图'});
let currentBase = 'sat';
const layerBtn = $('#btn-layer');
layerBtn.textContent = '卫星 · 切换地图';
layerBtn.addEventListener('click', () => {
  if (currentBase === 'sat') { map.removeLayer(sat); road.addTo(map); currentBase='road'; layerBtn.textContent='地图 · 切换卫星'; }
  else { map.removeLayer(road); sat.addTo(map); currentBase='sat'; layerBtn.textContent='卫星 · 切换地图'; }
});

// ---------- 数据 ----------
let provinces = null, provinceLayer = null, labelLayer = L.layerGroup().addTo(map), labelData = [], allLabels = [];
const MUNI=new Set(['110000','120000','310000','500000']);
const adminCache = new Map();
const adminOutline = L.layerGroup().addTo(map);
async function loadProvinces(){
  const r = await fetch('data/china_provinces.json'); provinces = await r.json();
  provinceLayer = L.geoJSON(provinces, {style:{color:'#ffffff', weight:1.1, opacity:.75, fill:false}, interactive:false}).addTo(map);
  labelData = provinces.features.map(f=>{ const p=f.properties; const c=p.centroid||p.center; return c?{lat:c[1],lng:c[0],name:p.name}:null; }).filter(Boolean);
  try{ const lr=await fetch('data/admin_labels.json'); allLabels=await lr.json(); }catch(e){ allLabels=[]; }
  window.__allLabels = allLabels;
  updateLabels();
}
function updateLabels(){
  labelLayer.clearLayers();
  const z=map.getZoom();
  if (z < 6){
    const skip=/^(北京市|天津市|上海市|香港特别行政区|澳门特别行政区)$/;
    const order=['新疆','西藏','内蒙古','青海','四川','黑龙江','甘肃','云南','广西','湖南','陕西','河北','吉林','湖北','广东','贵州','山东','山西','河南','安徽','江苏','浙江','福建','江西','辽宁','宁夏','海南','台湾'];
    const items=labelData.filter(d=>!skip.test(d.name)).sort((a,b)=>{
      const ia=order.findIndex(x=>a.name.startsWith(x)), ib=order.findIndex(x=>b.name.startsWith(x));
      return (ia<0?99:ia)-(ib<0?99:ib);
    });
    placeLabels(items,'province');
  } else {
    const muniD = z < 9;
    const items = allLabels.filter(d=>{
      if (muniD) return d.level==='city' || (d.level==='district' && MUNI.has(String(d.parent)));
      return d.level==='district';
    });
    placeLabels(items, muniD ? 'city' : 'district');
  }
  if (!map.hasLayer(labelLayer)) labelLayer.addTo(map);
}
function placeLabels(items, level){
  const boxes=[]; const bounds=map.getBounds();
  for (const d of items){
    if (!bounds.contains([d.lat,d.lon])) continue;
    const pt=map.latLngToContainerPoint([d.lat,d.lon]);
    const short=(d.name||'').replace(/(壮族自治区|回族自治区|维吾尔自治区|自治区|特别行政区|省|市)$/,'');
    if (!short) continue;
    const w=short.length*11+8, h=17;
    const box=[pt.x-w/2,pt.y-h/2,pt.x+w/2,pt.y+h/2];
    if (boxes.some(b=>!(box[2]<b[0]||box[0]>b[2]||box[3]<b[1]||box[1]>b[3]))) continue;
    boxes.push(box);
    L.marker([d.lat,d.lon], {icon:L.divIcon({className:'prov-label lbl-'+level,html:'<span>'+short+'</span>',iconSize:[w,h],iconAnchor:[w/2,h/2]}), interactive:false, keyboard:false}).addTo(labelLayer);
  }
}
map.on('zoomend', updateLabels);
map.on('moveend', updateLabels);

// ---------- 点击 ----------
const pinIcon = L.divIcon({className:'', html:'<div class="pin-dot"></div>', iconSize:[20,20], iconAnchor:[10,10]});
let pin = L.marker([0,0], {icon:pinIcon, keyboard:false});
let seq = 0;
map.on('click', e => query(e.latlng.lat, e.latlng.lng));
document.querySelectorAll('.quick button').forEach(b => b.addEventListener('click', () => {
  const lat=+b.dataset.lat, lng=+b.dataset.lng;
  map.flyTo([lat,lng], 7, {duration:1.1});
  setTimeout(()=>query(lat,lng), 1150);
}));

// ---------- 点在多边形内 ----------
function inRing(lng, lat, ring){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const xi=ring[i][0], yi=ring[i][1], xj=ring[j][0], yj=ring[j][1];
    const hit=((yi>lat)!=(yj>lat)) && (lng < (xj-xi)*(lat-yi)/(yj-yi)+xi);
    if(hit) inside=!inside;
  }
  return inside;
}
function inPolygon(lng, lat, coords){
  if (!coords || !coords.length) return false;
  let inside=false;
  for (const poly of coords){
    if (!poly || !poly.length) continue;
    if (inRing(lng,lat,poly[0])) {
      let hole=false;
      for (let k=1;k<poly.length;k++) if (inRing(lng,lat,poly[k])) { hole=true; break; }
      if (!hole) { inside=true; break; }
    }
  }
  return inside;
}
function findFeature(fc, lng, lat){
  if(!fc || !fc.features) return null;
  for (const f of fc.features){
    const g=f.geometry; if(!g) continue;
    let ok=false;
    if(g.type==='Polygon') ok = inPolygon(lng,lat,g.coordinates);
    else if(g.type==='MultiPolygon') ok = inPolygon(lng,lat,g.coordinates);
    if(ok) return f;
  }
  return null;
}
async function getProvAdmin(adcode){
  if (adminCache.has(adcode)) return adminCache.get(adcode);
  const p = fetch(`data/admin/prov_${adcode}.json`).then(r=>r.ok?r.json():null).catch(()=>null);
  adminCache.set(adcode,p);
  const v=await p; if(!v) adminCache.delete(adcode);
  return v;
}
async function resolveAdmin(lat,lng){
  if(!provinces) await loadProvinces();
  const chain=[]; let failed=false, cityGeom=null, distGeom=null;
  let f=findFeature(provinces,lng,lat);
  if(!f) return {chain,failed};
  chain.push(f.properties);
  const provCode=f.properties.adcode;
  if(!f.properties.childrenNum) return {chain,failed};
  const pa=await getProvAdmin(provCode);
  if(!pa){ failed=true; return {chain,failed}; }
  // municipalities: children are districts
  const children=pa.children||[];
  const cityFeat=children.length && String(children[0].properties.level)==='city';
  if (cityFeat){
    const cf=children.find(x=>x.geometry && pointInFeature(x,lng,lat));
    if(!cf){ failed=true; return {chain,failed}; }
    chain.push(cf.properties); cityGeom=cf.geometry;
    const arr=(pa.sub||{})[String(cf.properties.adcode)]||[];
    if(arr.length){
      const df=arr.find(x=>x.geometry && pointInFeature(x,lng,lat));
      if(df){ chain.push(df.properties); distGeom=df.geometry; } else failed=true;
    }
  } else {
    const df=children.find(x=>x.geometry && pointInFeature(x,lng,lat));
    if(df){ chain.push(df.properties); distGeom=df.geometry; }
    else { failed=true; }
  }
  return {chain,failed,cityGeom,distGeom};
}
function pointInFeature(f,lng,lat){
  const g=f.geometry; if(!g) return false;
  if(g.type==='Polygon') return inPolygon(lng,lat,g.coordinates);
  if(g.type==='MultiPolygon') return inPolygon(lng,lat,g.coordinates);
  return false;
}

// ---------- 高程与地形 ----------
const OFFS=[0,1,-1,2,-2].flatMap(()=>[]); // noop
function offsets(){
  const d=0.08; return [[0,0],[d,0],[-d,0],[0,d],[0,-d],[d,d],[d,-d],[-d,d],[-d,-d]];
}
async function getElevation(lat,lng){
  const pts=offsets().map(([dx,dy])=>[lat+dy,lng+dx]);
  const la=pts.map(p=>p[0].toFixed(4)).join(','), lo=pts.map(p=>p[1].toFixed(4)).join(',');
  const r=await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${la}&longitude=${lo}`);
  if(!r.ok) throw new Error('elev '+r.status);
  const j=await r.json(); const vals=j.elevation||[];
  const elev=vals[0], land=vals.filter(v=>v>0);
  const use=land.length>=5?land:vals;
  const relief=Math.max(...use)-Math.min(...use);
  return {elev, relief};
}
function terrainType(elev, relief){
  if (elev<200 && relief<80) return '平原';
  if (elev<500 && relief<200) return '丘陵 / 台地';
  if (elev>=500 && relief<200) return '高原';
  if (elev>=500 && relief>=200) return '山地';
  return '低山丘陵';
}

// ---------- 柯本气候栅格 ----------
let kgBytes=null;
if (window.KG_DATA && KG_DATA.data){
  try{ const bin=atob(KG_DATA.data); kgBytes=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) kgBytes[i]=bin.charCodeAt(i);}catch(e){}
}
const KOPPEN={1:['Af','热带雨林气候'],2:['Am','热带季风气候'],3:['As','热带草原气候（夏干）'],4:['Aw','热带草原气候（冬干）'],5:['BS','草原气候（半干旱）'],6:['BW','沙漠气候（干旱）'],7:['Cs','地中海气候（夏干）'],8:['Cw','亚热带 / 暖温带季风（冬干）'],9:['Cf','温暖湿润气候（全年湿润）'],10:['Ds','冷温带气候（夏干）'],11:['Dw','冷温带气候（冬干）'],12:['Df','冷温带湿润气候'],13:['ET','苔原气候（高寒）'],14:['EF','冰原气候']};
function lookupKoppen(lat,lng){
  if(!kgBytes) return null;
  const {lon0,lat0,w,h,step}=window.KG_DATA;
  if(lng<lon0||lat>lat0) return null;
  const c=Math.floor((lng-lon0)/step), r=Math.floor((lat0-lat)/step);
  if(c<0||c>=w||r<0||r>=h) return null;
  const v=kgBytes[r*w+c];
  return v?{v, code:KOPPEN[v] ? KOPPEN[v][0] : 'K'+v, name:KOPPEN[v] ? KOPPEN[v][1] : '未知'}:null;
}

// ---------- 气温降水 ----------
const MONTHS=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const MDAYS=[31,28,31,30,31,30,31,31,30,31,30,31];
async function getClimate(lat,lng){
  const url=`https://power.larc.nasa.gov/api/temporal/climatology/point?parameters=T2M,PRECTOTCORR&community=AG&longitude=${lng.toFixed(3)}&latitude=${lat.toFixed(3)}&format=JSON`;
  const r=await fetch(url); if(!r.ok) throw new Error('power '+r.status);
  const j=await r.json(); const p=j.properties.parameter;
  const T=MONTHS.map(m=>p.T2M[m]), P=MONTHS.map(m=>p.PRECTOTCORR[m]);
  const precipAnnual=Math.max(0,(p.PRECTOTCORR.ANN||0)*365.25);
  const coldest=Math.min(...T);
  const summer=P[5]+P[6]+P[7], psum=P.reduce((a,b)=>a+b,0)||1;
  const summerShare=summer/psum;
  let gdd=0; T.forEach((t,i)=>{ const f=Math.max(0,Math.min(1,(t-5)/10)); if(t>0) gdd+=t*MDAYS[i]*f; });
  const annualMean=T.reduce((a,b)=>a+b,0)/12;
  return {T,P,precipAnnual,coldest,summerShare,gdd,annualMean};
}
function dryWet(precip){
  if (precip>800) return '湿润区';
  if (precip>=400) return '半湿润区';
  if (precip>=200) return '半干旱区';
  return '干旱区';
}
function tempZone(clim, highland){
  if (highland) return '高原气候区';
  if (clim.coldest>=17) return '热带';
  if (clim.coldest>0) return '亚热带';
  if (clim.annualMean<10 && clim.gdd<4200) return '中温带';
  if (clim.gdd>=3400) return '暖温带';
  if (clim.gdd>=1600) return '中温带';
  return '寒温带';
}

// ---------- 查询 ----------
function fmt(n,d=0){ return (n==null||isNaN(n))?'—':Number(n).toFixed(d); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
async function query(lat,lng){
  const my=++seq;
  if (!map.hasLayer(pin)) pin.addTo(map);
  pin.setLatLng([lat,lng]);
  intro.classList.add('hidden'); panelResult.classList.remove('hidden');
  panelResult.innerHTML=`<div class="loading"><span class="spinner"></span><span>正在读取行政区划、地形与气候数据…</span></div>`;
  const [adminR, elevR, climR] = await Promise.allSettled([resolveAdmin(lat,lng), getElevation(lat,lng), getClimate(lat,lng)]);
  if (my!==seq) return;
  const admin = adminR.status==='fulfilled' ? adminR.value : {chain:[]};
  adminOutline.clearLayers();
  if (admin.cityGeom) L.geoJSON({type:'Feature',geometry:admin.cityGeom,properties:{}},{style:{color:'#2b5bff',weight:2,opacity:.95,dashArray:'7 5',fillColor:'#2b5bff',fillOpacity:.035},interactive:false}).addTo(adminOutline);
  if (admin.distGeom) L.geoJSON({type:'Feature',geometry:admin.distGeom,properties:{}},{style:{color:'#ff8a00',weight:2.4,opacity:.95,dashArray:'4 4',fillColor:'#ff8a00',fillOpacity:.04},interactive:false}).addTo(adminOutline);
  const chain = admin.chain || [];
  const failed = !!admin.failed;
  const last = chain.length ? chain[chain.length-1] : null;
  const prov = chain[0] ? chain[0].name : '';
  const provFeat = chain[0] || {};
  const cityFeat = chain.find(x=>String(x.level)==='city');
  const distFeat = chain.find(x=>String(x.level)==='district');
  const isMuni = /^(北京市|天津市|上海市|重庆市)$/.test(prov);
  const cityName = cityFeat ? cityFeat.name : (isMuni ? prov + '（直辖市）' : (failed && provFeat.childrenNum ? '加载失败' : '—'));
  const distName = distFeat ? distFeat.name : (failed && provFeat.childrenNum ? '加载失败' : (chain[1] && String(chain[1].level)==='district' ? chain[1].name : '—'));
  const elevObj = elevR.status==='fulfilled' ? elevR.value : null;
  const clim = climR.status==='fulfilled' ? climR.value : null;
  const kg = lookupKoppen(lat,lng);
  const highland = /西藏|青海/.test(prov) || (elevObj && elevObj.elev>=3000 && kg && /^E/.test(kg.code));
  let climateText='—', tz='—', dw='—', notes=[];
  if (clim){
    if (highland) climateText='高原山地气候';
    else if (clim.coldest>=17 && clim.precipAnnual>1000) climateText='热带季风气候';
    else if (clim.coldest>0 && clim.precipAnnual>800) climateText='亚热带季风气候';
    else if (clim.precipAnnual<400) climateText='温带大陆性气候';
    else if (clim.coldest<0) climateText='温带季风气候';
    else climateText='亚热带季风气候';
    tz = tempZone(clim, highland);
    dw = dryWet(clim.precipAnnual);
  }
  if (!chain.length) notes.push('未在省级边界内命中（可能点到境外或海上）');
  if (elevR.status!=='fulfilled') notes.push('高程数据获取失败');
  if (climR.status!=='fulfilled') notes.push('气候统计获取失败');
  const title = last ? last.name : '未定位到行政区';
  const sub = chain.length>1 ? chain.map(x=>x.name).join(' → ') : (last ? (last.name||'') : '海上 / 境外');
  const terr = elevObj ? terrainType(elevObj.elev, elevObj.relief) : '—';
  const facts = [
    ['地形类型（DEM 估算）', terr, elevObj?`海拔约 ${fmt(elevObj.elev)} m · 周边约 8 km 高差 ${fmt(elevObj.relief)} m`:'—'],
    ['气候类型（教材口径估算）', climateText, clim?`最冷月均温 ${fmt(clim.coldest,1)}℃ · 年降水约 ${fmt(clim.precipAnnual)} mm`:'—'],
    ['柯本气候分类（FAO）', kg?`${kg.code} · ${kg.name}`:'—', 'GAEZ v5 · 2001–2020 · 10 km 栅格'],
    ['温度带（≥10℃积温估算）', tz, clim?`积温约 ${fmt(clim.gdd)} ℃·d`:'—'],
    ['干湿区（年降水估算）', dw, clim?`6—8 月降水占全年 ${Math.round((clim.summerShare||0)*100)}%`:'—']
  ];
  let html = `<div class="result-head"><div class="eyebrow">${last?'点击位置':'位置'}</div><h1>${esc(title)}</h1><div class="sub">${esc(sub||'—')}</div>
    <div class="coord-strip"><span class="pill blue">${lat.toFixed(5)}°N, ${lng.toFixed(5)}°E</span>${elevObj?`<span class="pill green">海拔 ${fmt(elevObj.elev)} m</span>`:''}${kg?`<span class="pill">柯本 ${esc(kg.code)}</span>`:''}</div></div>
    <div class="admin3">
      <div><span>省</span><b>${esc(prov||'—')}</b>${provFeat.adcode?`<i>${provFeat.adcode}</i>`:''}</div>
      <div><span>市</span><b>${esc(cityName)}</b></div>
      <div><span>区县</span><b>${esc(distName)}</b>${distFeat&&distFeat.adcode?`<i>${distFeat.adcode}</i>`:''}</div>
    </div>
    ${failed?`<button class="retry-btn" id="retry-admin" type="button">市/区县边界加载失败，点此重试</button>`:''}
    <div class="facts">`;
  facts.forEach((f,i)=>{
    html += `<div class="fact"><div class="k">${f[0]}</div><div class="v">${esc(f[1])}</div><div class="n">${esc(f[2])}</div></div>`;
  });
  html += `</div>`;
  if (notes.length) html += `<div class="sources">${notes.map(esc).join('；')}</div>`;
  html += `<div class="sources"><b>来源</b>：行政区划 DataV（高德）；气候 FAO GAEZ v5 Köppen · NASA POWER；高程 Open-Meteo DEM 90 m；底图 © 高德地图。<br>气候/地形为估算值，分界线附近可能偏差；行政边界以自然资源部标准地图为准。</div>`;
  panelResult.innerHTML = html;
  const rb=document.getElementById('retry-admin'); if(rb) rb.addEventListener('click',()=>query(lat,lng));
}

// ---------- 弹窗 / 图例 ----------
$('#btn-method').addEventListener('click', ()=> $('#method').classList.remove('hidden'));
$('#btn-method-close').addEventListener('click', ()=> $('#method').classList.add('hidden'));
$('#method').addEventListener('click', e=>{ if(e.target.id==='method') $('#method').classList.add('hidden'); });
const legend=$('#legend');
function showLegend(t){ legend.textContent=t; legend.classList.add('show'); clearTimeout(showLegend._t); showLegend._t=setTimeout(()=>legend.classList.remove('show'), 4000); }

loadProvinces().then(()=>{ showLegend('卫星底图 © 高德地图 · 边界 DataV · 气候 FAO / NASA'); }).catch(e=>{ showLegend('行政边界加载失败，请检查网络'); });
window.__diandiQuery = query; // 调试/自动化
})();
