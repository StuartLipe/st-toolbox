let CONFIG = null;
let currentGroup = 0;
let selected = new Set();
let busy = false;

const $ = (id) => document.getElementById(id);
const groupsEl = $('groups');
const itemsEl = $('items');
const logEl = $('log');
const statusEl = $('status');
const progressEl = $('progress');

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function log(msg, cls) {
  const line = document.createElement('div');
  line.textContent = msg;
  if (cls) line.className = cls;
  logEl.appendChild(line);
  logEl.scrollTop = logEl.scrollHeight;
}
function setStatus(msg) { statusEl.textContent = msg; }
function setProgress(pct) { progressEl.style.width = Math.max(0, Math.min(100, pct)) + '%'; }

function badgeClass(type) {
  return ['winget','url','page','mas','ps'].includes(type) ? type : '';
}
function typeLabel(type) {
  return ({ winget:'WINGET', url:'DOWNLOAD', page:'PAGINA', mas:'ATIVACAO', ps:'SCRIPT' })[type] || type.toUpperCase();
}

function renderGroups() {
  groupsEl.innerHTML = '';
  CONFIG.groups.forEach((g, i) => {
    const el = document.createElement('div');
    el.className = 'group' + (i === currentGroup ? ' active' : '');
    el.innerHTML = `<span class="dot"></span><span class="gname">${esc(g.name)}</span><span class="count">${g.items.length}</span>`;
    el.onclick = () => { currentGroup = i; const dp=$('detectPanel'); if(dp) dp.style.display='none'; renderGroups(); renderItems(); };
    groupsEl.appendChild(el);
  });
}

function getFilteredItems() {
  const g = CONFIG.groups[currentGroup];
  const q = $('search').value.trim().toLowerCase();
  return g.items.filter(it => !q || (it.name + ' ' + (it.note||'') + ' ' + (it.wingetId||'')).toLowerCase().includes(q));
}

function renderItems() {
  const g = CONFIG.groups[currentGroup];
  const pb = $('profileBar');
  if (pb) pb.style.display = (g.name === 'Apps') ? 'flex' : 'none';
  $('groupTitle').textContent = g.name;
  $('groupSub').textContent = g.items.length + ' itens. Marque varios para instalar em lote, ou use os botoes de cada item.';
  const list = getFilteredItems();
  if (!list.length) { itemsEl.innerHTML = '<div class="empty">Nenhum item encontrado.</div>'; return; }
  let html = '';
  let lastSection = null;
  for (const it of list) {
    const sec = it.section || null;
    if (sec && sec !== lastSection) {
      const secColors = {
        'Discord':'#8ea1ff',
        'Navegadores':'#ffb86b',
        'Comunicação / Jogos':'#7cc7ff',
        'Utilitários':'#7fd7a8',
        'Dev / Programação':'#c89bff',
        'Periféricos':'#ff9ecf',
        'Ferramentas':'#ffd36a'
      };
      const c = secColors[sec] || '#7fd7a8';
      html += `<div style="margin:16px 2px 8px;padding:10px 12px;color:${c};font-size:13px;font-weight:800;letter-spacing:.9px;text-transform:uppercase;border-left:4px solid ${c};background:rgba(255,255,255,0.03);border-radius:6px">${esc(sec)}</div>`;
      lastSection = sec;
    }
    if (!sec) lastSection = null;
    const on = selected.has(it.id);
    html += `
      <div class="card" data-id="${esc(it.id)}">
        <div class="check ${on ? 'on' : ''}" data-check="${esc(it.id)}" title="Selecionar para lote"></div>
        <div>
          <div class="card-name">${esc(it.name)}</div>
          <div class="card-note">${esc(it.note || '')}</div>
          <div class="meta">
            <span class="badge ${badgeClass(it.type)}">${esc(typeLabel(it.type))}</span>
            ${it.wingetId ? `<span class="badge">${esc(it.wingetId)}</span>` : ''}
          </div>
        </div>
        <div class="card-actions">
          ${(it.officialUrl) ? `<button class="icon-btn keep-compact" data-official="${esc(it.id)}">${esc(it.officialLabel || 'Site oficial')}</button>` : ''}
          ${(it.type==='url' && it.url) ? `<button class="icon-btn" data-open="${esc(it.id)}">Abrir</button>` : ''}
          ${(it.type==='url' || it.type==='winget') ? `<button class="icon-btn" data-dl="${esc(it.id)}">${it.type==='winget' ? 'Baixar (manual)' : 'So baixar'}</button>` : ''}
          <button class="icon-btn green primary-action" data-run="${esc(it.id)}">${it.type === 'page' ? 'Abrir pagina' : it.type === 'mas' || it.type === 'ps' ? 'Executar' : (it.type==='winget' ? 'Instalar (winget rápido)' : 'Instalar')}</button>
        </div>
      </div>`;
  }
  itemsEl.innerHTML = html;

  itemsEl.querySelectorAll('[data-check]').forEach(el => el.onclick = () => {
    const id = el.getAttribute('data-check');
    if (selected.has(id)) selected.delete(id); else selected.add(id);
    renderItems();
  });
  itemsEl.querySelectorAll('[data-open]').forEach(el => el.onclick = () => openItem(el.getAttribute('data-open')));
  itemsEl.querySelectorAll('[data-official]').forEach(el => el.onclick = () => { const it=findItem(el.getAttribute('data-official')); if(it?.officialUrl) window.stur.openUrl(it.officialUrl); });
  itemsEl.querySelectorAll('[data-dl]').forEach(el => el.onclick = () => runItem(el.getAttribute('data-dl'), true));
  itemsEl.querySelectorAll('[data-run]').forEach(el => el.onclick = () => runItem(el.getAttribute('data-run'), false));
}


