import json
import os
import sys
from typing import List, Dict, Optional, Set
from dataclasses import dataclass
from enum import Enum
import structlog

# Add parent directory to path for imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database.database import db_manager
from database.models import Company

logger = structlog.get_logger(__name__)

class VolatilityLevel(Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    VERY_HIGH = "very_high"
    EXTREME = "extreme"

class InterestLevel(Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    VERY_HIGH = "very_high"
    EXTREME = "extreme"

class MarketCapCategory(Enum):
    SMALL_CAP = "small_cap"
    MID_CAP = "mid_cap"
    LARGE_CAP = "large_cap"
    MEGA_CAP = "mega_cap"

@dataclass
class CompanyInfo:
    """Company information data class"""
    symbol: str
    name: str
    sector: str
    industry: str
    market_cap_category: MarketCapCategory
    volatility: VolatilityLevel
    trending_score: int  # 1-10 scale
    interest_level: InterestLevel
    classification_tags: List[str]
    description: str
    market_cap_range: str
    avg_daily_volume: str

class CompanyManager:
    """Manager class for company classifications and metadata"""
    
    def __init__(self, classification_file: str = None):
        """
        Initialize company manager
        
        Args:
            classification_file: Path to classification JSON file
        """
        if classification_file is None:
            # Default to file in same directory
            current_dir = os.path.dirname(os.path.abspath(__file__))
            classification_file = os.path.join(current_dir, "companies_classification.json")
        
        self.classification_file = classification_file
        self.data = self._load_classification_data()
        self.companies = self._parse_companies()
    
    def _load_classification_data(self) -> Dict:
        """Load classification data from JSON file"""
        try:
            with open(self.classification_file, 'r', encoding='utf-8') as f:
                data = json.load(f)
                logger.info("Company classification data loaded", 
                           companies_count=len(data.get("companies", {})),
                           groups_count=len(data.get("groups", {})))
                return data
        except Exception as e:
            logger.error("Failed to load classification data", 
                        file=self.classification_file, 
                        error=str(e))
            return {"companies": {}, "groups": {}, "watchlists": {}, "scraping_priorities": {}}
    
    def _parse_companies(self) -> Dict[str, CompanyInfo]:
        """Parse companies data into CompanyInfo objects"""
        companies = {}
        
        for symbol, data in self.data.get("companies", {}).items():
            try:
                company_info = CompanyInfo(
                    symbol=symbol,
                    name=data["name"],
                    sector=data["sector"],
                    industry=data["industry"],
                    market_cap_category=MarketCapCategory(data["market_cap_category"]),
                    volatility=VolatilityLevel(data["volatility"]),
                    trending_score=data["trending_score"],
                    interest_level=InterestLevel(data["interest_level"]),
                    classification_tags=data["classification_tags"],
                    description=data["description"],
                    market_cap_range=data["market_cap_range"],
                    avg_daily_volume=data["avg_daily_volume"]
                )
                companies[symbol] = company_info
                
            except Exception as e:
                logger.error("Failed to parse company data", symbol=symbol, error=str(e))
                continue
        
        logger.info("Companies parsed", count=len(companies))
        return companies
    
    def get_company(self, symbol: str) -> Optional[CompanyInfo]:
        """Get company information by symbol"""
        return self.companies.get(symbol.upper())
    
    def get_companies_by_sector(self, sector: str) -> List[CompanyInfo]:
        """Get all companies in a specific sector"""
        return [
            company for company in self.companies.values()
            if company.sector.lower() == sector.lower()
        ]
    
    def get_companies_by_volatility(self, volatility: VolatilityLevel) -> List[CompanyInfo]:
        """Get companies by volatility level"""
        return [
            company for company in self.companies.values()
            if company.volatility == volatility
        ]
    
    def get_companies_by_tags(self, tags: List[str]) -> List[CompanyInfo]:
        """Get companies that have any of the specified tags"""
        tag_set = set(tag.lower() for tag in tags)
        return [
            company for company in self.companies.values()
            if any(tag.lower() in tag_set for tag in company.classification_tags)
        ]
    
    def get_group_symbols(self, group_name: str) -> List[str]:
        """Get symbols for a specific group"""
        groups = self.data.get("groups", {})
        if group_name in groups:
            return groups[group_name]["symbols"]
        return []
    
    def get_watchlist_symbols(self, watchlist_name: str) -> List[str]:
        """Get symbols for a specific watchlist"""
        watchlists = self.data.get("watchlists", {})
        if watchlist_name in watchlists:
            return watchlists[watchlist_name]["symbols"]
        return []
    
    def get_scraping_priority_symbols(self, priority: str) -> List[str]:
        """Get symbols for a specific scraping priority level"""
        priorities = self.data.get("scraping_priorities", {})
        if priority in priorities:
            return priorities[priority]["symbols"]
        return []
    
    def get_high_interest_symbols(self, min_interest: InterestLevel = InterestLevel.HIGH) -> List[str]:
        """Get symbols of companies with high interest level"""
        interest_levels = {
            InterestLevel.LOW: 1,
            InterestLevel.MEDIUM: 2,
            InterestLevel.HIGH: 3,
            InterestLevel.VERY_HIGH: 4,
            InterestLevel.EXTREME: 5
        }
        
        min_score = interest_levels[min_interest]
        
        return [
            symbol for symbol, company in self.companies.items()
            if interest_levels[company.interest_level] >= min_score
        ]
    
    def get_trending_symbols(self, min_trending_score: int = 7) -> List[str]:
        """Get symbols of trending companies"""
        return [
            symbol for symbol, company in self.companies.items()
            if company.trending_score >= min_trending_score
        ]
    
    def bulk_insert_companies_to_db(self) -> Dict:
        """Insert all companies from classification into database"""
        results = {
            "inserted": 0,
            "updated": 0,
            "failed": 0,
            "errors": []
        }
        
        try:
            with db_manager.session_scope() as session:
                for symbol, company_info in self.companies.items():
                    try:
                        # Check if company already exists
                        existing = session.query(Company).filter(Company.symbol == symbol).first()
                        
                        if existing:
                            # Update existing company
                            existing.name = company_info.name
                            existing.sector = company_info.sector
                            existing.industry = company_info.industry
                            results["updated"] += 1
                            
                            logger.info("Company updated", symbol=symbol)
                            
                        else:
                            # Create new company
                            new_company = Company(
                                symbol=symbol,
                                name=company_info.name,
                                sector=company_info.sector,
                                industry=company_info.industry
                            )
                            session.add(new_company)
                            results["inserted"] += 1
                            
                            logger.info("Company inserted", symbol=symbol)
                    
                    except Exception as e:
                        error_msg = f"Failed to process {symbol}: {str(e)}"
                        results["errors"].append(error_msg)
                        results["failed"] += 1
                        logger.error("Company processing failed", symbol=symbol, error=str(e))
                        continue
        
        except Exception as e:
            logger.error("Bulk insert failed", error=str(e))
            results["errors"].append(f"Bulk operation failed: {str(e)}")
        
        logger.info("Bulk company insert completed", **{k: v for k, v in results.items() if k != "errors"})
        return results
    
    def get_statistics(self) -> Dict:
        """Get statistics about the company classifications"""
        stats = {
            "total_companies": len(self.companies),
            "by_sector": {},
            "by_volatility": {},
            "by_interest_level": {},
            "by_market_cap": {},
            "trending_distribution": {},
            "groups": len(self.data.get("groups", {})),
            "watchlists": len(self.data.get("watchlists", {})),
            "scraping_priorities": len(self.data.get("scraping_priorities", {}))
        }
        
        # Sector distribution
        for company in self.companies.values():
            stats["by_sector"][company.sector] = stats["by_sector"].get(company.sector, 0) + 1
        
        # Volatility distribution
        for company in self.companies.values():
            vol = company.volatility.value
            stats["by_volatility"][vol] = stats["by_volatility"].get(vol, 0) + 1
        
        # Interest level distribution
        for company in self.companies.values():
            interest = company.interest_level.value
            stats["by_interest_level"][interest] = stats["by_interest_level"].get(interest, 0) + 1
        
        # Market cap distribution
        for company in self.companies.values():
            cap = company.market_cap_category.value
            stats["by_market_cap"][cap] = stats["by_market_cap"].get(cap, 0) + 1
        
        # Trending score distribution
        for company in self.companies.values():
            score_range = f"{company.trending_score}-{company.trending_score}"
            stats["trending_distribution"][score_range] = stats["trending_distribution"].get(score_range, 0) + 1
        
        return stats

# Test function
def test_company_manager():
    """Test the company manager functionality"""
    print("=" * 60)
    print("Company Manager Test")
    print("=" * 60)
    
    # Initialize manager
    manager = CompanyManager()
    
    # Test getting company info
    test_symbols = ["AAPL", "TSLA", "NVDA", "GME"]
    
    print("--- Company Information ---")
    for symbol in test_symbols:
        company = manager.get_company(symbol)
        if company:
            print(f"{symbol}: {company.name}")
            print(f"  Sector: {company.sector}")
            print(f"  Volatility: {company.volatility.value}")
            print(f"  Interest: {company.interest_level.value}")
            print(f"  Trending Score: {company.trending_score}")
            print(f"  Tags: {', '.join(company.classification_tags[:3])}...")
            print()
    
    # Test groups
    print("--- Groups ---")
    for group_name in ["meme_stocks", "mega_cap_tech", "ai_semiconductor"]:
        symbols = manager.get_group_symbols(group_name)
        print(f"{group_name}: {', '.join(symbols)}")
    
    # Test watchlists
    print("\n--- Watchlists ---")
    for watchlist in ["most_active", "speculative_plays"]:
        symbols = manager.get_watchlist_symbols(watchlist)
        print(f"{watchlist}: {', '.join(symbols)}")
    
    # Test statistics
    print("\n--- Statistics ---")
    stats = manager.get_statistics()
    print(f"Total Companies: {stats['total_companies']}")
    print(f"Sectors: {len(stats['by_sector'])}")
    print(f"Most common sector: {max(stats['by_sector'].items(), key=lambda x: x[1])}")
    print(f"High interest companies: {len(manager.get_high_interest_symbols())}")
    print(f"Trending companies (7+): {len(manager.get_trending_symbols())}")
    
    # Test database insertion
    print("\n--- Database Insertion Test ---")
    result = manager.bulk_insert_companies_to_db()
    print(f"Inserted: {result['inserted']}")
    print(f"Updated: {result['updated']}")
    print(f"Failed: {result['failed']}")
    if result['errors']:
        print(f"Errors: {result['errors'][:3]}...")  # Show first 3 errors
    
    print("\n" + "=" * 60)

if __name__ == "__main__":
    test_company_manager()