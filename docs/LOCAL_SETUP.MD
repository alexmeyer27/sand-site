# Local Development Setup for EquiSense ROI Platform

This document outlines the steps to set up the EquiSense ROI Platform for local development. The project is currently in the process of migrating from Base44 to a custom backend integration.

## Prerequisites

Before you begin, ensure you have the following installed:

*   **Node.js** (LTS version recommended)
*   **npm** or **yarn** (Node Package Manager, usually comes with Node.js)
*   **Git**

## Setup Steps

1.  **Clone the Repository:**

    If you have access to the repository, clone it to your local machine:

    ```bash
    git clone [YOUR_REPOSITORY_URL]
    cd equisense-roi-platform
    ```

2.  **Install Dependencies:**

    Navigate to the project directory and install the required npm packages:

    ```bash
    npm install
    # or
    yarn install
    ```

---

## Option A: Running with Base44 (Legacy Setup)

**Note:** This setup is for reference only. The project is migrating away from Base44.

### Base44 Configuration

This application was originally designed to work with a Base44 backend. To run it with Base44:

1.  **Base44 Project ID and API Key:** Obtain your project ID and API Key from your Base44 dashboard.
2.  **Environment Variables:** Create a `.env` file in the root of your project and add the following:

        ```
        VITE_BASE44_PROJECT_ID=your_base44_project_id
        VITE_BASE44_API_KEY=your_base44_api_key
        ```
        Replace `your_base44_project_id` and `your_base44_api_key` with your actual credentials.

3.  **Run the Development Server:**

    ```bash
    npm run dev
    ```

    The application should now be running locally, typically at `http://localhost:5173`.

### Functionality Limitations with Base44

The Base44 setup has the following limitations:

*   **Vendor Lock-in:** Dependency on Base44's platform and services
*   **Limited Customization:** Restricted by Base44's API and data models
*   **Cost:** Ongoing subscription to Base44 services
*   **Migration Complexity:** Future migrations require significant refactoring

---

## Option B: Migrating to HeatSeaker Backend (Recommended)

This section outlines the steps to migrate the application from Base44 to the HeatSeaker Backend API. The HeatSeaker Backend is a Node.js/Express/PostgreSQL REST API service that provides race data, entries, and winner information for ROI tracking.

**📚 For complete API documentation, see [BACKEND_API_REFERENCE.md](./BACKEND_API_REFERENCE.md)**

### Migration Overview

The migration process involves:

1.  Removing Base44 dependencies
2.  Replacing Base44 SDK calls with HeatSeaker API integrations
3.  Setting up API key authentication
4.  Configuring race data operations through the HeatSeaker API
5.  Updating environment variables for the HeatSeaker backend

### Step 1: Remove Base44 Dependencies

Remove Base44 packages from your project:

```bash
npm uninstall @base44/sdk @base44/vite-plugin
# or
yarn remove @base44/sdk @base44/vite-plugin
```

### Step 2: Update Vite Configuration

If you have a `vite.config.js` or `vite.config.ts` file, remove the Base44 plugin:

**Before:**
```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import base44 from '@base44/vite-plugin'

export default defineConfig({
  plugins: [
    react(),
    base44() // Remove this
  ],
})
```

**After:**
```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [
    react()
  ],
})
```

### Step 3: Replace Base44 SDK Calls

Search your codebase for Base44 SDK imports and usage:

```bash
# Find all Base44 SDK usage
grep -r "@base44/sdk" src/
grep -r "from '@base44" src/
```

Common Base44 SDK patterns to replace:

1.  **Authentication:**
    - Replace Base44 auth methods with API key authentication
    - HeatSeaker Backend uses API key authentication via `x-api-key` header
    - No user login/logout required - API key is used for all requests

2.  **Race Data Operations:**
    - Replace Base44 entity operations with HeatSeaker race data endpoints
    - Primary endpoints: `/api/races/tracks`, `/api/races/entries/daily`, `/api/races/winners/daily`
    - Update data fetching to use HeatSeaker API endpoints for ROI tracking
    - Implement proper error handling for API responses

