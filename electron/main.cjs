const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
app.setAppUserModelId('com.stur.toolbox');
process.title = 'STUR Toolbox';
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const https = require('https');
const http = require('http');

let win;
const BASE = path.join(process.env.LOCALAPPDATA || app.getPath('appData'), 'STUR-Toolbox');
const DOWNLOADS = path.join(BASE, 'downloads');
const LOGFILE = path.join(BASE, 'log.txt');

function ensureDirs() {
  fs.mkdirSync(DOWNLOADS, { recursive: true });
}
function log(msg) {
  const line = `[${new Date().toLocaleTimeString()}] ${msg}`;
  try { fs.appendFileSync(LOGFILE, line + '\n'); } catch {}
  if (win && !win.isDestroyed()) win.webContents.send('log', line);
  return line;
}

function getConfigPath() {
  // ao lado do exe (portable) ou na pasta do projeto
  const beside = path.join(path.dirname(app.getPath('exe')), 'config.json');
  const portable = process.env.PORTABLE_EXECUTABLE_DIR ? path.join(process.env.PORTABLE_EXECUTABLE_DIR, 'config.json') : null;
  const dev = path.join(__dirname, '..', 'config.json');
  for (const p of [portable, beside, dev]) {
    if (p && fs.existsSync(p)) return p;
  }
  return dev;
}