function uiConfirm(message, opts={}){
  return new Promise((resolve)=>{
    const modal=$('modal'); if(!modal){ resolve(window.confirm(message)); return; }
    $('modalTitle').textContent = opts.title || 'Confirmar';
    $('modalMsg').textContent = message;
    const ok=$('modalOk'); const cancel=$('modalCancel');
    ok.textContent = opts.okText || 'Confirmar';
    cancel.textContent = opts.cancelText || 'Cancelar';
    cancel.style.display = opts.hideCancel ? 'none' : '';
    modal.style.display='flex';
    const cleanup=(v)=>{ modal.style.display='none'; ok.onclick=null; cancel.onclick=null; modal.onclick=null; document.onkeydown=null; resolve(v); };
    ok.onclick=()=>cleanup(true);
    cancel.onclick=()=>cleanup(false);
    modal.onclick=(e)=>{ if(e.target===modal && !opts.hideCancel) cleanup(false); };
    document.onkeydown=(e)=>{ if(e.key==='Escape' && !opts.hideCancel) cleanup(false); if(e.key==='Enter') cleanup(true); };
  });
}
function uiAlert(message, title='Aviso'){
  return uiConfirm(message,{title, okText:'OK', hideCancel:true});
}
function findItem(id) {
  for (const g of CONFIG.groups) for (const it of g.items) if (it.id === id) return it;
  return null;
}

function openItem(id) {
  const it = findItem(id); if (!it) return;
  if (it.url) window.stur.openUrl(it.url);
  else if (it.type === 'winget' && it.wingetId) window.stur.openUrl('https://winget.run/pkg/' + it.wingetId.replace(/\./g, '/'));
  else log('Sem URL para abrir: ' + it.name);
}

async function runItem(id, downloadOnly) {
  const it = findItem(id); if (!it) return;
  if (busy) { log('Aguarde: ja existe uma operacao em andamento.'); return; }
  busy = true; cancelRequested = false; setButtons(true);
  setStatus((downloadOnly ? 'Baixando: ' : 'Instalando: ') + it.name);
  log('> ' + (downloadOnly ? 'Baixar: ' : 'Instalar: ') + it.name);
  try {
    const res = await window.stur.runItem(it, downloadOnly);
    if (res && res.cancelled) { log('Cancelado: ' + it.name, 'err'); setStatus('Cancelado.'); }
    else if (res && res.ok === false) { log('FALHOU: ' + (res.error || 'erro desconhecido'), 'err'); setStatus('Falhou: ' + it.name); }
    else { setStatus('Concluido: ' + it.name); }
  } catch (e) {
    const msg = String(e && e.message || e);
    if (msg.toLowerCase().includes('cancel')) { log('Cancelado: ' + it.name, 'err'); setStatus('Cancelado.'); }
    else { log('ERRO: ' + msg, 'err'); setStatus('Erro: ' + it.name); }
  } finally {
    busy = false; cancelRequested = false; setButtons(false); setProgress(0);
  }
}

