#Requires -Version 5.1
<#
.SYNOPSIS
    Sincronizza questo repo (source of truth) con la configurazione locale di opencode.

.DESCRIPTION
    Copia i file gestiti e tiene un manifest di cio' che ha distribuito
    (~/.config/opencode/mind/installed.json), cosi' un aggiornamento puo'
    rimuovere cio' che il repo non contiene piu' senza toccare i file locali.

    Categorie:
      code       plugin, skill, agenti, README  -> sovrascritti (con backup)
      config     opencode.jsonc, mind-memory.json, vibeguard.config.json,
                 dcp.jsonc, AGENTS.md           -> sovrascritti SOLO se il file
                 locale e' identico a quello distribuito l'ultima volta;
                 altrimenti la nuova versione arriva come <file>.new
      knowledge  mind/barra.md                  -> mai sovrascritta: e' conoscenza
                 appresa. Se il template cambia, arriva come <file>.new

    Non tocca mai: mind/gaps/, mind/sessions/, la memoria, ne' i plugin e le
    skill che non ha distribuito lui.

.PARAMETER ConfigRoot
    Directory config globale di opencode. Default: $HOME/.config/opencode

.PARAMETER AgentsSkillsRoot
    Directory delle skill esterne. Default: $HOME/.agents/skills

.PARAMETER KeepBackups
    Copie .bak da tenere per ogni file. Default: 3

.PARAMETER NoPrune
    Non rimuove i file ritirati a monte ne' i backup vecchi.

.EXAMPLE
    .\sync.ps1

.EXAMPLE
    .\sync.ps1 -WhatIf
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [string]$ConfigRoot = (Join-Path $HOME '.config\opencode'),
    [string]$AgentsSkillsRoot = (Join-Path $HOME '.agents\skills'),
    [int]$KeepBackups = 3,
    [switch]$NoPrune,
    [switch]$Force,
    [switch]$IncludeGitClones,
    [switch]$Restore,
    [string]$Stamp,
    [switch]$ListBackups
)

$ErrorActionPreference = 'Stop'
$RepoRoot = $PSScriptRoot
$runStamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$manifestPath = Join-Path $ConfigRoot 'mind\installed.json'
# -WhatIf resta riconosciuto dalla firma, ma le decisioni le prende $whatIf:
# lasciare il preference attivo fa si' che i cmdlet di sola lettura (Get-FileHash,
# Get-Item) entrino in modalita' WhatIf e restituiscano oggetti inutilizzabili.
$whatIf = [bool]$WhatIfPreference
$WhatIfPreference = $false
# --------------------------------------------------------------- ripristino ---
# Un aggiornamento deve poter essere annullato. Ogni file sovrascritto lascia
# accanto una copia <file>.<stamp>.bak: il ripristino le rimette al loro posto.
if ($Restore -or $ListBackups) {
    $bakRoots = @($ConfigRoot, $AgentsSkillsRoot) | Where-Object { Test-Path -LiteralPath $_ }
    $baks = @()
    foreach ($r in $bakRoots) {
        $baks += @(Get-ChildItem -LiteralPath $r -Recurse -File -Force -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -match '\.\d{8}-\d{6}\.bak$' })
    }
    $byStamp = @{}
    foreach ($b in $baks) {
        $s = ($b.Name -replace '^.*\.(\d{8}-\d{6})\.bak$', '$1')
        if (-not $byStamp.ContainsKey($s)) { $byStamp[$s] = New-Object System.Collections.ArrayList }
        [void]$byStamp[$s].Add($b)
    }

    if ($ListBackups) {
        if ($byStamp.Count -eq 0) { Write-Host 'Nessun backup ripristinabile.'; return }
        Write-Host 'Stamp ripristinabili (piu recente in alto):'
        foreach ($s in ($byStamp.Keys | Sort-Object -Descending)) {
            Write-Host ("  {0}  {1} file" -f $s, $byStamp[$s].Count)
        }
        return
    }

    $targetStamp = $Stamp
    if (-not $targetStamp -and $byStamp.Count -gt 0) { $targetStamp = ($byStamp.Keys | Sort-Object -Descending | Select-Object -First 1) }
    if (-not $targetStamp -or -not $byStamp.ContainsKey($targetStamp)) {
        Write-Host "Nessun backup con stamp '$targetStamp'. Usa -ListBackups per vedere quali esistono." -ForegroundColor Red
        exit 1
    }

    $restored = 0
    $touched = New-Object System.Collections.ArrayList
    foreach ($b in $byStamp[$targetStamp]) {
        $orig = $b.FullName -replace ('.' + [regex]::Escape($targetStamp) + '.bak$'), ''
        if ($whatIf) { Write-Host ("  ~ {0}" -f $orig); continue }
        Copy-Item -LiteralPath $b.FullName -Destination $orig -Force
        [void]$touched.Add($orig)
        $restored += 1
    }

    # i file ripristinati tornano locali: il prossimo sync propone, non sovrascrive
    if (-not $whatIf -and $touched.Count -gt 0 -and (Test-Path -LiteralPath $manifestPath)) {
        try {
            $m = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
            $files = @{}
            foreach ($p in $m.files.PSObject.Properties) { $files[$p.Name] = [string]$p.Value }
            foreach ($f in $touched) { $files.Remove($f) }
            $m | Add-Member -NotePropertyName files -NotePropertyValue ([pscustomobject]$files) -Force
            $m | Add-Member -NotePropertyName restored -NotePropertyValue $targetStamp -Force
            $utf8 = New-Object System.Text.UTF8Encoding($false)
            [System.IO.File]::WriteAllText($manifestPath, ($m | ConvertTo-Json -Depth 6), $utf8)
        } catch {
            Write-Warning "Manifest non aggiornato: $($_.Exception.Message)"
        }
    }

    Write-Host ''
    Write-Host ("Ripristinati {0} file dallo stamp {1}." -f $restored, $targetStamp)
    Write-Host 'Il prossimo sync tratta i file ripristinati come locali: propone .new invece di sovrascrivere.'
    return
}