function createWindow() {
  win = new BrowserWindow({
    width: 1220,
    height: 780,
    minWidth: 980,
    minHeight: 640,
    backgroundColor: '#0b0f0c',
    autoHideMenuBar: true,
    title: 'STUR Toolbox',
    icon: path.join(__dirname, '..', 'ui', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(path.join(__dirname, '..', 'ui', 'index.html'));
}

app.whenReady().then(() => {
  ensureDirs();
  createWindow();
  log('STUR Toolbox iniciado. PC: ' + process.env.COMPUTERNAME);
  log('Downloads: ' + DOWNLOADS);
});
app.on('window-all-closed', () => app.quit());

ipcMain.handle('get-config', () => {
  const p = getConfigPath();
  const raw = fs.readFileSync(p, 'utf8');
  return { config: JSON.parse(raw), path: p };
});
ipcMain.handle('get-info', () => ({ downloads: DOWNLOADS, log: LOGFILE, version: app.getVersion() }));
ipcMain.handle('open-url', (_e, url) => shell.openExternal(url));
ipcMain.handle('open-downloads', () => shell.openPath(DOWNLOADS));

function runPsJson(script) {
  return new Promise((resolve) => {
    const p = spawn('powershell.exe', ['-NoProfile','-ExecutionPolicy','Bypass','-Command', script], { windowsHide: true });
    let out = '';
    p.stdout.on('data', d => out += d.toString());
    p.stderr.on('data', () => {});
    p.on('close', () => { resolve(out.trim()); });
    p.on('error', () => resolve(''));
  });
}

ipcMain.handle('detect-hardware', async () => {
  const ps = [
    "$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1 Name,Manufacturer",
    "$gpus = Get-CimInstance Win32_VideoController | Select-Object Name,DriverVersion",
    "$base = Get-CimInstance Win32_BaseBoard | Select-Object -First 1 Manufacturer,Product",
    "$bios = Get-CimInstance Win32_BIOS | Select-Object -First 1 SMBIOSBIOSVersion",
    "$ram = [math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory/1GB,0)",
    "$os = Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version,OSArchitecture",
    "$nets = Get-CimInstance Win32_NetworkAdapter | Select-Object Name,Manufacturer,NetEnabled,PNPDeviceID",
    "$audio = Get-CimInstance Win32_SoundDevice | Select-Object Name,Status",
    "$problems = Get-CimInstance Win32_PnPEntity | Where-Object { $_.ConfigManagerErrorCode -ne 0 } | Select-Object Name,DeviceID,PNPClass,Manufacturer,ConfigManagerErrorCode,Status,HardwareID | Select-Object -First 40",
    "$hasNvidiaApp = Test-Path 'C:\\Program Files\\NVIDIA Corporation\\NVIDIA app\\CEF\\NVIDIA app.exe'",
    "$hasNvidiaCp = Test-Path 'C:\\Program Files\\NVIDIA Corporation\\Control Panel Client\\nvcplui.exe'",
    "$hasGeForceExp = Test-Path 'C:\\Program Files\\NVIDIA Corporation\\NVIDIA GeForce Experience\\NVIDIA GeForce Experience.exe'",
    "$hasAmdAdrenalin = (Test-Path 'C:\\Program Files\\AMD\\CNext\\CNext\\RadeonSoftware.exe') -or (Test-Path 'C:\\Program Files\\AMD\\CNext\\CNext\\RSX.exe')",
    "$hasIntelDsa = Test-Path 'C:\\Program Files (x86)\\Intel\\Driver and Support Assistant\\DSATray.exe'",
    "$hasLogiGhub = Test-Path 'C:\\Program Files\\LGHUB\\lghub.exe'",
    "$hasLogiOptions = Test-Path 'C:\\Program Files\\LogiOptionsPlus\\logioptionsplus.exe'",
    "$hasWinget = [bool](Get-Command winget -ErrorAction SilentlyContinue)",
    "$hasChrome = (Test-Path 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe') -or (Test-Path 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe')",
    "$hasNode = [bool](Get-Command node -ErrorAction SilentlyContinue)",
    "[pscustomobject]@{ cpu=$cpu; gpus=@($gpus); baseboard=$base; bios=$bios; ram_gb=$ram; os=$os; net=@($nets); audio=@($audio); problems=@($problems); installed=@{ nvidiaApp=$hasNvidiaApp; nvidiaControlPanel=$hasNvidiaCp; geforceExperience=$hasGeForceExp; amdAdrenalin=$hasAmdAdrenalin; intelDsa=$hasIntelDsa; logiGhub=$hasLogiGhub; logiOptions=$hasLogiOptions; winget=$hasWinget; chrome=$hasChrome; node=$hasNode } } | ConvertTo-Json -Depth 5"
  ].join('; ');
  const raw = await runPsJson(ps);
  let info = null;
  try { info = JSON.parse(raw); } catch { info = { raw }; }
  return info;
});

let currentTask = { cancelled: false, req: null, file: null, proc: null, name: '' };

function markCancelled() {
  currentTask.cancelled = true;
  try { if (currentTask.req) currentTask.req.destroy(new Error('Cancelado pelo usuario')); } catch {}
  try { if (currentTask.proc && !currentTask.proc.killed) { currentTask.proc.kill('SIGTERM'); try { spawn('taskkill',['/pid', String(currentTask.proc.pid), '/T', '/F'], {windowsHide:true, shell:true}); } catch {} } } catch {}
  try { if (currentTask.file) currentTask.file.close(); } catch {}
}

function downloadFile(url, dest, onProgress) {
  return new Promise((resolve, reject) => {
    if (currentTask.cancelled) return reject(new Error('Cancelado pelo usuario'));
    const file = fs.createWriteStream(dest);
    currentTask.file = file;
    const lib = url.startsWith('https') ? https : http;
    const req = lib.get(url, { headers: { 'User-Agent': 'STUR-Toolbox/1.0' } }, (res) => {
      // redirect
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        try { file.close(); fs.unlinkSync(dest); } catch {}
        currentTask.req = null; currentTask.file = null;
        return resolve(downloadFile(res.headers.location, dest, onProgress));
      }
      if (res.statusCode !== 200) { try { file.close(); fs.unlinkSync(dest); } catch {} return reject(new Error('HTTP ' + res.statusCode)); }
      const total = parseInt(res.headers['content-length'] || '0', 10);
      let got = 0;
      res.on('data', (chunk) => { got += chunk.length; if (total) onProgress(Math.round(got*100/total), got, total); });
      res.pipe(file);
      file.on('finish', () => file.close(() => { currentTask.req = null; currentTask.file = null; resolve(dest); }));
    });
    currentTask.req = req;
    req.on('error', (err) => { try { file.close(); fs.unlinkSync(dest); } catch {} currentTask.req=null; currentTask.file=null; reject(err); });
  });
}

function safeName(url, id) {
  let name = path.basename((url || '').split('?')[0]) || (id + '.exe');
  name = name.replace(/[<>:"/\\|?*]/g, '_');
  if (!name.includes('.')) name += '.exe';
  return name;
}

ipcMain.handle('cancel-current', () => { log('Cancelamento solicitado pelo usuario.'); markCancelled(); return { ok: true }; });

ipcMain.handle('run-item', async (_e, item, downloadOnly) => {
  currentTask = { cancelled: false, req: null, file: null, proc: null, name: item?.name || '' };
  try {
    log(`--- ${item.name} [${item.type}] ---`);
    if (item.type === 'page') {
      shell.openExternal(item.url);
      log('Pagina aberta no navegador.');
      return { ok: true };
    }
    if (item.type === 'winget') {
      if (downloadOnly) {
        const fallback = item.officialUrl || ('https://winstall.app/apps/' + encodeURIComponent(item.wingetId));
        shell.openExternal(fallback);
        log('Link aberto (winget sem download direto): ' + fallback);
        return { ok: true };
      }
      return await runWinget(item.wingetId);
    }
    if (item.type === 'mas' || item.type === 'ps') {
      if (downloadOnly) { log('Item de comando/script - pulado no modo "so baixar".'); return { ok: true, skipped: true }; }
      return await runPs(item.command, item.name);
    }
    if (item.type === 'url') {
      const name = safeName(item.url, item.id);
      const dest = path.join(DOWNLOADS, name);
      if (fs.existsSync(dest) && fs.statSync(dest).size > 1024) {
        log('Arquivo ja existe, reutilizando: ' + dest);
      } else {
        log('Baixando: ' + item.url);
        await downloadFile(item.url, dest, (pct, got, total) => {
          if (win && !win.isDestroyed()) win.webContents.send('progress', { id: item.id, pct, got, total, name });
        });
        log('Download concluido: ' + dest);
      }
      if (downloadOnly) { shell.showItemInFolder(dest); return { ok: true, file: dest }; }
      log('Executando instalador: ' + dest);
      const ext = path.extname(dest).toLowerCase();
      if (ext === '.msi') {
        spawn('msiexec.exe', ['/i', dest].concat((item.args||'').split(' ').filter(Boolean)), { detached: true, stdio: 'ignore' }).unref();
      } else {
        spawn(dest, (item.args||'').split(' ').filter(Boolean), { detached: true, stdio: 'ignore', shell: false }).unref();
      }
      log('Instalador iniciado.');
      return { ok: true, file: dest };
    }
    return { ok: false, error: 'Tipo desconhecido: ' + item.type };
  } catch (err) {
    log('ERRO: ' + err.message);
    return { ok: false, error: err.message };
  }
});

function runWinget(id) {
  return new Promise((resolve) => {
    if (currentTask.cancelled) { resolve({ ok:false, cancelled:true, error:'Cancelado pelo usuario' }); return; }
    log('winget install --id ' + id + ' -e --silent');
    const p = spawn('winget', ['install','--id',id,'-e','--accept-package-agreements','--accept-source-agreements','--silent'], { shell: true });
    currentTask.proc = p;
    const onLine = (line) => {
      log(line);
      if (win && !win.isDestroyed()) {
        // envia status para UI (winget não dá % confiável, mas dá texto)
        const m = line.match(/(\d{1,3})%/);
        if (m) win.webContents.send('progress', { id, pct: parseInt(m[1],10), name: id, text: line });
        else win.webContents.send('status', { text: line.slice(0, 140) });
      }
    };
    p.stdout.on('data', d => d.toString().split(/\r?\n/).filter(Boolean).forEach(onLine));
    p.stderr.on('data', d => d.toString().split(/\r?\n/).filter(Boolean).forEach(l => onLine('ERR: '+l)));
    p.on('close', (code) => {
      currentTask.proc = null;
      if (currentTask.cancelled) { log('winget cancelado.'); return resolve({ ok: false, cancelled: true, error:'Cancelado pelo usuario' }); }
      // códigos comuns de "já instalado / sem atualização"
      const noUpdateCodes = new Set([2316632107, -1978335189, 2316632065]);
      if (code === 0 || noUpdateCodes.has(code)) {
        if (code !== 0) log('winget: já instalado / sem atualização (codigo ' + code + ').');
        else log('winget saiu com codigo ' + code);
        return resolve({ ok: true, code, note: code !== 0 ? 'ja instalado/sem atualizacao' : null });
      }
      log('winget saiu com codigo ' + code);
      resolve({ ok: false, code, error: 'winget codigo ' + code });
    });
    p.on('error', (err) => { currentTask.proc = null; if (currentTask.cancelled) return resolve({ ok:false, cancelled:true, error:'Cancelado pelo usuario' }); log('ERRO winget: ' + err.message); resolve({ ok: false, error: err.message }); });
  });
}

function runPs(command, name) {
  return new Promise((resolve) => {
    log('PowerShell: ' + command);
    const tmp = path.join(DOWNLOADS, 'run-' + Date.now() + '.ps1');
    const script = command + "\r\nWrite-Host ''\r\nRead-Host 'Concluído. Pressione Enter para fechar'\r\n";
    fs.writeFileSync(tmp, script, 'utf8');
    // abre janela visível do PowerShell (MAS/WinUtil precisam de janela/interação)
    const p = spawn('cmd.exe', ['/c', 'start', 'STUR Toolbox - PowerShell', 'powershell.exe', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', tmp], { windowsHide: false });
    currentTask.proc = p;
    p.on('error', (err) => { log('ERRO: ' + err.message); resolve({ ok: false, error: err.message }); });
    p.on('close', () => { currentTask.proc = null; });
    log('Comando disparado (janela PowerShell aberta).');
    resolve({ ok: true });
  });
}