async function runSelected() {
  const ids = [...selected];
  if (!ids.length) { await uiAlert('Marque os itens (checkbox) que voce quer instalar.'); return; }
  if (!(await uiConfirm('Instalar ' + ids.length + ' item(ns) selecionado(s)?', {title:'Instalar selecionados', okText:'Instalar'}))) return;
  await runList(ids.map(findItem).filter(Boolean), false, 'selecionados');
}

async function runGroup(downloadOnly) {
  const g = CONFIG.groups[currentGroup];
  const items = g.items.slice();
  const label = downloadOnly ? 'Baixar tudo' : 'Instalar tudo';
  if (!(await uiConfirm(label + ' de "' + g.name + '"?\n\n' + items.length + ' item(ns).', {title: label, okText: downloadOnly ? 'Baixar' : 'Instalar'}))) return;
  await runList(items, downloadOnly, g.name);
}

async function runList(items, downloadOnly, label) {
  if (busy) { log('Aguarde: ja existe uma operacao em andamento.'); return; }
  busy = true; cancelRequested = false; setButtons(true);
  log('=== INICIO: ' + label + ' (' + items.length + ' itens) ===');
  let ok = 0, fail = 0;
  for (const it of items) {
    if (cancelRequested) { log('Lote cancelado pelo usuario.'); break; }
    setStatus((downloadOnly ? 'Baixando: ' : 'Processando: ') + it.name);
    log('> ' + it.name);
    try {
      const res = await window.stur.runItem(it, downloadOnly);
      if (res && res.cancelled) { fail++; log('Cancelado: ' + it.name, 'err'); break; }
      if (res && res.ok === false) { fail++; log('FALHOU: ' + (res.error || ''), 'err'); }
      else ok++;
    } catch (e) {
      const msg = String(e && e.message || e);
      fail++; log('ERRO: ' + msg, 'err');
      if (msg.toLowerCase().includes('cancel') || cancelRequested) break;
    }
  }
  busy = false; cancelRequested = false; setButtons(false); setProgress(0);
  setStatus('Concluido: ' + ok + ' ok, ' + fail + ' falha(s).');
  log('=== FIM: ' + ok + ' ok, ' + fail + ' falha(s) ===');
}

let cancelRequested = false;
function setButtons(disabled) {
  document.querySelectorAll('button').forEach(b => {
    if (b.id === 'btnCancel') { b.disabled = false; b.style.display = disabled ? '' : 'none'; return; }
    b.disabled = disabled;
  });
  $('search').disabled = disabled;
  const c=$('btnCancel'); if(c){ c.style.display = disabled ? '' : 'none'; }
}

