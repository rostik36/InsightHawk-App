from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import structlog
import os
from contextlib import asynccontextmanager
from typing import Dict, Any
import threading
import time

from database.database import db_manager, get_db
from database.models import Company, StockPrice
from sqlalchemy.orm import Session

# Configure structured logging
structlog.configure(
    processors=[
        structlog.stdlib.filter_by_level,
        structlog.stdlib.add_logger_name,
        structlog.stdlib.add_log_level,
        structlog.stdlib.PositionalArgumentsFormatter(),
        structlog.dev.ConsoleRenderer()
    ],
    context_class=dict,
    logger_factory=structlog.stdlib.LoggerFactory(),
    wrapper_class=structlog.stdlib.BoundLogger,
    cache_logger_on_first_use=True,
)

logger = structlog.get_logger()

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager"""
    # Startup
    logger.info("Starting InsightHawk API server")
    
    # Initialize database tables
    try:
        db_manager.create_tables()
        logger.info("Database initialized successfully")
    except Exception as e:
        logger.error("Failed to initialize database", error=str(e))
        raise
    
    yield
    
    # Shutdown
    logger.info("Shutting down InsightHawk API server")
    db_manager.close()

# Create FastAPI app
app = FastAPI(
    title="InsightHawk API",
    description="Financial data scraping and analysis platform",
    version="0.1.0",
    lifespan=lifespan
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global variables for monitoring
_startup_time = time.time()
_request_count = 0
_request_lock = threading.Lock()

@app.middleware("http")
async def request_counter_middleware(request, call_next):
    """Middleware to count requests and measure response time"""
    global _request_count
    
    start_time = time.time()
    
    with _request_lock:
        _request_count += 1
    
    response = await call_next(request)
    
    process_time = time.time() - start_time
    logger.info(
        "Request processed",
        method=request.method,
        url=str(request.url),
        status_code=response.status_code,
        process_time=f"{process_time:.4f}s"
    )
    
    return response

@app.get("/")
async def root():
    """Root endpoint"""
    return {"message": "InsightHawk API is running", "version": "0.1.0"}

@app.get("/health")
async def health_check():
    """Comprehensive health check endpoint"""
    health_status = {
        "status": "healthy",
        "timestamp": time.time(),
        "uptime": time.time() - _startup_time,
        "request_count": _request_count,
        "components": {}
    }
    
    # Check database
    try:
        db_healthy = db_manager.health_check()
        
        # Get company count for health status
        with db_manager.get_session() as db:
            company_count = db.query(Company).count()
        
        health_status["components"]["database"] = {
            "status": "healthy" if db_healthy else "unhealthy",
            "url": db_manager.database_url.split('@')[0] if '@' in db_manager.database_url else db_manager.database_url,
            "companies": company_count
        }
    except Exception as e:
        health_status["components"]["database"] = {
            "status": "unhealthy",
            "error": str(e)
        }
        health_status["status"] = "degraded"
    
    # Check threading resources
    active_threads = threading.active_count()
    health_status["components"]["threading"] = {
        "status": "healthy" if active_threads < 100 else "warning",
        "active_threads": active_threads
    }
    
    if health_status["status"] != "healthy":
        return JSONResponse(status_code=503, content=health_status)
    
    return health_status

@app.get("/debug")
async def debug_info(db: Session = Depends(get_db)):
    """Debug endpoint with system information"""
    try:
        # Get some basic database stats
        company_count = db.query(Company).count()
        price_count = db.query(StockPrice).count()
        
        debug_info = {
            "environment": {
                "database_url": db_manager.database_url.split('@')[0] if '@' in db_manager.database_url else db_manager.database_url,
                "debug_mode": os.getenv("DEBUG", "False"),
                "log_level": os.getenv("LOG_LEVEL", "INFO")
            },
            "database": {
                "companies": company_count,
                "stock_prices": price_count,
                "engine": str(db_manager.engine.url)
            },
            "threading": {
                "active_threads": threading.active_count(),
                "main_thread": threading.main_thread().name
            },
            "runtime": {
                "uptime": time.time() - _startup_time,
                "request_count": _request_count
            }
        }
        
        logger.info("Debug info requested", 
                   companies=company_count, 
                   prices=price_count,
                   threads=threading.active_count())
        
        return debug_info
        
    except Exception as e:
        logger.error("Debug endpoint failed", error=str(e))
        raise HTTPException(status_code=500, detail=f"Debug info failed: {str(e)}")

# Basic API routes
@app.get("/api/companies")
async def get_companies(limit: int = 20, offset: int = 0, db: Session = Depends(get_db)):
    """Get list of companies with pagination"""
    try:
        logger.info(f"🔍 Companies request - Limit: {limit}, Offset: {offset}")
        
        # Get total count for pagination info
        total_count = db.query(Company).count()
        
        # Get paginated companies with ordering to ensure consistent results
        companies = db.query(Company).order_by(Company.id).offset(offset).limit(limit).all()
        
        has_more = (offset + len(companies)) < total_count
        
        # Log first and last few symbols for debugging
        symbols_debug = [c.symbol for c in companies[:5]] + (['...'] if len(companies) > 10 else []) + [c.symbol for c in companies[-5:]] if len(companies) > 5 else [c.symbol for c in companies]
        logger.info(f"📊 Companies response - Found: {len(companies)}, Total: {total_count}, HasMore: {has_more}")
        logger.info(f"🔍 Symbols returned: {symbols_debug}")
        
        return {
            "companies": [
                {
                    "id": company.id,
                    "symbol": company.symbol,
                    "name": company.name,
                    "sector": company.sector,
                    "industry": company.industry,
                    "created_at": company.created_at.isoformat() if company.created_at else None,
                    "updated_at": company.updated_at.isoformat() if company.updated_at else None
                }
                for company in companies
            ],
            "count": len(companies),
            "total": total_count,
            "offset": offset,
            "limit": limit,
            "has_more": has_more
        }
    except Exception as e:
        logger.error("Failed to get companies", error=str(e))
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/companies/{symbol}")
async def get_company(symbol: str, db: Session = Depends(get_db)):
    """Get specific company by symbol"""
    try:
        company = db.query(Company).filter(Company.symbol == symbol.upper()).first()
        if not company:
            raise HTTPException(status_code=404, detail=f"Company {symbol} not found")
        
        return {
            "id": company.id,
            "symbol": company.symbol,
            "name": company.name,
            "sector": company.sector,
            "industry": company.industry,
            "created_at": company.created_at,
            "updated_at": company.updated_at
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Failed to get company", symbol=symbol, error=str(e))
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    
    # Load environment variables
    from dotenv import load_dotenv
    load_dotenv()
    
    host = os.getenv("API_HOST", "0.0.0.0")
    port = int(os.getenv("API_PORT", 8000))
    debug = os.getenv("DEBUG", "False").lower() == "true"
    
    logger.info("Starting development server", host=host, port=port, debug=debug)
    
    uvicorn.run(
        "main:app",
        host=host,
        port=port,
        reload=debug,
        log_level="debug" if debug else "info"
    )