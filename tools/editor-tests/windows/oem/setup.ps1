# What the editor test drives the Windows VM with (README.md, *Windows*): Windows' own OpenSSH server, which the
# helpers' ssh.sh logs in to as the writer with the key start.sh made, PowerShell as its shell, and no sleep or screen
# saver over the display. Nothing of CompMD and no editor: each test installs those as a writer does.
$ErrorActionPreference = 'Stop'

Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
$keys = 'C:\ProgramData\ssh\administrators_authorized_keys'
Copy-Item C:\OEM\authorized_keys $keys
icacls $keys /inheritance:r /grant 'Administrators:F' /grant 'SYSTEM:F'
New-ItemProperty -Path HKLM:\SOFTWARE\OpenSSH -Name DefaultShell -PropertyType String -Force `
  -Value C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe
Set-Service sshd -StartupType Automatic
Start-Service sshd
if (-not (Get-NetFirewallRule -Name OpenSSH-Server-In-TCP -ErrorAction SilentlyContinue)) {
  New-NetFirewallRule -Name OpenSSH-Server-In-TCP -DisplayName 'OpenSSH Server' -Protocol TCP -LocalPort 22 `
    -Direction Inbound -Action Allow
}

powercfg /change monitor-timeout-ac 0
powercfg /change standby-timeout-ac 0
Set-ItemProperty -Path 'HKCU:\Control Panel\Desktop' -Name ScreenSaveActive -Value 0
