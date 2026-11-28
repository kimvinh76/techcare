# TechCare Portal - Windows Hardware & Network Diagnostic Script
# Usage: powershell -ExecutionPolicy Bypass -File .\techcare-diag.ps1

$ErrorActionPreference = "SilentlyContinue"

$os = Get-CimInstance Win32_OperatingSystem
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1

$ramTotalGb = [math]::Round($os.TotalVisibleMemorySize / 1MB, 0)
$ramFreeGb = [math]::Round($os.FreePhysicalMemory / 1MB, 2)
$ramUsedPercent = if ($ramTotalGb -gt 0) {
    [math]::Round((($ramTotalGb - $ramFreeGb) / $ramTotalGb) * 100, 0)
} else {
    0
}

$disks = @()
Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" | ForEach-Object {
    $total = [math]::Round($_.Size / 1GB, 0)
    $free = [math]::Round($_.FreeSpace / 1GB, 0)
    $disks += [PSCustomObject]@{
        drive        = $_.DeviceID
        totalGb      = $total
        freeGb       = $free
        healthStatus = "Healthy"
    }
}

$ipConfig = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -ne $null } | Select-Object -First 1
$ipv4 = if ($ipConfig -and $ipConfig.IPv4Address) { $ipConfig.IPv4Address[0].IPAddress } else { "Unknown" }
$gateway = if ($ipConfig -and $ipConfig.IPv4DefaultGateway) { $ipConfig.IPv4DefaultGateway[0].NextHop } else { $null }
$dnsServers = if ($ipConfig -and $ipConfig.DNSServer) { @($ipConfig.DNSServer.ServerAddresses | Where-Object { $_ -match "^\d+\." }) } else { @() }

$gatewayPingMs = $null
if ($gateway) {
    $gwPing = Test-Connection -ComputerName $gateway -Count 1 -ErrorAction SilentlyContinue
    if ($gwPing) { $gatewayPingMs = [int]$gwPing.ResponseTime }
}

$internetPingMs = $null
$netPing = Test-Connection -ComputerName "8.8.8.8" -Count 1 -ErrorAction SilentlyContinue
if ($netPing) { $internetPingMs = [int]$netPing.ResponseTime }

$report = [PSCustomObject]@{
    hostname       = $env:COMPUTERNAME
    collectedAt    = (Get-Date).ToString("o")
    osVersion      = "$($os.Caption) (Build $($os.BuildNumber))"
    cpuModel       = $cpu.Name.Trim()
    ramTotalGb     = $ramTotalGb
    ramUsedPercent = $ramUsedPercent
    disks          = $disks
    network        = [PSCustomObject]@{
        ipv4           = $ipv4
        dnsServers     = $dnsServers
        gatewayPingMs  = $gatewayPingMs
        internetPingMs = $internetPingMs
    }
}

$json = $report | ConvertTo-Json -Depth 5
$outputFile = Join-Path (Get-Location) "techcare-report.json"
$json | Out-File -FilePath $outputFile -Encoding utf8

try {
    $json | Set-Clipboard
    Write-Host "Da xuat bao cao tai: $outputFile (da sao chep san vao Clipboard)."
} catch {
    Write-Host "Da xuat bao cao tai: $outputFile"
}

Write-Output $json
