# Frontend API Integration Guide

## Architecture Overview

This project uses **Next.js as a Backend-for-Frontend (BFF)** pattern. All interactions with the HeatSeaker backend API are handled server-side through Next.js API route handlers. This ensures:

- **API keys are never exposed to the browser**
- **Centralized error handling and validation**
- **Type-safe API integration**
- **Consistent response formats**

### Data Flow

```
Browser → Next.js API Route → HeatSeaker Backend API → Database
         (BFF Layer)          (Server-side only)
```

## Environment Variables

All environment variables are **server-only** and must be set in `.env.local`:

```env
HEATSEAKER_API_BASE_URL=http://localhost:8080
HEATSEAKER_API_KEY=__REQUIRED__
```

**Important**: 
- Never use `NEXT_PUBLIC_*` prefix for API keys
- The `.env.local` file is git-ignored
- Environment variables are validated on server startup

## API Routes

All routes are prefixed with `/api/heatseaker/`

### Public Endpoints (No Authentication Required)

#### `GET /api/heatseaker/health`

Health check endpoint.

**Response**:
```json
{
  "status": "UP",
  "message": "Application is running smoothly!",
  "timestamp": "2025-01-27T10:00:00.000Z",
  "version": "1.1.0"
}
```

#### `GET /api/heatseaker/health-db`

Database health check endpoint.

**Response**:
```json
{
  "status": "UP",
  "message": "Database connection is healthy",
  "timestamp": "2025-01-27T10:00:00.000Z",
  "version": "1.1.0"
}
```

### Protected Endpoints (Server Injects API Key)

#### `GET /api/heatseaker/tracks`

Get all available tracks.

**Response**:
```json
{
  "success": true,
  "tracks": [
    {
      "id": 1,
      "code": "AQU",
      "name": "AQUEDUCT",
      "location": null
    }
  ]
}
```

#### `GET /api/heatseaker/entries-daily?date=YYYY-MM-DD&trackCode=AQU?`

Get all race entries for a specific date (optionally filtered by track).

**Query Parameters**:
- `date` (required): ISO date string (YYYY-MM-DD)
- `trackCode` (optional): Track code (e.g., 'AQU', 'BEL')

**Response**:
```json
{
  "success": true,
  "date": "2025-01-27",
  "trackCode": null,
  "count": 150,
  "entries": [
    {
      "race_id": "AQU_20250127_03",
      "race_date": "2025-01-27",
      "race_number": 3,
      "track_code": "AQU",
      "track_name": "AQUEDUCT",
      "horse_number": 1,
      "ml": 5.0,
      "live_odds": 4.5
    }
  ]
}
```

#### `GET /api/heatseaker/winners-daily?date=YYYY-MM-DD&trackCode=AQU?`

Get all race winners for a specific date (optionally filtered by track).

**Query Parameters**:
- `date` (required): ISO date string (YYYY-MM-DD)
- `trackCode` (optional): Track code (e.g., 'AQU', 'BEL')

**Response**:
```json
{
  "success": true,
  "date": "2025-01-27",
  "trackCode": null,
  "count": 12,
  "winners": [
    {
      "race_id": "AQU_20250127_03",
      "race_date": "2025-01-27",
      "race_number": 3,
      "track_code": "AQU",
      "track_name": "AQUEDUCT",
      "winning_horse_number": 5,
      "winning_payout_2_dollar": 12.50
    }
  ]
}
```

### Derived Endpoint

#### `GET /api/heatseaker/roi-daily?date=YYYY-MM-DD&trackCode=AQU?&betAmount=2?`

Computes ROI summary by fetching entries and winners in parallel, then calculating aggregated statistics.

**Query Parameters**:
- `date` (required): ISO date string (YYYY-MM-DD)
- `trackCode` (optional): Track code (e.g., 'AQU', 'BEL')
- `betAmount` (optional): Bet amount per entry (default: 2.0)

**Response**:
```json
{
  "success": true,
  "date": "2025-01-27",
  "trackCode": null,
  "betAmount": 2.0,
  "summary": {
    "totalBets": 150,
    "totalWins": 12,
    "winRatePct": 8.0,
    "totalBetAmount": 300.0,
    "totalPayout": 450.0,
    "netProfit": 150.0,
    "roiPct": 50.0
  },
  "entriesCount": 150,
  "winnersCount": 12
}
```

## Error Handling

All endpoints return consistent error formats:

**400 Bad Request** (Invalid input):
```json
{
  "success": false,
  "message": "Invalid date format. Expected YYYY-MM-DD"
}
```

**403 Forbidden** (API key issues):
```json
{
  "success": false,
  "message": "Forbidden: Invalid API key"
}
```

**500 Internal Server Error**:
```json
{
  "success": false,
  "message": "Internal server error"
}
```

## Date Format

- **Input**: Must be in `YYYY-MM-DD` format (ISO date string)
- **Validation**: Invalid dates return 400 Bad Request
- **Examples**: `2025-01-27`, `2025-12-31`

## Track Code

- **Optional**: All daily endpoints support optional `trackCode` filter
- **Format**: 3-letter uppercase code (e.g., 'AQU', 'BEL', 'SAR')
- **If omitted**: Returns data for all tracks

## Example Usage

### Using fetch (Client-side)

```typescript
// Get tracks
const tracksResponse = await fetch('/api/heatseaker/tracks');
const tracksData = await tracksResponse.json();

// Get daily ROI
const roiResponse = await fetch(
  '/api/heatseaker/roi-daily?date=2025-01-27&trackCode=AQU'
);
const roiData = await roiResponse.json();
```

### Using curl

```bash
# Health check
curl http://localhost:3000/api/heatseaker/health

# Get tracks
curl http://localhost:3000/api/heatseaker/tracks

# Get daily ROI
curl "http://localhost:3000/api/heatseaker/roi-daily?date=2025-01-27&trackCode=AQU"
```

## TypeScript Types

All API response types are defined in:
- `/src/types/api.ts` - Generic API response types
- `/src/types/races.ts` - Race data types
- `/src/types/roi.ts` - ROI calculation types

## Implementation Details

### Backend Client

The backend client (`/src/services/heatseaker/backendClient.ts`) handles:
- API key injection
- Request timeout (10 seconds default)
- Error normalization
- Query parameter encoding

### ROI Calculation

The ROI calculation (`/src/services/heatseaker/roiMath.ts`) is a pure function that:
- Matches entries with winners by `race_id`
- Determines wins by comparing `horse_number` with `winning_horse_number`
- Handles null/undefined payout values (treated as 0)
- Returns aggregated statistics

## Notes

- All backend API calls are made server-side only
- API keys are never exposed to the browser bundle
- Route handlers validate input and return user-safe error messages
- Internal stack traces are not leaked to clients

