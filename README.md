# STUR Toolbox

Ferramenta pós-formatação para Windows (drivers, apps, ativação e utilitários) com interface no estilo ST.

## Como instalar / usar (mais fácil)

### Opção 1 — Um comando (recomendado)
Abra o **PowerShell** e cole:

```powershell
irm https://raw.githubusercontent.com/StuartLipe/st-toolbox/main/get.ps1 | iex
```

Isso baixa e abre o STUR automaticamente.

### Opção 2 — Baixar o .exe (manual)
1. Abra a página de releases: https://github.com/StuartLipe/st-toolbox/releases/latest
2. Baixe o **STUR-Toolbox.exe**
3. Dê duplo clique para abrir (Windows portátil, sem instalar)

> Dica: se o Windows SmartScreen avisar, clique em **Mais informações** > **Executar assim mesmo** (app não assinado).

### Opção 3 — CMD
Baixe e execute o `Instalar-STUR.cmd` deste repositório.

## O que o STUR faz
- Detecta hardware/PC e mostra drivers faltando (com foco em drivers)
- Instala/baixa drivers e apps por categoria (ou em lote)
- Perfis rápidos (Básico/Escritório/Gamer/Técnico)
- Checklist pós-formatação
- Ativação Windows (MAS) e ferramentas (WinUtil, ponto de restauração, etc.)
- Modo compacto (só nomes) para facilitar leitura

## Ordem recomendada (PC recém-formatado)
1. Windows Update + reiniciar
2. Abrir STUR > **Detectar meu PC**
3. Instalar drivers faltando (chipset primeiro, depois GPU/rede/áudio)
4. Instalar apps/perfis
5. Reiniciar se necessário

## Observação
- Evite instalar drivers manualmente enquanto o Windows Update estiver instalando drivers. Termine o Windows Update e reinicie antes.
- Alguns drivers de fabricante ficam como “página oficial/manual” por segurança.

## Arquivos
- `STUR-Toolbox.exe` — app portátil (release)
- `config.json` — catálogo de drivers/apps (editável)
- `get.ps1` — launcher
