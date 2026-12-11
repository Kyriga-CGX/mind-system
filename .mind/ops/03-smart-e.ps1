$ErrorActionPreference = "Continue"
$out = "Z:\backup-e\smart-e-report.txt"
"=== SMART report $(Get-Date -Format o) ===" | Out-File -LiteralPath $out -Encoding utf8

"=== Get-StorageReliabilityCounter (Disk 1) ===" | Out-File -LiteralPath $out -Append -Encoding utf8
try {
  Get-StorageReliabilityCounter -PhysicalDisk (Get-PhysicalDisk -DeviceNumber 1) | Format-List * | Out-File -LiteralPath $out -Append -Encoding utf8
} catch {
  "ERRORE: $($_.Exception.Message)" | Out-File -LiteralPath $out -Append -Encoding utf8
}

"=== MSStorageDriver_FailurePredictStatus ===" | Out-File -LiteralPath $out -Append -Encoding utf8
try {
  Get-CimInstance -Namespace root\wmi -ClassName MSStorageDriver_FailurePredictStatus |
    Select-Object InstanceName, PredictFailure, Reason | Format-List |
    Out-File -LiteralPath $out -Append -Encoding utf8
} catch {
  "ERRORE: $($_.Exception.Message)" | Out-File -LiteralPath $out -Append -Encoding utf8
}

"=== MSStorageDriver_FailurePredictData (bytes) ===" | Out-File -LiteralPath $out -Append -Encoding utf8
try {
  Get-CimInstance -Namespace root\wmi -ClassName MSStorageDriver_FailurePredictData | ForEach-Object {
    "InstanceName: " + $_.InstanceName
    "VendorSpecific: " + ($_.VendorSpecific -join ",")
  } | Out-File -LiteralPath $out -Append -Encoding utf8
} catch {
  "ERRORE: $($_.Exception.Message)" | Out-File -LiteralPath $out -Append -Encoding utf8
}

"=== Identita disco ===" | Out-File -LiteralPath $out -Append -Encoding utf8
Get-PhysicalDisk -DeviceNumber 1 |
  Select-Object FriendlyName, SerialNumber, FirmwareVersion, OperationalDetails, HealthStatus |
  Format-List | Out-File -LiteralPath $out -Append -Encoding utf8

"=== Fine ===" | Out-File -LiteralPath $out -Append -Encoding utf8
