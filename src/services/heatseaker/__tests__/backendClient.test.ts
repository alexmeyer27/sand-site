import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BackendClient } from '../backendClient';
import { ApiError } from '@/src/lib/errors';
import * as httpModule from '@/src/lib/http';
import * as envModule from '@/src/lib/env';

// Mock modules
vi.mock('@/src/lib/http');
vi.mock('@/src/lib/env');

describe('BackendClient', () => {
  const mockHttpRequest = vi.mocked(httpModule.httpRequest);
  const mockGetApiBaseUrl = vi.mocked(envModule.getApiBaseUrl);
  const mockGetApiKey = vi.mocked(envModule.getApiKey);

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetApiBaseUrl.mockReturnValue('http://localhost:8080');
    mockGetApiKey.mockReturnValue('test-api-key');
  });

  describe('getHealth', () => {
    it('should call httpRequest with correct URL', async () => {
      const client = new BackendClient();
      const mockResponse = {
        status: 'UP',
        message: 'Application is running smoothly!',
        timestamp: '2025-01-27T10:00:00.000Z',
      };

      mockHttpRequest.mockResolvedValue(mockResponse);

      const result = await client.getHealth();

      expect(mockHttpRequest).toHaveBeenCalledWith(
        'http://localhost:8080/health',
        {}
      );
      expect(result).toEqual(mockResponse);
    });
  });

  describe('getTracks', () => {
    it('should inject x-api-key header', async () => {
      const client = new BackendClient();
      const mockResponse = {
        success: true,
        tracks: [
          {
            id: 1,
            code: 'AQU',
            name: 'AQUEDUCT',
            location: null,
          },
        ],
      };

      mockHttpRequest.mockResolvedValue(mockResponse);

      await client.getTracks();

      expect(mockHttpRequest).toHaveBeenCalledWith(
        'http://localhost:8080/api/races/tracks',
        {
          headers: {
            'x-api-key': 'test-api-key',
          },
        }
      );
    });
  });

  describe('getDailyEntries', () => {
    it('should append query parameters', async () => {
      const client = new BackendClient();
      const mockResponse = {
        success: true,
        date: '2025-01-27',
        trackCode: null,
        count: 1,
        entries: [],
      };

      mockHttpRequest.mockResolvedValue(mockResponse);

      await client.getDailyEntries({ date: '2025-01-27', trackCode: 'AQU' });

      const callUrl = mockHttpRequest.mock.calls[0][0] as string;
      expect(callUrl).toContain('date=2025-01-27');
      expect(callUrl).toContain('trackCode=AQU');
      expect(mockHttpRequest.mock.calls[0][1]).toMatchObject({
        headers: {
          'x-api-key': 'test-api-key',
        },
      });
    });
  });

  describe('error handling', () => {
    it('should propagate ApiError', async () => {
      const client = new BackendClient();
      const apiError = new ApiError(403, 'Forbidden: Invalid API key');

      mockHttpRequest.mockRejectedValue(apiError);

      await expect(client.getTracks()).rejects.toThrow(apiError);
    });

    it('should handle network errors', async () => {
      const client = new BackendClient();
      const networkError = new Error('Network error');

      mockHttpRequest.mockRejectedValue(networkError);

      await expect(client.getTracks()).rejects.toThrow(networkError);
    });
  });
});

