# Sauce Demo Store

A small Express-based storefront with a static frontend. The application and its
API are served from the same Node.js service on port `4000`.

## Run locally

```powershell
cd F:\Project\backend
npm install
npm start
```

Open `http://localhost:4000`.

Demo login:

- Email: `demo@example.com`
- Password: `123456`

## Deploy to AWS

This project deploys as one Docker service on **AWS App Runner**. App Runner
publishes an HTTPS URL and runs the container without requiring you to manage
EC2 servers, a load balancer, or container clusters.

### Prerequisites

1. An AWS account with permission to use ECR, IAM, and App Runner.
2. [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html).
3. [Docker Desktop](https://www.docker.com/products/docker-desktop/) running.
4. AWS credentials configured locally:

```powershell
aws configure
aws sts get-caller-identity
```

### Deploy

From the project folder, run:

```powershell
.\scripts\deploy-aws.ps1 -Region ap-south-1
```

Use the AWS region closest to your users. The script:

1. Creates an Amazon ECR repository, if required.
2. Creates a least-privilege App Runner role that can read that repository.
3. Builds the Docker image.
4. Pushes it to ECR.
5. Creates or updates the App Runner web service.

It prints the secure public URL when the deployment begins. App Runner needs a
few minutes to finish provisioning. You can check its status with the AWS CLI
command printed by the script or in the App Runner console.

## Current application limitations

Products, users, carts, and orders are currently stored in server memory. They
reset whenever the App Runner instance is replaced or restarted. Before using
this as a real store, move users, carts, and orders to Amazon RDS (PostgreSQL)
or DynamoDB, and replace the demonstration authentication with hashed
passwords and secure session or JWT handling.
