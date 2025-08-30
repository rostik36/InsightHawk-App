#!/usr/bin/env python3
"""
Integration test script to verify all components work together
"""

import sys
import os
import time
import threading
import requests
from concurrent.futures import ThreadPoolExecutor
import json

# Add the backend directory to Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

def test_database_setup():
    """Test database setup and basic operations"""
    print("--- Testing Database Setup ---")
    
    try:
        from database.database import db_manager
        from database.models import Company, StockPrice
        
        # Test database health
        is_healthy = db_manager.health_check()
        print(f"Database Health: {'[OK]' if is_healthy else '[FAIL]'}")
        
        # Test company count
        with db_manager.session_scope() as session:
            company_count = session.query(Company).count()
            price_count = session.query(StockPrice).count()
            
            print(f"Companies in DB: {company_count}")
            print(f"Stock Prices in DB: {price_count}")
        
        return True
        
    except Exception as e:
        print(f"[FAIL] Database test failed: {e}")
        return False

def test_company_manager():
    """Test company manager functionality"""
    print("\n--- Testing Company Manager ---")
    
    try:
        from data.company_manager import CompanyManager
        
        manager = CompanyManager()
        
        # Test statistics
        stats = manager.get_statistics()
        print(f"Total Companies: {stats['total_companies']}")
        print(f"Sectors: {len(stats['by_sector'])}")
        print(f"High Interest Companies: {len(manager.get_high_interest_symbols())}")
        
        # Test specific lookups
        aapl = manager.get_company("AAPL")
        if aapl:
            print(f"AAPL Info: {aapl.name} | {aapl.sector} | Interest: {aapl.interest_level.value}")
        
        # Test groups
        meme_stocks = manager.get_group_symbols("meme_stocks")
        print(f"Meme Stocks: {', '.join(meme_stocks[:3])}...")
        
        return True
        
    except Exception as e:
        print(f"[FAIL] Company manager test failed: {e}")
        return False

def test_scraper():
    """Test stock price scraper"""
    print("\n--- Testing Stock Scraper ---")
    
    try:
        from scraper.yahoo_finance_scraper import YahooFinanceScraper
        
        scraper = YahooFinanceScraper(rate_limit_delay=0.5)
        
        # Test single scrape
        result = scraper.scrape_and_save("AAPL", period="1d")
        
        success = "[OK]" if result["success"] else "[FAIL]"
        print(f"{success} AAPL scrape: {result['records_fetched']} fetched, {result['records_saved']} saved")
        
        return result["success"]
        
    except Exception as e:
        print(f"[FAIL] Scraper test failed: {e}")
        return False

def start_api_server():
    """Start the FastAPI server in a separate thread"""
    print("\n--- Starting API Server ---")
    
    try:
        import uvicorn
        from api.main import app
        
        # Start server in background thread
        def run_server():
            uvicorn.run(app, host="127.0.0.1", port=8001, log_level="error")
        
        server_thread = threading.Thread(target=run_server, daemon=True)
        server_thread.start()
        
        # Wait for server to start
        time.sleep(3)
        
        return server_thread
        
    except Exception as e:
        print(f"[FAIL] Failed to start API server: {e}")
        return None

