import yfinance as yf
import pandas as pd
import structlog
from datetime import datetime, date, timedelta
from typing import List, Dict, Optional, Tuple
from dataclasses import dataclass
import time
import sys
import os

# Add parent directory to path for imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database.database import db_manager
from database.models import Company, StockPrice, ScrapingLog

logger = structlog.get_logger(__name__)

@dataclass
class StockData:
    """Data class for stock price data"""
    symbol: str
    date: date
    open_price: float
    high_price: float
    low_price: float
    close_price: float
    adjusted_close: float
    volume: int

class YahooFinanceScraper:
    """Simple Yahoo Finance scraper for stock prices"""
    
    def __init__(self, rate_limit_delay: float = 0.1):
        """
        Initialize scraper
        
        Args:
            rate_limit_delay: Delay between requests in seconds
        """
        self.rate_limit_delay = rate_limit_delay
        self.session_stats = {
            "requests_made": 0,
            "successful_fetches": 0,
            "failed_fetches": 0,
            "start_time": datetime.now()
        }
    
    def _log_scraping_attempt(self, symbol: str, status: str, error_msg: str = None) -> int:
        """Log scraping attempt to database"""
        try:
            with db_manager.session_scope() as session:
                # Find company
                company = session.query(Company).filter(Company.symbol == symbol).first()
                
                log_entry = ScrapingLog(
                    company_id=company.id if company else None,
                    data_type="price",
                    status=status,
                    started_at=datetime.now(),
                    completed_at=datetime.now() if status != "in_progress" else None,
                    error_message=error_msg,
                    source="yahoo_finance",
                    thread_id=str(os.getpid())
                )
                
                session.add(log_entry)
                session.flush()
                
                logger.info("Scraping attempt logged", 
                           symbol=symbol, 
                           status=status, 
                           log_id=log_entry.id)
                
                return log_entry.id
                
        except Exception as e:
            logger.error("Failed to log scraping attempt", symbol=symbol, error=str(e))
            return None
    
    def fetch_stock_data(self, symbol: str, period: str = "1mo") -> List[StockData]:
        """
        Fetch stock price data for a symbol
        
        Args:
            symbol: Stock symbol (e.g., 'AAPL')
            period: Period to fetch ('1d', '5d', '1mo', '3mo', '6mo', '1y', '2y', '5y', '10y', 'ytd', 'max')
        
        Returns:
            List of StockData objects
        """
        log_id = self._log_scraping_attempt(symbol, "in_progress")
        
        try:
            logger.info("Fetching stock data", symbol=symbol, period=period)
            
            # Rate limiting
            time.sleep(self.rate_limit_delay)
            self.session_stats["requests_made"] += 1
            
            # Fetch data from Yahoo Finance
            ticker = yf.Ticker(symbol)
            hist = ticker.history(period=period)
            
            if hist.empty:
                self.session_stats["failed_fetches"] += 1
                error_msg = f"No data returned for {symbol}"
                logger.warning("No data returned", symbol=symbol)
                self._update_scraping_log(log_id, "failed", error_msg)
                return []
            
            # Convert to our data format
            stock_data_list = []
            for date_idx, row in hist.iterrows():
                # Skip rows with NaN values
                if pd.isna(row["Open"]) or pd.isna(row["Close"]):
                    continue
                
                stock_data = StockData(
                    symbol=symbol,
                    date=date_idx.date(),
                    open_price=float(row["Open"]),
                    high_price=float(row["High"]),
                    low_price=float(row["Low"]),
                    close_price=float(row["Close"]),
                    adjusted_close=float(row["Close"]),  # Yahoo Finance already adjusts the Close
                    volume=int(row["Volume"]) if not pd.isna(row["Volume"]) else 0
                )
                stock_data_list.append(stock_data)
            
            self.session_stats["successful_fetches"] += 1
            self._update_scraping_log(log_id, "success")
            
            logger.info("Stock data fetched successfully", 
                       symbol=symbol, 
                       records=len(stock_data_list),
                       period=period)
            
            return stock_data_list
            
        except Exception as e:
            self.session_stats["failed_fetches"] += 1
            error_msg = f"Error fetching {symbol}: {str(e)}"
            logger.error("Failed to fetch stock data", symbol=symbol, error=str(e))
            self._update_scraping_log(log_id, "failed", error_msg)
            return []
    
    def _update_scraping_log(self, log_id: int, status: str, error_msg: str = None):
        """Update scraping log entry"""
        if not log_id:
            return
            
        try:
            with db_manager.session_scope() as session:
                log_entry = session.query(ScrapingLog).filter(ScrapingLog.id == log_id).first()
                if log_entry:
                    log_entry.status = status
                    log_entry.completed_at = datetime.now()
                    if error_msg:
                        log_entry.error_message = error_msg
                        
        except Exception as e:
            logger.error("Failed to update scraping log", log_id=log_id, error=str(e))
    
    def save_stock_data(self, stock_data_list: List[StockData]) -> int:
        """
        Save stock data to database
        
        Args:
            stock_data_list: List of StockData objects
            
        Returns:
            Number of records saved
        """
        if not stock_data_list:
            return 0
        
        try:
            symbol = stock_data_list[0].symbol
            
            with db_manager.session_scope() as session:
                # Get or create company
                company = session.query(Company).filter(Company.symbol == symbol).first()
                if not company:
                    # Create basic company record
                    company = Company(
                        symbol=symbol,
                        name=f"{symbol} Inc.",  # Placeholder name
                        sector="Unknown",
                        industry="Unknown"
                    )
                    session.add(company)
                    session.flush()
                    
                    logger.info("Created new company record", symbol=symbol, id=company.id)
                
                saved_count = 0
                for stock_data in stock_data_list:
                    # Check if record already exists
                    existing = session.query(StockPrice).filter(
                        StockPrice.company_id == company.id,
                        StockPrice.date == stock_data.date
                    ).first()
                    
                    if existing:
                        # Update existing record
                        existing.open_price = stock_data.open_price
                        existing.high_price = stock_data.high_price
                        existing.low_price = stock_data.low_price
                        existing.close_price = stock_data.close_price
                        existing.adjusted_close = stock_data.adjusted_close
                        existing.volume = stock_data.volume
                    else:
                        # Create new record
                        price_record = StockPrice(
                            company_id=company.id,
                            date=stock_data.date,
                            open_price=stock_data.open_price,
                            high_price=stock_data.high_price,
                            low_price=stock_data.low_price,
                            close_price=stock_data.close_price,
                            adjusted_close=stock_data.adjusted_close,
                            volume=stock_data.volume
                        )
                        session.add(price_record)
                    
                    saved_count += 1
                
                logger.info("Stock data saved", 
                           symbol=symbol, 
                           records_saved=saved_count,
                           company_id=company.id)
                
                return saved_count
                
        except Exception as e:
            logger.error("Failed to save stock data", symbol=symbol, error=str(e))
            return 0
    
    def scrape_and_save(self, symbol: str, period: str = "1mo") -> Dict:
        """
        Complete scraping and saving workflow
        
        Args:
            symbol: Stock symbol
            period: Time period
            
        Returns:
            Dictionary with results
        """
        start_time = time.time()
        
        # Fetch data
        stock_data = self.fetch_stock_data(symbol, period)
        
        # Save data
        saved_count = self.save_stock_data(stock_data)
        
        elapsed_time = time.time() - start_time
        
        result = {
            "symbol": symbol,
            "period": period,
            "records_fetched": len(stock_data),
            "records_saved": saved_count,
            "elapsed_time": elapsed_time,
            "success": saved_count > 0
        }
        
        logger.info("Scrape and save completed", **result)
        return result
    
    def get_session_stats(self) -> Dict:
        """Get scraping session statistics"""
        elapsed = (datetime.now() - self.session_stats["start_time"]).total_seconds()
        
        return {
            **self.session_stats,
            "elapsed_time": elapsed,
            "requests_per_second": self.session_stats["requests_made"] / elapsed if elapsed > 0 else 0
        }

# Test function
def test_scraper():
    """Test the Yahoo Finance scraper"""
    print("=" * 60)
    print("Yahoo Finance Scraper Test")
    print("=" * 60)
    
    # Initialize scraper with debug rate limiting
    scraper = YahooFinanceScraper(rate_limit_delay=0.5)
    
    # Test symbols
    test_symbols = ["AAPL", "GOOGL", "MSFT"]
    
    for symbol in test_symbols:
        print(f"\n--- Testing {symbol} ---")
        
        result = scraper.scrape_and_save(symbol, period="5d")
        
        print(f"Result: {result}")
        
        if result["success"]:
            print(f"[OK] Successfully scraped {result['records_fetched']} records and saved {result['records_saved']} for {symbol}")
        else:
            print(f"[FAIL] Failed to scrape data for {symbol}")
    
    # Print session stats
    print(f"\n--- Session Statistics ---")
    stats = scraper.get_session_stats()
    for key, value in stats.items():
        print(f"{key}: {value}")
    
    print("\n" + "=" * 60)

if __name__ == "__main__":
    # Run test
    test_scraper()