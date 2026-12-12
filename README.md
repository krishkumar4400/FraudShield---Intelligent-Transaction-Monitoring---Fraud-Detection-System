# FraudShield

# **1. Stop the complete application**

## **Step 1 — Stop port forwarding**

Jin terminals mein port forwarding running hai, unmein `Ctrl + C` press karo.

- Frontend — Port 8080
- Backend — Port 5001
- MongoDB — Port 27018
- Transaction simulator — Agar running hai

## **Step 2 — Scale down frontend**

```powershell
kubectl scale deployment fraudshield-frontend --replicas=0 -n fraudshield
```

## **Step 3 — Scale down backend**

```powershell
kubectl scale deployment fraudshield-backend --replicas=0 -n fraudshield
```

## **Step 4 — Scale down MongoDB**

```powershell
kubectl scale statefulset mongodb --replicas=0 -n fraudshield
```

## **Step 5 — Verify**

```powershell
kubectl get pods -n fraudshield
```

Once all pods have terminated, expected output:

```text
No resources found in fraudshield namespace.
```

### **Application stopped**

**Frontend Deployment**

0 running replicas

Stopped

**Backend Deployment**

0 running replicas

Stopped

**MongoDB StatefulSet**

0 running replicas

Stopped

**Persistent Volume**

Database records preserved

Verify storage:

```powershell
kubectl get pvc -n fraudshield
```

Ab chaaho toh Docker Desktop bhi quit kar sakte ho.

# **2. Start the complete application again**

Jab bhi next time application run karni ho, ye sequence follow karo.

## **Step 1 — Start Docker Desktop**

Docker Desktop open karo aur Kubernetes cluster running hone ke baad verify karo:

```powershell
kubectl config use-context docker-desktop
kubectl get nodes
```

Node ka status `Ready` hona chahiye.

## **Step 2 — Start MongoDB**

```powershell
kubectl scale statefulset mongodb --replicas=1 -n fraudshield
```

Wait for MongoDB readiness:

```powershell
kubectl rollout status statefulset/mongodb -n fraudshield
```

## **Step 3 — Start backend**

```powershell
kubectl scale deployment fraudshield-backend --replicas=2 -n fraudshield
```

```powershell
kubectl rollout status deployment/fraudshield-backend -n fraudshield
```

Verify database connection:

```powershell
kubectl logs -l app=fraudshield-backend -n fraudshield --tail=20 --prefix
```

Dono backend pods ke logs mein `MongoDB connected` aana chahiye.

## **Step 4 — Start frontend**

```powershell
kubectl scale deployment fraudshield-frontend --replicas=2 -n fraudshield
```

```powershell
kubectl rollout status deployment/fraudshield-frontend -n fraudshield
```

## **Step 5 — Verify all pods**

```powershell
kubectl get pods -n fraudshield
```

### **Expected running state**

**fraudshield-frontend**

2 running pods

2/2

**fraudshield-backend**

2 running pods

2/2

**mongodb-0**

1 running pods

1/1

**Total running pods**

# **5**

# **3. Access the application**

Jaise abhi hamne configure kiya hai, separate terminals mein port forwarding start karo.

**Terminal 1 — Frontend**

```powershell
kubectl port-forward svc/frontend-service 8080:80 -n fraudshield
```

Open browser: `http://localhost:8080`

**Terminal 2 — Backend**

```powershell
kubectl port-forward svc/backend-service 5001:5000 -n fraudshield
```

**Terminal 3 — MongoDB (optional)**

```powershell
kubectl port-forward svc/mongodb-service 27018:27017 -n fraudshield
```

MongoDB Compass mein existing connection use karo.

**Terminal 4 — Transaction simulator**

```powershell
$env:API_URL = "http://localhost:5001"
```

```powershell
node tools/simulator.js warmup
```

```powershell
node tools/simulator.js fraud
```

```powershell
node tools/simulator.js fraud
```

```powershell
node tools/simulator.js fraud
```

Har baar application restart karne par warmup run karne ki zarurat nahi hai, kyunki previous transaction history persistent storage mein available rahegi.

# **4. Automate everything using PowerShell scripts**

Baar-baar itni saari commands manually execute karne se better hai ki hum reusable scripts bana lein.

## **Folder structure**

```plain text
fraudshield/
├── frontend/
├── backend/
├── k8s/
├── tools/
│   └── simulator.js
├── scripts/
│   ├── start.ps1
│   ├── stop.ps1
│   └── access.ps1
└── README.md
```

## `scripts/stop.ps1`

```powershell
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
```

Run:

```powershell
.\scripts\stop.ps1
```

## `scripts/start.ps1`

```powershell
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
```

Run:

```powershell
.\scripts\start.ps1
```

## `scripts/access.ps1`

Ye script automatically three separate PowerShell windows open karke port forwarding start karegi.

```powershell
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
```

Run:

```powershell
.\scripts\access.ps1
```

Agar PowerShell script execution restricted hai, toh current terminal ke liye allow kar sakte ho:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

Scripts tumhare current resource names aur ports ke according banayi hain. Maine inhe tumhare local cluster par execute nahi kiya hai.

# **5. daily workflow**

## **Start application**

```powershell
.\scripts\start.ps1\
```

```powershell
.\scripts\access.ps1
```

## **Generate transactions**

$env:API_URL = "[http://localhost:5001](http://localhost:5001?utm_source=chatgpt.com)"

```powershell
node tools/simulator.js fraud
```

## **Stop application**

Close the port-forwarding terminals first.

```powershell
.\scripts\stop.ps1
```

FraudShield: A Cloud-Native Transaction Fraud Detection and Risk Monitoring System for Cooperative Banks

"FraudShield: A Cloud-Native Transaction Fraud Detection Platform with Automated CI/CD and Kubernetes Orchestration"

FraudShield ek cloud-native three-tier application hai, jiska focus DevOps lifecycle hai: code push se lekar automated test, container build, Kubernetes par Helm se deployment, autoscaling.

> FraudShield ek cloud-native three-tier application jiska focus devops lifecycle hai code push se lekar automated testing, docker build, kuberneted deployment and autoscaling tak. Ye ek transaction fraud detection and monitoring system hai and iska kaam ye hai ki bank se transaction aati hai backend 6 rules se risk score nikalta hai and score ke base par risk level decide hota hai suspicious transactions analyst queue me jaati hai, analyst confirm fraud ya mark safe karta hai.

Rules (6)

Rule                                                      Points

1 Velocity  (10 min me >3 txns)                             25
2 Unusual amount (>5x avg)                                  20
3 Unusual time (raat, customer kabhi raat me nahi karta)    15
4 Impossible travel (Haversine, >900 km/h)                  40
5 New beneficiary + bada amount                             15
6 Structuring (limit ke neeche todna)                       45

Levels: 0-30 Low (allow), 31-60 Medium (log), 61-80 High (review), 81-100 Critical (hold).

1. DevOps ke 6 pillars
Pillar Kya hai Status
1. Containerization Dockerfiles, multi-stage frontend build, non-root user, .dockerignore, Compose ✅ Done
1. Orchestration K8s Deployment, StatefulSet (Mongo + PVC), Services, probes, resource limits ✍️ Files likhi, deploy baaki
1. Autoscaling & resilience HPA (2 to 6 pods), self-healing, rolling update, rollback ⏳ Demo baaki
1. CI/CD GitHub Actions: test, lint, build, push image ⏳ Baaki

## System Architecture

![alt text](<download (8).svg>)
