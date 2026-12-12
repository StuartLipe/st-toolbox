# STUR Toolbox

Toolbox de pós-formatação (drivers, apps, ativação Windows) — 1 EXE, árvore de itens, download separado.

## Usar agora (local)

1. Abra `STUR-Toolbox.exe` (o `config.json` precisa estar na mesma pasta).
2. Marque os itens na árvore e clique **Instalar selecionados**, ou selecione um item e use **Baixar e Instalar / Só baixar / Abrir página**.

## Usar estilo Ghost Toolbox (1 comando, sem baixar manualmente)

Depois de publicar no GitHub (`StuartLipe/st-toolbox`), rode no PowerShell:

```powershell
irm https://raw.githubusercontent.com/StuartLipe/st-toolbox/main/get.ps1 | iex
```

Ou dê 2 cliques em `Instalar-STUR.cmd`.

## O que vem mapeado

- **Drivers (este PC):** NVIDIA RTX 2060 (NVIDIA App / driver manual), AMD Chipset B550 (Ryzen 5700X), Gigabyte B550M AORUS ELITE (áudio/rede/BIOS), Realtek.
- **Runtimes:** Visual C++ AIO, DirectX Web, .NET 6/8.
- **Apps:** Discord Stable / Canary / PTB / Development, Chrome, Firefox, Brave, Opera GX, Vivaldi, 7-Zip, WinRAR, Everything, Notepad++, VLC.
- **Windows:** Ativar Windows/Office (MAS - `irm https://get.activated.win/ | iex`), Chris Titus WinUtil, Criar ponto de restauração.

## Editar a árvore

Abra `config.json`. Cada item:

```json
{
  "id": "meu-item",
  "name": "Nome mostrado",
  "type": "url | winget | page | mas | ps",
  "url": "https://... (download direto ou pagina)",
  "args": "/S (silencioso, opcional)",
  "wingetId": "Discord.Discord (quando type=winget)",
  "command": "irm ... | iex (quando type=mas/ps)",
  "note": "descricao"
}
```

Tipos:
- `url` — baixa o arquivo e executa (com `args` se informado). "Só baixar" salva em `%LOCALAPPDATA%\STUR-Toolbox\downloads`.
- `page` — abre a página oficial (para drivers cuja URL direta muda).
- `winget` — instala via `winget install --id ... --silent`.
- `mas` / `ps` — roda comando PowerShell (pede confirmação).

## Build (recompilar o .exe)

```cmd
src\build.cmd
```

Usa o `csc.exe` do .NET Framework que já vem no Windows (sem instalar nada).

## Publicar no GitHub (para o launcher funcionar)

1. Crie o repo `StuartLipe/st-toolbox` (público).
2. Envie `get.ps1` para a branch `main`.
3. Crie uma Release e anexe `STUR-Toolbox.exe` e `config.json`.

Pronto: `irm https://raw.githubusercontent.com/StuartLipe/st-toolbox/main/get.ps1 | iex` passa a funcionar.

## Nota

- O botão MAS executa o script oficial de `get.activated.win` (terceiro). Ele pede confirmação antes.
- Drivers com URL direta podem mudar de versão; por isso alguns itens abrem a página oficial (tipo "baixar separado"). Atualize os links no `config.json` quando quiser.
- SmartScreen pode avisar no primeiro uso (exe sem assinatura), igual ao ST PLAY.