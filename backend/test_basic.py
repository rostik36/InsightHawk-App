#!/usr/bin/env python3
"""
Basic test script to verify our setup works
"""

import sys
import os

# Add the backend directory to Python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

def test_imports():
    """Test if we can import our modules"""
    print("Testing imports...")
    
    try:
        from database.models import Company, StockPrice, QuarterlyReport
        print("[OK] Database models imported successfully")
    except ImportError as e:
        print(f"[FAIL] Failed to import database models: {e}")
        return False
    
    try:
        from database.database import DatabaseManager, db_manager
        print("[OK] Database manager imported successfully")
    except ImportError as e:
        print(f"[FAIL] Failed to import database manager: {e}")
        return False
    
    return True

def test_database_creation():
    """Test database table creation"""
    print("\nTesting database creation...")
    
    try:
        from database.database import db_manager
        
        # Create tables
        db_manager.create_tables()
        print("[OK] Database tables created successfully")
        
        # Test health check
        is_healthy = db_manager.health_check()
        if is_healthy:
            print("[OK] Database health check passed")
        else:
            print("[FAIL] Database health check failed")
            return False
        
        return True
        
    except Exception as e:
        print(f"[FAIL] Database creation failed: {e}")
        return False

def test_basic_operations():
    """Test basic database operations"""
    print("\nTesting basic database operations...")
    
    try:
        from database.database import db_manager
        from database.models import Company
        from datetime import datetime
        
        with db_manager.session_scope() as session:
            # Create a test company
            test_company = Company(
                symbol="TEST",
                name="Test Company",
                sector="Technology",
                industry="Software"
            )
            session.add(test_company)
            session.flush()  # Get the ID without committing
            
            print(f"[OK] Created test company: {test_company.symbol} (ID: {test_company.id})")
            
            # Query the company
            found_company = session.query(Company).filter(Company.symbol == "TEST").first()
            if found_company:
                print(f"[OK] Successfully queried company: {found_company.name}")
            else:
                print("[FAIL] Failed to query company")
                return False
            
            # Clean up - rollback the test data
            session.rollback()
            print("[OK] Test data cleaned up")
        
        return True
        
    except Exception as e:
        print(f"[FAIL] Basic operations test failed: {e}")
        return False

def main():
    print("=" * 50)
    print("InsightHawk Backend Basic Test")
    print("=" * 50)
    
    # Test imports
    if not test_imports():
        print("\n[FAIL] Import tests failed")
        return False
    
    # Test database
    if not test_database_creation():
        print("\n[FAIL] Database tests failed")
        return False
    
    # Test basic operations
    if not test_basic_operations():
        print("\n[FAIL] Basic operations tests failed")
        return False
    
    print("\n" + "=" * 50)
    print("[SUCCESS] All tests passed! Basic setup is working.")
    print("=" * 50)
    return True

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)