async function init() {
  try {
    const { config, path } = await window.stur.getConfig();
    CONFIG = config;
    document.querySelector('.logo').innerHTML = 'STUR <span>Toolbox</span>';
    document.title = config.name || 'STUR Toolbox';
    renderGroups();
    renderItems();
    log('Config carregada: ' + path);
    log('Pronto. PC: ' + (navigator.userAgentData?.platform || navigator.platform || 'Windows'));
  } catch (e) {
    log('ERRO ao carregar config.json: ' + e.message, 'err');
    itemsEl.innerHTML = '<div class="empty">Erro ao carregar config.json. Coloque o config.json na mesma pasta do programa.</div>';
  }

  window.stur.onLog((msg) => log(msg, /ERRO|FALHOU|ERR:/.test(msg) ? 'err' : null));
  window.stur.onProgress((p) => {
    if (typeof p.pct === 'number') setProgress(p.pct);
    if (p.got && p.total) {
      setStatus('Baixando ' + (p.name||'') + ' ... ' + p.pct + '% (' + Math.round(p.got/1024/1024) + ' MB)');
    } else if (typeof p.pct === 'number') {
      setStatus((p.text ? p.text : ((p.name||'Instalando') + ' ... ' + p.pct + '%')));
    }
  });
  if (window.stur.onStatus) window.stur.onStatus((p) => {
    if (p && p.text) setStatus(p.text);
  });

  $('search').addEventListener('input', renderItems);
  $('btnDownloads').onclick = () => window.stur.openDownloads();
  const btnView = $('btnView');
  const applyView = () => {
    const compact = localStorage.getItem('stur_view') === 'compact';
    document.body.classList.toggle('compact', compact);
    if (btnView) btnView.textContent = compact ? 'Modo detalhado' : 'Modo compacto';
  };
  if (btnView) btnView.onclick = () => { localStorage.setItem('stur_view', localStorage.getItem('stur_view') === 'compact' ? 'full' : 'compact'); applyView(); };
  applyView();

  const presets = {
    pfBasic: ['chrome','7zip','sumatrapdf','vlc','whatsapp','discord-stable'],
    pfOffice: ['chrome','7zip','sumatrapdf','adobe-reader','libreoffice','anydesk','rustdesk','google-drive','teamviewer','zoom'],
    pfGamer: ['chrome','discord-stable','steam','epic','nvidia-app','logi-ghub','obs','7zip'],
    pfTech: ['chrome','firefox','7zip','anydesk','rustdesk','crd-host','hwinfo','cpuz','crystaldisk','rufus','ventoy','treesize','winscp','putty','advanced-ip-scanner','vscode','git','node-lts','notepadpp','powertoys']
  };
  function applyPreset(ids){
    selected.clear();
    for (const id of ids){ if (findItem(id)) selected.add(id); }
    // switch to Apps group for visibility
    const appsIdx = CONFIG.groups.findIndex(g=>g.name==='Apps');
    if (appsIdx >= 0) { currentGroup = appsIdx; renderGroups(); renderItems(); }
    else renderItems();
    setStatus('Perfil aplicado: ' + ids.filter(id=>findItem(id)).length + ' itens selecionados.');
  }
  Object.keys(presets).forEach(k=>{ const b=$(k); if(b) b.onclick=()=>applyPreset(presets[k]); });
  const pfClear = $('pfClear'); if (pfClear) pfClear.onclick = ()=>{ selected.clear(); renderItems(); setStatus('Seleção limpa.'); };
  $('btnRunSelected').onclick = runSelected;
  $('btnDownloadAll').onclick = () => runGroup(true);
  $('btnInstallAll').onclick = () => runGroup(false);
  $('btnDetect').onclick = detectPC;
  const btnToggleLog = $('btnToggleLog');
  btnToggleLog.onclick = () => {
    const log = $('log');
    const hidden = log.style.display === 'none';
    log.style.display = hidden ? '' : 'none';
    btnToggleLog.textContent = hidden ? 'Ocultar log' : 'Mostrar log';
    document.querySelector('.bottom').style.gridTemplateRows = hidden ? 'auto 1fr' : 'auto';
    document.querySelector('.app').style.gridTemplateRows = hidden ? '72px 1fr 180px' : '72px 1fr auto';
  };
}

init();


function norm(x){ return String(x||'').toLowerCase(); }

function recommendIds(info){
  const ids = new Set();
  const cpu = norm(info?.cpu?.Name);
  const gpuNames = (info?.gpus||[]).map(g=>norm(g.Name)).join(' ');
  const base = norm(info?.baseboard?.Manufacturer) + ' ' + norm(info?.baseboard?.Product);
  const nets = (info?.net||[]).map(n=>norm(n.Name)+' '+norm(n.Manufacturer)).join(' ');
  const probs = (info?.problems||[]).map(p=>norm(p.Name)+' '+norm(p.PNPClass)+' '+norm(p.DeviceID)+' '+norm(p.Manufacturer)).join(' ');
  const all = [cpu,gpuNames,base,nets,probs].join(' ');

  const isIntel = cpu.includes('intel') || base.includes('intel');
  const isAmdCpu = cpu.includes('amd') || cpu.includes('ryzen');
  const hasNvidia = all.includes('nvidia') || all.includes('geforce') || all.includes('rtx') || all.includes('gtx');
  const hasAmdGpu = all.includes('radeon') || (gpuNames.includes('amd'));
  const hasIntelGpu = all.includes('intel') && (all.includes('uhd') || all.includes('iris') || all.includes('graphics') || all.includes('arc'));
  const hasRealtek = all.includes('realtek');

  if (hasNvidia) ['nvidia-app','nvidia-driver-page','nvidia-app-tool','ddu'].forEach(id=>ids.add(id));
  if (hasAmdGpu) ['amd-adrenalin','ddu'].forEach(id=>ids.add(id));
  if (hasIntelGpu || (isIntel && (probs.includes('display') || probs.includes('video')))) ['intel-graphics','intel-dsa'].forEach(id=>ids.add(id));
  if (isIntel) ['intel-dsa','intel-chipset','intel-wifi','intel-ethernet'].forEach(id=>ids.add(id));
  if (isAmdCpu) ['amd-chipset-b550','gigabyte-b550m-support'].forEach(id=>ids.add(id));
  if (base.includes('gigabyte')) ['gigabyte-b550m-support','realtek-audio-gigabyte','realtek-lan-gigabyte'].forEach(id=>ids.add(id));
  if (hasRealtek) ['realtek-lan-gigabyte','realtek-audio-gigabyte','realtek-generic'].forEach(id=>ids.add(id));

  // problem-based hints
  if (probs.includes('network') || probs.includes('ethernet') || probs.includes('wireless') || probs.includes('wi-fi')) {
    if (isIntel) ['intel-dsa','intel-wifi','intel-ethernet'].forEach(id=>ids.add(id));
    if (hasRealtek) ['realtek-lan-gigabyte','realtek-generic'].forEach(id=>ids.add(id));
  }
  if (probs.includes('audio') || probs.includes('sound')) {
    if (hasRealtek || base.includes('gigabyte')) ['realtek-audio-gigabyte'].forEach(id=>ids.add(id));
  }
  if (probs.includes('smbus') || probs.includes('chipset') || probs.includes('pci device')) {
    if (isIntel) ['intel-dsa','intel-chipset'].forEach(id=>ids.add(id));
    if (isAmdCpu) ['amd-chipset-b550','gigabyte-b550m-support'].forEach(id=>ids.add(id));
  }

  // apenas drivers / apps de driver
  if (hasNvidia || hasAmdGpu || hasIntelGpu) { /* já adicionados acima */ }
  if (probs.includes('usb') || probs.includes('bluetooth')) { if (isIntel) ids.add('intel-dsa'); }
  if (base.includes('gigabyte')) { ids.add('gigabyte-b550m-support'); }
  return ids;
}