3.  **ROI Calculations:**
    - Integrate with HeatSeaker endpoints to fetch race entries and winners
    - Calculate ROI using payout data from the `race_winners` table
    - Match entries with winners by `race_id` and `horse_number`

### Step 4: Configure Environment Variables

Create or update your `.env` file with HeatSeaker backend configuration:

```env
# HeatSeaker Backend API Configuration
VITE_API_BASE_URL=http://localhost:8080
# or for production
# VITE_API_BASE_URL=https://api.yourdomain.com

# API Key Authentication (required for all protected endpoints)
VITE_API_KEY=your_heatseaker_api_key_here
```

**Note:** The HeatSeaker Backend uses API key authentication via the `x-api-key` header. All protected endpoints require this header. Public endpoints (`/health`, `/health/db`) do not require authentication.

### Step 5: Create API Service Layer

Create a service layer to handle all API communications. Example structure:

```
src/
  services/
    api/
      client.ts          # Axios/Fetch client with interceptors
      auth.ts            # Authentication service
      entities.ts        # Entity CRUD operations
      uploads.ts         # File upload service
    types/
      api.ts             # API response types
      entities.ts        # Entity types
```

**Example API Client (`src/services/api/client.ts`):**

```typescript
import axios from 'axios';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for API key authentication
apiClient.interceptors.request.use((config) => {
  const apiKey = import.meta.env.VITE_API_KEY;
  if (apiKey) {
    config.headers['x-api-key'] = apiKey;
  }
  return config;
});

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 403) {
      // Invalid or missing API key
      console.error('API authentication failed: Invalid or missing API key');
      // Handle appropriately - may want to show error message to user
    }
    return Promise.reject(error);
  }
);

export default apiClient;
```

**Note:** The HeatSeaker Backend uses API key authentication, not JWT tokens. The API key should be stored in environment variables and included in every request header.

### Step 6: Health Check Service

The HeatSeaker Backend provides health check endpoints (no authentication required):

**Example Health Service (`src/services/api/health.ts`):**

```typescript
import apiClient from './client';

export const healthService = {
  async checkHealth() {
    const response = await apiClient.get('/health');
    return response.data;
  },

  async checkDatabaseHealth() {
    const response = await apiClient.get('/health/db');
    return response.data;
  },
};
```

**Note:** The HeatSeaker Backend uses API key authentication, not user-based authentication. The API key is configured via environment variables and automatically included in requests via the API client interceptor.

### Step 7: Replace with Race Data Services

Replace Base44 entity operations with HeatSeaker race data endpoints:

**Example Race Data Service (`src/services/api/races.ts`):**

