#!/usr/bin/env python3
"""
S&P 500 Company Data Fetcher
Fetches all S&P 500 companies with comprehensive data and inserts into database
"""

import sys
import os
import time
import requests
import pandas as pd
import yfinance as yf
from typing import List, Dict, Optional, Tuple
from dataclasses import dataclass
import structlog
from concurrent.futures import ThreadPoolExecutor, as_completed
import json

# Add parent directory to path for imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database.database import db_manager
from database.models import Company

logger = structlog.get_logger(__name__)

@dataclass
class CompanyData:
    """Enhanced company data structure"""
    symbol: str
    name: str
    sector: str
    industry: str
    market_cap: Optional[int] = None
    employees: Optional[int] = None
    headquarters: Optional[str] = None
    founded: Optional[int] = None
    website: Optional[str] = None
    description: Optional[str] = None
    
    # Financial metrics
    pe_ratio: Optional[float] = None
    price_to_book: Optional[float] = None
    dividend_yield: Optional[float] = None
    beta: Optional[float] = None
    
    # Price data
    current_price: Optional[float] = None
    day_change: Optional[float] = None
    day_change_percent: Optional[float] = None
    
    # Volume and trading
    avg_volume: Optional[int] = None
    shares_outstanding: Optional[int] = None
    
    # Additional classification
    gics_sector: Optional[str] = None
    gics_sub_industry: Optional[str] = None

