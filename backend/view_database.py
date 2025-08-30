#!/usr/bin/env python3
"""
Simple database viewer for InsightHawk SQLite database
"""

import sqlite3
import sys
import os
from datetime import datetime

def view_database():
    """Display database contents in a readable format"""
    
    db_path = 'insighthawk.db'
    
    if not os.path.exists(db_path):
        print(f"[ERROR] Database not found at: {os.path.abspath(db_path)}")
        return
    
    print("=" * 80)
    print("InsightHawk Database Viewer")
    print("=" * 80)
    
    print(f"Database: {os.path.abspath(db_path)}")
    print(f"Size: {os.path.getsize(db_path):,} bytes")
    
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    try:
        # Show tables
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
        tables = [table[0] for table in cursor.fetchall()]
        print(f"Tables: {', '.join(tables)}")
        
        print("\n" + "=" * 80)
        
        # Companies table
        print("COMPANIES")
        print("-" * 40)
        cursor.execute("""
            SELECT symbol, name, sector, industry 
            FROM companies 
            ORDER BY symbol 
            LIMIT 10
        """)
        companies = cursor.fetchall()
        
        for symbol, name, sector, industry in companies:
            print(f"{symbol:6} | {name[:30]:30} | {sector[:20]:20}")
        
        cursor.execute("SELECT COUNT(*) FROM companies")
        total_companies = cursor.fetchone()[0]
        print(f"\nTotal Companies: {total_companies}")
        
        # Stock prices table
        print("\n" + "=" * 80)
        print("STOCK PRICES (Latest)")
        print("-" * 60)
        cursor.execute("""
            SELECT c.symbol, sp.date, sp.close_price, sp.volume
            FROM stock_prices sp
            JOIN companies c ON sp.company_id = c.id
            ORDER BY sp.date DESC
            LIMIT 10
        """)
        prices = cursor.fetchall()
        
        for symbol, date, price, volume in prices:
            volume_str = f"{volume:,}" if volume else "N/A"
            print(f"{symbol:6} | {date} | ${price:8.2f} | Vol: {volume_str}")
        
        cursor.execute("SELECT COUNT(*) FROM stock_prices")
        total_prices = cursor.fetchone()[0]
        print(f"\nTotal Stock Price Records: {total_prices}")
        
        # Scraping logs
        print("\n" + "=" * 80)
        print("RECENT SCRAPING ACTIVITY")
        print("-" * 60)
        cursor.execute("""
            SELECT sl.created_at, c.symbol, sl.status, sl.records_processed
            FROM scraping_logs sl
            LEFT JOIN companies c ON sl.company_id = c.id
            ORDER BY sl.created_at DESC
            LIMIT 10
        """)
        logs = cursor.fetchall()
        
        for created_at, symbol, status, records in logs:
            symbol_str = symbol if symbol else "N/A"
            records_str = records if records else 0
            print(f"{created_at[:19]} | {symbol_str:6} | {status:12} | {records_str} records")
        
        cursor.execute("SELECT COUNT(*) FROM scraping_logs")
        total_logs = cursor.fetchone()[0]
        print(f"\nTotal Scraping Log Entries: {total_logs}")
        
        # Summary by sector
        print("\n" + "=" * 80)
        print("COMPANIES BY SECTOR")
        print("-" * 40)
        cursor.execute("""
            SELECT sector, COUNT(*) as count
            FROM companies
            GROUP BY sector
            ORDER BY count DESC
        """)
        sectors = cursor.fetchall()
        
        for sector, count in sectors:
            print(f"{sector[:30]:30} | {count:2} companies")
        
        # Latest scraping stats
        print("\n" + "=" * 80)
        print("SCRAPING STATISTICS")
        print("-" * 40)
        cursor.execute("""
            SELECT 
                status,
                COUNT(*) as count,
                SUM(CASE WHEN records_processed IS NOT NULL THEN records_processed ELSE 0 END) as total_records
            FROM scraping_logs
            GROUP BY status
        """)
        stats = cursor.fetchall()
        
        for status, count, total_records in stats:
            print(f"{status:12} | {count:3} attempts | {total_records:4} records")
        
    except Exception as e:
        print(f"[ERROR] Error querying database: {e}")
    
    finally:
        conn.close()
    
    print("\n" + "=" * 80)

if __name__ == "__main__":
    view_database()