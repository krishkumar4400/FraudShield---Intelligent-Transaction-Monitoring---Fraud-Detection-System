Start-Process powershell -ArgumentList `
    '-NoExit', '-Command', `
    'kubectl port-forward svc/frontend-service 8080:80 -n fraudshield'

Start-Process powershell -ArgumentList `
    '-NoExit', '-Command', `
    'kubectl port-forward svc/backend-service 5001:5000 -n fraudshield'

Start-Process powershell -ArgumentList `
    '-NoExit', '-Command', `
    'kubectl port-forward svc/mongodb-service 27018:27017 -n fraudshield'

Write-Host "Port forwarding terminals launched." -ForegroundColor Green

Write-Host "Frontend : http://localhost:8080"
Write-Host "Backend  : http://localhost:5001"
Write-Host "MongoDB  : localhost:27018"