class SP500Fetcher:
    """Fetches S&P 500 company data from multiple sources"""
    
    def __init__(self, rate_limit_delay: float = 0.2):
        """
        Initialize S&P 500 fetcher
        
        Args:
            rate_limit_delay: Delay between API requests to avoid rate limiting
        """
        self.rate_limit_delay = rate_limit_delay
        self.session = requests.Session()
        self.session.headers.update({
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        })
        
        self.stats = {
            "companies_fetched": 0,
            "companies_detailed": 0,
            "companies_failed": 0,
            "start_time": time.time()
        }
    
    def get_sp500_list(self) -> List[Dict]:
        """
        Get S&P 500 company list from Wikipedia
        
        Returns:
            List of dictionaries with basic company info
        """
        logger.info("Fetching S&P 500 list from Wikipedia")
        
        try:
            # Wikipedia S&P 500 table - most reliable and up-to-date source
            url = "https://en.wikipedia.org/wiki/List_of_S%26P_500_companies"
            
            # Read HTML tables from the page
            tables = pd.read_html(url)
            
            # The first table contains the S&P 500 companies
            sp500_df = tables[0]
            
            # Clean up column names (Wikipedia tables can have inconsistent naming)
            sp500_df.columns = ['Symbol', 'Security', 'GICS_Sector', 'GICS_Sub_Industry', 
                               'Headquarters', 'Date_Added', 'CIK', 'Founded']
            
            companies = []
            for _, row in sp500_df.iterrows():
                try:
                    company = {
                        'symbol': row['Symbol'].strip() if pd.notna(row['Symbol']) else None,
                        'name': row['Security'].strip() if pd.notna(row['Security']) else None,
                        'gics_sector': row['GICS_Sector'].strip() if pd.notna(row['GICS_Sector']) else None,
                        'gics_sub_industry': row['GICS_Sub_Industry'].strip() if pd.notna(row['GICS_Sub_Industry']) else None,
                        'headquarters': row['Headquarters'].strip() if pd.notna(row['Headquarters']) else None,
                        'founded': self._parse_founded_year(row['Founded']) if pd.notna(row['Founded']) else None,
                        'date_added': row['Date_Added'] if pd.notna(row['Date_Added']) else None
                    }
                    
                    if company['symbol'] and company['name']:
                        companies.append(company)
                    
                except Exception as e:
                        logger.warning("Failed to parse company row", error=str(e), row=row.to_dict())
                        continue
            
            logger.info("S&P 500 list fetched successfully", companies_count=len(companies))
            return companies
            
        except Exception as e:
            logger.error("Failed to fetch S&P 500 list from Wikipedia", error=str(e))
            
            # Fallback: Try alternate source or return manual list of major companies
            return self._get_fallback_sp500_list()
    
    def _parse_founded_year(self, founded_text) -> Optional[int]:
        """Parse founded year from various text formats"""
        if not founded_text or pd.isna(founded_text):
            return None
            
        try:
            # Extract 4-digit year from text
            import re
            years = re.findall(r'\b(19|20)\d{2}\b', str(founded_text))
            if years:
                return int(years[0])
        except:
            pass
        
        return None
    
    def _get_fallback_sp500_list(self) -> List[Dict]:
        """Fallback list of major S&P 500 companies if Wikipedia fails"""
        logger.warning("Using fallback S&P 500 company list")
        
        # Major companies from each sector - about 100 of the largest
        fallback_companies = [
            # Technology
            {"symbol": "AAPL", "name": "Apple Inc.", "gics_sector": "Information Technology"},
            {"symbol": "MSFT", "name": "Microsoft Corporation", "gics_sector": "Information Technology"},
            {"symbol": "GOOGL", "name": "Alphabet Inc. Class A", "gics_sector": "Communication Services"},
            {"symbol": "GOOG", "name": "Alphabet Inc. Class C", "gics_sector": "Communication Services"},
            {"symbol": "AMZN", "name": "Amazon.com, Inc.", "gics_sector": "Consumer Discretionary"},
            {"symbol": "META", "name": "Meta Platforms, Inc.", "gics_sector": "Communication Services"},
            {"symbol": "TSLA", "name": "Tesla, Inc.", "gics_sector": "Consumer Discretionary"},
            {"symbol": "NVDA", "name": "NVIDIA Corporation", "gics_sector": "Information Technology"},
            {"symbol": "AMD", "name": "Advanced Micro Devices, Inc.", "gics_sector": "Information Technology"},
            {"symbol": "NFLX", "name": "Netflix, Inc.", "gics_sector": "Communication Services"},
            
            # Healthcare
            {"symbol": "JNJ", "name": "Johnson & Johnson", "gics_sector": "Health Care"},
            {"symbol": "PFE", "name": "Pfizer Inc.", "gics_sector": "Health Care"},
            {"symbol": "UNH", "name": "UnitedHealth Group Incorporated", "gics_sector": "Health Care"},
            {"symbol": "ABBV", "name": "AbbVie Inc.", "gics_sector": "Health Care"},
            {"symbol": "TMO", "name": "Thermo Fisher Scientific Inc.", "gics_sector": "Health Care"},
            
            # Financials
            {"symbol": "JPM", "name": "JPMorgan Chase & Co.", "gics_sector": "Financials"},
            {"symbol": "BAC", "name": "Bank of America Corporation", "gics_sector": "Financials"},
            {"symbol": "WFC", "name": "Wells Fargo & Company", "gics_sector": "Financials"},
            {"symbol": "GS", "name": "The Goldman Sachs Group, Inc.", "gics_sector": "Financials"},
            {"symbol": "MS", "name": "Morgan Stanley", "gics_sector": "Financials"},
            {"symbol": "V", "name": "Visa Inc.", "gics_sector": "Financials"},
            {"symbol": "MA", "name": "Mastercard Incorporated", "gics_sector": "Financials"},
            
            # Consumer Staples
            {"symbol": "WMT", "name": "Walmart Inc.", "gics_sector": "Consumer Staples"},
            {"symbol": "PG", "name": "The Procter & Gamble Company", "gics_sector": "Consumer Staples"},
            {"symbol": "KO", "name": "The Coca-Cola Company", "gics_sector": "Consumer Staples"},
            {"symbol": "PEP", "name": "PepsiCo, Inc.", "gics_sector": "Consumer Staples"},
            
            # Energy
            {"symbol": "XOM", "name": "Exxon Mobil Corporation", "gics_sector": "Energy"},
            {"symbol": "CVX", "name": "Chevron Corporation", "gics_sector": "Energy"},
            
            # Industrials
            {"symbol": "BA", "name": "The Boeing Company", "gics_sector": "Industrials"},
            {"symbol": "CAT", "name": "Caterpillar Inc.", "gics_sector": "Industrials"},
            {"symbol": "GE", "name": "General Electric Company", "gics_sector": "Industrials"},
            
            # And more major companies...
        ]
        
        return fallback_companies
    
    def get_detailed_company_data(self, symbol: str, basic_info: Dict) -> Optional[CompanyData]:
        """
        Get detailed company data using yfinance
        
        Args:
            symbol: Stock symbol
            basic_info: Basic info from S&P 500 list
            
        Returns:
            CompanyData object with detailed information
        """
        try:
            logger.debug("Fetching detailed data", symbol=symbol)
            
            # Rate limiting
            time.sleep(self.rate_limit_delay)
            
            # Get ticker object
            ticker = yf.Ticker(symbol)
            
            # Get company info
            info = ticker.info
            
            if not info or len(info) < 5:  # Basic validation
                logger.warning("Insufficient data from yfinance", symbol=symbol)
                return self._create_basic_company_data(symbol, basic_info)
            
            # Extract data with fallbacks
            company_data = CompanyData(
                symbol=symbol,
                name=info.get('longName') or info.get('shortName') or basic_info.get('name', symbol),
                
                # Sector and Industry
                sector=info.get('sector') or basic_info.get('gics_sector', 'Unknown'),
                industry=info.get('industry') or basic_info.get('gics_sub_industry', 'Unknown'),
                gics_sector=basic_info.get('gics_sector'),
                gics_sub_industry=basic_info.get('gics_sub_industry'),
                
                # Company basics
                market_cap=info.get('marketCap'),
                employees=info.get('fullTimeEmployees'),
                headquarters=basic_info.get('headquarters') or f"{info.get('city', '')}, {info.get('state', '')}, {info.get('country', '')}".strip(', '),
                founded=basic_info.get('founded'),
                website=info.get('website'),
                description=info.get('longBusinessSummary', '')[:500] if info.get('longBusinessSummary') else None,
                
                # Financial metrics
                pe_ratio=info.get('trailingPE') or info.get('forwardPE'),
                price_to_book=info.get('priceToBook'),
                dividend_yield=info.get('dividendYield'),
                beta=info.get('beta'),
                
                # Price data
                current_price=info.get('currentPrice') or info.get('regularMarketPrice'),
                day_change=info.get('regularMarketChange'),
                day_change_percent=info.get('regularMarketChangePercent'),
                
                # Volume and shares
                avg_volume=info.get('averageVolume') or info.get('averageVolume10days'),
                shares_outstanding=info.get('sharesOutstanding') or info.get('impliedSharesOutstanding')
            )
            
            self.stats["companies_detailed"] += 1
            logger.debug("Company data fetched successfully", symbol=symbol, name=company_data.name)
            
            return company_data
            
        except Exception as e:
            logger.error("Failed to fetch detailed company data", symbol=symbol, error=str(e))
            self.stats["companies_failed"] += 1
            
            # Return basic data as fallback
            return self._create_basic_company_data(symbol, basic_info)
    
    def _create_basic_company_data(self, symbol: str, basic_info: Dict) -> CompanyData:
        """Create basic company data when detailed fetch fails"""
        return CompanyData(
            symbol=symbol,
            name=basic_info.get('name', symbol),
            sector=basic_info.get('gics_sector', 'Unknown'),
            industry=basic_info.get('gics_sub_industry', 'Unknown'),
            gics_sector=basic_info.get('gics_sector'),
            gics_sub_industry=basic_info.get('gics_sub_industry'),
            headquarters=basic_info.get('headquarters'),
            founded=basic_info.get('founded')
        )
    
    def batch_fetch_companies(self, company_list: List[Dict], max_workers: int = 5) -> List[CompanyData]:
        """
        Fetch detailed data for multiple companies concurrently
        
        Args:
            company_list: List of basic company info
            max_workers: Number of concurrent workers
            
        Returns:
            List of CompanyData objects
        """
        logger.info("Starting batch fetch", total_companies=len(company_list), max_workers=max_workers)
        
        companies_data = []
        
        with ThreadPoolExecutor(max_workers=max_workers) as executor:
            # Submit all tasks
            future_to_company = {
                executor.submit(self.get_detailed_company_data, company['symbol'], company): company
                for company in company_list
            }
            
            # Collect results as they complete
            for i, future in enumerate(as_completed(future_to_company)):
                company_basic = future_to_company[future]
                
                try:
                    company_data = future.result()
                    if company_data:
                        companies_data.append(company_data)
                        
                    # Progress logging
                    if (i + 1) % 25 == 0:
                        logger.info("Batch fetch progress", 
                                   completed=i + 1, 
                                   total=len(company_list),
                                   percent=round((i + 1) / len(company_list) * 100, 1))
                        
                except Exception as e:
                    logger.error("Future failed", symbol=company_basic.get('symbol'), error=str(e))
                    continue
        
        logger.info("Batch fetch completed", 
                   fetched=len(companies_data),
                   failed=len(company_list) - len(companies_data))
        
        return companies_data
    
    def insert_companies_to_db(self, companies_data: List[CompanyData]) -> Dict:
        """
        Insert companies into database with duplicate prevention
        
        Args:
            companies_data: List of CompanyData objects
            
        Returns:
            Dictionary with insertion statistics
        """
        logger.info("Starting database insertion", total_companies=len(companies_data))
        
        results = {
            "inserted": 0,
            "updated": 0,
            "duplicates": 0,
            "failed": 0,
            "errors": []
        }
        
        try:
            with db_manager.session_scope() as session:
                
                for company_data in companies_data:
                    try:
                        # Check for existing company
                        existing = session.query(Company).filter(Company.symbol == company_data.symbol).first()
                        
                        if existing:
                            # Update existing company with new data
                            existing.name = company_data.name
                            existing.sector = company_data.sector
                            existing.industry = company_data.industry
                            existing.market_cap = company_data.market_cap
                            
                            results["updated"] += 1
                            logger.debug("Company updated", symbol=company_data.symbol)
                            
                        else:
                            # Create new company
                            new_company = Company(
                                symbol=company_data.symbol,
                                name=company_data.name,
                                sector=company_data.sector,
                                industry=company_data.industry,
                                market_cap=company_data.market_cap
                            )
                            
                            session.add(new_company)
                            results["inserted"] += 1
                            logger.debug("Company inserted", symbol=company_data.symbol)
                    
                    except Exception as e:
                        error_msg = f"Failed to process {company_data.symbol}: {str(e)}"
                        results["errors"].append(error_msg)
                        results["failed"] += 1
                        logger.error("Company processing failed", 
                                   symbol=company_data.symbol, 
                                   error=str(e))
                        continue
                
                # Commit all changes at once
                logger.info("Committing database changes")
                
        except Exception as e:
            logger.error("Database insertion failed", error=str(e))
            results["errors"].append(f"Database operation failed: {str(e)}")
        
        logger.info("Database insertion completed", **{k: v for k, v in results.items() if k != "errors"})
        return results
    
    def get_statistics(self) -> Dict:
        """Get fetcher statistics"""
        elapsed = time.time() - self.stats["start_time"]
        
        return {
            **self.stats,
            "elapsed_time": elapsed,
            "companies_per_second": self.stats["companies_fetched"] / elapsed if elapsed > 0 else 0
        }