$counts = @{ copied = 0; same = 0; proposed = 0; kept = 0; pruned = 0; backupsRemoved = 0 }
$problems = New-Object System.Collections.ArrayList

# ---------------------------------------------------------------- utility ---
function Get-Sha {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) { return $null }
    # $-WhatIf non deve influenzare le letture (Get-FileHash lo rispetta)
    $WhatIfPreference = $false
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLower()
}

function Ensure-Dir {
    param([string]$Path)
    if ([string]::IsNullOrWhiteSpace($Path)) { return }
    if (Test-Path -LiteralPath $Path) { return }
    if ($whatIf) { return }
    New-Item -ItemType Directory -Path $Path -Force | Out-Null
}

# Stesso testo a meno della fine riga: un template in LF e una copia locale in
# CRLF non sono un cambiamento. L'hash da solo li distingue e produrrebbe una
# proposta .new con dentro un diff di soli ritorni a capo (barra.md, 08-12-2026).
function Test-SameText {
    param([string]$A, [string]$B)
    if (-not (Test-Path -LiteralPath $A) -or -not (Test-Path -LiteralPath $B)) { return $false }
    try {
        $na = ([System.IO.File]::ReadAllText($A)) -replace "`r`n", "`n" -replace "`r", "`n"
        $nb = ([System.IO.File]::ReadAllText($B)) -replace "`r`n", "`n" -replace "`r", "`n"
        return ($na -ceq $nb)
    }
    catch {
        return $false
    }
}

function Backup-File {
    param([string]$Path)
    if ($whatIf) { return }
    if (-not (Test-Path -LiteralPath $Path)) { return }
    Copy-Item -LiteralPath $Path -Destination ("$Path.$runStamp.bak") -Force
}

function Prune-Backups {
    param([string]$Path)
    if ($whatIf) { return }
    $dir = Split-Path -Parent $Path
    $name = Split-Path -Leaf $Path
    if (-not (Test-Path -LiteralPath $dir)) { return }
    $baks = @(Get-ChildItem -LiteralPath $dir -File | Where-Object { $_.Name -like "$name.*.bak" } | Sort-Object Name -Descending)
    if ($baks.Count -le $KeepBackups) { return }
    $baks | Select-Object -Skip $KeepBackups | ForEach-Object {
        Remove-Item -LiteralPath $_.FullName -Force
        $counts.backupsRemoved++
    }
}

function Test-GitRoot {
    param([string]$Path)
    return (Test-Path -LiteralPath (Join-Path $Path '.git'))
}

function Remove-ManagedFile {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) { return }
    if ($NoPrune -or $whatIf) { return }
    Backup-File $Path
    Remove-Item -LiteralPath $Path -Force
    $counts.pruned++
}