```typescript
import apiClient from './client';

export interface Track {
  id: number;
  code: string;
  name: string;
  location?: string;
  created_at?: string;
  updated_at?: string;
}

export interface RaceEntry {
  race_id: string;
  race_date: string;
  race_number: number;
  track_code: string;
  track_name: string;
  horse_number: number;
  ml?: number | null;
  live_odds?: number | null;
  double?: number | null;
  constant?: number | null;
  // ... other entry fields
}

export interface RaceWinner {
  race_id: string;
  race_date: string;
  race_number: number;
  track_code: string;
  track_name: string;
  winning_horse_number: number;
  winning_payout_2_dollar?: number | null;
  winning_payout_1_p3?: number | null;
}

export const raceService = {
  /**
   * Get all available tracks
   */
  async getTracks(): Promise<Track[]> {
    const response = await apiClient.get('/api/races/tracks');
    return response.data.tracks;
  },

  /**
   * Get races by date range
   */
  async getRacesByDateRange(startDate: string, endDate: string) {
    const response = await apiClient.get('/api/races', {
      params: { startDate, endDate },
    });
    return response.data.races;
  },

  /**
   * Get a specific race with all entries
   */
  async getRaceById(raceId: string) {
    const response = await apiClient.get(`/api/races/${raceId}`);
    return response.data;
  },

  /**
   * Get all race entries for a specific date (optionally filtered by track)
   * PRIMARY ENDPOINT FOR ROI TRACKING
   */
  async getDailyEntries(date: string, trackCode?: string): Promise<RaceEntry[]> {
    const params: { date: string; trackCode?: string } = { date };
    if (trackCode) {
      params.trackCode = trackCode;
    }
    const response = await apiClient.get('/api/races/entries/daily', { params });
    return response.data.entries;
  },

  /**
   * Get all race winners for a specific date (optionally filtered by track)
   * PRIMARY ENDPOINT FOR ROI TRACKING
   */
  async getDailyWinners(date: string, trackCode?: string): Promise<RaceWinner[]> {
    const params: { date: string; trackCode?: string } = { date };
    if (trackCode) {
      params.trackCode = trackCode;
    }
    const response = await apiClient.get('/api/races/winners/daily', { params });
    return response.data.winners;
  },

  /**
   * Get winner information for a specific race
   */
  async getRaceWinner(raceId: string) {
    const response = await apiClient.get(`/api/races/${raceId}/winner`);
    return response.data.winner;
  },

  /**
   * Calculate ROI for a given date by matching entries with winners
   */
  async calculateDailyROI(date: string, trackCode?: string) {
    const [entries, winners] = await Promise.all([
      this.getDailyEntries(date, trackCode),
      this.getDailyWinners(date, trackCode),
    ]);

    // Create winner lookup map
    const winnerMap = new Map<string, RaceWinner>();
    winners.forEach((winner) => {
      winnerMap.set(winner.race_id, winner);
    });

    // Calculate ROI for each entry
    return entries.map((entry) => {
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
        ...entry,
        is_winner: isWinner,
        payout,
        roi,
      };
    });
  },
};
```

For complete API endpoint documentation and data types, see [BACKEND_API_REFERENCE.md](./BACKEND_API_REFERENCE.md).

### Step 8: Update React Components

Update your React components to use the new API services instead of Base44 SDK:

**Before (Base44):**
```typescript
import { useBase44 } from '@base44/sdk';

function MyComponent() {
  const { entities } = useBase44();
  const data = await entities.get('MyEntity');
  // ...
}
```

**After (HeatSeaker API):**
```typescript
import { raceService } from '@/services/api/races';
import { useQuery } from '@tanstack/react-query';

function ROIDashboard({ date }: { date: string }) {
  // Fetch daily ROI data
  const { data: roiData, isLoading } = useQuery({
    queryKey: ['roi', date],
    queryFn: () => raceService.calculateDailyROI(date),
  });

  // Fetch tracks for filter dropdown
  const { data: tracks } = useQuery({
    queryKey: ['tracks'],
    queryFn: () => raceService.getTracks(),
  });

  if (isLoading) return <div>Loading...</div>;

  // Display ROI data
  return (
    <div>
      {roiData?.map((entry) => (
        <div key={`${entry.race_id}-${entry.horse_number}`}>
          Race: {entry.race_id}, Horse: {entry.horse_number}
          {entry.is_winner && (
            <span>ROI: {entry.roi?.toFixed(2)}%</span>
          )}
        </div>
      ))}
    </div>
  );
}
```

### Step 9: Update Package Dependencies

If you're using React Query (already in dependencies), you can leverage it for data fetching. Consider adding:

```bash
npm install axios  # For HTTP client
# or
yarn add axios
```

### Step 10: Testing the Migration

