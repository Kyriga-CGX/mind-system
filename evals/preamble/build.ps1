$idx = Get-ChildItem C:\Users\Kyrig\.config\opencode\mind\skills -Directory | ForEach-Object {
  $f = Join-Path $_.FullName "SKILL.md"; $d = "";
  if (Test-Path $f) { $d = ((Get-Content $f -TotalCount 6) -join " ").Substring(0,[Math]::Min(220,((Get-Content $f -TotalCount 6) -join " ").Length)) }
  "- $($_.Name): $d"
}
$full = @()
$full += Get-Content C:\Users\Kyrig\.config\opencode\AGENTS.md -Raw
$full += Get-Content C:\Users\Kyrig\.config\opencode\mind\barra.md -Raw
$full += Get-Content "F:\OpenCode Project\Domande\.mind\barra.md" -Raw
$full += ($idx -join "`n")
$full -join "`n`n---`n`n" | Out-File -Encoding utf8 D:\mind-system-work\evals\preamble\FULL.txt
$slim = @()
$slim += "Router: costruire->mind-brainstorming->mind-planning->mind-implementation->mind-verification; design-ui->frontend-design->design-system->mind-mark?->mind-verification; fixare->mind-debugging->mind-implementation->mind-verification; esplorare->mind-explore(read-only); decidere->mind-consult/mind-research; rilasciare->mind-release/mind-devops/mind-incident; scrivere->mind-docs/mind-copy/mind-i18n/mind-data; manutenere->mind-system-sync. Gate unico: mind-verification."
$slim += ($idx | ForEach-Object { ($_ -split ":")[0] }) -join ", "
$slim += "Barra progetto Domande: identificazione a 15m senza etichetta; ogni giudizio dichiara metodo (fonte, test, falsificazione); un modello che c e non e un permesso (sonda prima di scaricare); il verdetto resta il test d uso."
$slim -join "`n`n" | Out-File -Encoding utf8 D:\mind-system-work\evals\preamble\SLIM.txt
"FULL: $(((Get-Content D:\mind-system-work\evals\preamble\FULL.txt -Raw).Length)) caratteri"
"SLIM: $(((Get-Content D:\mind-system-work\evals\preamble\SLIM.txt -Raw).Length)) caratteri"
