from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, BigInteger, Date, Text, Boolean, Numeric
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship
from datetime import datetime

Base = declarative_base()

class Company(Base):
    __tablename__ = "companies"
    
    id = Column(Integer, primary_key=True, index=True)
    symbol = Column(String(10), unique=True, index=True, nullable=False)
    name = Column(String(200), nullable=False)
    sector = Column(String(100))
    industry = Column(String(100))
    market_cap = Column(BigInteger)  # in millions
    
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    stock_prices = relationship("StockPrice", back_populates="company", cascade="all, delete-orphan")
    quarterly_reports = relationship("QuarterlyReport", back_populates="company", cascade="all, delete-orphan")
    financial_ratios = relationship("FinancialRatio", back_populates="company", cascade="all, delete-orphan")

class StockPrice(Base):
    __tablename__ = "stock_prices"
    
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False, index=True)
    date = Column(Date, nullable=False, index=True)
    
    open_price = Column(Numeric(10, 4))
    close_price = Column(Numeric(10, 4))
    high_price = Column(Numeric(10, 4))
    low_price = Column(Numeric(10, 4))
    volume = Column(BigInteger)
    adjusted_close = Column(Numeric(10, 4))
    
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    company = relationship("Company", back_populates="stock_prices")

class QuarterlyReport(Base):
    __tablename__ = "quarterly_reports"
    
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False, index=True)
    quarter = Column(String(6), nullable=False, index=True)  # Format: '2024Q1'
    year = Column(Integer, nullable=False, index=True)
    
    # Income Statement
    revenue = Column(Numeric(15, 2))
    gross_profit = Column(Numeric(15, 2))
    operating_income = Column(Numeric(15, 2))
    net_income = Column(Numeric(15, 2))
    eps = Column(Numeric(8, 4))  # Earnings per share
    
    # Balance Sheet
    total_assets = Column(Numeric(15, 2))
    total_debt = Column(Numeric(15, 2))
    shareholders_equity = Column(Numeric(15, 2))
    cash_and_equivalents = Column(Numeric(15, 2))
    
    # Cash Flow
    operating_cash_flow = Column(Numeric(15, 2))
    free_cash_flow = Column(Numeric(15, 2))
    
    # Filing information
    report_url = Column(String(500))
    filed_date = Column(Date)
    filing_type = Column(String(10))  # '10-Q', '10-K', etc.
    
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    company = relationship("Company", back_populates="quarterly_reports")

class FinancialRatio(Base):
    __tablename__ = "financial_ratios"
    
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False, index=True)
    quarter = Column(String(6), nullable=False, index=True)
    year = Column(Integer, nullable=False, index=True)
    
    # Valuation ratios
    pe_ratio = Column(Numeric(8, 4))  # Price to Earnings
    pb_ratio = Column(Numeric(8, 4))  # Price to Book
    ps_ratio = Column(Numeric(8, 4))  # Price to Sales
    peg_ratio = Column(Numeric(8, 4))  # PEG ratio
    
    # Profitability ratios
    gross_margin = Column(Numeric(8, 4))
    operating_margin = Column(Numeric(8, 4))
    profit_margin = Column(Numeric(8, 4))
    roe = Column(Numeric(8, 4))  # Return on Equity
    roa = Column(Numeric(8, 4))  # Return on Assets
    roic = Column(Numeric(8, 4))  # Return on Invested Capital
    
    # Liquidity ratios
    current_ratio = Column(Numeric(8, 4))
    quick_ratio = Column(Numeric(8, 4))
    debt_to_equity = Column(Numeric(8, 4))
    debt_to_assets = Column(Numeric(8, 4))
    
    # Growth metrics
    revenue_growth_yoy = Column(Numeric(8, 4))  # Year over year
    earnings_growth_yoy = Column(Numeric(8, 4))
    
    calculated_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    company = relationship("Company", back_populates="financial_ratios")

class ScrapingLog(Base):
    __tablename__ = "scraping_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True, index=True)
    data_type = Column(String(50), nullable=False, index=True)  # 'price', 'quarterly', 'fundamentals'
    status = Column(String(20), nullable=False, index=True)  # 'success', 'failed', 'in_progress'
    
    started_at = Column(DateTime, nullable=False)
    completed_at = Column(DateTime)
    error_message = Column(Text)
    
    records_processed = Column(Integer, default=0)
    records_failed = Column(Integer, default=0)
    
    # Additional metadata
    source = Column(String(50))  # 'yahoo_finance', 'sec_edgar', etc.
    thread_id = Column(String(50))
    
    created_at = Column(DateTime, default=datetime.utcnow)