def main():
    """Main execution function"""
    print("=" * 80)
    print("S&P 500 COMPANY DATA FETCHER")
    print("=" * 80)
    
    # Initialize fetcher
    fetcher = SP500Fetcher(rate_limit_delay=0.1)  # Faster for bulk operation
    
    try:
        # Step 1: Get S&P 500 company list
        print("\n[1/4] Fetching S&P 500 company list...")
        sp500_companies = fetcher.get_sp500_list()
        
        if not sp500_companies:
            print("[ERROR] Failed to fetch S&P 500 company list")
            return False
        
        print(f"[OK] Found {len(sp500_companies)} S&P 500 companies")
        
        # Step 2: Get detailed data for all companies
        print(f"\n[2/4] Fetching detailed data for {len(sp500_companies)} companies...")
        print("This may take 10-15 minutes with rate limiting...")
        
        detailed_companies = fetcher.batch_fetch_companies(sp500_companies, max_workers=3)
        
        if not detailed_companies:
            print("[ERROR] Failed to fetch detailed company data")
            return False
        
        print(f"[OK] Successfully fetched data for {len(detailed_companies)} companies")
        
        # Step 3: Insert into database
        print(f"\n[3/4] Inserting {len(detailed_companies)} companies into database...")
        
        results = fetcher.insert_companies_to_db(detailed_companies)
        
        print(f"[OK] Database insertion completed:")
        print(f"    Inserted: {results['inserted']} new companies")
        print(f"    Updated: {results['updated']} existing companies")
        print(f"    Failed: {results['failed']} companies")
        
        if results['errors']:
            print(f"    Errors: {len(results['errors'])} (see logs)")
        
        # Step 4: Verification
        print(f"\n[4/4] Verifying database...")
        
        with db_manager.session_scope() as session:
            total_companies = session.query(Company).count()
            print(f"[OK] Total companies in database: {total_companies}")
            
            # Show sector breakdown
            from sqlalchemy import func
            sector_counts = session.query(
                Company.sector,
                func.count(Company.id)
            ).group_by(Company.sector).all()
            
            print("\nSector breakdown:")
            for sector, count in sorted(sector_counts, key=lambda x: x[1], reverse=True):
                print(f"  {sector[:30]:30} | {count:3} companies")
        
        # Final statistics
        stats = fetcher.get_statistics()
        print(f"\n" + "=" * 80)
        print(f"[SUCCESS] S&P 500 data fetch completed!")
        print(f"Total time: {stats['elapsed_time']:.1f} seconds")
        print(f"Companies fetched: {stats['companies_detailed']}")
        print(f"Average rate: {stats['companies_per_second']:.2f} companies/second")
        print("=" * 80)
        
        return True
        
    except Exception as e:
        print(f"[ERROR] S&P 500 fetch failed: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)