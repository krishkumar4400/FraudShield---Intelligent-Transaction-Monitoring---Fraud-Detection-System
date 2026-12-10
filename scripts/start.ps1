$ErrorActionPreference = "Stop"

kubectl config use-context docker-desktop
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "Starting MongoDB..." -ForegroundColor Cyan

kubectl scale statefulset mongodb --replicas=1 -n fraudshield
if ($LASTEXITCODE -ne 0) { exit 1 }

kubectl rollout status statefulset/mongodb -n fraudshield --timeout=180s
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "Starting Backend..." -ForegroundColor Cyan

kubectl scale deployment fraudshield-backend --replicas=2 -n fraudshield
if ($LASTEXITCODE -ne 0) { exit 1 }

kubectl rollout status deployment/fraudshield-backend -n fraudshield --timeout=180s
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "Starting Frontend..." -ForegroundColor Cyan

kubectl scale deployment fraudshield-frontend --replicas=2 -n fraudshield
if ($LASTEXITCODE -ne 0) { exit 1 }

kubectl rollout status deployment/fraudshield-frontend -n fraudshield --timeout=180s
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "All workloads started!" -ForegroundColor Green

kubectl get pods -n fraudshield
