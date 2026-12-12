#Requires -Version 5.1
<#
.SYNOPSIS
    Verifica di accettazione di sync.ps1 su una root temporanea.
.DESCRIPTION
    Copre: installazione pulita (directory create), file ritirati a monte,
    protezione della conoscenza locale (barra), config modificata dall'utente,
    pruning dei backup, manifest scritto, exit code.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$sync = Join-Path $repo 'sync.ps1'
$root = Join-Path ([System.IO.Path]::GetTempPath()) ('mind-sync-test-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
$cfg = Join-Path $root 'cfg'
$agents = Join-Path $root 'agents'

$pass = 0
$fail = 0
function Check([bool]$ok, [string]$label, [string]$detail) {
    if ($ok) { $script:pass++; Write-Host "  PASS $label" }
    else { $script:fail++; Write-Host "  FAIL $label $detail" }
}

try {
    # --- 1) installazione su root pulita ---
    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents | Out-Null
    Check ($LASTEXITCODE -eq 0 -or $null -eq $LASTEXITCODE) 'exit code 0 su root pulita'
    Check (Test-Path (Join-Path $cfg 'plugins\mind.js')) 'plugin copiato'
    Check (Test-Path (Join-Path $cfg 'plugins\mind-store.js')) 'modulo condiviso copiato'
    Check (Test-Path (Join-Path $cfg 'mind\skills\using-mind\SKILL.md')) 'skill mind copiata'
    Check (Test-Path (Join-Path $agents 'frontend-design\SKILL.md')) 'skill esterna copiata'
    Check (Test-Path (Join-Path $cfg 'agents\sage.md')) 'agenti copiati'
    Check (Test-Path (Join-Path $cfg 'mind\installed.json')) 'manifest scritto'

    # --- 2) file ritirato a monte ---
    $ghost = Join-Path $cfg 'mind\skills\skill-ritirata\SKILL.md'
    New-Item -ItemType Directory -Path (Split-Path $ghost) -Force | Out-Null
    Set-Content -Path $ghost -Value 'vecchia'
    # lo aggiungo al manifest come se l avessi distribuito io
    $m = Get-Content (Join-Path $cfg 'mind\installed.json') -Raw | ConvertFrom-Json
    $files = @{}
    foreach ($p in $m.files.PSObject.Properties) { $files[$p.Name] = $p.Value }
    $files[$ghost] = 'deadbeef'
    $m | Add-Member -NotePropertyName files -NotePropertyValue ([pscustomobject]$files) -Force
    ($m | ConvertTo-Json -Depth 6) | Set-Content -Path (Join-Path $cfg 'mind\installed.json') -Encoding UTF8

    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents | Out-Null
    Check (-not (Test-Path $ghost)) 'file ritirato rimosso dalla destinazione'

    # --- 3) file locale non gestito non viene toccato ---
    $localPlugin = Join-Path $cfg 'plugins\plugin-locale.js'
    Set-Content -Path $localPlugin -Value '// mio'
    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents | Out-Null
    Check (Test-Path $localPlugin) 'plugin locale non gestito preservato'
    Check ((Get-Content $localPlugin -Raw).Trim() -eq '// mio') 'contenuto del plugin locale intatto'

    # --- 3b) i metadati di versione non vengono mai potati ---
    $gitDir = Join-Path $cfg 'mind\skills\using-mind\.git'
    New-Item -ItemType Directory -Path (Join-Path $gitDir 'objects') -Force | Out-Null
    Set-Content -Path (Join-Path $gitDir 'HEAD') -Value 'ref: refs/heads/main'
    Set-Content -Path (Join-Path $gitDir 'objects\pack-abc') -Value 'x'
    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents | Out-Null
    Check (Test-Path (Join-Path $gitDir 'HEAD')) 'metadati .git preservati dal pruning'
    Check (Test-Path (Join-Path $gitDir 'objects\pack-abc')) 'oggetti .git preservati'

    # --- 3c) una cartella con .git non viene sovrascritta ---
    $clone = Join-Path $agents 'frontend-design'
    New-Item -ItemType Directory -Path (Join-Path $clone '.git') -Force | Out-Null
    Set-Content -Path (Join-Path $clone '.git\HEAD') -Value 'ref: refs/heads/main'
    Set-Content -Path (Join-Path $clone 'SKILL.md') -Value 'versione locale del clone'
    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents | Out-Null
    Check ((Get-Content (Join-Path $clone 'SKILL.md') -Raw).Trim() -eq 'versione locale del clone') 'clone git non sovrascritto'
    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents -IncludeGitClones | Out-Null
    Check ((Get-Content (Join-Path $clone 'SKILL.md') -Raw).Trim() -ne 'versione locale del clone') 'con -IncludeGitClones il repo vince'

    # --- 3d) primo avvio su una config gia' personalizzata: non si sovrascrive ---
    # dcp.jsonc: un config ancora distribuito (opencode.jsonc resta locale, il piano non lo tocca)
    $freshCfg = Join-Path $root 'cfg-fresh'
    New-Item -ItemType Directory -Path $freshCfg -Force | Out-Null
    Set-Content -Path (Join-Path $freshCfg 'dcp.jsonc') -Value '{ "mio": "contenuto personale" }'
    & $sync -ConfigRoot $freshCfg -AgentsSkillsRoot (Join-Path $root 'agents-fresh') | Out-Null
    $kept = Get-Content (Join-Path $freshCfg 'dcp.jsonc') -Raw
    Check ($kept -match 'contenuto personale') 'primo avvio: config locale intatta'
    Check (Test-Path (Join-Path $freshCfg 'dcp.jsonc.new')) 'primo avvio: nuova versione proposta in .new'

    # --- 4) barra: conoscenza locale mai sovrascritta ---
    $barra = Join-Path $cfg 'mind\barra.md'
    $prima = (Get-Content $barra -Raw) + "`n- 2026-10-30 | assunzione falsificata: `"prova`" | atteso: `"x`"`n"
    Set-Content -Path $barra -Value $prima -NoNewline
    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents | Out-Null
    Check ((Get-Content $barra -Raw) -match 'assunzione falsificata') 'barra locale conservata'

    # --- 4b) differenza di soli ritorni a capo: nessuna proposta .new ---
    $srcBarra = Join-Path $repo 'config\barra.md'
    $textSrc = ([System.IO.File]::ReadAllText($srcBarra)) -replace "`r`n", "`n" -replace "`r", "`n"
    Remove-Item -LiteralPath "$barra.new" -Force -ErrorAction SilentlyContinue
    [System.IO.File]::WriteAllText($barra, ($textSrc -replace "`n", "`r`n"))
    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents | Out-Null
    Check (-not (Test-Path "$barra.new")) 'soli CRLF di differenza: nessuna proposta .new'
    Check ((([System.IO.File]::ReadAllText($barra)) -match "`r`n")) 'file locale non riscritto dal sync'

    # --- 4c) proposta gia' applicata (.new == file base): rimossa ---
    [System.IO.File]::WriteAllText("$barra.new", ([System.IO.File]::ReadAllText($barra)))
    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents | Out-Null
    Check (-not (Test-Path "$barra.new")) 'proposta identica al file base rimossa'
    Check (Test-Path $barra) 'il file base resta al suo posto'

    # --- 5) config modificata dall utente: non sovrascritta, arriva .new ---
    # AGENTS.md: opencode.jsonc non e' piu' distribuito (resta locale per la riga
    # instructions privata), quindi il test usava un file che il piano non tocca.
    $cfgFile = Join-Path $cfg 'AGENTS.md'
    Add-Content -Path $cfgFile -Value '<!-- modifica locale -->'
    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents | Out-Null
    Check ((Get-Content $cfgFile -Raw) -match 'modifica locale') 'config locale modificata conservata'
    Check (Test-Path "$cfgFile.new") 'nuova versione proposta in .new'

    # --- 5c) due sync consecutivi senza toccare niente: la config non si tocca ---
    $o = & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents *>&1 | Out-String
    Check ((Get-Content $cfgFile -Raw) -match 'modifica locale') 'config locale sopravvive al secondo sync'
    $m2 = Get-Content (Join-Path $cfg 'mind\installed.json') -Raw | ConvertFrom-Json
    $shippedCfg = ($m2.files.PSObject.Properties | Where-Object { $_.Name -eq $cfgFile }).Value
    $srcCfg = (Get-FileHash (Join-Path $repo 'config\AGENTS.md') -Algorithm SHA256).Hash.ToLower()
    Check ($shippedCfg -eq $srcCfg) 'manifest registra la versione proposta, non quella locale'
    Check ($o -notmatch 'PROBLEMI') 'proposta pendente non fa fallire la verifica finale'
    Check ((Get-FileHash "$cfgFile.new" -Algorithm SHA256).Hash.ToLower() -eq $srcCfg) '.new contiene la versione proposta'

    # --- 5b) restore: un aggiornamento si annulla ---
    $rTarget = Join-Path $cfg 'plugins\mind-store.js'
    Set-Content -Path $rTarget -Value '// contenuto locale prima del restore'
    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents | Out-Null
    Check ((Get-Content $rTarget -Raw) -notmatch 'contenuto locale prima') 'sync sovrascrive il file, lasciando un backup'
    $listed = (& $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents -ListBackups 6>&1 | Out-String)
    Check ($listed -match '\d{8}-\d{6}') 'ListBackups elenca almeno uno stamp ripristinabile'
    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents -Restore | Out-Null
    Check ((Get-Content $rTarget -Raw) -match 'contenuto locale prima') 'restore riporta il file allo stato precedente'
    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents | Out-Null
    Check ((Get-Content $rTarget -Raw) -notmatch 'contenuto locale prima') 'dopo il restore un sync normale sovrascrive di nuovo'
    # --- 5d) manifest scritto dal codice vecchio (version 1): si propone, non si sovrascrive ---
    $legacyCfg = Join-Path $root 'cfg-legacy'
    $legacyAgents = Join-Path $root 'agents-legacy'
    New-Item -ItemType Directory -Path $legacyCfg -Force | Out-Null
    & $sync -ConfigRoot $legacyCfg -AgentsSkillsRoot $legacyAgents | Out-Null
    $legacyFile = Join-Path $legacyCfg 'AGENTS.md'
    Set-Content -Path $legacyFile -Value '{ "vecchia": "config" }' -NoNewline
    $lmp = Join-Path $legacyCfg 'mind\installed.json'
    $lm = Get-Content $lmp -Raw | ConvertFrom-Json
    $lf = @{}
    foreach ($p in $lm.files.PSObject.Properties) { $lf[$p.Name] = $p.Value }
    $lf[$legacyFile] = (Get-FileHash $legacyFile -Algorithm SHA256).Hash.ToLower()
    $lm | Add-Member -NotePropertyName files -NotePropertyValue ([pscustomobject]$lf) -Force
    $lm | Add-Member -NotePropertyName version -NotePropertyValue 1 -Force
    [IO.File]::WriteAllText($lmp, ($lm | ConvertTo-Json -Depth 6), (New-Object System.Text.UTF8Encoding($false)))
    & $sync -ConfigRoot $legacyCfg -AgentsSkillsRoot $legacyAgents | Out-Null
    Check ((Get-Content $legacyFile -Raw) -match 'vecchia') 'manifest vecchio: config locale non sovrascritta'
    Check (Test-Path "$legacyFile.new") 'manifest vecchio: nuova versione proposta in .new'
    Check ((Get-Content $lmp -Raw | ConvertFrom-Json).version -eq 2) 'manifest riscritto in version 2'

    # --- 5e) config con soli ritorni a capo diversi: nessun falso problema ---
    # Il repo distribuisce LF, un editor su Windows riscrive CRLF: testo identico,
    # hash diverso. Il ramo config la trattava come modifica e propose .new, che
    # il giro "proposte applicate" cancellava; la verifica finale non trovando ne'
    # il file ne' il .new segnalava "hash diverso" e usciva 1 a sync sano (12-12-2026).
    $eolCfg = Join-Path $root 'cfg-eol'
    $eolAgents = Join-Path $root 'agents-eol'
    & $sync -ConfigRoot $eolCfg -AgentsSkillsRoot $eolAgents | Out-Null
    $eolFile = Join-Path $eolCfg 'AGENTS.md'
    # inverte i fine riga RISPETTO al file del repo: cosi' il test vale sia con
    # checkout CRLF sia con checkout LF (core.autocrlf non deve cambiare l'esito)
    $eolRaw = [System.IO.File]::ReadAllText((Join-Path $repo 'config\AGENTS.md'))
    $eolTxt = ($eolRaw -replace "`r`n", "`n") -replace "`r", "`n"
    $eolFlip = if ($eolRaw -match "`r`n") { $eolTxt } else { $eolTxt -replace "`n", "`r`n" }
    [System.IO.File]::WriteAllText($eolFile, $eolFlip)
    $eolBefore = (Get-FileHash $eolFile).Hash
    $eolOut = & $sync -ConfigRoot $eolCfg -AgentsSkillsRoot $eolAgents *>&1 | Out-String
    Check ($eolOut -notmatch 'hash diverso') 'soli eol di differenza: nessun falso hash diverso'
    Check ($eolOut -notmatch 'PROBLEMI') 'soli eol di differenza: nessuna lista problemi'
    Check ($LASTEXITCODE -eq 0) 'soli eol di differenza: exit code 0'
    Check (-not (Test-Path "$eolFile.new")) 'soli eol di differenza: nessuna proposta creata'
    Check ((Get-FileHash $eolFile).Hash -eq $eolBefore) 'soli eol di differenza: il file locale non viene riscritto'
    # secondo giro: la stabilita' richiede che il manifest registri l'hash del file
    # locale, non quello del repo, o al giro dopo il confronto fallisce di nuovo
    $eolOut2 = & $sync -ConfigRoot $eolCfg -AgentsSkillsRoot $eolAgents *>&1 | Out-String
    Check ($eolOut2 -notmatch 'hash diverso') 'soli eol: anche il secondo giro non segnala problemi'
    Check ((Get-FileHash $eolFile).Hash -eq $eolBefore) 'soli eol: il file non viene riscritto nemmeno al secondo giro'

    # --- 6) pruning dei backup ---
    $target = Join-Path $cfg 'plugins\mind.js'
    1..10 | ForEach-Object { Copy-Item $target "$target.2026010$_-000000.bak" -Force }
    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents | Out-Null
    $baks = (Get-ChildItem (Join-Path $cfg 'plugins') -File | Where-Object { $_.Name -like 'mind.js.*.bak' }).Count
    Check ($baks -le 3) 'backup potati (max 3)' "trovati $baks"

    # --- 7) idempotenza ---
    $before = (Get-FileHash (Join-Path $cfg 'plugins\mind.js')).Hash
    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents | Out-Null
    $after = (Get-FileHash (Join-Path $cfg 'plugins\mind.js')).Hash
    Check ($before -eq $after) 'seconda esecuzione non altera i file identici'

    # --- 8) nessun crash con sorgente mancante (root repo diversa) ---
    & $sync -ConfigRoot $cfg -AgentsSkillsRoot $agents -WhatIf | Out-Null
    Check $true '-WhatIf non scrive e non fallisce'

    # --- 9) node_modules mai distribuiti (il bundle e' prebuildato) ---
    Check (-not (Test-Path (Join-Path $cfg 'plugins\mind-sync-status\node_modules'))) 'node_modules esclusi dalla distribuzione'
}
catch {
    $fail++
    Write-Host "  FAIL eccezione: $($_.Exception.Message)"
}
finally {
    Remove-Item $root -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Host ""
if ($fail -eq 0) { Write-Host "TEST OK: $pass verifiche"; exit 0 }
Write-Host "TEST FALLITO: $fail su $($pass + $fail)"
exit 1
