$clean = { param($s) ($s -replace "[^\x00-\x7F]"," ").Trim() }
$full = &$clean (Get-Content D:\mind-system-work\evals\preamble\FULL.txt -Raw)
$slim = &$clean (Get-Content D:\mind-system-work\evals\preamble\SLIM.txt -Raw)
$tasks = @("aggiungi login con OAuth2 al backend","ridisegna la dashboard con nuova palette","fix crash all avvio su Android","spiega come funziona il combat system in questo repo","scegli database per 1M utenti","pubblica la release 2.0 sullo store","traduci la landing in inglese e tedesco","aggiorna le skill all upstream")
$res = @()
foreach ($t in $tasks) {
  $r = @()
  foreach ($p in @($full, $slim)) {
    $prompt = "<|im_start|>system`n" + $p + "`n<|im_end|>`n<|im_start|>user`nTASK: " + $t + ". Rispondi con una sola riga nel formato esatto INTENT=costruire|design-ui|fixare|esplorare|decidere|rilasciare|scrivere|manutenere.`n<|im_end|>`n<|im_start|>assistant`n"
    $b=@{prompt=$prompt; n_predict=25; temperature=0} | ConvertTo-Json -Depth 2
    try { $r += ((Invoke-RestMethod -Uri "http://127.0.0.1:8081/completion" -Method Post -Body $b -ContentType "application/json" -TimeoutSec 600).content.Trim()) } catch { $r += ("ERR:" + $_.Exception.Message.Substring(0,80)) }
  }
  $res += "TASK: $t || FULL: $($r[0]) || SLIM: $($r[1])"
}
$res | Out-File -Encoding utf8 D:\mind-system-work\evals\preamble\results2.txt
echo "DONE"