# File che il sync non deve MAI potare, anche se il repo che sta girando non li
# propone. Serve quando esistono due checkout del sistema su branch diverse:
# il piu' vecchio non conosce i file del piu' nuovo e li cancellerebbe.
$protectedNames = @()
$protectedFile = Join-Path $RepoRoot 'config\protected-agents.txt'
if (Test-Path -LiteralPath $protectedFile) {
    $protectedNames = @(Get-Content -LiteralPath $protectedFile |
        ForEach-Object { $_.Trim() } |
        Where-Object { $_ -and -not $_.StartsWith('#') })
}

# ------------------------------------------------------------------- piano ---
$plan = New-Object System.Collections.ArrayList
$ownedRoots = New-Object System.Collections.ArrayList
# root saltate (clone git): i loro file restano nel manifest, altrimenti il
# pruning li considererebbe "ritirati a monte" e li cancellerebbe.
$skippedRoots = New-Object System.Collections.ArrayList

function Add-Tree {
    param([string]$Source, [string]$DestRoot, [string]$Kind, [switch]$Owned, [string[]]$Exclude = @())
    if (-not (Test-Path -LiteralPath $Source)) {
        Write-Warning "Sorgente mancante, skip: $Source"
        return
    }
    if ($Owned) { [void]$ownedRoots.Add($DestRoot) }
    # NOTA: -Exclude di Get-ChildItem NON ferma la discesa nelle directory
    # (PowerShell 5.1): si filtrano i segmenti di path a mano, uno per uno.
    $rx = $null
    if ($Exclude.Count -gt 0) {
        $rx = '^(' + (($Exclude | ForEach-Object { [regex]::Escape($_) }) -join '|') + ')$'
    }
    Get-ChildItem -LiteralPath $Source -Recurse -File -Force | ForEach-Object {
        $rel = $_.FullName.Substring($Source.Length).TrimStart('\', '/')
        if ($rx -and ($rel -split '[\\/]' | Where-Object { $_ -match $rx })) { return }
        [void]$plan.Add([pscustomobject]@{
            Source = $_.FullName
            Dest   = (Join-Path $DestRoot $rel)
            Kind   = $Kind
        })
    }
}

function Add-Single {
    param([string]$Source, [string]$Dest, [string]$Kind)
    if (-not (Test-Path -LiteralPath $Source)) {
        Write-Warning "Sorgente mancante, skip: $Source"
        return
    }
    [void]$plan.Add([pscustomobject]@{ Source = $Source; Dest = $Dest; Kind = $Kind })
}

Write-Host '=== Plugins (auto-load top-level) ==='
Add-Tree (Join-Path $RepoRoot 'plugins') (Join-Path $ConfigRoot 'plugins') 'code'
Add-Tree (Join-Path $RepoRoot 'gui\mind-sync-status') (Join-Path $ConfigRoot 'plugins\mind-sync-status') 'code' -Exclude 'node_modules'

Write-Host '=== Skill mind ==='
$mindDest = Join-Path $ConfigRoot 'mind\skills'
if (-not $IncludeGitClones -and (Test-GitRoot $mindDest)) {
    Write-Warning "skip mind/skills: $mindDest e' un repository git (usa -IncludeGitClones)"
    [void]$skippedRoots.Add($mindDest)
} else {
    Add-Tree (Join-Path $RepoRoot 'skills\mind') $mindDest 'code' -Owned
}

Write-Host '=== Skill esterne ==='
Get-ChildItem -LiteralPath (Join-Path $RepoRoot 'skills') -Directory | Where-Object { $_.Name -ne 'mind' } | ForEach-Object {
    # niente -Owned: ~/.agents/skills/<nome> puo' essere un clone git dell'utente
    $dest = Join-Path $AgentsSkillsRoot $_.Name
    if (-not $IncludeGitClones -and (Test-GitRoot $dest)) {
        Write-Warning "skip $($_.Name): $dest e' un repository git, non lo sovrascrivo (usa -IncludeGitClones se vuoi che vinca il repo)"
        [void]$skippedRoots.Add($dest)
        return
    }
    Add-Tree $_.FullName $dest 'code'
}

Write-Host '=== Agenti custom ==='
$agentsDest = Join-Path $ConfigRoot 'agents'
if (-not $IncludeGitClones -and (Test-GitRoot $agentsDest)) {
    Write-Warning "skip agents: $agentsDest e' un repository git (usa -IncludeGitClones)"
    [void]$skippedRoots.Add($agentsDest)
} else {
    Add-Tree (Join-Path $RepoRoot 'config\agents') $agentsDest 'code' -Owned
}

Write-Host '=== Config files (sovrascritti solo se non modificati) ==='
# opencode.jsonc NON e' distribuito: la copia locale porta la riga "instructions"
# verso mind/tickets-local.md, che e' privata per scelta e non sta nel repo.
# Distribuirla la cancellerebbe; quindi resta locale (vedi $localOnly).
foreach ($f in @('mind-memory.json', 'vibeguard.config.json', 'dcp.jsonc', 'AGENTS.md')) {
    Add-Single (Join-Path $RepoRoot "config\$f") (Join-Path $ConfigRoot $f) 'config'
}

Write-Host '=== Documentazione ==='
Add-Single (Join-Path $RepoRoot 'README.md') (Join-Path $ConfigRoot 'mind\README.md') 'code'

Write-Host '=== Router iniettato a ogni richiesta ==='
Add-Single (Join-Path $RepoRoot 'config\bootstrap.md') (Join-Path $ConfigRoot 'mind\bootstrap.md') 'code'

Write-Host '=== Barra (conoscenza locale: mai sovrascritta) ==='
Add-Single (Join-Path $RepoRoot 'config\barra.md') (Join-Path $ConfigRoot 'mind\barra.md') 'knowledge'

# ---------------------------------------------------------------- manifest ---
$oldFiles = @{}
$manifestVersion = 1
if (Test-Path -LiteralPath $manifestPath) {
    try {
        $old = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
        if ($old -and $old.files) {
            foreach ($p in $old.files.PSObject.Properties) { $oldFiles[$p.Name] = [string]$p.Value }
        }
        # Provenienza delle voci. Dal format 2 il manifest registra l'hash di cio' che il
        # repo propone, non quello del file locale. Un manifest piu' vecchio (version 1,
        # scritto dal codice precedente) non permette di distinguere "l'utente non ha
        # toccato niente" da "il repo e' cambiato": provenienza sconosciuta, quindi si
        # propone invece di sovrascrivere.
        if ($old -and $old.version) {
            try { $manifestVersion = [int]$old.version } catch { $manifestVersion = 1 }
        }
    } catch {
        Write-Warning "Manifest illeggibile, lo ricostruisco: $manifestPath"
    }
}

if ($whatIf) {
    Write-Host ''
    $byKind = $plan | Group-Object Kind | ForEach-Object { "$($_.Name)=$($_.Count)" }
    Write-Host "WhatIf: $($plan.Count) file gestiti ($($byKind -join ', ')); manifest con $($oldFiles.Count) voci."
    foreach ($item in $plan) {
        $destHash = Get-Sha $item.Dest
        if ($null -eq $destHash) { Write-Host ("  + {0}" -f $item.Dest) }
        elseif ((Get-Sha $item.Source) -ne $destHash) { Write-Host ("  ~ {0} ({1})" -f $item.Dest, $item.Kind) }
    }
    Write-Host 'Sync NON eseguita.'
    return
}

# ----------------------------------------------------------------- azioni ---
$newFiles = @{}

# i file sotto una root saltata restano gestiti com'erano: non si toccano
foreach ($root in $skippedRoots) {
    foreach ($old in $oldFiles.Keys) {
        if ($old.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase)) {
            $newFiles[$old] = $oldFiles[$old]
        }
    }
}

