# HeatSeaker Backend API Reference - ROI Tracking Integration Guide

> **Purpose**: This document provides comprehensive technical documentation for integrating a client website (replacing Google Sheets) with the HeatSeaker Backend API for ROI tracking and race data retrieval.

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Database Schema](#database-schema)
4. [Authentication](#authentication)
5. [API Endpoints](#api-endpoints)
6. [Data Types & Schemas](#data-types--schemas)
7. [Integration Guide](#integration-guide)
8. [Error Handling](#error-handling)
9. [Best Practices](#best-practices)

---

## Overview

### Service Description

The HeatSeaker Backend is a Node.js/Express/PostgreSQL-based REST API service that:

- **Ingests and stores** daily horse racing data (races, entries, winners)
- **Provides query endpoints** for retrieving race data, entries, and winners
- **Tracks ROI** through race winner data and payout information
- **Manages tracks** and race information across multiple racing venues
- **Supports transaction-based operations** for data integrity

### Technology Stack

- **Runtime**: Node.js 18+ with TypeScript
- **Framework**: Express.js 4.x
- **Database**: PostgreSQL 12+ with connection pooling
- **Authentication**: API Key-based (header: `x-api-key`)
- **Data Format**: JSON (request/response)
- **CORS**: Configurable origin-based CORS support

### Base URL

The API base URL depends on your deployment:
- **Development**: `http://localhost:8080`
- **Production**: Configured via environment variables

All API endpoints are prefixed with `/api` (except health checks).

---

## Architecture

### System Components

```
┌─────────────────┐
│  Client Website │
│  (ROI Tracking) │
└────────┬────────┘
         │ HTTP/REST
         │ x-api-key header
         ▼
┌─────────────────┐
│  Express Server │
│  (API Gateway)  │
└────────┬────────┘
         │
         ├──► Authentication Middleware
         ├──► Route Handlers (Controllers)
         ├──► Validation (Joi)
         └──► Services (Business Logic)
                  │
                  ▼
         ┌─────────────────┐
         │   PostgreSQL     │
         │   Database      │
         └─────────────────┘
```

### Database Connection

The backend uses PostgreSQL connection pooling:
- **Max connections**: 20
- **Idle timeout**: 30 seconds
- **Connection timeout**: 2 seconds
- **SSL**: Enabled in production (configurable)

Connection string format:
```
postgresql://username:password@host:port/database
```

---

## Database Schema

### Core Tables

#### 1. `tracks` Table

Stores horse racing track information.

```sql
CREATE TABLE tracks (
  id SERIAL PRIMARY KEY,
  code VARCHAR(10) UNIQUE NOT NULL,        -- Track code (e.g., 'AQU', 'BEL', 'SAR')
  name VARCHAR(255) NOT NULL,              -- Full track name (e.g., 'AQUEDUCT', 'BELMONT')
  location VARCHAR(255),                    -- Optional location
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Key Fields**:
- `id`: Auto-incrementing integer primary key
- `code`: Unique 3-letter track code (e.g., 'AQU', 'SAR', 'PRX')
- `name`: Full standardized track name

**Track Code Mapping**:
- `AQU` / `AQD` → AQUEDUCT
- `BEL` → BELMONT
- `CD` → CHURCHILL
- `GP` / `GPW` → GULFSTREAM
- `SAR` → SARATOGA
- `PRX` → PARX
- `MTH` → MONMOUTH
- `WO` → WOODBINE
- `KEE` → KEENELAND
- `SA` → SANTA ANITA
- And more (see `src/utils/trackMapper.ts` for complete list)

#### 2. `races` Table

Stores race information.

```sql
CREATE TABLE races (
  id VARCHAR(50) PRIMARY KEY,              -- Format: TRACKCODE_YYYYMMDD_RR (e.g., 'AQU_20250127_03')
  track_id INTEGER REFERENCES tracks(id),
  date DATE NOT NULL,                       -- Race date (YYYY-MM-DD)
  race_number INTEGER NOT NULL,             -- Race number (1-15)
  post_time TIME,                           -- Optional post time (HH:MM:SS)
  source_file VARCHAR(255),                -- Source identifier
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Key Fields**:
- `id`: Composite race ID format: `{TRACK_CODE}_{YYYYMMDD}_{RACE_NUMBER_PADDED}`
  - Example: `AQU_20250127_03` (Aqueduct, Jan 27, 2025, Race 3)
- `date`: ISO date format (YYYY-MM-DD)
- `race_number`: Integer between 1-15

**Race ID Generation Logic**:
```typescript
// Format: TRACKCODE_YYYYMMDD_RR
// Example: AQU_20250127_03
const raceId = `${trackCode}_${date.replace(/-/g, '')}_${raceNumber.toString().padStart(2, '0')}`;
```

#### 3. `race_entries` Table

Stores individual horse entries for each race.

```sql
CREATE TABLE race_entries (
  id SERIAL PRIMARY KEY,
  race_id VARCHAR(50) REFERENCES races(id) ON DELETE CASCADE,
  horse_number INTEGER NOT NULL,            -- Horse number (1-16)
  double DECIMAL(5,2),                     -- Double figure
  constant DECIMAL(5,2),                   -- Constant figure
  p3 VARCHAR(50),                          -- P3 value (can be 'FALSE' or numeric string)
  correct_p3 DECIMAL(5,2),                 -- Correct P3 value
  ml DECIMAL(5,2),                         -- Morning line odds
  live_odds DECIMAL(5,2),                  -- Live odds
  sharp_percent VARCHAR(20),                -- Sharp percentage
  action DECIMAL(5,2),                      -- Action figure
  double_delta DECIMAL(5,2),                -- Double delta
  p3_delta DECIMAL(5,2),                   -- P3 delta
  x_figure DECIMAL(5,2),                   -- X figure
  will_pay_2 VARCHAR(50),                  -- Will pay $2
  will_pay VARCHAR(50),                     -- Will pay (general)
  will_pay_1_p3 VARCHAR(50),                -- Will pay $1 P3
  win_pool VARCHAR(50),                     -- Win pool
  veto_rating VARCHAR(50),                 -- Veto rating
  purse VARCHAR(50),                        -- Purse amount
  race_type VARCHAR(50),                    -- Race type
  age VARCHAR(50),                          -- Age restriction
  raw_data TEXT,                            -- Raw entry data
  source_file VARCHAR(255),                 -- Source identifier
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(race_id, horse_number)             -- One entry per horse per race
);
```

**Key Fields**:
- `race_id`: Foreign key to `races.id`
- `horse_number`: Integer between 1-16
- Numeric fields: `double`, `constant`, `ml`, `live_odds`, `action`, etc.
- String fields: `p3` (can be 'FALSE'), `will_pay_2`, `purse`, `race_type`, `age`
- All fields except `race_id` and `horse_number` are nullable

#### 4. `race_winners` Table

Stores race winner information for ROI calculation.

```sql
CREATE TABLE race_winners (
  id SERIAL PRIMARY KEY,
  race_id VARCHAR(50) UNIQUE REFERENCES races(id) ON DELETE CASCADE,
  winning_horse_number INTEGER NOT NULL,   -- Winning horse number (1-16)
  winning_payout_2_dollar NUMERIC(10,2),   -- $2 payout amount
  winning_payout_1_p3 NUMERIC(10,2),       -- $1 P3 payout (optional)
  extraction_method VARCHAR(50),          -- 'simple_correct', 'header', 'summary', 'cross_reference'
  extraction_confidence VARCHAR(20),      -- 'high', 'medium', 'low'
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT winning_horse_number_valid CHECK (winning_horse_number >= 1 AND winning_horse_number <= 16)
);
```

**Key Fields**:
- `race_id`: Unique foreign key to `races.id` (one winner per race)
- `winning_horse_number`: Integer between 1-16
- `winning_payout_2_dollar`: Payout for $2 bet (for ROI calculation)
- `winning_payout_1_p3`: Optional P3 payout
- `extraction_method`: How the winner data was extracted
- `extraction_confidence`: Confidence level of extraction

**ROI Calculation**:
- Use `winning_payout_2_dollar` to calculate returns on $2 bets
- Compare against entry odds (`ml` or `live_odds`) from `race_entries`
- Formula: `ROI = (payout - bet_amount) / bet_amount * 100`

#### 5. `logs` Table (Optional - for debugging)

Application logs stored in database.

```sql
CREATE TABLE logs (
  id SERIAL PRIMARY KEY,
  timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  level VARCHAR(10) NOT NULL CHECK (level IN ('info', 'warn', 'error', 'debug')),
  message TEXT NOT NULL,
  meta JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Relationships

```
tracks (1) ──< (many) races
races (1) ──< (many) race_entries
races (1) ──< (1) race_winners
```

**Foreign Key Constraints**:
- `races.track_id` → `tracks.id`
- `race_entries.race_id` → `races.id` (CASCADE DELETE)
- `race_winners.race_id` → `races.id` (CASCADE DELETE, UNIQUE)

### Indexes

Performance indexes are created on:
- `races.date` (for date range queries)
- `races.track_id` (for track-based queries)
- `race_entries.race_id` (for entry lookups)
- `race_winners.race_id` (for winner lookups)
- `race_winners.winning_horse_number` (for horse-based queries)

---

## Authentication

### API Key Authentication

All protected endpoints require an API key in the request header.

**Header Format**:
```
x-api-key: your-api-key-here
```

**Status Codes**:
- `403 Forbidden`: Missing or invalid API key
- Error messages:
  - `"Forbidden: No API key provided"` - Header missing
  - `"Forbidden: Invalid API key"` - Header value doesn't match

**Example Request**:
```bash
curl -H "x-api-key: your-secure-api-key" \
     https://api.example.com/api/races/tracks
```

**JavaScript/Fetch Example**:
```javascript
const response = await fetch('https://api.example.com/api/races/tracks', {
  headers: {
    'x-api-key': 'your-secure-api-key',
    'Content-Type': 'application/json'
  }
});
```

### Public Endpoints (No Authentication)

- `GET /health` - Application health check
- `GET /health/db` - Database health check

---

## API Endpoints

### Base URL Structure

All API endpoints follow this pattern:
```
{base_url}/api/{resource}/{action}
```

### Health & Monitoring

#### `GET /health`

Check application health status.

**Authentication**: None (public)

**Response**:
```json
{
  "status": "UP",
  "message": "Application is running smoothly!",
  "timestamp": "2025-01-27T10:00:00.000Z",
  "version": "1.1.0"
}
```

#### `GET /health/db`

Check database connection health.

**Authentication**: None (public)

**Response (Healthy)**:
```json
{
  "status": "UP",
  "message": "Database connection is healthy",
  "timestamp": "2025-01-27T10:00:00.000Z",
  "version": "1.1.0"
}
```

**Response (Unhealthy)**:
```json
{
  "status": "DOWN",
  "message": "Database connection is unhealthy",
  "timestamp": "2025-01-27T10:00:00.000Z",
  "version": "1.1.0"
}
```

---

### Race Data Endpoints

#### `GET /api/races/tracks`

Get all available tracks.

**Authentication**: Required (`x-api-key`)

**Response**:
```json
{
  "success": true,
  "tracks": [
    {
      "id": 1,
      "code": "AQU",
      "name": "AQUEDUCT",
      "location": null,
      "created_at": "2025-01-01T00:00:00.000Z",
      "updated_at": "2025-01-01T00:00:00.000Z"
    },
    {
      "id": 2,
      "code": "BEL",
      "name": "BELMONT",
      "location": null,
      "created_at": "2025-01-01T00:00:00.000Z",
      "updated_at": "2025-01-01T00:00:00.000Z"
    }
  ]
}
```

**Use Case**: Populate track dropdown/selector in UI.

---

#### `GET /api/races?startDate={date}&endDate={date}`

Get races by date range.

**Authentication**: Required (`x-api-key`)

**Query Parameters**:
- `startDate` (required): ISO date string (YYYY-MM-DD)
- `endDate` (required): ISO date string (YYYY-MM-DD)

**Example Request**:
```
GET /api/races?startDate=2025-01-01&endDate=2025-01-31
```

**Response**:
```json
{
  "success": true,
  "races": [
    {
      "id": "AQU_20250127_03",
      "track_id": 1,
      "date": "2025-01-27T00:00:00.000Z",
      "race_number": 3,
      "post_time": "14:30:00",
      "source_file": "xpressbet_20250127.csv",
      "created_at": "2025-01-27T10:00:00.000Z",
      "updated_at": "2025-01-27T10:00:00.000Z",
      "track_name": "AQUEDUCT"
    }
  ]
}
```

**Use Case**: List all races in a date range for ROI analysis.

---

#### `GET /api/races/:id`

Get a specific race with all entries.

**Authentication**: Required (`x-api-key`)

**Path Parameters**:
- `id`: Race ID (format: `TRACKCODE_YYYYMMDD_RR`)

**Example Request**:
```
GET /api/races/AQU_20250127_03
```

**Response**:
```json
{
  "success": true,
  "race": {
    "id": "AQU_20250127_03",
    "track_id": 1,
    "date": "2025-01-27T00:00:00.000Z",
    "race_number": 3,
    "post_time": "14:30:00",
    "source_file": "xpressbet_20250127.csv",
    "created_at": "2025-01-27T10:00:00.000Z",
    "updated_at": "2025-01-27T10:00:00.000Z"
  },
  "entries": [
    {
      "id": 123,
      "race_id": "AQU_20250127_03",
      "horse_number": 1,
      "double": 2.5,
      "constant": 1.8,
      "p3": "FALSE",
      "correct_p3": 3.2,
      "ml": 5.0,
      "live_odds": 4.5,
      "sharp_percent": "15%",
      "action": 2.1,
      "double_delta": 0.3,
      "p3_delta": 0.2,
      "x_figure": 1.5,
      "will_pay_2": "$12.50",
      "will_pay": "$6.25",
      "will_pay_1_p3": "$3.20",
      "win_pool": "$50,000",
      "veto_rating": "A",
      "purse": "$75,000",
      "race_type": "Allowance",
      "age": "3+",
      "raw_data": null,
      "source_file": "xpressbet_20250127.csv",
      "created_at": "2025-01-27T10:00:00.000Z",
      "updated_at": "2025-01-27T10:00:00.000Z"
    }
  ]
}
```

**Use Case**: Get full race details including all horse entries for analysis.

---

#### `GET /api/races/entries/daily?date={date}&trackCode={code}`

Get all race entries for a specific date (optionally filtered by track).

**Authentication**: Required (`x-api-key`)

**Query Parameters**:
- `date` (required): ISO date string (YYYY-MM-DD)
- `trackCode` (optional): Track code (e.g., 'AQU', 'BEL')

**Example Requests**:
```
GET /api/races/entries/daily?date=2025-01-27
GET /api/races/entries/daily?date=2025-01-27&trackCode=AQU
```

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
      "double": 2.5,
      "constant": 1.8,
      "p3": "FALSE",
      "correct_p3": 3.2,
      "ml": 5.0,
      "live_odds": 4.5,
      "sharp_percent": "15%",
      "action": 2.1,
      "double_delta": 0.3,
      "p3_delta": 0.2,
      "x_figure": 1.5,
      "will_pay_2": "$12.50",
      "will_pay": "$6.25",
      "will_pay_1_p3": "$3.20",
      "win_pool": "$50,000",
      "veto_rating": "A",
      "purse": "$75,000",
      "race_type": "Allowance",
      "age": "3+",
      "raw_data": null,
      "source_file": "xpressbet_20250127.csv"
    }
  ]
}
```

**Use Case**: **PRIMARY ENDPOINT FOR ROI TRACKING** - Get all entries for a date to calculate ROI across all races.

**Note**: This endpoint returns a flattened structure with race metadata included in each entry, making it ideal for bulk ROI calculations.

---

### Race Winner Endpoints (ROI Calculation)

#### `GET /api/races/:id/winner`

Get winner information for a specific race.

**Authentication**: Required (`x-api-key`)

**Path Parameters**:
- `id`: Race ID (format: `TRACKCODE_YYYYMMDD_RR`)

**Example Request**:
```
GET /api/races/AQU_20250127_03/winner
```

**Response**:
```json
{
  "success": true,
  "winner": {
    "id": 45,
    "race_id": "AQU_20250127_03",
    "winning_horse_number": 5,
    "winning_payout_2_dollar": 12.50,
    "winning_payout_1_p3": 3.20,
    "extraction_method": "simple_correct",
    "extraction_confidence": "high",
    "created_at": "2025-01-27T15:00:00.000Z",
    "updated_at": "2025-01-27T15:00:00.000Z"
  }
}
```

**Use Case**: Get winner payout for a specific race to calculate ROI.

---

#### `GET /api/races/winners/daily?date={date}&trackCode={code}`

Get all race winners for a specific date (optionally filtered by track).

**Authentication**: Required (`x-api-key`)

**Query Parameters**:
- `date` (required): ISO date string (YYYY-MM-DD)
- `trackCode` (optional): Track code (e.g., 'AQU', 'BEL')

**Example Requests**:
```
GET /api/races/winners/daily?date=2025-01-27
GET /api/races/winners/daily?date=2025-01-27&trackCode=AQU
```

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
      "winning_payout_2_dollar": 12.50,
      "winning_payout_1_p3": 3.20,
      "extraction_method": "simple_correct",
      "extraction_confidence": "high"
    }
  ]
}
```

**Use Case**: **PRIMARY ENDPOINT FOR ROI TRACKING** - Get all winners for a date to calculate ROI across all races.

**ROI Calculation Example**:
```javascript
// Fetch entries and winners for a date
const entriesResponse = await fetch(`/api/races/entries/daily?date=2025-01-27`, {
  headers: { 'x-api-key': API_KEY }
});
const entries = await entriesResponse.json();

const winnersResponse = await fetch(`/api/races/winners/daily?date=2025-01-27`, {
  headers: { 'x-api-key': API_KEY }
});
const winners = await winnersResponse.json();

// Create winner lookup map
const winnerMap = new Map();
winners.winners.forEach(w => {
  winnerMap.set(w.race_id, w);
});

// Calculate ROI for each entry
entries.entries.forEach(entry => {
  const winner = winnerMap.get(entry.race_id);
  if (winner && winner.winning_horse_number === entry.horse_number) {
    // This horse won - calculate ROI
    const betAmount = 2.0; // $2 bet
    const payout = winner.winning_payout_2_dollar;
    const roi = ((payout - betAmount) / betAmount) * 100;
    console.log(`Race ${entry.race_id}, Horse ${entry.horse_number}: ROI = ${roi}%`);
  }
});
```

---

#### `GET /api/races/winners?startDate={date}&endDate={date}`

Get winners by date range.

**Authentication**: Required (`x-api-key`)

**Query Parameters**:
- `startDate` (required): ISO date string (YYYY-MM-DD)
- `endDate` (required): ISO date string (YYYY-MM-DD)

**Example Request**:
```
GET /api/races/winners?startDate=2025-01-01&endDate=2025-01-31
```

**Response**:
```json
{
  "success": true,
  "winners": [
    {
      "id": 45,
      "race_id": "AQU_20250127_03",
      "winning_horse_number": 5,
      "winning_payout_2_dollar": 12.50,
      "winning_payout_1_p3": 3.20,
      "extraction_method": "simple_correct",
      "extraction_confidence": "high",
      "created_at": "2025-01-27T15:00:00.000Z",
      "updated_at": "2025-01-27T15:00:00.000Z"
    }
  ],
  "count": 150
}
```

**Use Case**: Get winners for a date range for historical ROI analysis.

---

#### `GET /api/races/winners/track/:trackId`

Get winners by track ID.

**Authentication**: Required (`x-api-key`)

**Path Parameters**:
- `trackId`: Track ID (integer)

**Example Request**:
```
GET /api/races/winners/track/1
```

**Response**:
```json
{
  "success": true,
  "winners": [
    {
      "id": 45,
      "race_id": "AQU_20250127_03",
      "winning_horse_number": 5,
      "winning_payout_2_dollar": 12.50,
      "winning_payout_1_p3": 3.20,
      "extraction_method": "simple_correct",
      "extraction_confidence": "high",
      "created_at": "2025-01-27T15:00:00.000Z",
      "updated_at": "2025-01-27T15:00:00.000Z"
    }
  ],
  "count": 50
}
```

**Use Case**: Track-specific ROI analysis.

---

### Data Ingestion Endpoint (Write Operations)

#### `POST /api/races/daily`

Ingest daily race data (used by data ingestion system, not typically called by client website).

**Authentication**: Required (`x-api-key`)

**Request Body**:
```json
{
  "source": "xpressbet_20250127.csv",
  "races": [
    {
      "race_id": "AQUEDUCT 01-27-25 Race 03",
      "track": "AQUEDUCT",
      "date": "01-27-25",
      "race_number": "3",
      "post_time": "14:30",
      "entries": [
        {
          "horse_number": 1,
          "double": 2.5,
          "constant": 1.8,
          "p3": "FALSE",
          "correct_p3": 3.2,
          "ml": 5.0,
          "live_odds": 4.5,
          "sharp_percent": "15%",
          "action": 2.1,
          "double_delta": 0.3,
          "p3_delta": 0.2,
          "x_figure": 1.5,
          "will_pay_2": "$12.50",
          "will_pay": "$6.25",
          "will_pay_1_p3": "$3.20",
          "win_pool": "$50,000",
          "veto_rating": "A",
          "purse": "$75,000",
          "race_type": "Allowance",
          "age": "3+"
        }
      ]
    }
  ],
  "race_winners": {
    "AQUEDUCT 01-27-25 Race 03": {
      "race_id": "AQUEDUCT 01-27-25 Race 03",
      "winning_horse_number": 5,
      "winning_payout_2_dollar": 12.50,
      "winning_payout_1_p3": 3.20,
      "extraction_method": "simple_correct",
      "extraction_confidence": "high"
    }
  }
}
```

**Response**:
```json
{
  "success": true,
  "message": "Daily race data processed successfully",
  "statistics": {
    "races_processed": 12,
    "entries_processed": 150,
    "races_skipped": 0,
    "entries_skipped": 5,
    "errors": []
  },
  "processed_races": [
    "AQU_20250127_03",
    "AQU_20250127_04"
  ]
}
```

**Note**: This endpoint is typically used by automated data ingestion systems, not by the client website for ROI tracking.

---

## Data Types & Schemas

### TypeScript Interfaces

#### Race Entry Data (Input)

```typescript
interface RaceEntryData {
  horse_number: number | string;
  double?: number | string;
  constant?: number | string;
  p3?: string;                    // Can be 'FALSE' or numeric string
  correct_p3?: number | string;
  ml?: number | string;           // Morning line odds
  live_odds?: number | string;
  sharp_percent?: string;
  action?: number | string;
  double_delta?: number | string;
  p3_delta?: number | string;
  x_figure?: number | string;
  will_pay_2?: string;
  will_pay?: string;
  will_pay_1_p3?: string;
  win_pool?: string;
  veto_rating?: string;
  purse?: string;
  race_type?: string;
  age?: string;
  raw_data?: string;
}
```

#### Race Entry (Database Output)

```typescript
interface RaceEntry {
  id?: number;
  race_id: string;
  horse_number: number;
  double?: number | null;
  constant?: number | null;
  p3?: string | null;             // Can be 'FALSE' or numeric string
  correct_p3?: number | null;
  ml?: number | null;
  live_odds?: number | null;
  sharp_percent?: string | null;
  action?: number | null;
  double_delta?: number | null;
  p3_delta?: number | null;
  x_figure?: number | null;
  will_pay_2?: string | null;
  will_pay?: string | null;
  will_pay_1_p3?: string | null;
  win_pool?: string | null;
  veto_rating?: string | null;
  purse?: string | null;
  race_type?: string | null;
  age?: string | null;
  raw_data?: string | null;
  source_file?: string | null;
  created_at?: Date;
  updated_at?: Date;
}
```

#### Race Winner

```typescript
interface RaceWinner {
  id?: number;
  race_id: string;
  winning_horse_number: number;   // 1-16
  winning_payout_2_dollar?: number | null;
  winning_payout_1_p3?: number | null;
  extraction_method: 'simple_correct' | 'header' | 'summary' | 'cross_reference';
  extraction_confidence: 'high' | 'medium' | 'low';
  created_at?: Date;
  updated_at?: Date;
}
```

#### Daily Race Entry Record (Flattened)

```typescript
interface DailyRaceEntryRecord {
  race_id: string;                // Format: TRACKCODE_YYYYMMDD_RR
  race_date: string;               // YYYY-MM-DD
  race_number: number;
  track_code: string;              // e.g., 'AQU', 'BEL'
  track_name: string;              // e.g., 'AQUEDUCT', 'BELMONT'
  horse_number: number;
  double?: number | null;
  constant?: number | null;
  p3?: string | null;
  correct_p3?: number | null;
  ml?: number | null;
  live_odds?: number | null;
  sharp_percent?: string | null;
  action?: number | null;
  double_delta?: number | null;
  p3_delta?: number | null;
  x_figure?: number | null;
  will_pay_2?: string | null;
  will_pay?: string | null;
  will_pay_1_p3?: string | null;
  win_pool?: string | null;
  veto_rating?: string | null;
  purse?: string | null;
  race_type?: string | null;
  age?: string | null;
  raw_data?: string | null;
  source_file?: string | null;
}
```

#### Daily Race Winner Record (Flattened)

```typescript
interface DailyRaceWinnerRecord {
  race_id: string;
  race_date: string;               // YYYY-MM-DD
  race_number: number;
  track_code: string;
  track_name: string;
  winning_horse_number: number;
  winning_payout_2_dollar?: number | null;
  winning_payout_1_p3?: number | null;
  extraction_method?: string | null;
  extraction_confidence?: string | null;
}
```

### Date Formats

- **Input**: Accepts both `MM-DD-YY` and `YYYY-MM-DD` formats
- **Output**: Always `YYYY-MM-DD` (ISO format)
- **Database**: Stored as `DATE` type (YYYY-MM-DD)

### Race ID Format

Race IDs follow a strict format:
```
{TRACK_CODE}_{YYYYMMDD}_{RACE_NUMBER_PADDED}
```

**Examples**:
- `AQU_20250127_03` - Aqueduct, January 27, 2025, Race 3
- `BEL_20250127_12` - Belmont, January 27, 2025, Race 12
- `SAR_20250815_01` - Saratoga, August 15, 2025, Race 1

**Parsing Logic**:
```javascript
function parseRaceId(raceId) {
  const parts = raceId.split('_');
  return {
    trackCode: parts[0],
    date: `${parts[1].substring(0,4)}-${parts[1].substring(4,6)}-${parts[1].substring(6,8)}`,
    raceNumber: parseInt(parts[2], 10)
  };
}
```

---

## Integration Guide

### Step 1: Authentication Setup

Configure your API key:

```javascript
const API_KEY = 'your-secure-api-key-here';
const BASE_URL = 'https://api.example.com';

const headers = {
  'x-api-key': API_KEY,
  'Content-Type': 'application/json'
};
```

### Step 2: Fetch Tracks

Get available tracks for dropdown/selector:

```javascript
async function getTracks() {
  const response = await fetch(`${BASE_URL}/api/races/tracks`, {
    headers: headers
  });
  
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  
  const data = await response.json();
  return data.tracks;
}
```

### Step 3: Fetch Daily Race Entries

Get all race entries for a specific date:

```javascript
async function getDailyEntries(date, trackCode = null) {
  const url = new URL(`${BASE_URL}/api/races/entries/daily`);
  url.searchParams.append('date', date); // Format: YYYY-MM-DD
  if (trackCode) {
    url.searchParams.append('trackCode', trackCode);
  }
  
  const response = await fetch(url.toString(), {
    headers: headers
  });
  
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  
  const data = await response.json();
  return data.entries;
}
```

### Step 4: Fetch Daily Race Winners

Get all race winners for a specific date:

```javascript
async function getDailyWinners(date, trackCode = null) {
  const url = new URL(`${BASE_URL}/api/races/winners/daily`);
  url.searchParams.append('date', date); // Format: YYYY-MM-DD
  if (trackCode) {
    url.searchParams.append('trackCode', trackCode);
  }
  
  const response = await fetch(url.toString(), {
    headers: headers
  });
  
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  
  const data = await response.json();
  return data.winners;
}
```

### Step 5: Calculate ROI

Combine entries and winners to calculate ROI:

```javascript
async function calculateROI(date, trackCode = null) {
  // Fetch entries and winners in parallel
  const [entries, winners] = await Promise.all([
    getDailyEntries(date, trackCode),
    getDailyWinners(date, trackCode)
  ]);
  
  // Create winner lookup map by race_id
  const winnerMap = new Map();
  winners.forEach(winner => {
    winnerMap.set(winner.race_id, winner);
  });
  
  // Calculate ROI for each entry
  const roiData = entries.map(entry => {
    const winner = winnerMap.get(entry.race_id);
    const isWinner = winner && winner.winning_horse_number === entry.horse_number;
    
    let roi = null;
    let payout = null;
    
    if (isWinner && winner.winning_payout_2_dollar) {
      payout = winner.winning_payout_2_dollar;
      const betAmount = 2.0; // $2 bet
      roi = ((payout - betAmount) / betAmount) * 100;
    }
    
    return {
      race_id: entry.race_id,
      race_date: entry.race_date,
      race_number: entry.race_number,
      track_code: entry.track_code,
      track_name: entry.track_name,
      horse_number: entry.horse_number,
      ml: entry.ml,
      live_odds: entry.live_odds,
      is_winner: isWinner,
      payout: payout,
      roi: roi,
      // Include other entry fields as needed
      double: entry.double,
      constant: entry.constant,
      x_figure: entry.x_figure,
      // ... other fields
    };
  });
  
  return roiData;
}
```

### Step 6: Aggregate ROI Statistics

Calculate aggregate statistics:

```javascript
function calculateROIStatistics(roiData) {
  const winners = roiData.filter(d => d.is_winner);
  const totalBets = roiData.length;
  const totalWins = winners.length;
  const winRate = (totalWins / totalBets) * 100;
  
  const totalBetAmount = totalBets * 2.0; // $2 per bet
  const totalPayout = winners.reduce((sum, w) => sum + (w.payout || 0), 0);
  const netProfit = totalPayout - totalBetAmount;
  const overallROI = (netProfit / totalBetAmount) * 100;
  
  // Track-specific statistics
  const trackStats = {};
  roiData.forEach(entry => {
    if (!trackStats[entry.track_code]) {
      trackStats[entry.track_code] = {
        track_name: entry.track_name,
        total_bets: 0,
        total_wins: 0,
        total_payout: 0,
        total_bet_amount: 0
      };
    }
    
    const stats = trackStats[entry.track_code];
    stats.total_bets++;
    stats.total_bet_amount += 2.0;
    
    if (entry.is_winner) {
      stats.total_wins++;
      stats.total_payout += entry.payout || 0;
    }
  });
  
  // Calculate ROI per track
  Object.keys(trackStats).forEach(trackCode => {
    const stats = trackStats[trackCode];
    stats.win_rate = (stats.total_wins / stats.total_bets) * 100;
    stats.net_profit = stats.total_payout - stats.total_bet_amount;
    stats.roi = (stats.net_profit / stats.total_bet_amount) * 100;
  });
  
  return {
    overall: {
      total_bets: totalBets,
      total_wins: totalWins,
      win_rate: winRate,
      total_bet_amount: totalBetAmount,
      total_payout: totalPayout,
      net_profit: netProfit,
      roi: overallROI
    },
    by_track: trackStats
  };
}
```

### Complete Example: ROI Dashboard

```javascript
class ROITrackingDashboard {
  constructor(apiKey, baseUrl) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
    this.headers = {
      'x-api-key': apiKey,
      'Content-Type': 'application/json'
    };
  }
  
  async fetch(endpoint, params = {}) {
    const url = new URL(`${this.baseUrl}${endpoint}`);
    Object.keys(params).forEach(key => {
      url.searchParams.append(key, params[key]);
    });
    
    const response = await fetch(url.toString(), {
      headers: this.headers
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || `HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
  }
  
  async getTracks() {
    const data = await this.fetch('/api/races/tracks');
    return data.tracks;
  }
  
  async getDailyROI(date, trackCode = null) {
    const [entriesData, winnersData] = await Promise.all([
      this.fetch('/api/races/entries/daily', { date, ...(trackCode && { trackCode }) }),
      this.fetch('/api/races/winners/daily', { date, ...(trackCode && { trackCode }) })
    ]);
    
    const entries = entriesData.entries;
    const winners = winnersData.winners;
    
    // Create winner lookup
    const winnerMap = new Map();
    winners.forEach(w => winnerMap.set(w.race_id, w));
    
    // Calculate ROI
    const roiData = entries.map(entry => {
      const winner = winnerMap.get(entry.race_id);
      const isWinner = winner && winner.winning_horse_number === entry.horse_number;
      
      let roi = null;
      let payout = null;
      
      if (isWinner && winner.winning_payout_2_dollar) {
        payout = winner.winning_payout_2_dollar;
        roi = ((payout - 2.0) / 2.0) * 100;
      }
      
      return {
        ...entry,
        is_winner: isWinner,
        payout,
        roi
      };
    });
    
    return roiData;
  }
  
  async getROIStatistics(date, trackCode = null) {
    const roiData = await this.getDailyROI(date, trackCode);
    return calculateROIStatistics(roiData);
  }
}

// Usage
const dashboard = new ROITrackingDashboard('your-api-key', 'https://api.example.com');

// Get tracks
const tracks = await dashboard.getTracks();

// Get ROI for a specific date
const roiData = await dashboard.getDailyROI('2025-01-27');

// Get statistics
const stats = await dashboard.getROIStatistics('2025-01-27');
console.log('Overall ROI:', stats.overall.roi);
console.log('Win Rate:', stats.overall.win_rate);
```

---

## Error Handling

### HTTP Status Codes

- `200 OK`: Successful request
- `400 Bad Request`: Invalid request parameters or validation error
- `403 Forbidden`: Missing or invalid API key
- `404 Not Found`: Resource not found (e.g., race ID doesn't exist)
- `500 Internal Server Error`: Server error

### Error Response Format

```json
{
  "success": false,
  "message": "Error description",
  "error": "Detailed error message",
  "errors": ["Array of error messages"]
}
```

### Example Error Responses

**Missing API Key**:
```json
{
  "error": "Forbidden: No API key provided"
}
```

**Invalid API Key**:
```json
{
  "error": "Forbidden: Invalid API key"
}
```

**Invalid Date Format**:
```json
{
  "success": false,
  "message": "A valid 'date' query parameter (YYYY-MM-DD) is required"
}
```

**Race Not Found**:
```json
{
  "success": false,
  "message": "Race not found"
}
```

### Error Handling Best Practices

```javascript
async function safeFetch(url, headers) {
  try {
    const response = await fetch(url, { headers });
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({
        message: `HTTP error! status: ${response.status}`
      }));
      throw new Error(error.message || error.error || `HTTP ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    if (error instanceof TypeError) {
      // Network error
      throw new Error('Network error: Unable to connect to API');
    }
    throw error;
  }
}
```

---

## Best Practices

### 1. API Key Security

- **Never expose API keys in client-side code** (if building a public website)
- Use environment variables or secure configuration
- Rotate API keys periodically
- Use different keys for development and production

### 2. Caching Strategy

Cache track data and race data appropriately:

```javascript
// Cache tracks (rarely change)
let tracksCache = null;
let tracksCacheTime = null;
const TRACKS_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

async function getTracksCached() {
  const now = Date.now();
  if (tracksCache && tracksCacheTime && (now - tracksCacheTime) < TRACKS_CACHE_TTL) {
    return tracksCache;
  }
  
  tracksCache = await getTracks();
  tracksCacheTime = now;
  return tracksCache;
}
```

### 3. Rate Limiting

The backend may implement rate limiting. Implement exponential backoff:

```javascript
async function fetchWithRetry(url, headers, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fetch(url, { headers });
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
    }
  }
}
```

### 4. Date Handling

Always use ISO date format (YYYY-MM-DD) for API calls:

```javascript
function formatDate(date) {
  // Accept Date object, string, or timestamp
  const d = date instanceof Date ? date : new Date(date);
  return d.toISOString().split('T')[0]; // YYYY-MM-DD
}
```

### 5. Data Normalization

Handle null/undefined values from the API:

```javascript
function safeNumber(value) {
  return value !== null && value !== undefined ? Number(value) : null;
}

function safeString(value) {
  return value !== null && value !== undefined ? String(value) : '';
}
```

### 6. Batch Processing

For large date ranges, fetch data in batches:

```javascript
async function getROIForDateRange(startDate, endDate, batchSize = 7) {
  const dates = getDateRange(startDate, endDate);
  const batches = chunkArray(dates, batchSize);
  
  const results = [];
  for (const batch of batches) {
    const batchResults = await Promise.all(
      batch.map(date => getDailyROI(date))
    );
    results.push(...batchResults);
  }
  
  return results.flat();
}
```

### 7. Type Safety (TypeScript)

If using TypeScript, define types based on API responses:

```typescript
interface APIResponse<T> {
  success: boolean;
  message?: string;
  [key: string]: T | any;
}

interface DailyEntriesResponse extends APIResponse<DailyRaceEntryRecord[]> {
  date: string;
  trackCode: string | null;
  count: number;
  entries: DailyRaceEntryRecord[];
}

async function getDailyEntries(date: string): Promise<DailyEntriesResponse> {
  // Implementation
}
```

---

## Summary

### Key Endpoints for ROI Tracking

1. **`GET /api/races/entries/daily?date={date}`** - Get all race entries for a date
2. **`GET /api/races/winners/daily?date={date}`** - Get all race winners for a date
3. **`GET /api/races/tracks`** - Get available tracks

### Data Flow

```
1. Fetch tracks → Populate track selector
2. Select date → Fetch entries + winners for date
3. Match entries with winners → Calculate ROI
4. Aggregate statistics → Display dashboard
```

### Race ID Format

```
{TRACK_CODE}_{YYYYMMDD}_{RACE_NUMBER_PADDED}
Example: AQU_20250127_03
```

### ROI Calculation

```javascript
ROI = ((payout - bet_amount) / bet_amount) * 100
```

Where:
- `bet_amount` = $2.00 (standard bet)
- `payout` = `winning_payout_2_dollar` from race_winners table

---

## Support & Resources

- **API Base URL**: Configured per environment
- **Documentation**: This document
- **Health Check**: `GET /health` and `GET /health/db`
- **Version**: Checked via health endpoint response

For technical support or questions:
- **Developer**: Alexander Meyer (alexmeyer@awmdevelopment.com)
- **Repository**: [GitHub Repository](https://github.com/sanddeveloper1-dev/heatseakerbackend)

---

**Last Updated**: 2025-01-27
**API Version**: 1.1.0

