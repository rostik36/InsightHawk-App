import { useState, useEffect, useCallback, useRef } from 'react';
import { mockApi } from '../services/api';

interface RealTimeDataOptions {
  symbol: string;
  interval?: number; // milliseconds
  enabled?: boolean;
}

interface RealTimeData {
  price: number;
  change: number;
  changePercent: number;
  lastUpdate: Date;
}

export const useRealTimeData = (options: RealTimeDataOptions) => {
  const { symbol, interval = 30000, enabled = true } = options; // Default 30 seconds
  const [data, setData] = useState<RealTimeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<NodeJS.Timeout>();

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const priceData = await mockApi.getCurrentPrice(symbol);
      setData({
        ...priceData,
        lastUpdate: new Date(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch real-time data');
    } finally {
      setLoading(false);
    }
  }, [symbol]);

  const startPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    
    intervalRef.current = setInterval(fetchData, interval);
  }, [fetchData, interval]);

  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = undefined;
    }
  }, []);

  useEffect(() => {
    if (enabled && symbol) {
      fetchData(); // Initial fetch
      startPolling();
    } else {
      stopPolling();
    }

    return () => {
      stopPolling();
    };
  }, [enabled, symbol, fetchData, startPolling, stopPolling]);

  return {
    data,
    loading,
    error,
    refetch: fetchData,
    startPolling,
    stopPolling,
  };
};