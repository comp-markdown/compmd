@echo off
rem Run once by Windows' setup at the end of its first logon (dockur/windows copies this folder to C:\OEM). It sets up
rem only what the test drives the VM with, nothing a writer installs: setup.ps1 has the steps.
powershell -NoProfile -ExecutionPolicy Bypass -File C:\OEM\setup.ps1 > C:\OEM\setup.log 2>&1