async function detectPC(){
  const panel = $('detectPanel');
  panel.style.display = 'block';
  panel.innerHTML = '<div style="color:#8aa197">Detectando hardware do PC...</div>';
  setStatus('Detectando hardware...');
  try {
    const info = await window.stur.detectHardware();
    const cpu = info?.cpu?.Name || info?.cpu?.name || 'Desconhecido';
    const gpus = (info?.gpus||[]).map(g=>g.Name||g.name).filter(Boolean);
    const base = [info?.baseboard?.Manufacturer, info?.baseboard?.Product].filter(Boolean).join(' ');
    const ram = info?.ram_gb ? info.ram_gb + ' GB' : '?';
    const os = [info?.os?.Caption, info?.os?.OSArchitecture].filter(Boolean).join(' ');
    const nets = (info?.net||[]).map(n=>n.Name||n.name).filter(Boolean);
    const problems = (info?.problems||[]).filter(p=>p && (p.Name || p.DeviceID));
    const ins = info?.installed || {};

    function itemById(id){ for (const g of CONFIG.groups) for (const it of g.items) if (it.id===id) return it; return null; }
    function installedFor(id){
      if (id==='nvidia-app') return ins.nvidiaApp || ins.geforceExperience;
      if (id==='nvidia-app-tool') return ins.nvidiaApp || ins.geforceExperience;
      if (id==='intel-dsa') return ins.intelDsa;
      if (id==='amd-adrenalin') return ins.amdAdrenalin;
      return false;
    }

    const rec = recommendIds(info);
    const recItems = [];
    for (const g of CONFIG.groups) for (const it of g.items) if (rec.has(it.id)) recItems.push(it);

    const gpuTxt = gpus.join(' ').toLowerCase();
    const cpuTxt = cpu.toLowerCase();
    const probTxt = problems.map(p=>norm(p.Name)+' '+norm(p.PNPClass)+' '+norm(p.DeviceID)).join(' ');

    // status checklist
    const checks = [];
    if (gpuTxt.includes('nvidia') || gpuTxt.includes('geforce') || gpuTxt.includes('rtx') || gpuTxt.includes('gtx')) {
      checks.push({ label:'Driver/App NVIDIA', ok: !!(ins.nvidiaApp || ins.geforceExperience || ins.nvidiaControlPanel), detail: ins.nvidiaApp ? 'NVIDIA App encontrado' : (ins.geforceExperience ? 'GeForce Experience encontrado' : (ins.nvidiaControlPanel ? 'Painel NVIDIA encontrado (considere NVIDIA App)' : 'Não detectado')), itemId: 'nvidia-app' });
    }
    if (gpuTxt.includes('amd') || gpuTxt.includes('radeon')) {
      checks.push({ label:'AMD Adrenalin', ok: !!ins.amdAdrenalin, detail: ins.amdAdrenalin ? 'Encontrado' : 'Não detectado', itemId:'amd-adrenalin' });
    }
    if (cpuTxt.includes('intel') || (gpuTxt.includes('intel'))) {
      checks.push({ label:'Intel DSA / Driver Intel', ok: !!ins.intelDsa, detail: ins.intelDsa ? 'Intel DSA encontrado' : 'Não detectado', itemId:'intel-dsa' });
    }
    if (cpuTxt.includes('amd') || cpuTxt.includes('ryzen')) {
      checks.push({ label:'Chipset AMD (B550/AM4)', ok: null, detail:'Verificar manualmente (página do fabricante)', itemId:'amd-chipset-b550' });
    }
    if (base.toLowerCase().includes('gigabyte')) {
      checks.push({ label:'Drivers da placa-mãe (Gigabyte)', ok: null, detail:'Áudio/Rede/Chipset pela página da Gigabyte', itemId:'gigabyte-b550m-support' });
    }
    if (probTxt.includes('network') || probTxt.includes('ethernet') || probTxt.includes('realtek')) {
      checks.push({ label:'Rede (Realtek)', ok: !problems.some(p=>norm(p.PNPClass).includes('net') || norm(p.Name).includes('realtek')), detail: problems.some(p=>norm(p.PNPClass).includes('net') || norm(p.Name).includes('realtek')) ? 'Dispositivo de rede com problema' : 'Sem erro detectado', itemId:'realtek-lan-gigabyte' });
    }

    // missing actionable + manual
    const missingAuto = [];
    const missingManual = [];
    const seen = new Set();
    function pushMissing(item, reason){
      if (!item) return;
      const k=item.id; if (seen.has(k)) return; seen.add(k);
      if (installedFor(item.id)) return;
      if (item.type === 'url' || item.type === 'winget') missingAuto.push({item, reason});
      else if (item.type === 'page') missingManual.push({item, reason});
    }

    for (const c of checks) {
      if (c.ok === false) pushMissing(itemById(c.itemId), c.detail);
      if (c.ok === null && c.itemId) pushMissing(itemById(c.itemId), c.detail);
    }
    // problem-driven extras
    if (probTxt.includes('smbus') || probTxt.includes('pci device') || probTxt.includes('chipset')) {
      if (cpuTxt.includes('intel')) pushMissing(itemById('intel-chipset'), 'Dispositivo PCI/SMBus/chipset com problema.');
      if (cpuTxt.includes('amd') || cpuTxt.includes('ryzen')) pushMissing(itemById('amd-chipset-b550'), 'Dispositivo PCI/SMBus/chipset com problema.');
    }
    if (problems.some(p=>norm(p.PNPClass).includes('display') || norm(p.Name).includes('nvidia'))) {
      pushMissing(itemById('nvidia-app'), 'Dispositivo de vídeo NVIDIA com problema/sem driver detectado.');
    }

    function hwidOf(p){
      const raw = [].concat(p.HardwareID||[], p.DeviceID||[]).map(String).join(' ');
      const m = raw.match(/PCI\\VEN_[0-9A-Fa-f]{4}&DEV_[0-9A-Fa-f]{4}(&SUBSYS_[0-9A-Fa-f]{8})?(&REV_[0-9A-Fa-f]{2})?/i)
             || raw.match(/USB\\VID_[0-9A-Fa-f]{4}&PID_[0-9A-Fa-f]{4}/i);
      return m ? m[0] : (p.DeviceID || '');
    }
    function venDevOf(hwid){
      const m = String(hwid||'').match(/VEN_([0-9A-Fa-f]{4})&DEV_([0-9A-Fa-f]{4})/i);
      return m ? { ven:m[1].toUpperCase(), dev:m[2].toUpperCase() } : null;
    }

    const checksHtml = checks.length ? `
      <div style="margin-top:14px">
        <div style="color:#cfe7da;font-size:13px;font-weight:700;margin-bottom:8px">Status dos drivers</div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${checks.map(c=>{
            const color = c.ok===true ? '#7fd7a8' : (c.ok===false ? '#ffb3b3' : '#ffd36a');
            const icon = c.ok===true ? 'OK' : (c.ok===false ? 'FALTA' : 'VERIFICAR');
            const it = itemById(c.itemId);
            return `<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;background:#121a17;border:1px solid #263a31;padding:8px 10px;border-radius:8px">
              <div style="font-size:12px;color:#dcebe4"><b style="color:${color}">[${icon}]</b> <b>${esc(c.label)}</b> <span style="color:#8aa197">- ${esc(c.detail)}</span></div>
              ${(it && c.ok!==true) ? `<button class="icon-btn green" data-install-missing="${esc(it.id)}">${it.type==='page'?'Abrir página':(it.type==='winget'?'Instalar (rápido)':'Instalar')}</button>` : ''}
            </div>`;
          }).join('')}
        </div>
      </div>` : '';

    const autoHtml = missingAuto.length ? `
      <div style="margin-top:14px">
        <div style="color:#7fd7a8;font-size:13px;font-weight:700;margin-bottom:8px">Instalação automática disponível (${missingAuto.length})</div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${missingAuto.map(m=>`<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;background:#101a16;border:1px solid #29453a;padding:8px 10px;border-radius:8px">
            <div style="font-size:12px;color:#dcebe4"><b>${esc(m.item.name)}</b><div style="color:#8aa197">${esc(m.reason)}</div></div>
            <button class="icon-btn green" data-install-missing="${esc(m.item.id)}">${m.item.type==='winget'?'Instalar (rápido)':'Instalar'}</button>
          </div>`).join('')}
        </div>
      </div>` : '';

    const manualHtml = missingManual.length ? `
      <div style="margin-top:14px">
        <div style="color:#ffd36a;font-size:13px;font-weight:700;margin-bottom:8px">Páginas manuais do fabricante (${missingManual.length})</div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${missingManual.map(m=>`<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;background:#17150f;border:1px solid #4a4024;padding:8px 10px;border-radius:8px">
            <div style="font-size:12px;color:#efe6c8"><b>${esc(m.item.name)}</b><div style="color:#b9aa8b">${esc(m.reason)}</div></div>
            <button class="icon-btn" data-install-missing="${esc(m.item.id)}">Abrir página</button>
          </div>`).join('')}
        </div>
      </div>` : '';

    const probHtml = problems.length
      ? `<div style="margin-top:14px">
          <div style="color:#ffcf8a;font-size:13px;font-weight:700;margin-bottom:8px">⚠ Dispositivos com problema / driver faltando (${problems.length})</div>
          <div style="display:flex;flex-direction:column;gap:6px">
            ${problems.slice(0,20).map((p,idx)=>{
              const hw = hwidOf(p);
              const vd = venDevOf(hw);
              return `<div style="font-size:12px;color:#e8d6b8;background:#1a1711;border:1px solid #4a3f24;padding:8px 10px;border-radius:8px">
                <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
                  <div>
                    <b>${esc(p.Name || 'Dispositivo desconhecido')}</b>
                    <span style="color:#b9aa8b"> • ${esc(p.PNPClass || 'classe ?')} • erro ${esc(p.ConfigManagerErrorCode ?? '?')}</span>
                    <div style="color:#9f947c;margin-top:2px">${esc(p.DeviceID || '')}</div>
                    <div style="color:#cfe7da;margin-top:2px">HWID: ${esc(hw || 'n/d')}${vd ? ` <span style="color:#7fd7a8">(VEN_${vd.ven} DEV_${vd.dev})</span>` : ''}</div>
                  </div>
                  <div style="display:flex;gap:6px;flex:0 0 auto;flex-wrap:wrap">
                    <button class="icon-btn" data-copyhw="${idx}">Copiar ID</button>
                    <button class="icon-btn" data-pci="${idx}">VEN/DEV</button>
                    <button class="icon-btn green" data-searchhw="${idx}">Buscar driver</button>
                  </div>
                </div>
              </div>`;
            }).join('')}
          </div>
          <div style="color:#8aa197;font-size:11px;margin-top:8px">Dica: SMBus/PCI/Áudio/Rede sem driver geralmente resolve com chipset + driver da placa-mãe (ou Intel DSA em PCs Intel). Use VEN/DEV para achar o driver exato.</div>
        </div>`
      : `<div style="margin-top:14px;color:#7fd7a8;font-size:12px">Nenhum dispositivo com erro de driver detectado (ConfigManager).</div>`;

    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start;flex-wrap:wrap">
        <div>
          <div style="font-size:18px;font-weight:700;margin-bottom:10px;color:#e8f0ec">Seu PC</div>
          <div style="color:#9bc7ab;font-size:13px;line-height:1.9">
            <div><b style="color:#cfe7da">CPU:</b> ${esc(cpu)}</div>
            <div><b style="color:#cfe7da">GPU:</b> ${esc(gpus.join(' | ') || 'Desconhecida')}</div>
            <div><b style="color:#cfe7da">Placa-mãe:</b> ${esc(base || 'Desconhecida')}</div>
            <div><b style="color:#cfe7da">RAM:</b> ${esc(ram)}</div>
            <div><b style="color:#cfe7da">Sistema:</b> ${esc(os || 'Desconhecido')}</div>
            <div><b style="color:#cfe7da">Rede:</b> ${esc(nets.join(' | ') || 'Desconhecida')}</div>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start">
          <button class="btn" id="btnInstallAuto">Instalar faltando (automático)</button>
          <button class="btn ghost" id="btnOpenManual">Abrir páginas manuais</button>
          <button class="btn ghost" id="btnCloseDetect">Fechar</button>
        </div>
      </div>
      ${checksHtml}
      ${autoHtml}
      ${manualHtml}
      ${probHtml}
      <div style="margin-top:14px;padding:10px 12px;border:1px solid #3a4a2a;background:#141a10;border-radius:8px;color:#d7e6a8;font-size:12px">Dica: se o Windows Update estiver instalando drivers agora, espere terminar e reinicie antes de instalar por cima (evita conflito).</div>
      <div style="margin-top:14px;color:#8aa197;font-size:12px">Recomendados para este PC (${recItems.length}):</div>
      <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:8px">
        ${recItems.map(it=>`<span class="badge ${badgeClass(it.type)}" style="font-size:11px">${esc(it.name)}</span>`).join('')}
      </div>`;

    $('btnCloseDetect').onclick = ()=>{ panel.style.display='none'; };
    $('btnInstallAuto').onclick = ()=> {
      const auto = missingAuto.map(m=>m.item);
      if (!auto.length) { setStatus('Nenhum driver automático faltando.'); log('Nenhum driver automático faltando.'); return; }
      runList(auto, false, 'drivers faltando (automático)');
    };
    $('btnOpenManual').onclick = ()=> {
      const manual = missingManual.map(m=>m.item);
      if (!manual.length) { setStatus('Nenhuma página manual pendente.'); return; }
      manual.forEach(it => { if (it.url) window.stur.openUrl(it.url); });
      setStatus('Páginas manuais abertas.');
      log('Páginas manuais abertas: ' + manual.map(m=>m.name).join(', '));
    };
    panel.querySelectorAll('[data-install-missing]').forEach(btn=>{
      btn.onclick = ()=> runItem(btn.getAttribute('data-install-missing'), false);
    });
    panel.querySelectorAll('[data-copyhw]').forEach(btn=>{
      btn.onclick = async ()=>{
        const p = problems[Number(btn.getAttribute('data-copyhw'))];
        const hw = hwidOf(p);
        try { await navigator.clipboard.writeText(hw); setStatus('HWID copiado: ' + hw); log('HWID copiado: ' + hw); }
        catch { prompt('Copie o HWID:', hw); }
      };
    });
    panel.querySelectorAll('[data-searchhw]').forEach(btn=>{
      btn.onclick = ()=>{
        const p = problems[Number(btn.getAttribute('data-searchhw'))];
        const hw = hwidOf(p);
        const url = 'https://www.google.com/search?q=' + encodeURIComponent(hw + ' driver Windows');
        window.stur.openUrl(url);
        log('Busca driver: ' + hw);
      };
    });
    panel.querySelectorAll('[data-pci]').forEach(btn=>{
      btn.onclick = ()=>{
        const p = problems[Number(btn.getAttribute('data-pci'))];
        const hw = hwidOf(p);
        const vd = venDevOf(hw);
        if (vd) {
          const url = 'https://devicehunt.com/search/type/pci/vendor/' + vd.ven + '/device/' + vd.dev;
          window.stur.openUrl(url);
          log('VEN/DEV: VEN_' + vd.ven + ' DEV_' + vd.dev + ' -> ' + url);
          setStatus('VEN_' + vd.ven + ' DEV_' + vd.dev);
        } else {
          window.stur.openUrl('https://devicehunt.com/search/type/pci/vendor/' + encodeURIComponent(hw));
          log('HWID: ' + hw);
        }
      };
    });
    setStatus('Hardware detectado. Revise o status dos drivers.');
    log('Dica: se o Windows Update estiver instalando drivers, espere terminar e reinicie antes de instalar por cima.');
    log('Detecção concluída: ' + cpu + ' / ' + gpus.join(', '));
  } catch(e) {
    panel.innerHTML = '<div style="color:#ff9a9a">Erro ao detectar: '+esc(e.message)+'</div>';
    setStatus('Falha na detecção.');
  }
}
