[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$Region,

    [string]$ServiceName = "sauce-demo-store",

    [string]$RepositoryName = "sauce-demo-store"
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot

foreach ($command in @("aws", "docker")) {
    if (-not (Get-Command $command -ErrorAction SilentlyContinue)) {
        throw "The '$command' command is required. Install it and sign in before deploying."
    }
}

$identity = aws sts get-caller-identity --output json | ConvertFrom-Json
$accountId = $identity.Account
$repositoryUri = "$accountId.dkr.ecr.$Region.amazonaws.com/$RepositoryName"
$roleName = "$ServiceName-ecr-access"

aws ecr describe-repositories --repository-names $RepositoryName --region $Region 2>$null
if ($LASTEXITCODE -ne 0) {
    aws ecr create-repository --repository-name $RepositoryName --region $Region | Out-Null
}

$trustPolicy = @{
    Version = "2012-10-17"
    Statement = @(
        @{
            Effect = "Allow"
            Principal = @{ Service = "build.apprunner.amazonaws.com" }
            Action = "sts:AssumeRole"
        }
    )
} | ConvertTo-Json -Depth 5 -Compress

$role = aws iam get-role --role-name $roleName --output json 2>$null | ConvertFrom-Json
if (-not $role) {
    $role = aws iam create-role --role-name $roleName --assume-role-policy-document $trustPolicy --output json | ConvertFrom-Json
    aws iam attach-role-policy `
        --role-name $roleName `
        --policy-arn "arn:aws:iam::aws:policy/service-role/AWSAppRunnerServicePolicyForECRAccess" | Out-Null
    Start-Sleep -Seconds 10
}
$roleArn = $role.Role.Arn

aws ecr get-login-password --region $Region |
    docker login --username AWS --password-stdin "$accountId.dkr.ecr.$Region.amazonaws.com"

Push-Location $projectRoot
try {
    docker build --tag "$RepositoryName`:latest" .
    docker tag "$RepositoryName`:latest" "$repositoryUri`:latest"
    docker push "$repositoryUri`:latest"
}
finally {
    Pop-Location
}

$sourceConfiguration = @{
    AutoDeploymentsEnabled = $true
    ImageRepository = @{
        ImageIdentifier = "$repositoryUri`:latest"
        ImageRepositoryType = "ECR"
        ImageConfiguration = @{ Port = "4000" }
        ImageRepositoryAccessRoleArn = $roleArn
    }
} | ConvertTo-Json -Depth 5 -Compress

$existingService = aws apprunner list-services --region $Region --output json |
    ConvertFrom-Json |
    Select-Object -ExpandProperty ServiceSummaryList |
    Where-Object { $_.ServiceName -eq $ServiceName } |
    Select-Object -First 1

if ($existingService) {
    $deployment = aws apprunner update-service `
        --service-arn $existingService.ServiceArn `
        --source-configuration $sourceConfiguration `
        --region $Region `
        --output json | ConvertFrom-Json
}
else {
    $deployment = aws apprunner create-service `
        --service-name $ServiceName `
        --source-configuration $sourceConfiguration `
        --health-check-configuration "Protocol=HTTP,Path=/api/health,Interval=10,Timeout=5,HealthyThreshold=1,UnhealthyThreshold=5" `
        --region $Region `
        --output json | ConvertFrom-Json
}

$service = if ($deployment.Service) { $deployment.Service } else { $deployment }
Write-Host ""
Write-Host "Deployment started."
Write-Host "Service URL: https://$($service.ServiceUrl)"
Write-Host "Status: $($service.Status)"
Write-Host "Run this to watch progress:"
Write-Host "aws apprunner describe-service --service-arn $($service.ServiceArn) --region $Region"
