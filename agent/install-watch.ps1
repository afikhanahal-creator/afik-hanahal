# Registers the doorbell (queue-watch.mjs) for this user: every 5 minutes while logged in, hidden, no administrator rights.
# Remove it:  Unregister-ScheduledTask -TaskName 'AfikMarketplaceQueue' -Confirm:$false
$dir = Join-Path $HOME '.claude\scheduled-tasks\afik-marketplace-agent'
$node = (Get-Command node).Source
$action = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless `"$node`" `"$dir\queue-watch.mjs`"" -WorkingDirectory $dir
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).Date -RepetitionInterval (New-TimeSpan -Minutes 5)
$settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 40) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName 'AfikMarketplaceQueue' -Action $action -Trigger $trigger -Settings $settings -Description 'Afik Marketplace: asks the CRM if a request is due. Starts Claude only then.' -Force | Select-Object TaskName, State
