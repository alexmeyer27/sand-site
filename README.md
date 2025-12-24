# EquiSense Web (HeatSeaker ROI Platform)

ROI Analytics Platform for Horse Racing Data

## Development Setup

### Prerequisites

- Node.js 18+ 
- Yarn (or npm)

### Environment Variables

Create a `.env.local` file in the root directory:

```env
HEATSEAKER_API_BASE_URL=http://localhost:8080
HEATSEAKER_API_KEY=__REQUIRED__
```

**Important**: Never commit API keys. The `.env.local` file is git-ignored.

### Installation

```bash
yarn install
```

### Running the Development Server

```bash
yarn dev
```

The application will be available at `http://localhost:3000`.

### Building for Production

```bash
yarn build
yarn start
```

### Testing

```bash
yarn test          # Run tests once
yarn test:watch    # Run tests in watch mode
yarn test:coverage # Run tests with coverage
```

### Linting

```bash
yarn lint
```

## Project Structure

```
/app              # Next.js App Router (pages, layouts, API routes)
/src
  /lib            # Shared primitives (env, http, errors, formatting)
  /types          # TypeScript type definitions
  /services       # API clients and business logic
/docs             # Project documentation
```

## Architecture

This project uses Next.js as a Backend-for-Frontend (BFF), providing server-side API routes that integrate with the HeatSeaker backend API. All backend API keys are kept server-side only.

See `/docs/FRONTEND_API_INTEGRATION.md` for detailed API integration documentation.
