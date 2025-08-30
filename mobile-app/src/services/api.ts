import { Company, CompaniesResponse, StockPrice, QuarterlyReport, FinancialRatio, APIResponse } from '../types';

const API_BASE_URL = 'http://127.0.0.1:8001';

class APIError extends Error {
  status: number;
  
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = 'APIError';
  }
}

const handleResponse = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new APIError(
      errorData.detail || `HTTP ${response.status}: ${response.statusText}`,
      response.status
    );
  }
  
  return response.json();
};

const apiCall = async <T>(endpoint: string, options?: RequestInit): Promise<T> => {
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
      ...options,
    });
    
    return await handleResponse<T>(response);
  } catch (error) {
    if (error instanceof APIError) {
      throw error;
    }
    // Network or other errors
    throw new APIError('Network error: Unable to connect to server', 0);
  }
};

export const api = {
  // Health check
  health: () => apiCall<any>('/health'),
  
  // Companies
  getCompanies: (limit = 162): Promise<CompaniesResponse> => 
    apiCall<CompaniesResponse>(`/api/companies?limit=${limit}`),
    
  getCompany: (symbol: string): Promise<Company> => 
    apiCall<Company>(`/api/companies/${symbol.toUpperCase()}`),
  
  // Stock prices (these endpoints would need to be added to the backend)
  getStockPrices: (symbol: string, days = 30): Promise<StockPrice[]> => 
    apiCall<StockPrice[]>(`/api/companies/${symbol.toUpperCase()}/prices?days=${days}`),
    
  getCurrentPrice: (symbol: string): Promise<{ price: number; change: number; changePercent: number }> => 
    apiCall<{ price: number; change: number; changePercent: number }>(`/api/companies/${symbol.toUpperCase()}/current-price`),
  
  // Quarterly reports (these endpoints would need to be added to the backend)
  getQuarterlyReports: (symbol: string): Promise<QuarterlyReport[]> => 
    apiCall<QuarterlyReport[]>(`/api/companies/${symbol.toUpperCase()}/quarterly-reports`),
    
  // Financial ratios (these endpoints would need to be added to the backend)
  getFinancialRatios: (symbol: string): Promise<FinancialRatio[]> => 
    apiCall<FinancialRatio[]>(`/api/companies/${symbol.toUpperCase()}/financial-ratios`),
  
  // Market summary (this endpoint would need to be added to the backend)
  getMarketSummary: (): Promise<{
    totalCompanies: number;
    topGainers: Array<{ symbol: string; name: string; price: number; change: number; changePercent: number; }>;
    topLosers: Array<{ symbol: string; name: string; price: number; change: number; changePercent: number; }>;
    sectorPerformance: Array<{ sector: string; change: number; changePercent: number; }>;
  }> => apiCall('/api/market/summary'),
};

// Mock data for development (until backend endpoints are fully implemented)
export const mockApi = {
  getCurrentPrice: (symbol: string): Promise<{ price: number; change: number; changePercent: number }> => 
    new Promise((resolve) => {
      setTimeout(() => {
        const basePrice = Math.random() * 1000 + 50;
        const change = (Math.random() - 0.5) * 20;
        const changePercent = (change / basePrice) * 100;
        resolve({ 
          price: Math.round(basePrice * 100) / 100,
          change: Math.round(change * 100) / 100,
          changePercent: Math.round(changePercent * 100) / 100
        });
      }, 500);
    }),

  getStockPrices: (symbol: string, days = 30): Promise<StockPrice[]> => 
    new Promise((resolve) => {
      setTimeout(() => {
        const prices: StockPrice[] = [];
        let currentPrice = Math.random() * 1000 + 50;
        
        for (let i = days - 1; i >= 0; i--) {
          const date = new Date();
          date.setDate(date.getDate() - i);
          
          const volatility = 0.02;
          const change = (Math.random() - 0.5) * currentPrice * volatility;
          currentPrice += change;
          
          const open = currentPrice + (Math.random() - 0.5) * currentPrice * 0.01;
          const close = currentPrice;
          const high = Math.max(open, close) + Math.random() * currentPrice * 0.01;
          const low = Math.min(open, close) - Math.random() * currentPrice * 0.01;
          
          prices.push({
            id: i,
            company_id: 1,
            date: date.toISOString().split('T')[0],
            open_price: Math.round(open * 100) / 100,
            close_price: Math.round(close * 100) / 100,
            high_price: Math.round(high * 100) / 100,
            low_price: Math.round(low * 100) / 100,
            volume: Math.floor(Math.random() * 10000000) + 1000000,
            adjusted_close: Math.round(close * 100) / 100,
            created_at: new Date().toISOString(),
          });
        }
        
        resolve(prices);
      }, 800);
    }),

  getMarketSummary: () => 
    new Promise<{
      totalCompanies: number;
      topGainers: Array<{ symbol: string; name: string; price: number; change: number; changePercent: number; }>;
      topLosers: Array<{ symbol: string; name: string; price: number; change: number; changePercent: number; }>;
      sectorPerformance: Array<{ sector: string; change: number; changePercent: number; }>;
    }>((resolve) => {
      setTimeout(() => {
        resolve({
          totalCompanies: 162,
          topGainers: [
            { symbol: 'AAPL', name: 'Apple Inc.', price: 175.43, change: 5.23, changePercent: 3.08 },
            { symbol: 'MSFT', name: 'Microsoft Corp.', price: 342.65, change: 8.90, changePercent: 2.67 },
            { symbol: 'NVDA', name: 'NVIDIA Corp.', price: 890.12, change: 18.45, changePercent: 2.12 },
          ],
          topLosers: [
            { symbol: 'META', name: 'Meta Platforms', price: 312.45, change: -8.23, changePercent: -2.56 },
            { symbol: 'TSLA', name: 'Tesla Inc.', price: 245.67, change: -6.12, changePercent: -2.43 },
            { symbol: 'GOOGL', name: 'Alphabet Inc.', price: 134.78, change: -2.89, changePercent: -2.10 },
          ],
          sectorPerformance: [
            { sector: 'Technology', change: 1.23, changePercent: 0.85 },
            { sector: 'Healthcare', change: -0.45, changePercent: -0.32 },
            { sector: 'Financials', change: 0.67, changePercent: 0.43 },
            { sector: 'Energy', change: 2.34, changePercent: 1.56 },
            { sector: 'Consumer Discretionary', change: -1.12, changePercent: -0.78 },
          ],
        });
      }, 600);
    }),
};