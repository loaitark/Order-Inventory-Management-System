# Order & Inventory Management System

Backend infrastructure for an Order & Inventory Management System built with Express, Prisma, PostgreSQL, and RabbitMQ.

## Prerequisites

- Node.js 20+
- Docker & Docker Compose (for PostgreSQL and RabbitMQ)

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env with your settings if needed
```

### 3. Start infrastructure (PostgreSQL + RabbitMQ)

```bash
docker compose up -d postgres rabbitmq
```

### 4. Run database migrations

```bash
npm run prisma:migrate
```

### 5. Start development server

```bash
npm run dev
```

The health check endpoint is available at `http://localhost:3000/health`.

## Project Structure

```
src/
├── config/          # Environment configuration (Zod validation)
├── utils/           # Logger, error handling
├── database/        # Prisma client & connection management
├── queue/           # RabbitMQ connection, producer, consumer
├── middleware/      # Express middleware
├── modules/         # Feature modules (health, auth, orders, etc.)
├── app.ts           # Express application setup
└── index.ts         # Application entry point with graceful shutdown
```

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Compile TypeScript to dist/ |
| `npm start` | Run production build |
| `npm run prisma:migrate` | Run database migrations |
| `npm run prisma:studio` | Open Prisma Studio |
| `npm test` | Run tests |
| `npm run lint` | Run ESLint |

## Docker

```bash
# Start all services (app + postgres + rabbitmq)
docker compose up -d

# Start only infrastructure
docker compose up -d postgres rabbitmq

# View logs
docker compose logs -f app
```

## RabbitMQ Management UI

When running via Docker, the management UI is available at `http://localhost:15672` (guest/guest).

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Full health check (database + RabbitMQ) |
| GET | `/health/live` | Liveness probe |
| GET | `/health/ready` | Readiness probe |

## Environment Variables

See `.env.example` for all available configuration options.
