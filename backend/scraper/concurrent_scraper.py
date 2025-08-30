import asyncio
import threading
import time
import queue
import sys
import os
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from typing import List, Dict, Optional, Callable, Any
from enum import Enum
import structlog

# Add parent directory to path for imports
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from scraper.yahoo_finance_scraper import YahooFinanceScraper
from data.company_manager import CompanyManager
from database.database import db_manager
from database.models import ScrapingLog

logger = structlog.get_logger(__name__)

class TaskPriority(Enum):
    LOW = 1
    NORMAL = 2
    HIGH = 3
    URGENT = 4

@dataclass
class ScrapingTask:
    """Data class for scraping tasks"""
    symbol: str
    data_type: str  # 'price', 'quarterly', 'fundamentals'
    priority: TaskPriority
    period: str = "1mo"
    callback: Optional[Callable] = None
    metadata: Optional[Dict] = None
    
    def __lt__(self, other):
        """For priority queue ordering (higher priority first)"""
        return self.priority.value > other.priority.value

@dataclass 
class ScrapingResult:
    """Data class for scraping results"""
    task: ScrapingTask
    success: bool
    records_processed: int
    elapsed_time: float
    error_message: Optional[str] = None
    data: Optional[Any] = None

class ConcurrentScraper:
    """Concurrent scraper with thread pools and priority queues"""
    
    def __init__(self, 
                 max_io_workers: int = 10,
                 max_cpu_workers: int = 4,
                 rate_limit_delay: float = 0.1,
                 queue_max_size: int = 1000):
        """
        Initialize concurrent scraper
        
        Args:
            max_io_workers: Number of I/O worker threads
            max_cpu_workers: Number of CPU worker threads  
            rate_limit_delay: Delay between API requests
            queue_max_size: Maximum size of task queues
        """
        # Thread pools
        self.io_executor = ThreadPoolExecutor(max_workers=max_io_workers, thread_name_prefix="IO-Worker")
        self.cpu_executor = ThreadPoolExecutor(max_workers=max_cpu_workers, thread_name_prefix="CPU-Worker")
        
        # Priority queues for different priority levels
        self.urgent_queue = queue.PriorityQueue(maxsize=queue_max_size // 4)
        self.high_queue = queue.PriorityQueue(maxsize=queue_max_size // 4)
        self.normal_queue = queue.PriorityQueue(maxsize=queue_max_size // 2)
        self.low_queue = queue.PriorityQueue(maxsize=queue_max_size // 4)
        
        # Results queue
        self.results_queue = queue.Queue()
        
        # Configuration
        self.rate_limit_delay = rate_limit_delay
        self.max_io_workers = max_io_workers
        self.max_cpu_workers = max_cpu_workers
        
        # State tracking
        self.is_running = threading.Event()
        self.worker_threads = []
        self._shutdown_requested = threading.Event()
        
        # Statistics
        self.stats = {
            "tasks_submitted": 0,
            "tasks_completed": 0,
            "tasks_failed": 0,
            "total_processing_time": 0,
            "start_time": time.time(),
            "active_threads": 0
        }
        self.stats_lock = threading.Lock()
        
        # Scrapers (thread-local)
        self._local = threading.local()
        
        # Company manager
        self.company_manager = CompanyManager()
        
        logger.info("Concurrent scraper initialized", 
                   io_workers=max_io_workers,
                   cpu_workers=max_cpu_workers,
                   rate_limit=rate_limit_delay)
    
    def _get_scraper(self) -> YahooFinanceScraper:
        """Get thread-local scraper instance"""
        if not hasattr(self._local, 'scraper'):
            self._local.scraper = YahooFinanceScraper(rate_limit_delay=self.rate_limit_delay)
        return self._local.scraper
    
    def _get_queue_for_priority(self, priority: TaskPriority) -> queue.PriorityQueue:
        """Get the appropriate queue for given priority"""
        if priority == TaskPriority.URGENT:
            return self.urgent_queue
        elif priority == TaskPriority.HIGH:
            return self.high_queue
        elif priority == TaskPriority.NORMAL:
            return self.normal_queue
        else:
            return self.low_queue
    
    def submit_task(self, task: ScrapingTask) -> bool:
        """
        Submit a scraping task
        
        Args:
            task: ScrapingTask to submit
            
        Returns:
            True if task was submitted successfully
        """
        try:
            task_queue = self._get_queue_for_priority(task.priority)
            
            # Add task with priority as first element for sorting
            task_queue.put((task.priority.value, time.time(), task), block=False)
            
            with self.stats_lock:
                self.stats["tasks_submitted"] += 1
            
            logger.debug("Task submitted", 
                        symbol=task.symbol,
                        priority=task.priority.value,
                        queue_size=task_queue.qsize())
            
            return True
            
        except queue.Full:
            logger.error("Task queue full, rejecting task", 
                        symbol=task.symbol,
                        priority=task.priority.value)
            return False
        except Exception as e:
            logger.error("Failed to submit task", 
                        symbol=task.symbol, 
                        error=str(e))
            return False
    
    def _process_scraping_task(self, task: ScrapingTask) -> ScrapingResult:
        """
        Process a single scraping task
        
        Args:
            task: Task to process
            
        Returns:
            ScrapingResult
        """
        start_time = time.time()
        thread_name = threading.current_thread().name
        
        logger.info("Processing task", 
                   symbol=task.symbol,
                   data_type=task.data_type,
                   thread=thread_name)
        
        try:
            # Get thread-local scraper
            scraper = self._get_scraper()
            
            # Update active threads counter
            with self.stats_lock:
                self.stats["active_threads"] += 1
            
            try:
                # Process the task based on data type
                if task.data_type == "price":
                    result_data = scraper.scrape_and_save(task.symbol, task.period)
                    
                    success = result_data["success"]
                    records = result_data["records_saved"]
                    error_msg = None if success else f"No data returned for {task.symbol}"
                    
                else:
                    # Placeholder for other data types
                    logger.warning("Data type not implemented", data_type=task.data_type)
                    success = False
                    records = 0
                    error_msg = f"Data type '{task.data_type}' not implemented"
                    result_data = None
                
                elapsed_time = time.time() - start_time
                
                # Update statistics
                with self.stats_lock:
                    if success:
                        self.stats["tasks_completed"] += 1
                    else:
                        self.stats["tasks_failed"] += 1
                    self.stats["total_processing_time"] += elapsed_time
                    self.stats["active_threads"] -= 1
                
                # Create result
                result = ScrapingResult(
                    task=task,
                    success=success,
                    records_processed=records,
                    elapsed_time=elapsed_time,
                    error_message=error_msg,
                    data=result_data
                )
                
                # Call callback if provided
                if task.callback:
                    try:
                        task.callback(result)
                    except Exception as e:
                        logger.error("Callback failed", symbol=task.symbol, error=str(e))
                
                logger.info("Task completed",
                           symbol=task.symbol,
                           success=success,
                           records=records,
                           elapsed_time=f"{elapsed_time:.2f}s",
                           thread=thread_name)
                
                return result
                
            except Exception as e:
                elapsed_time = time.time() - start_time
                error_msg = str(e)
                
                with self.stats_lock:
                    self.stats["tasks_failed"] += 1
                    self.stats["total_processing_time"] += elapsed_time
                    self.stats["active_threads"] -= 1
                
                logger.error("Task processing failed",
                           symbol=task.symbol,
                           error=error_msg,
                           elapsed_time=f"{elapsed_time:.2f}s",
                           thread=thread_name)
                
                return ScrapingResult(
                    task=task,
                    success=False,
                    records_processed=0,
                    elapsed_time=elapsed_time,
                    error_message=error_msg
                )
        
        except Exception as e:
            elapsed_time = time.time() - start_time
            logger.error("Critical task processing error", 
                        symbol=task.symbol, 
                        error=str(e))
            
            return ScrapingResult(
                task=task,
                success=False,
                records_processed=0,
                elapsed_time=elapsed_time,
                error_message=f"Critical error: {str(e)}"
            )
    
    def _worker_thread(self, worker_id: int):
        """
        Worker thread that processes tasks from priority queues
        
        Args:
            worker_id: ID of this worker thread
        """
        thread_name = f"Worker-{worker_id}"
        threading.current_thread().name = thread_name
        
        logger.info("Worker thread started", worker_id=worker_id)
        
        while not self._shutdown_requested.is_set():
            try:
                # Try to get task from queues in priority order
                task = None
                
                # Try urgent queue first
                try:
                    _, _, task = self.urgent_queue.get(block=False)
                except queue.Empty:
                    # Try high priority queue
                    try:
                        _, _, task = self.high_queue.get(block=False)
                    except queue.Empty:
                        # Try normal priority queue
                        try:
                            _, _, task = self.normal_queue.get(block=False)
                        except queue.Empty:
                            # Try low priority queue
                            try:
                                _, _, task = self.low_queue.get(block=False)
                            except queue.Empty:
                                # No tasks available, wait a bit
                                time.sleep(0.1)
                                continue
                
                if task:
                    # Process the task
                    result = self._process_scraping_task(task)
                    
                    # Put result in results queue
                    try:
                        self.results_queue.put(result, block=False)
                    except queue.Full:
                        logger.warning("Results queue full, dropping result", 
                                     symbol=task.symbol)
                    
                    # Mark task as done in the appropriate queue
                    queue_for_task = self._get_queue_for_priority(task.priority)
                    queue_for_task.task_done()
            
            except Exception as e:
                logger.error("Worker thread error", worker_id=worker_id, error=str(e))
                time.sleep(1)  # Prevent tight error loop
        
        logger.info("Worker thread stopped", worker_id=worker_id)
    
    def start(self, num_workers: int = None):
        """
        Start the concurrent scraper
        
        Args:
            num_workers: Number of worker threads to start
        """
        if self.is_running.is_set():
            logger.warning("Scraper already running")
            return
        
        if num_workers is None:
            num_workers = min(self.max_io_workers, 8)  # Default to reasonable number
        
        logger.info("Starting concurrent scraper", workers=num_workers)
        
        # Clear shutdown flag
        self._shutdown_requested.clear()
        
        # Start worker threads
        for i in range(num_workers):
            worker = threading.Thread(
                target=self._worker_thread,
                args=(i,),
                daemon=True
            )
            worker.start()
            self.worker_threads.append(worker)
        
        self.is_running.set()
        logger.info("Concurrent scraper started", active_workers=len(self.worker_threads))
    
    def stop(self, timeout: float = 30.0):
        """
        Stop the concurrent scraper
        
        Args:
            timeout: Maximum time to wait for workers to finish
        """
        if not self.is_running.is_set():
            logger.warning("Scraper not running")
            return
        
        logger.info("Stopping concurrent scraper", timeout=timeout)
        
        # Signal shutdown
        self._shutdown_requested.set()
        self.is_running.clear()
        
        # Wait for workers to finish
        for worker in self.worker_threads:
            worker.join(timeout=timeout / len(self.worker_threads))
            if worker.is_alive():
                logger.warning("Worker thread did not finish gracefully", thread=worker.name)
        
        self.worker_threads.clear()
        logger.info("Concurrent scraper stopped")
    
    def scrape_symbols(self, symbols: List[str], 
                      priority: TaskPriority = TaskPriority.NORMAL,
                      period: str = "5d",
                      wait_for_completion: bool = False) -> List[ScrapingResult]:
        """
        Scrape multiple symbols concurrently
        
        Args:
            symbols: List of symbols to scrape
            priority: Priority level for tasks
            period: Time period for data
            wait_for_completion: Whether to wait for all tasks to complete
            
        Returns:
            List of ScrapingResult objects (if wait_for_completion is True)
        """
        if not self.is_running.is_set():
            logger.error("Scraper not running, call start() first")
            return []
        
        logger.info("Scraping symbols", 
                   count=len(symbols),
                   priority=priority.value,
                   period=period)
        
        # Submit tasks
        submitted_tasks = []
        for symbol in symbols:
            task = ScrapingTask(
                symbol=symbol,
                data_type="price",
                priority=priority,
                period=period
            )
            
            if self.submit_task(task):
                submitted_tasks.append(task)
        
        logger.info("Tasks submitted", submitted=len(submitted_tasks), requested=len(symbols))
        
        if not wait_for_completion:
            return []
        
        # Wait for results
        results = []
        completed_symbols = set()
        start_time = time.time()
        timeout = 300  # 5 minutes timeout
        
        while len(completed_symbols) < len(submitted_tasks):
            try:
                # Check for timeout
                if time.time() - start_time > timeout:
                    logger.error("Timeout waiting for scraping completion")
                    break
                
                # Get result (with timeout)
                result = self.results_queue.get(timeout=1.0)
                results.append(result)
                completed_symbols.add(result.task.symbol)
                
                logger.debug("Result received", 
                           symbol=result.task.symbol,
                           success=result.success,
                           remaining=len(submitted_tasks) - len(completed_symbols))
                
            except queue.Empty:
                continue
        
        logger.info("Scraping completed", 
                   completed=len(results),
                   successful=sum(1 for r in results if r.success),
                   failed=sum(1 for r in results if not r.success))
        
        return results
    
    def get_stats(self) -> Dict:
        """Get scraper statistics"""
        with self.stats_lock:
            stats = self.stats.copy()
        
        elapsed_time = time.time() - stats["start_time"]
        
        return {
            **stats,
            "elapsed_time": elapsed_time,
            "tasks_per_second": stats["tasks_completed"] / elapsed_time if elapsed_time > 0 else 0,
            "avg_processing_time": stats["total_processing_time"] / stats["tasks_completed"] if stats["tasks_completed"] > 0 else 0,
            "queue_sizes": {
                "urgent": self.urgent_queue.qsize(),
                "high": self.high_queue.qsize(), 
                "normal": self.normal_queue.qsize(),
                "low": self.low_queue.qsize()
            },
            "is_running": self.is_running.is_set(),
            "worker_threads": len(self.worker_threads)
        }
    
    def __enter__(self):
        """Context manager entry"""
        self.start()
        return self
    
    def __exit__(self, exc_type, exc_val, exc_tb):
        """Context manager exit"""
        self.stop()

# Test function
def test_concurrent_scraper():
    """Test the concurrent scraper functionality"""
    print("=" * 70)
    print("Concurrent Scraper Test")
    print("=" * 70)
    
    # Initialize company manager for test symbols
    company_manager = CompanyManager()
    
    # Get test symbols from different priority groups
    high_priority_symbols = company_manager.get_scraping_priority_symbols("high_priority")[:3]
    medium_priority_symbols = company_manager.get_scraping_priority_symbols("medium_priority")[:3]
    speculative_symbols = company_manager.get_watchlist_symbols("speculative_plays")[:2]
    
    print(f"High Priority: {high_priority_symbols}")
    print(f"Medium Priority: {medium_priority_symbols}")
    print(f"Speculative: {speculative_symbols}")
    
    # Test concurrent scraping
    with ConcurrentScraper(max_io_workers=6, max_cpu_workers=2, rate_limit_delay=0.2) as scraper:
        
        print("\n--- Testing Concurrent Scraping ---")
        
        start_time = time.time()
        
        # Submit high priority tasks
        print("Submitting high priority tasks...")
        high_results = scraper.scrape_symbols(
            high_priority_symbols,
            priority=TaskPriority.HIGH,
            period="1d",
            wait_for_completion=False
        )
        
        # Submit medium priority tasks
        print("Submitting medium priority tasks...")
        medium_results = scraper.scrape_symbols(
            medium_priority_symbols,
            priority=TaskPriority.NORMAL,
            period="1d", 
            wait_for_completion=False
        )
        
        # Submit speculative tasks
        print("Submitting speculative tasks...")
        spec_results = scraper.scrape_symbols(
            speculative_symbols,
            priority=TaskPriority.LOW,
            period="1d",
            wait_for_completion=False
        )
        
        # Wait for some processing
        print("Waiting for processing...")
        time.sleep(10)
        
        # Get statistics
        stats = scraper.get_stats()
        print(f"\n--- Statistics ---")
        print(f"Tasks Submitted: {stats['tasks_submitted']}")
        print(f"Tasks Completed: {stats['tasks_completed']}")
        print(f"Tasks Failed: {stats['tasks_failed']}")
        print(f"Active Threads: {stats['active_threads']}")
        print(f"Tasks per Second: {stats['tasks_per_second']:.2f}")
        print(f"Avg Processing Time: {stats['avg_processing_time']:.2f}s")
        print(f"Queue Sizes: {stats['queue_sizes']}")
        
        # Collect some results
        results = []
        try:
            for _ in range(min(5, stats['tasks_completed'])):
                result = scraper.results_queue.get(timeout=2.0)
                results.append(result)
        except queue.Empty:
            pass
        
        print(f"\n--- Sample Results ---")
        for result in results:
            status = "[OK]" if result.success else "[FAIL]"
            print(f"{status} {result.task.symbol}: {result.records_processed} records in {result.elapsed_time:.2f}s")
            if not result.success:
                print(f"    Error: {result.error_message}")
        
        elapsed_time = time.time() - start_time
        print(f"\nTest completed in {elapsed_time:.2f}s")
    
    print("\n" + "=" * 70)

if __name__ == "__main__":
    test_concurrent_scraper()