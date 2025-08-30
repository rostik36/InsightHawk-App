export interface Company {
  id: number;
  symbol: string;
  name: string;
  sector: string;
  industry: string;
  market_cap?: number;
  created_at: string;
  updated_at: string;
}

export interface StockPrice {
  id: number;
  company_id: number;
  date: string;
  open_price: number;
  close_price: number;
  high_price: number;
  low_price: number;
  volume: number;
  adjusted_close: number;
  created_at: string;
}

export interface QuarterlyReport {
  id: number;
  company_id: number;
  quarter: string;
  year: number;
  revenue?: number;
  gross_profit?: number;
  operating_income?: number;
  net_income?: number;
  eps?: number;
  total_assets?: number;
  total_debt?: number;
  shareholders_equity?: number;
  cash_and_equivalents?: number;
  operating_cash_flow?: number;
  free_cash_flow?: number;
  report_url?: string;
  filed_date?: string;
  filing_type?: string;
  created_at: string;
}

export interface FinancialRatio {
  id: number;
  company_id: number;
  quarter: string;
  year: number;
  pe_ratio?: number;
  pb_ratio?: number;
  ps_ratio?: number;
  peg_ratio?: number;
  gross_margin?: number;
  operating_margin?: number;
  profit_margin?: number;
  roe?: number;
  roa?: number;
  roic?: number;
  current_ratio?: number;
  quick_ratio?: number;
  debt_to_equity?: number;
  debt_to_assets?: number;
  revenue_growth_yoy?: number;
  earnings_growth_yoy?: number;
  calculated_at: string;
}

export interface Portfolio {
  id: string;
  symbol: string;
  shares: number;
  averagePrice: number;
  currentPrice: number;
  totalValue: number;
  gainLoss: number;
  gainLossPercent: number;
  dateAdded: string;
}

export interface Alert {
  id: string;
  symbol: string;
  type: 'price_above' | 'price_below' | 'volume' | 'news';
  condition: number;
  isActive: boolean;
  createdAt: string;
  triggeredAt?: string;
  message: string;
}

export interface MarketSummary {
  totalCompanies: number;
  topGainers: Array<{
    symbol: string;
    name: string;
    price: number;
    change: number;
    changePercent: number;
  }>;
  topLosers: Array<{
    symbol: string;
    name: string;
    price: number;
    change: number;
    changePercent: number;
  }>;
  sectorPerformance: Array<{
    sector: string;
    change: number;
    changePercent: number;
  }>;
}

export interface ChartData {
  date: string;
  value: number;
}

export interface APIResponse<T> {
  data?: T;
  error?: string;
  message?: string;
}

export interface CompaniesResponse {
  companies: Company[];
  count: number;
}

export type RootStackParamList = {
  Main: undefined;
  StockDetail: { symbol: string; name: string };
  AddToPortfolio: { symbol: string; name: string; currentPrice: number };
  CreateAlert: { symbol: string; name: string; currentPrice: number };
};

export type TabParamList = {
  Dashboard: undefined;
  Stocks: undefined;
  Portfolio: undefined;
  Alerts: undefined;
  Settings: undefined;
};