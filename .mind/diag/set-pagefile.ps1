$ErrorActionPreference = 'Stop'
$log = 'F:\OpenCode Project\Domande\.mind\diag\pagefile-change.log'
function Log($m) {
    $t = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss')
    "$t  $m" | Tee-Object -FilePath $log -Append
}

Log '=== INIZIO modifica file di paging ==='

try {
    $cs = Get-CimInstance Win32_ComputerSystem
    Log ("AutomaticManagedPagefile PRIMA: " + $cs.AutomaticManagedPagefile)

    if ($cs.AutomaticManagedPagefile) {
        Set-CimInstance -InputObject $cs -Property @{ AutomaticManagedPagefile = $false }
        Log 'Gestione automatica disattivata'
    }
    Log ("AutomaticManagedPagefile DOPO: " + (Get-CimInstance Win32_ComputerSystem).AutomaticManagedPagefile)

    $e = Get-CimInstance Win32_PageFileSetting -Filter "Name='E:\\pagefile.sys'" -ErrorAction SilentlyContinue
    if ($e) {
        Remove-CimInstance -InputObject $e
        Log 'Rimosso setting esplicito E:'
    } else {
        Log 'Nessun setting esplicito E: (era gestito in automatico)'
    }

    $c = Get-CimInstance Win32_PageFileSetting -Filter "Name='C:\\pagefile.sys'" -ErrorAction SilentlyContinue
    if ($c) {
        Set-CimInstance -InputObject $c -Property @{ InitialSize = 16384; MaximumSize = 32768 }
        Log 'Aggiornato setting C: a 16384-32768 MB'
    } else {
        New-CimInstance -ClassName Win32_PageFileSetting -Property @{
            Name        = 'C:\pagefile.sys'
            InitialSize = 16384
            MaximumSize = 32768
        } | Out-Null
        Log 'Creato setting C: 16384-32768 MB'
    }

    $mm = Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management'
    Log ('PagingFiles ora: ' + ($mm.PagingFiles -join ' ; '))
    $settings = Get-CimInstance Win32_PageFileSetting | ForEach-Object { "$($_.Name) $($_.InitialSize)-$($_.MaximumSize)" }
    Log ('Win32_PageFileSetting ora: ' + ($settings -join ' | '))
    $free = (Get-Volume -DriveLetter C).SizeRemaining / 1GB
    Log ('Spazio libero C: ' + [math]::Round($free, 1) + ' GB')
    Log '=== OK: riavvio necessario per applicare ==='
}
catch {
    Log ('ERRORE: ' + $_.Exception.Message)
}

Start-Sleep -Seconds 4
