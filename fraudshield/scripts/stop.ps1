$ErrorActionPreference = "Stop"

kubectl config use-context docker-desktop
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "Stopping FraudShield..." -ForegroundColor Yellow

kubectl scale deployment fraudshield-frontend --replicas=0 -n fraudshield
if ($LASTEXITCODE -ne 0) { exit 1 }

kubectl scale deployment fraudshield-backend --replicas=0 -n fraudshield
if ($LASTEXITCODE -ne 0) { exit 1 }

kubectl scale statefulset mongodb --replicas=0 -n fraudshield
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "Scale-down requested." -ForegroundColor Green
Write-Host "Database storage is preserved."

kubectl get pods -n fraudshield
kubectl get pvc -n fraudshield
