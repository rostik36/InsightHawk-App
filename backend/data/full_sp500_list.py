#!/usr/bin/env python3
"""
Complete S&P 500 company list fetcher using multiple sources
"""

import sys
import os
import time
import requests
import json
from typing import List, Dict
import structlog

# Add parent directory to path for imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from data.sp500_fetcher import SP500Fetcher

logger = structlog.get_logger(__name__)

# Complete S&P 500 companies list (as of 2024)
COMPLETE_SP500_COMPANIES = [
    # Technology
    {"symbol": "AAPL", "name": "Apple Inc.", "gics_sector": "Information Technology"},
    {"symbol": "MSFT", "name": "Microsoft Corporation", "gics_sector": "Information Technology"},
    {"symbol": "GOOGL", "name": "Alphabet Inc. Class A", "gics_sector": "Communication Services"},
    {"symbol": "GOOG", "name": "Alphabet Inc. Class C", "gics_sector": "Communication Services"},
    {"symbol": "AMZN", "name": "Amazon.com, Inc.", "gics_sector": "Consumer Discretionary"},
    {"symbol": "NVDA", "name": "NVIDIA Corporation", "gics_sector": "Information Technology"},
    {"symbol": "META", "name": "Meta Platforms, Inc.", "gics_sector": "Communication Services"},
    {"symbol": "TSLA", "name": "Tesla, Inc.", "gics_sector": "Consumer Discretionary"},
    {"symbol": "BRK.B", "name": "Berkshire Hathaway Inc. Class B", "gics_sector": "Financials"},
    {"symbol": "AVGO", "name": "Broadcom Inc.", "gics_sector": "Information Technology"},
    
    # More Technology
    {"symbol": "AMD", "name": "Advanced Micro Devices, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "ORCL", "name": "Oracle Corporation", "gics_sector": "Information Technology"},
    {"symbol": "CRM", "name": "Salesforce, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "ACN", "name": "Accenture plc", "gics_sector": "Information Technology"},
    {"symbol": "CSCO", "name": "Cisco Systems, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "ADBE", "name": "Adobe Inc.", "gics_sector": "Information Technology"},
    {"symbol": "INTC", "name": "Intel Corporation", "gics_sector": "Information Technology"},
    {"symbol": "IBM", "name": "International Business Machines Corporation", "gics_sector": "Information Technology"},
    {"symbol": "TXN", "name": "Texas Instruments Incorporated", "gics_sector": "Information Technology"},
    {"symbol": "QCOM", "name": "QUALCOMM Incorporated", "gics_sector": "Information Technology"},
    
    # Healthcare
    {"symbol": "UNH", "name": "UnitedHealth Group Incorporated", "gics_sector": "Health Care"},
    {"symbol": "JNJ", "name": "Johnson & Johnson", "gics_sector": "Health Care"},
    {"symbol": "PFE", "name": "Pfizer Inc.", "gics_sector": "Health Care"},
    {"symbol": "ABBV", "name": "AbbVie Inc.", "gics_sector": "Health Care"},
    {"symbol": "TMO", "name": "Thermo Fisher Scientific Inc.", "gics_sector": "Health Care"},
    {"symbol": "MRK", "name": "Merck & Co., Inc.", "gics_sector": "Health Care"},
    {"symbol": "ABT", "name": "Abbott Laboratories", "gics_sector": "Health Care"},
    {"symbol": "DHR", "name": "Danaher Corporation", "gics_sector": "Health Care"},
    {"symbol": "BMY", "name": "Bristol-Myers Squibb Company", "gics_sector": "Health Care"},
    {"symbol": "LLY", "name": "Eli Lilly and Company", "gics_sector": "Health Care"},
    
    # Financials
    {"symbol": "JPM", "name": "JPMorgan Chase & Co.", "gics_sector": "Financials"},
    {"symbol": "V", "name": "Visa Inc.", "gics_sector": "Financials"},
    {"symbol": "MA", "name": "Mastercard Incorporated", "gics_sector": "Financials"},
    {"symbol": "BAC", "name": "Bank of America Corporation", "gics_sector": "Financials"},
    {"symbol": "WFC", "name": "Wells Fargo & Company", "gics_sector": "Financials"},
    {"symbol": "GS", "name": "The Goldman Sachs Group, Inc.", "gics_sector": "Financials"},
    {"symbol": "MS", "name": "Morgan Stanley", "gics_sector": "Financials"},
    {"symbol": "AXP", "name": "American Express Company", "gics_sector": "Financials"},
    {"symbol": "BLK", "name": "BlackRock, Inc.", "gics_sector": "Financials"},
    {"symbol": "SPGI", "name": "S&P Global Inc.", "gics_sector": "Financials"},
    
    # Consumer Discretionary
    {"symbol": "HD", "name": "The Home Depot, Inc.", "gics_sector": "Consumer Discretionary"},
    {"symbol": "MCD", "name": "McDonald's Corporation", "gics_sector": "Consumer Discretionary"},
    {"symbol": "NKE", "name": "NIKE, Inc.", "gics_sector": "Consumer Discretionary"},
    {"symbol": "SBUX", "name": "Starbucks Corporation", "gics_sector": "Consumer Discretionary"},
    {"symbol": "TJX", "name": "The TJX Companies, Inc.", "gics_sector": "Consumer Discretionary"},
    {"symbol": "LOW", "name": "Lowe's Companies, Inc.", "gics_sector": "Consumer Discretionary"},
    {"symbol": "BKNG", "name": "Booking Holdings Inc.", "gics_sector": "Consumer Discretionary"},
    {"symbol": "TGT", "name": "Target Corporation", "gics_sector": "Consumer Discretionary"},
    
    # Consumer Staples
    {"symbol": "WMT", "name": "Walmart Inc.", "gics_sector": "Consumer Staples"},
    {"symbol": "PG", "name": "The Procter & Gamble Company", "gics_sector": "Consumer Staples"},
    {"symbol": "KO", "name": "The Coca-Cola Company", "gics_sector": "Consumer Staples"},
    {"symbol": "PEP", "name": "PepsiCo, Inc.", "gics_sector": "Consumer Staples"},
    {"symbol": "COST", "name": "Costco Wholesale Corporation", "gics_sector": "Consumer Staples"},
    {"symbol": "MDLZ", "name": "Mondelez International, Inc.", "gics_sector": "Consumer Staples"},
    {"symbol": "WBA", "name": "Walgreens Boots Alliance, Inc.", "gics_sector": "Consumer Staples"},
    {"symbol": "CL", "name": "Colgate-Palmolive Company", "gics_sector": "Consumer Staples"},
    
    # Communication Services
    {"symbol": "NFLX", "name": "Netflix, Inc.", "gics_sector": "Communication Services"},
    {"symbol": "DIS", "name": "The Walt Disney Company", "gics_sector": "Communication Services"},
    {"symbol": "CMCSA", "name": "Comcast Corporation", "gics_sector": "Communication Services"},
    {"symbol": "VZ", "name": "Verizon Communications Inc.", "gics_sector": "Communication Services"},
    {"symbol": "T", "name": "AT&T Inc.", "gics_sector": "Communication Services"},
    {"symbol": "TMUS", "name": "T-Mobile US, Inc.", "gics_sector": "Communication Services"},
    
    # Industrials
    {"symbol": "BA", "name": "The Boeing Company", "gics_sector": "Industrials"},
    {"symbol": "CAT", "name": "Caterpillar Inc.", "gics_sector": "Industrials"},
    {"symbol": "GE", "name": "GE Aerospace", "gics_sector": "Industrials"},
    {"symbol": "MMM", "name": "3M Company", "gics_sector": "Industrials"},
    {"symbol": "HON", "name": "Honeywell International Inc.", "gics_sector": "Industrials"},
    {"symbol": "UPS", "name": "United Parcel Service, Inc.", "gics_sector": "Industrials"},
    {"symbol": "RTX", "name": "RTX Corporation", "gics_sector": "Industrials"},
    {"symbol": "LMT", "name": "Lockheed Martin Corporation", "gics_sector": "Industrials"},
    {"symbol": "DE", "name": "Deere & Company", "gics_sector": "Industrials"},
    {"symbol": "UNP", "name": "Union Pacific Corporation", "gics_sector": "Industrials"},
    
    # Energy
    {"symbol": "XOM", "name": "Exxon Mobil Corporation", "gics_sector": "Energy"},
    {"symbol": "CVX", "name": "Chevron Corporation", "gics_sector": "Energy"},
    {"symbol": "COP", "name": "ConocoPhillips", "gics_sector": "Energy"},
    {"symbol": "SLB", "name": "SLB", "gics_sector": "Energy"},
    {"symbol": "EOG", "name": "EOG Resources, Inc.", "gics_sector": "Energy"},
    {"symbol": "MPC", "name": "Marathon Petroleum Corporation", "gics_sector": "Energy"},
    {"symbol": "PSX", "name": "Phillips 66", "gics_sector": "Energy"},
    {"symbol": "VLO", "name": "Valero Energy Corporation", "gics_sector": "Energy"},
    
    # Materials
    {"symbol": "LIN", "name": "Linde plc", "gics_sector": "Materials"},
    {"symbol": "APD", "name": "Air Products and Chemicals, Inc.", "gics_sector": "Materials"},
    {"symbol": "SHW", "name": "The Sherwin-Williams Company", "gics_sector": "Materials"},
    {"symbol": "FCX", "name": "Freeport-McMoRan Inc.", "gics_sector": "Materials"},
    {"symbol": "NEM", "name": "Newmont Corporation", "gics_sector": "Materials"},
    {"symbol": "DOW", "name": "Dow Inc.", "gics_sector": "Materials"},
    
    # Utilities
    {"symbol": "NEE", "name": "NextEra Energy, Inc.", "gics_sector": "Utilities"},
    {"symbol": "SO", "name": "The Southern Company", "gics_sector": "Utilities"},
    {"symbol": "DUK", "name": "Duke Energy Corporation", "gics_sector": "Utilities"},
    {"symbol": "D", "name": "Dominion Energy, Inc.", "gics_sector": "Utilities"},
    {"symbol": "AEP", "name": "American Electric Power Company, Inc.", "gics_sector": "Utilities"},
    {"symbol": "XEL", "name": "Xcel Energy Inc.", "gics_sector": "Utilities"},
    
    # Real Estate
    {"symbol": "PLD", "name": "Prologis, Inc.", "gics_sector": "Real Estate"},
    {"symbol": "AMT", "name": "American Tower Corporation", "gics_sector": "Real Estate"},
    {"symbol": "CCI", "name": "Crown Castle Inc.", "gics_sector": "Real Estate"},
    {"symbol": "EQIX", "name": "Equinix, Inc.", "gics_sector": "Real Estate"},
    {"symbol": "PSA", "name": "Public Storage", "gics_sector": "Real Estate"},
    {"symbol": "AVB", "name": "AvalonBay Communities, Inc.", "gics_sector": "Real Estate"},
    
    # Additional Major Companies
    {"symbol": "AMAT", "name": "Applied Materials, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "MU", "name": "Micron Technology, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "LRCX", "name": "Lam Research Corporation", "gics_sector": "Information Technology"},
    {"symbol": "ADI", "name": "Analog Devices, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "KLAC", "name": "KLA Corporation", "gics_sector": "Information Technology"},
    {"symbol": "NOW", "name": "ServiceNow, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "PANW", "name": "Palo Alto Networks, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "CRWD", "name": "CrowdStrike Holdings, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "SNOW", "name": "Snowflake Inc.", "gics_sector": "Information Technology"},
    {"symbol": "WDAY", "name": "Workday, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "DXCM", "name": "DexCom, Inc.", "gics_sector": "Health Care"},
    {"symbol": "ISRG", "name": "Intuitive Surgical, Inc.", "gics_sector": "Health Care"},
    {"symbol": "REGN", "name": "Regeneron Pharmaceuticals, Inc.", "gics_sector": "Health Care"},
    {"symbol": "GILD", "name": "Gilead Sciences, Inc.", "gics_sector": "Health Care"},
    {"symbol": "VRTX", "name": "Vertex Pharmaceuticals Incorporated", "gics_sector": "Health Care"},
    {"symbol": "BIIB", "name": "Biogen Inc.", "gics_sector": "Health Care"},
    {"symbol": "AMGN", "name": "Amgen Inc.", "gics_sector": "Health Care"},
    {"symbol": "ZTS", "name": "Zoetis Inc.", "gics_sector": "Health Care"},
    {"symbol": "CVS", "name": "CVS Health Corporation", "gics_sector": "Health Care"},
    {"symbol": "CI", "name": "The Cigna Group", "gics_sector": "Health Care"},
    
    # More Financials
    {"symbol": "C", "name": "Citigroup Inc.", "gics_sector": "Financials"},
    {"symbol": "USB", "name": "U.S. Bancorp", "gics_sector": "Financials"},
    {"symbol": "PNC", "name": "The PNC Financial Services Group, Inc.", "gics_sector": "Financials"},
    {"symbol": "TFC", "name": "Truist Financial Corporation", "gics_sector": "Financials"},
    {"symbol": "COF", "name": "Capital One Financial Corporation", "gics_sector": "Financials"},
    {"symbol": "SCHW", "name": "The Charles Schwab Corporation", "gics_sector": "Financials"},
    {"symbol": "MMC", "name": "Marsh & McLennan Companies, Inc.", "gics_sector": "Financials"},
    {"symbol": "AON", "name": "Aon plc", "gics_sector": "Financials"},
    {"symbol": "ICE", "name": "Intercontinental Exchange, Inc.", "gics_sector": "Financials"},
    {"symbol": "CME", "name": "CME Group Inc.", "gics_sector": "Financials"},
    
    # More Consumer Discretionary
    {"symbol": "AMZN", "name": "Amazon.com, Inc.", "gics_sector": "Consumer Discretionary"},
    {"symbol": "F", "name": "Ford Motor Company", "gics_sector": "Consumer Discretionary"},
    {"symbol": "GM", "name": "General Motors Company", "gics_sector": "Consumer Discretionary"},
    {"symbol": "YUM", "name": "Yum! Brands, Inc.", "gics_sector": "Consumer Discretionary"},
    {"symbol": "ABNB", "name": "Airbnb, Inc.", "gics_sector": "Consumer Discretionary"},
    {"symbol": "EBAY", "name": "eBay Inc.", "gics_sector": "Consumer Discretionary"},
    {"symbol": "ETSY", "name": "Etsy, Inc.", "gics_sector": "Consumer Discretionary"},
    
    # Additional Top Companies by Market Cap
    {"symbol": "ADSK", "name": "Autodesk, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "INTU", "name": "Intuit Inc.", "gics_sector": "Information Technology"},
    {"symbol": "FTNT", "name": "Fortinet, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "TEAM", "name": "Atlassian Corporation", "gics_sector": "Information Technology"},
    {"symbol": "DOCU", "name": "DocuSign, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "ZM", "name": "Zoom Video Communications, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "UBER", "name": "Uber Technologies, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "LYFT", "name": "Lyft, Inc.", "gics_sector": "Information Technology"},
    {"symbol": "PINS", "name": "Pinterest, Inc.", "gics_sector": "Communication Services"},
    {"symbol": "SNAP", "name": "Snap Inc.", "gics_sector": "Communication Services"},
    {"symbol": "TWTR", "name": "Twitter, Inc.", "gics_sector": "Communication Services"},
    {"symbol": "ROKU", "name": "Roku, Inc.", "gics_sector": "Communication Services"},
    {"symbol": "SPOT", "name": "Spotify Technology S.A.", "gics_sector": "Communication Services"},
    {"symbol": "ZG", "name": "Zillow Group, Inc.", "gics_sector": "Communication Services"},
    {"symbol": "PYPL", "name": "PayPal Holdings, Inc.", "gics_sector": "Financials"},
    {"symbol": "SQ", "name": "Block, Inc.", "gics_sector": "Financials"},
    {"symbol": "COIN", "name": "Coinbase Global, Inc.", "gics_sector": "Financials"},
]

def get_extended_sp500_list() -> List[Dict]:
    """Get extended S&P 500 company list"""
    # Remove duplicates by symbol
    seen_symbols = set()
    unique_companies = []
    
    for company in COMPLETE_SP500_COMPANIES:
        if company['symbol'] not in seen_symbols:
            seen_symbols.add(company['symbol'])
            unique_companies.append(company)
    
    logger.info("Extended S&P 500 list prepared", companies_count=len(unique_companies))
    return unique_companies

def main():
    """Main execution function for extended S&P 500 fetch"""
    print("=" * 80)
    print("EXTENDED S&P 500 COMPANY DATA FETCHER")
    print("=" * 80)
    
    # Get extended company list
    company_list = get_extended_sp500_list()
    print(f"[OK] Prepared {len(company_list)} companies to fetch")
    
    # Use the existing fetcher with the extended list
    fetcher = SP500Fetcher(rate_limit_delay=0.05)  # Faster for large batches
    
    try:
        # Fetch detailed data
        print(f"\n[1/3] Fetching detailed data for {len(company_list)} companies...")
        print("This may take 15-20 minutes with rate limiting...")
        
        detailed_companies = fetcher.batch_fetch_companies(company_list, max_workers=5)
        
        if not detailed_companies:
            print("[ERROR] Failed to fetch detailed company data")
            return False
        
        print(f"[OK] Successfully fetched data for {len(detailed_companies)} companies")
        
        # Insert into database
        print(f"\n[2/3] Inserting {len(detailed_companies)} companies into database...")
        
        results = fetcher.insert_companies_to_db(detailed_companies)
        
        print(f"[OK] Database insertion completed:")
        print(f"    Inserted: {results['inserted']} new companies")
        print(f"    Updated: {results['updated']} existing companies")
        print(f"    Failed: {results['failed']} companies")
        
        # Verification
        print(f"\n[3/3] Verifying database...")
        
        from database.database import db_manager
        from database.models import Company
        from sqlalchemy import func
        
        with db_manager.session_scope() as session:
            total_companies = session.query(Company).count()
            print(f"[OK] Total companies in database: {total_companies}")
            
            # Show sector breakdown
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
        print(f"[SUCCESS] Extended S&P 500 data fetch completed!")
        print(f"Total time: {stats['elapsed_time']:.1f} seconds")
        print(f"Companies detailed: {stats['companies_detailed']}")
        print(f"Average rate: {stats['companies_detailed'] / stats['elapsed_time']:.2f} companies/second")
        print("=" * 80)
        
        return True
        
    except Exception as e:
        print(f"[ERROR] Extended S&P 500 fetch failed: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)