# file che appartengono solo alla macchina: non si distribuiscono e non si potano.
# Restano nel manifest, altrimenti il pruning li tratterebbe come "ritirati".
$localOnly = @('opencode.jsonc')
foreach ($old in $oldFiles.Keys) {
    if ($localOnly -contains (Split-Path -Leaf $old)) {
        $newFiles[$old] = $oldFiles[$old]
    }
}

foreach ($item in $plan) {
    $dir = Split-Path -Parent $item.Dest
    Ensure-Dir $dir

    $srcHash = Get-Sha $item.Source
    $destHash = Get-Sha $item.Dest
    $expected = $srcHash

    if ($null -eq $destHash) {
        Copy-Item -LiteralPath $item.Source -Destination $item.Dest -Force
        $counts.copied++
    }
    elseif ($srcHash -eq $destHash) {
        $expected = $destHash
        $counts.same++
    }
    elseif ($item.Kind -eq 'knowledge') {
        $expected = $destHash
        if (Test-SameText $item.Source $item.Dest) {
            # stesso testo, cambiano solo i ritorni a capo: niente da proporre
            $counts.same++
        }
        else {
            $counts.kept++
            if (-not (Test-Path -LiteralPath "$($item.Dest).new")) {
                Copy-Item -LiteralPath $item.Source -Destination "$($item.Dest).new" -Force
            }
        }
    }
    elseif ($item.Kind -eq 'config') {
        $shipped = $oldFiles[$item.Dest]
        if (-not $oldFiles.Count) {
            # Prima esecuzione: non si puo' distinguere una versione vecchia da una
            # personalizzazione. Sovrascrivere qui cancella config locale (e' successo:
            # un blocco provider e' sparito). Si propone e basta.
            # Nel manifest va l'hash di cio' che il repo propone, non quello del file
            # locale: altrimenti al giro dopo il sync crede di aver distribuito la
            # versione dell'utente e la sovrascrive senza chiedere.
            $expected = $srcHash
            $counts.proposed++
            Copy-Item -LiteralPath $item.Source -Destination "$($item.Dest).new" -Force
            Write-Warning "prima esecuzione: config locale conservata, nuova versione in $($item.Dest).new"
            Write-Host ("  confronta: git diff --no-index -- `"{0}`" `"{0}.new`"" -f $item.Dest)
        }
        elseif (Test-SameText $item.Source $item.Dest) {
            # Stesso testo, cambiano solo i ritorni a capo: niente da distribuire e
            # niente da proporre. Prima la proposta veniva creata, poi cancellata
            # dal giro "proposte applicate", e la verifica finale - non trovando ne'
            # l'hash distribuito ne' il .new - segnalava un falso "hash diverso"
            # (vibeguard.config.json e dcp.jsonc, 12-12-2026). Nel manifest va
            # l'hash del file locale: cosi' al giro dopo il confronto e' diretto e
            # la config non viene ne' riscritta ne' riclassificata come modificata.
            $expected = $destHash
            $counts.same++
        }
        elseif ($shipped -and $shipped -eq $destHash -and $manifestVersion -ge 2) {
            Backup-File $item.Dest
            Copy-Item -LiteralPath $item.Source -Destination $item.Dest -Force
            $counts.copied++
        }
        else {
            $expected = $srcHash
            $counts.proposed++
            Copy-Item -LiteralPath $item.Source -Destination "$($item.Dest).new" -Force
            if ($shipped -and $shipped -eq $destHash) {
                Write-Warning "manifest di una versione precedente (version $manifestVersion): hash non affidabile, nuova versione in $($item.Dest).new"
            } else {
                Write-Warning "config modificata localmente, nuova versione in $($item.Dest).new"
            }
            Write-Host ("  confronta: git diff --no-index -- `"{0}`" `"{0}.new`"" -f $item.Dest)
        }
    }
    else {
        Backup-File $item.Dest
        Copy-Item -LiteralPath $item.Source -Destination $item.Dest -Force
        $counts.copied++
    }

    $newFiles[$item.Dest] = $expected
}

# ------------------------------------------------------- proposte applicate ---
# Un <file>.new identico al file a cui si riferisce non ha niente da adottare:
# e' la proposta gia' applicata a mano, e nessuno la cancella. Restando li',
# il plugin mind-sync-status la conta come pendente e tiene la pill su UPDATE
# con un diff vuoto (barra.md.new == barra.md, visto l'08-12-2026).
$appliedProposals = 0
foreach ($item in $plan) {
    $proposal = "$($item.Dest).new"
    if (-not (Test-Path -LiteralPath $proposal)) { continue }
    if ($whatIf) { continue }
    if (-not (Test-SameText $proposal $item.Dest)) { continue }
    Remove-Item -LiteralPath $proposal -Force
    $appliedProposals++
}

# ----------------------------------------------------------------- pruning ---
if (-not $NoPrune) {
    # 1) file distribuiti in passato che il repo non contiene piu'
    foreach ($old in @($oldFiles.Keys)) {
        if (-not $newFiles.ContainsKey($old)) { Remove-ManagedFile $old }
    }

    # 2) alberi interamente nostri: qualunque file non previsto dal piano.
    #    Due freni, perche' il 2026-12-02 il sync ha cancellato 11 agenti:
    #    a) nomi protetti in config/agents/protected.txt
    #    b) limite di strage: se un albero perderebbe piu' del 25% dei file
    #       (e almeno 4), il pruning su quell'albero si salta e lo si dice.
    foreach ($root in $ownedRoots) {
        if (-not (Test-Path -LiteralPath $root)) { continue }
        $all = @(Get-ChildItem -LiteralPath $root -Recurse -File -Force)
        $candidates = @($all | Where-Object {
            -not $newFiles.ContainsKey($_.FullName) -and
            $_.Name -notlike '*.bak*' -and
            $_.Name -notlike '*.new' -and
            $protectedNames -notcontains $_.Name -and
            $_.FullName -notmatch '[\\/]\.(git|hg|svn)([\\/]|$)'
        })
        $limit = [Math]::Max(4, [int]($all.Count * 0.25))
        if ($candidates.Count -gt $limit -and -not $Force) {
            Write-Warning ("pruning saltato su {0}: {1} file su {2} sarebbero rimossi (limite {3}). Usa -Force se e' voluto." -f `
                $root, $candidates.Count, $all.Count, $limit)
            continue
        }
        foreach ($f in $candidates) { Remove-ManagedFile $f.FullName }
    }

    # 3) directory rimaste vuote negli alberi nostri
    foreach ($root in $ownedRoots) {
        if (-not (Test-Path -LiteralPath $root)) { continue }
        Get-ChildItem -LiteralPath $root -Recurse -Directory -Force |
            Sort-Object { $_.FullName.Length } -Descending |
            ForEach-Object {
                if (@(Get-ChildItem -LiteralPath $_.FullName -Force).Count -eq 0) {
                    Remove-Item -LiteralPath $_.FullName -Force
                }
            }
    }
}

# backup vecchi: si potano anche per i file rimasti invariati
if (-not $NoPrune) {
    foreach ($item in $plan) { Prune-Backups $item.Dest }
}

# ------------------------------------------------------------ verificazione ---
foreach ($item in $plan) {
    $actual = Get-Sha $item.Dest
    if ($null -eq $actual) {
        [void]$problems.Add("mancante: $($item.Dest)")
        continue
    }
    # Il manifest registra la versione distribuita oppure quella proposta in .new:
    # la destinazione e' coerente se coincide con l'una o con l'altra. Guardare
    # solo la destinazione segnalava un falso "hash diverso" a ogni proposta
    # pendente (primo avvio, config modificata) e faceva uscire con codice 1.
    $expected = $newFiles[$item.Dest]
    if ($expected -and $actual -ne $expected -and (Get-Sha "$($item.Dest).new") -ne $expected) {
        [void]$problems.Add("hash diverso: $($item.Dest)")
    }
}

# ---------------------------------------------------------------- manifest ---
Ensure-Dir (Split-Path -Parent $manifestPath)
# il commit serve all'avviso di aggiornamento: senza, il plugin non sa cosa
# e' stato installato e non puo' dire se il repo e' piu' avanti.
$commit = $null
# Niente Select-Object -First su un comando nativo: chiude la pipe e lascia
# LASTEXITCODE = -1, cioe' un falso errore per chi legge l'exit code.
try { $commit = (& git -C $RepoRoot rev-parse HEAD 2>$null) } catch { $commit = $null }
if ($commit) { $commit = (@($commit)[0]).Trim() }

$manifest = [pscustomobject]@{
    version = 2
    at      = (Get-Date).ToString('o')
    stamp   = $runStamp
    repo    = $RepoRoot
    commit  = $commit
    files   = [pscustomobject]$newFiles
}
# senza BOM: JSON.parse in Node lo rifiuta, e il plugin non vedrebbe il manifest
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($manifestPath, ($manifest | ConvertTo-Json -Depth 6), $utf8NoBom)

Write-Host ''
Write-Host ("Copiati: {0} | invariati: {1} | proposti .new: {2} | conservati: {3} | rimossi: {4} | backup potati: {5} | proposte applicate rimosse: {6}" -f `
    $counts.copied, $counts.same, $counts.proposed, $counts.kept, $counts.pruned, $counts.backupsRemoved, $appliedProposals)

if ($problems.Count -gt 0) {
    Write-Host ''
    Write-Host 'PROBLEMI:' -ForegroundColor Red
    $problems | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
    Write-Host "Rollback: i file sovrascritti hanno una copia .$runStamp.bak accanto."
    exit 1
}

Write-Host 'Sync completato. OpenCode ricarica config e plugin locali da solo; se un plugin non viene ripreso, usa: opencode service restart'
Write-Host "Manifest: $manifestPath"
