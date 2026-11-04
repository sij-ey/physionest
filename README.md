
# Physionest

Physiotherapy Patient Management and Exercise Prescription System.

## Technology

- React + TypeScript + Vite
- NestJS + TypeScript
- PostgreSQL + Prisma
- Firebase Authentication and Storage (integration to follow)

## Prerequisites

- Node.js and npm
- Git
- Docker Desktop
- VS Code

## Start PostgreSQL

From the project root:

```powershell
docker compose up -d
docker compose ps
```

## Start the backend

In one terminal:

```powershell
cd api
npm install
npm run start:dev
```

## Start the frontend

In another terminal:

```powershell
cd web
npm install
npm run dev
```

## API endpoints

- Health: http://localhost:3000/api/v1/health
- Swagger: http://localhost:3000/api/v1/docs

## Development safety

Use synthetic data only. Never commit `.env` files, service-account
credentials, authentication tokens, or real patient information.

The application is under development and is not ready for clinical use.