1.  **Start your backend server** (ensure it's running and accessible)
2.  **Update environment variables** in `.env` to point to your backend
3.  **Run the development server:**

    ```bash
    npm run dev
    ```

4.  **Test key functionality:**
    - Health check endpoints (`/health`, `/health/db`)
    - Fetch tracks (`/api/races/tracks`)
    - Fetch daily entries (`/api/races/entries/daily`)
    - Fetch daily winners (`/api/races/winners/daily`)
    - Calculate ROI by matching entries with winners
    - Race detail views (`/api/races/:id`)

### Migration Checklist

- [ ] Removed Base44 dependencies from `package.json`
- [ ] Removed Base44 Vite plugin from `vite.config.*`
- [ ] Replaced all Base44 SDK imports
- [ ] Created API service layer
- [ ] Updated authentication flow
- [ ] Replaced entity operations with API calls
- [ ] Updated environment variables
- [ ] Tested authentication
- [ ] Tested CRUD operations
- [ ] Tested file uploads (if applicable)
- [ ] Updated error handling
- [ ] Removed Base44-specific types/interfaces

### HeatSeaker Backend Requirements

The HeatSeaker Backend provides the following key endpoints:

1.  **Health Check Endpoints (Public):**
    - `GET /health` - Application health check
    - `GET /health/db` - Database health check

2.  **Race Data Endpoints (API Key Required):**
    - `GET /api/races/tracks` - Get all available tracks
    - `GET /api/races?startDate={date}&endDate={date}` - Get races by date range
    - `GET /api/races/:id` - Get specific race with entries
    - `GET /api/races/entries/daily?date={date}&trackCode={code}` - Get daily race entries (primary ROI endpoint)
    - `GET /api/races/winners/daily?date={date}&trackCode={code}` - Get daily race winners (primary ROI endpoint)
    - `GET /api/races/:id/winner` - Get winner for specific race
    - `GET /api/races/winners?startDate={date}&endDate={date}` - Get winners by date range
    - `GET /api/races/winners/track/:trackId` - Get winners by track

3.  **Authentication:**
    - API key authentication via `x-api-key` header
    - All protected endpoints require valid API key
    - Returns `403 Forbidden` for missing or invalid API keys

4.  **CORS Configuration:**
    - Ensure the HeatSeaker backend allows requests from `http://localhost:5173` (or your frontend URL)
    - Configure CORS on the backend server to allow your frontend origin

For complete API documentation, request/response formats, and data schemas, see [BACKEND_API_REFERENCE.md](./BACKEND_API_REFERENCE.md).

### Troubleshooting

**Common Issues:**

1.  **CORS Errors:**
    - Ensure your backend has CORS enabled for your frontend origin
    - Check browser console for specific CORS error messages

2.  **Authentication Failures (403 Forbidden):**
    - Verify `VITE_API_KEY` is set correctly in `.env` file
    - Check that the API key is valid and matches the backend configuration
    - Verify the `x-api-key` header is being sent (check browser network tab)
    - Ensure the API key has not expired or been rotated

3.  **API Connection Errors:**
    - Verify `VITE_API_BASE_URL` is set correctly
    - Ensure backend server is running
    - Check network tab in browser dev tools

4.  **Type Errors:**
    - Update TypeScript types to match HeatSeaker backend API responses
    - Reference the TypeScript interfaces in [BACKEND_API_REFERENCE.md](./BACKEND_API_REFERENCE.md) for data types
    - Remove Base44-specific type definitions

5.  **Race ID Format:**
    - Race IDs follow format: `{TRACK_CODE}_{YYYYMMDD}_{RACE_NUMBER_PADDED}`
    - Example: `AQU_20250127_03` (Aqueduct, Jan 27, 2025, Race 3)
    - Ensure you're using the correct format when calling race-specific endpoints

6.  **Date Format:**
    - Use ISO date format (YYYY-MM-DD) for all date parameters
    - Example: `2025-01-27` not `01-27-2025` or `2025/01/27`

### Next Steps

After completing the migration:

1.  Remove all Base44 references from codebase
2.  Review [BACKEND_API_REFERENCE.md](./BACKEND_API_REFERENCE.md) for complete API documentation
3.  Implement ROI calculation logic using daily entries and winners endpoints
4.  Set up proper error handling for API responses (403, 404, 500, etc.)
5.  Implement caching strategy for track data (rarely changes)
6.  Add loading states and error boundaries for API calls
7.  Consider implementing rate limiting and retry logic on the frontend
8.  Set up environment-specific configuration (development vs production API URLs)

### Additional Resources

- **Complete API Documentation:** See [BACKEND_API_REFERENCE.md](./BACKEND_API_REFERENCE.md)
- **ROI Calculation Examples:** The backend reference includes detailed ROI calculation examples
- **Data Types & Schemas:** Reference TypeScript interfaces in the backend API documentation
- **Error Handling:** See error response formats and best practices in the backend API reference