def test_api_endpoints():
    """Test FastAPI endpoints"""
    print("\n--- Testing API Endpoints ---")
    
    base_url = "http://127.0.0.1:8001"
    
    try:
        # Test health endpoint
        response = requests.get(f"{base_url}/health", timeout=5)
        if response.status_code == 200:
            health_data = response.json()
            print(f"[OK] Health check: {health_data['status']}")
            print(f"    Database: {health_data['components']['database']['status']}")
            print(f"    Active threads: {health_data['components']['threading']['active_threads']}")
        else:
            print(f"[FAIL] Health check failed: {response.status_code}")
            return False
        
        # Test debug endpoint
        response = requests.get(f"{base_url}/debug", timeout=5)
        if response.status_code == 200:
            debug_data = response.json()
            print(f"[OK] Debug endpoint: {debug_data['database']['companies']} companies, {debug_data['database']['stock_prices']} prices")
        else:
            print(f"[FAIL] Debug endpoint failed: {response.status_code}")
        
        # Test companies endpoint
        response = requests.get(f"{base_url}/api/companies?limit=5", timeout=5)
        if response.status_code == 200:
            companies_data = response.json()
            print(f"[OK] Companies endpoint: {companies_data['count']} companies returned")
            if companies_data['companies']:
                first_company = companies_data['companies'][0]
                print(f"    First company: {first_company['symbol']} - {first_company['name']}")
        else:
            print(f"[FAIL] Companies endpoint failed: {response.status_code}")
        
        # Test specific company endpoint
        response = requests.get(f"{base_url}/api/companies/AAPL", timeout=5)
        if response.status_code == 200:
            company_data = response.json()
            print(f"[OK] Specific company: {company_data['symbol']} - {company_data['name']}")
        else:
            print(f"[FAIL] Specific company endpoint failed: {response.status_code}")
        
        return True
        
    except Exception as e:
        print(f"[FAIL] API endpoints test failed: {e}")
        return False

def test_concurrent_scraping():
    """Test concurrent scraping functionality"""
    print("\n--- Testing Concurrent Scraping ---")
    
    try:
        from scraper.concurrent_scraper import ConcurrentScraper, ScrapingTask, TaskPriority
        
        # Test with a small number of symbols
        test_symbols = ["AAPL", "GOOGL", "MSFT"]
        
        with ConcurrentScraper(max_io_workers=3, max_cpu_workers=1, rate_limit_delay=0.3) as scraper:
            
            # Submit tasks
            results = scraper.scrape_symbols(
                symbols=test_symbols,
                priority=TaskPriority.HIGH,
                period="1d",
                wait_for_completion=True
            )
            
            # Check results
            successful = sum(1 for r in results if r.success)
            print(f"[OK] Concurrent scraping: {successful}/{len(test_symbols)} successful")
            
            for result in results:
                status = "[OK]" if result.success else "[FAIL]"
                print(f"    {status} {result.task.symbol}: {result.records_processed} records")
            
            # Get stats
            stats = scraper.get_stats()
            print(f"    Stats: {stats['tasks_completed']} completed, {stats['tasks_failed']} failed")
            
            return successful == len(test_symbols)
        
    except Exception as e:
        print(f"[FAIL] Concurrent scraping test failed: {e}")
        return False

def main():
    print("=" * 80)
    print("InsightHawk Backend Integration Test")
    print("=" * 80)
    
    all_tests_passed = True
    
    # Test 1: Database setup
    if not test_database_setup():
        all_tests_passed = False
    
    # Test 2: Company manager
    if not test_company_manager():
        all_tests_passed = False
    
    # Test 3: Basic scraper
    if not test_scraper():
        all_tests_passed = False
    
    # Test 4: Start API server
    server_thread = start_api_server()
    if server_thread is None:
        all_tests_passed = False
    
    # Test 5: API endpoints
    if server_thread and not test_api_endpoints():
        all_tests_passed = False
    
    # Test 6: Concurrent scraping
    if not test_concurrent_scraping():
        all_tests_passed = False
    
    # Final results
    print("\n" + "=" * 80)
    if all_tests_passed:
        print("[SUCCESS] All Integration Tests PASSED!")
        print("[OK] Database operations working")
        print("[OK] Company management working")
        print("[OK] Stock scraping working")
        print("[OK] API endpoints working")
        print("[OK] Concurrent processing working")
    else:
        print("[FAIL] Some tests FAILED")
        print("Check the logs above for details")
    
    print("=" * 80)
    
    return all_tests_passed

if __name__ == "__main__":
    success = main()
    
    # Keep server running for a moment to test manually if needed
    if success:
        print("\nAPI server is running at http://127.0.0.1:8001")
        print("You can test endpoints manually. Press Ctrl+C to stop.")
        try:
            time.sleep(10)
        except KeyboardInterrupt:
            pass
    
    sys.exit(0 if success else 1)