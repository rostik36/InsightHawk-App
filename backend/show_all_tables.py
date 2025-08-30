#!/usr/bin/env python3
"""
Complete database schema viewer for InsightHawk
"""

import sqlite3
import sys
import os

def show_all_tables():
    """Show all tables with their schema and sample data"""
    
    db_path = 'insighthawk.db'
    
    if not os.path.exists(db_path):
        print(f"[ERROR] Database not found at: {os.path.abspath(db_path)}")
        return
    
    print("=" * 100)
    print("INSIGHTHAWK DATABASE - COMPLETE SCHEMA AND DATA")
    print("=" * 100)
    
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    
    try:
        # Get all tables
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;")
        tables = [table[0] for table in cursor.fetchall()]
        
        print(f"Database: {os.path.abspath(db_path)}")
        print(f"Tables: {len(tables)} total")
        print()
        
        for table_name in tables:
            print("=" * 100)
            print(f"TABLE: {table_name.upper()}")
            print("=" * 100)
            
            # Get table schema
            cursor.execute(f"PRAGMA table_info({table_name})")
            schema = cursor.fetchall()
            
            print("SCHEMA:")
            print("-" * 50)
            for col_id, col_name, col_type, not_null, default, pk in schema:
                pk_str = " (PK)" if pk else ""
                not_null_str = " NOT NULL" if not_null else ""
                default_str = f" DEFAULT {default}" if default else ""
                print(f"  {col_name:20} | {col_type:15} | {not_null_str}{default_str}{pk_str}")
            
            # Get record count
            cursor.execute(f"SELECT COUNT(*) FROM {table_name}")
            count = cursor.fetchone()[0]
            print(f"\nRECORDS: {count} total")
            
            if count > 0:
                print("\nSAMPLE DATA:")
                print("-" * 50)
                
                # Get column names for header
                column_names = [col[1] for col in schema]
                
                # Show sample data (limit to first few columns if too many)
                if len(column_names) > 6:
                    # Show key columns for each table
                    if table_name == 'companies':
                        sample_query = "SELECT id, symbol, name, sector, industry FROM companies LIMIT 5"
                    elif table_name == 'stock_prices':
                        sample_query = "SELECT id, company_id, date, open_price, close_price, volume FROM stock_prices LIMIT 5"
                    elif table_name == 'quarterly_reports':
                        sample_query = "SELECT id, company_id, quarter, revenue, net_income, eps FROM quarterly_reports LIMIT 5"
                    elif table_name == 'financial_ratios':
                        sample_query = "SELECT id, company_id, quarter, pe_ratio, roe, debt_to_equity FROM financial_ratios LIMIT 5"
                    elif table_name == 'scraping_logs':
                        sample_query = "SELECT id, company_id, data_type, status, started_at, records_processed FROM scraping_logs LIMIT 5"
                    else:
                        sample_query = f"SELECT * FROM {table_name} LIMIT 3"
                else:
                    sample_query = f"SELECT * FROM {table_name} LIMIT 5"
                
                cursor.execute(sample_query)
                rows = cursor.fetchall()
                
                # Get column names from the query
                cursor.execute(sample_query)
                column_info = cursor.description
                display_columns = [col[0] for col in column_info]
                
                # Print header
                header = " | ".join(f"{col[:12]:12}" for col in display_columns)
                print(header)
                print("-" * len(header))
                
                # Print rows
                for row in rows:
                    row_str = " | ".join(f"{str(val)[:12]:12}" for val in row)
                    print(row_str)
            
            print()
    
    except Exception as e:
        print(f"[ERROR] Error querying database: {e}")
        import traceback
        traceback.print_exc()
    
    finally:
        conn.close()
    
    print("=" * 100)

if __name__ == "__main__":
    show_all_tables()