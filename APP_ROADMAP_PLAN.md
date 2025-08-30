# Financial Data Scraping Application - Complete Development Plan

## **Architecture Overview**

**Stack:** Python Backend + FastAPI + SQLite/PostgreSQL + React Frontend
**Deployment:** Desktop (Electron) + Web + Mobile (React Native)

---

## **1. Backend Infrastructure (Python)**

### **Core Components:**
```
backend/
├── scraper/
│   ├── concurrent_scraper.py
│   ├── sec_scraper.py
│   ├── yahoo_finance_scraper.py
│   └── quarterly_reports_scraper.py
├── database/
│   ├── models.py
│   ├── database.py
│   └── migrations/
├── api/
│   ├── routes/
│   └── main.py
├── processors/
│   ├── financial_analyzer.py
│   └── data_cleaner.py
└── scheduler/
    └── tasks.py
```

### **Required Python Libraries:**
```bash
pip install fastapi uvicorn sqlalchemy alembic
pip install aiohttp asyncio aiofiles
pip install yfinance pandas numpy
pip install beautifulsoup4 lxml
pip install playwright selenium
pip install sec-edgar-downloader
pip install celery redis  # For task queue
pip install pydantic
```

### **Threading Architecture & Concurrent Scraping:**

#### **Thread Pool Design for Data Fetching:**
```python
# concurrent_scraper.py
import asyncio
import aiohttp
import threading
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass, field
from typing import List, Dict, Optional, Callable
from queue import Queue, PriorityQueue
from datetime import datetime
import logging

@dataclass
class ScrapingTask:
    symbol: str
    data_type: str  # 'price', 'quarterly', 'fundamentals'
    priority: int
    callback: Optional[Callable] = None
    metadata: Dict = field(default_factory=dict)
    created_at: datetime = field(default_factory=datetime.now)

class ThreadSafeResultCollector:
    """Thread-safe collector for scraping results"""
    def __init__(self):
        self._results = {}
        self._lock = threading.Lock()
    
    def add_result(self, task_id: str, result: dict):
        with self._lock:
            self._results[task_id] = result
    
    def get_results(self) -> Dict:
        with self._lock:
            return self._results.copy()

class ConcurrentScraper:
    def __init__(self, max_workers=20, io_workers=10):
        # CPU-bound operations (data processing)
        self.cpu_executor = ThreadPoolExecutor(max_workers=max_workers, thread_name_prefix="cpu-worker")
        # I/O-bound operations (network requests)
        self.io_executor = ThreadPoolExecutor(max_workers=io_workers, thread_name_prefix="io-worker")
        
        # Task queues with priority support
        self.high_priority_queue = PriorityQueue()
        self.normal_priority_queue = PriorityQueue()
        
        # Result collector
        self.result_collector = ThreadSafeResultCollector()
        
        # Session management
        self.session = None
        self._session_lock = threading.Lock()
        
        # Event notification system
        self.event_callbacks = []
        self.event_lock = threading.Lock()
    
    async def get_session(self):
        """Thread-safe session creation"""
        if self.session is None:
            with self._session_lock:
                if self.session is None:
                    self.session = aiohttp.ClientSession(
                        timeout=aiohttp.ClientTimeout(total=30),
                        connector=aiohttp.TCPConnector(limit=100, limit_per_host=10)
                    )
        return self.session
    
    def submit_scraping_task(self, task: ScrapingTask) -> str:
        """Submit task to appropriate queue based on priority"""
        task_id = f"{task.symbol}_{task.data_type}_{task.created_at.timestamp()}"
        
        if task.priority > 7:  # High priority (0-10 scale)
            self.high_priority_queue.put((task.priority, task_id, task))
        else:
            self.normal_priority_queue.put((task.priority, task_id, task))
        
        return task_id
    
    async def scrape_multiple_stocks(self, tasks: List[ScrapingTask]) -> Dict:
        """Main concurrent scraping method"""
        # Submit all tasks to queues
        task_ids = [self.submit_scraping_task(task) for task in tasks]
        
        # Process high priority tasks first
        await self._process_queue(self.high_priority_queue)
        # Then process normal priority tasks
        await self._process_queue(self.normal_priority_queue)
        
        return self.result_collector.get_results()
    
    async def _process_queue(self, queue: PriorityQueue):
        """Process tasks from a priority queue"""
        active_tasks = []
        
        while not queue.empty():
            try:
                priority, task_id, task = queue.get_nowait()
                
                # Submit to appropriate executor
                if task.data_type in ['price', 'fundamentals']:
                    # I/O bound - network requests
                    future = asyncio.get_event_loop().run_in_executor(
                        self.io_executor, self._scrape_single_stock, task_id, task
                    )
                else:
                    # CPU bound - data processing
                    future = asyncio.get_event_loop().run_in_executor(
                        self.cpu_executor, self._process_financial_data, task_id, task
                    )
                
                active_tasks.append(future)
                
            except Exception as e:
                logging.error(f"Error processing task: {e}")
        
        # Wait for all tasks to complete
        if active_tasks:
            await asyncio.gather(*active_tasks, return_exceptions=True)
```

#### **Real-time Client Notification Threading Strategy:**

```python
# notification/client_manager.py
import asyncio
import threading
import websockets
import json
from typing import Dict, Set, Optional, List
from dataclasses import dataclass
from datetime import datetime
from fastapi import WebSocket
import redis.asyncio as redis

@dataclass
class NotificationEvent:
    event_type: str  # 'price_update', 'quarterly_report', 'alert'
    symbol: str
    data: Dict
    timestamp: datetime = field(default_factory=datetime.now)
    priority: int = 5  # 1-10, 10 being highest

class ClientConnection:
    """Represents a connected client with their preferences"""
    def __init__(self, websocket: WebSocket, client_id: str, subscriptions: Set[str] = None):
        self.websocket = websocket
        self.client_id = client_id
        self.subscriptions = subscriptions or set()
        self.connected_at = datetime.now()
        self.last_ping = datetime.now()

class ClientNotificationManager:
    """Manages real-time notifications to connected clients"""
    
    def __init__(self, redis_url: str = "redis://localhost:6379"):
        # Active WebSocket connections
        self.active_connections: Dict[str, ClientConnection] = {}
        self.connection_lock = threading.Lock()
        
        # Redis for pub/sub and webhook storage
        self.redis_client = None
        self.redis_url = redis_url
        
        # Background threads
        self.notification_thread = None
        self.cleanup_thread = None
        self.webhook_thread = None
        
        # Event queues
        self.notification_queue = asyncio.Queue()
        self.webhook_queue = asyncio.Queue()
        
        # Webhook storage (alternative to persistent connections)
        self.webhook_endpoints: Dict[str, Dict] = {}  # client_id -> webhook_config
        
        self._shutdown_event = threading.Event()
    
    async def start(self):
        """Start the notification manager"""
        self.redis_client = redis.from_url(self.redis_url)
        
        # Start background threads
        self.notification_thread = threading.Thread(
            target=self._run_notification_processor, 
            name="notification-processor"
        )
        self.cleanup_thread = threading.Thread(
            target=self._run_connection_cleanup, 
            name="connection-cleanup"
        )
        self.webhook_thread = threading.Thread(
            target=self._run_webhook_processor, 
            name="webhook-processor"
        )
        
        self.notification_thread.start()
        self.cleanup_thread.start()
        self.webhook_thread.start()
    
    async def connect_client(self, websocket: WebSocket, client_id: str, subscriptions: Set[str]):
        """Register a new WebSocket client connection"""
        await websocket.accept()
        
        with self.connection_lock:
            self.active_connections[client_id] = ClientConnection(
                websocket, client_id, subscriptions
            )
        
        logging.info(f"Client {client_id} connected with subscriptions: {subscriptions}")
    
    async def disconnect_client(self, client_id: str):
        """Remove client connection"""
        with self.connection_lock:
            if client_id in self.active_connections:
                del self.active_connections[client_id]
        
        logging.info(f"Client {client_id} disconnected")
    
    async def register_webhook(self, client_id: str, webhook_config: Dict):
        """Register webhook endpoint as alternative to WebSocket"""
        self.webhook_endpoints[client_id] = {
            'url': webhook_config['url'],
            'subscriptions': webhook_config.get('subscriptions', set()),
            'headers': webhook_config.get('headers', {}),
            'retry_count': webhook_config.get('retry_count', 3),
            'timeout': webhook_config.get('timeout', 10)
        }
        
        logging.info(f"Webhook registered for client {client_id}: {webhook_config['url']}")
    
    async def broadcast_event(self, event: NotificationEvent):
        """Add event to notification queue for processing"""
        await self.notification_queue.put(event)
    
    def _run_notification_processor(self):
        """Background thread to process WebSocket notifications"""
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        
        try:
            loop.run_until_complete(self._process_notifications())
        except Exception as e:
            logging.error(f"Notification processor error: {e}")
        finally:
            loop.close()
    
    async def _process_notifications(self):
        """Process notification queue and send to WebSocket clients"""
        while not self._shutdown_event.is_set():
            try:
                # Wait for notification with timeout
                event = await asyncio.wait_for(self.notification_queue.get(), timeout=1.0)
                
                # Send to WebSocket clients
                await self._send_websocket_notifications(event)
                
                # Also queue for webhook delivery
                await self.webhook_queue.put(event)
                
            except asyncio.TimeoutError:
                continue
            except Exception as e:
                logging.error(f"Error processing notification: {e}")
    
    async def _send_websocket_notifications(self, event: NotificationEvent):
        """Send notification to relevant WebSocket clients"""
        message = json.dumps({
            'event_type': event.event_type,
            'symbol': event.symbol,
            'data': event.data,
            'timestamp': event.timestamp.isoformat(),
            'priority': event.priority
        })
        
        # Get snapshot of connections to avoid holding lock during I/O
        with self.connection_lock:
            connections_to_notify = [
                conn for conn in self.active_connections.values()
                if event.symbol in conn.subscriptions or 'all' in conn.subscriptions
            ]
        
        # Send notifications concurrently
        tasks = []
        for conn in connections_to_notify:
            task = self._send_to_client(conn, message)
            tasks.append(task)
        
        if tasks:
            results = await asyncio.gather(*tasks, return_exceptions=True)
            
            # Handle failed connections
            for i, result in enumerate(results):
                if isinstance(result, Exception):
                    client_id = connections_to_notify[i].client_id
                    logging.warning(f"Failed to send to client {client_id}: {result}")
                    # Schedule for cleanup
                    asyncio.create_task(self.disconnect_client(client_id))
    
    async def _send_to_client(self, connection: ClientConnection, message: str):
        """Send message to a single client"""
        try:
            await connection.websocket.send_text(message)
            connection.last_ping = datetime.now()
        except Exception as e:
            raise e
    
    def _run_webhook_processor(self):
        """Background thread to process webhook notifications"""
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        
        try:
            loop.run_until_complete(self._process_webhooks())
        except Exception as e:
            logging.error(f"Webhook processor error: {e}")
        finally:
            loop.close()
    
    async def _process_webhooks(self):
        """Process webhook queue and deliver to registered endpoints"""
        import aiohttp
        
        async with aiohttp.ClientSession() as session:
            while not self._shutdown_event.is_set():
                try:
                    event = await asyncio.wait_for(self.webhook_queue.get(), timeout=1.0)
                    
                    # Find relevant webhook endpoints
                    relevant_endpoints = [
                        (client_id, config) for client_id, config in self.webhook_endpoints.items()
                        if event.symbol in config['subscriptions'] or 'all' in config['subscriptions']
                    ]
                    
                    # Send webhooks concurrently
                    webhook_tasks = []
                    for client_id, config in relevant_endpoints:
                        task = self._send_webhook(session, client_id, config, event)
                        webhook_tasks.append(task)
                    
                    if webhook_tasks:
                        await asyncio.gather(*webhook_tasks, return_exceptions=True)
                    
                except asyncio.TimeoutError:
                    continue
                except Exception as e:
                    logging.error(f"Error processing webhooks: {e}")
    
    async def _send_webhook(self, session: aiohttp.ClientSession, client_id: str, config: Dict, event: NotificationEvent):
        """Send webhook to a single endpoint with retry logic"""
        payload = {
            'event_type': event.event_type,
            'symbol': event.symbol,
            'data': event.data,
            'timestamp': event.timestamp.isoformat(),
            'priority': event.priority
        }
        
        for attempt in range(config['retry_count']):
            try:
                async with session.post(
                    config['url'],
                    json=payload,
                    headers=config['headers'],
                    timeout=aiohttp.ClientTimeout(total=config['timeout'])
                ) as response:
                    if response.status < 400:
                        logging.debug(f"Webhook delivered to {client_id}: {response.status}")
                        return
                    else:
                        logging.warning(f"Webhook failed for {client_id}: HTTP {response.status}")
            
            except Exception as e:
                logging.warning(f"Webhook attempt {attempt + 1} failed for {client_id}: {e}")
                
                if attempt < config['retry_count'] - 1:
                    await asyncio.sleep(2 ** attempt)  # Exponential backoff
        
        logging.error(f"All webhook attempts failed for {client_id}")
    
    def _run_connection_cleanup(self):
        """Background thread to clean up stale connections"""
        while not self._shutdown_event.is_set():
            try:
                current_time = datetime.now()
                stale_connections = []
                
                with self.connection_lock:
                    for client_id, conn in self.active_connections.items():
                        # Consider connection stale if no activity for 5 minutes
                        if (current_time - conn.last_ping).seconds > 300:
                            stale_connections.append(client_id)
                
                # Clean up stale connections
                for client_id in stale_connections:
                    asyncio.run_coroutine_threadsafe(
                        self.disconnect_client(client_id),
                        asyncio.get_event_loop()
                    )
                
                # Sleep for 60 seconds before next cleanup
                if not self._shutdown_event.wait(timeout=60):
                    continue
                    
            except Exception as e:
                logging.error(f"Connection cleanup error: {e}")
    
    async def shutdown(self):
        """Gracefully shutdown the notification manager"""
        self._shutdown_event.set()
        
        # Close all active connections
        with self.connection_lock:
            for conn in self.active_connections.values():
                try:
                    await conn.websocket.close()
                except:
                    pass
        
        # Wait for background threads
        if self.notification_thread:
            self.notification_thread.join(timeout=5)
        if self.cleanup_thread:
            self.cleanup_thread.join(timeout=5)
        if self.webhook_thread:
            self.webhook_thread.join(timeout=5)
        
        # Close Redis connection
        if self.redis_client:
            await self.redis_client.close()
```

#### **FastAPI Integration with Threading:**

```python
# api/websocket_routes.py
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Depends
from fastapi.routing import APIRouter
from typing import Set
import uuid
import asyncio
from notification.client_manager import ClientNotificationManager, NotificationEvent

router = APIRouter()

# Global notification manager instance
notification_manager = ClientNotificationManager()

@router.on_event("startup")
async def startup_event():
    """Start notification manager on app startup"""
    await notification_manager.start()

@router.on_event("shutdown")
async def shutdown_event():
    """Cleanup on app shutdown"""
    await notification_manager.shutdown()

@router.websocket("/ws/notifications/{client_id}")
async def websocket_endpoint(websocket: WebSocket, client_id: str):
    """WebSocket endpoint for real-time notifications"""
    # Get client subscriptions from query params or headers
    subscriptions = set(websocket.query_params.get("subscriptions", "").split(","))
    
    await notification_manager.connect_client(websocket, client_id, subscriptions)
    
    try:
        # Keep connection alive and handle client messages
        while True:
            # Wait for client message (ping, subscription updates, etc.)
            message = await websocket.receive_text()
            
            # Handle client messages (subscription updates, etc.)
            await handle_client_message(client_id, message)
            
    except WebSocketDisconnect:
        await notification_manager.disconnect_client(client_id)

@router.post("/api/webhooks/register")
async def register_webhook(webhook_config: dict):
    """Register webhook endpoint for notifications"""
    client_id = webhook_config.get('client_id') or str(uuid.uuid4())
    
    await notification_manager.register_webhook(client_id, webhook_config)
    
    return {"client_id": client_id, "status": "registered"}

@router.post("/api/notifications/broadcast")
async def broadcast_notification(event_data: dict):
    """Endpoint to broadcast notifications (used by scrapers)"""
    event = NotificationEvent(
        event_type=event_data['event_type'],
        symbol=event_data['symbol'],
        data=event_data['data'],
        priority=event_data.get('priority', 5)
    )
    
    await notification_manager.broadcast_event(event)
    return {"status": "broadcasted"}

async def handle_client_message(client_id: str, message: str):
    """Handle incoming client messages"""
    # Parse message and handle subscription updates, pings, etc.
    pass
```

#### **Thread Synchronization and Safety Considerations:**

```python
# core/thread_safety.py
import threading
import asyncio
from contextlib import contextmanager
from typing import Dict, Any, Optional
from dataclasses import dataclass, field
from datetime import datetime, timedelta
import weakref

@dataclass
class ThreadSafeCache:
    """Thread-safe cache with TTL support"""
    _cache: Dict[str, Any] = field(default_factory=dict)
    _timestamps: Dict[str, datetime] = field(default_factory=dict)
    _lock: threading.RLock = field(default_factory=threading.RLock)
    _ttl_seconds: int = 300  # 5 minutes default TTL
    
    def get(self, key: str) -> Optional[Any]:
        with self._lock:
            if key in self._cache:
                # Check if item has expired
                if self._is_expired(key):
                    self._remove_item(key)
                    return None
                return self._cache[key]
            return None
    
    def set(self, key: str, value: Any, ttl_seconds: Optional[int] = None):
        with self._lock:
            self._cache[key] = value
            self._timestamps[key] = datetime.now()
            if ttl_seconds:
                # Store custom TTL per item if needed
                pass
    
    def _is_expired(self, key: str) -> bool:
        if key not in self._timestamps:
            return True
        return datetime.now() - self._timestamps[key] > timedelta(seconds=self._ttl_seconds)
    
    def _remove_item(self, key: str):
        self._cache.pop(key, None)
        self._timestamps.pop(key, None)
    
    def cleanup_expired(self):
        """Remove expired items - call periodically"""
        with self._lock:
            expired_keys = [
                key for key in self._cache.keys() 
                if self._is_expired(key)
            ]
            for key in expired_keys:
                self._remove_item(key)

class ThreadSafeConnectionPool:
    """Thread-safe connection pool for database/Redis connections"""
    
    def __init__(self, factory_func, max_connections=20, timeout=30):
        self._factory_func = factory_func
        self._max_connections = max_connections
        self._timeout = timeout
        
        self._pool = []
        self._active_connections = set()
        self._lock = threading.Condition()
        self._created_count = 0
    
    @contextmanager
    def get_connection(self):
        """Get connection from pool with automatic cleanup"""
        conn = self._acquire_connection()
        try:
            yield conn
        finally:
            self._release_connection(conn)
    
    def _acquire_connection(self):
        with self._lock:
            # Try to get existing connection from pool
            if self._pool:
                conn = self._pool.pop()
                self._active_connections.add(conn)
                return conn
            
            # Create new connection if under limit
            if self._created_count < self._max_connections:
                conn = self._factory_func()
                self._created_count += 1
                self._active_connections.add(conn)
                return conn
            
            # Wait for connection to become available
            if self._lock.wait(timeout=self._timeout):
                if self._pool:
                    conn = self._pool.pop()
                    self._active_connections.add(conn)
                    return conn
            
            raise Exception("Connection pool timeout")
    
    def _release_connection(self, conn):
        with self._lock:
            if conn in self._active_connections:
                self._active_connections.remove(conn)
                self._pool.append(conn)
                self._lock.notify()

class RateLimiter:
    """Thread-safe rate limiter for API requests"""
    
    def __init__(self, requests_per_second: int = 10):
        self.requests_per_second = requests_per_second
        self.tokens = requests_per_second
        self.last_update = datetime.now()
        self._lock = threading.Lock()
    
    def acquire(self, tokens: int = 1) -> bool:
        """Try to acquire tokens, return True if successful"""
        with self._lock:
            now = datetime.now()
            elapsed = (now - self.last_update).total_seconds()
            
            # Add tokens based on elapsed time
            self.tokens = min(
                self.requests_per_second,
                self.tokens + elapsed * self.requests_per_second
            )
            self.last_update = now
            
            if self.tokens >= tokens:
                self.tokens -= tokens
                return True
            return False
    
    def wait_for_token(self, tokens: int = 1):
        """Block until tokens are available"""
        while not self.acquire(tokens):
            time.sleep(0.1)

# Global instances for application-wide use
cache = ThreadSafeCache()
rate_limiter = RateLimiter(requests_per_second=10)
```

#### **Performance and Scalability Considerations:**

```python
# core/performance_monitoring.py
import time
import threading
import psutil
import logging
from collections import deque, defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Dict, List, Optional
import asyncio

@dataclass
class PerformanceMetrics:
    """Performance metrics collection"""
    thread_count: int = 0
    memory_usage_mb: float = 0.0
    cpu_usage_percent: float = 0.0
    active_connections: int = 0
    requests_per_second: float = 0.0
    average_response_time: float = 0.0
    error_rate: float = 0.0
    timestamp: datetime = field(default_factory=datetime.now)

class PerformanceMonitor:
    """Monitor application performance and threading metrics"""
    
    def __init__(self, history_size: int = 1000):
        self.metrics_history = deque(maxlen=history_size)
        self.request_times = deque(maxlen=1000)  # Last 1000 request times
        self.error_count = 0
        self.request_count = 0
        self.start_time = datetime.now()
        
        self._lock = threading.Lock()
        self._monitor_thread = None
        self._stop_event = threading.Event()
    
    def start_monitoring(self, interval_seconds: int = 10):
        """Start background monitoring thread"""
        self._monitor_thread = threading.Thread(
            target=self._monitor_loop,
            args=(interval_seconds,),
            name="performance-monitor",
            daemon=True
        )
        self._monitor_thread.start()
    
    def stop_monitoring(self):
        """Stop background monitoring"""
        self._stop_event.set()
        if self._monitor_thread:
            self._monitor_thread.join(timeout=5)
    
    def record_request(self, response_time: float, success: bool = True):
        """Record request metrics"""
        with self._lock:
            self.request_times.append(response_time)
            self.request_count += 1
            if not success:
                self.error_count += 1
    
    def get_current_metrics(self) -> PerformanceMetrics:
        """Get current performance metrics"""
        process = psutil.Process()
        
        with self._lock:
            # Calculate average response time
            avg_response_time = (
                sum(self.request_times) / len(self.request_times)
                if self.request_times else 0.0
            )
            
            # Calculate requests per second
            uptime_seconds = (datetime.now() - self.start_time).total_seconds()
            rps = self.request_count / uptime_seconds if uptime_seconds > 0 else 0
            
            # Calculate error rate
            error_rate = (
                (self.error_count / self.request_count) * 100
                if self.request_count > 0 else 0
            )
            
            metrics = PerformanceMetrics(
                thread_count=threading.active_count(),
                memory_usage_mb=process.memory_info().rss / 1024 / 1024,
                cpu_usage_percent=process.cpu_percent(),
                requests_per_second=rps,
                average_response_time=avg_response_time,
                error_rate=error_rate
            )
        
        return metrics
    
    def _monitor_loop(self, interval_seconds: int):
        """Background monitoring loop"""
        while not self._stop_event.wait(timeout=interval_seconds):
            try:
                metrics = self.get_current_metrics()
                
                with self._lock:
                    self.metrics_history.append(metrics)
                
                # Log performance warnings
                self._check_performance_thresholds(metrics)
                
            except Exception as e:
                logging.error(f"Performance monitoring error: {e}")
    
    def _check_performance_thresholds(self, metrics: PerformanceMetrics):
        """Check for performance issues and log warnings"""
        if metrics.thread_count > 100:
            logging.warning(f"High thread count detected: {metrics.thread_count}")
        
        if metrics.memory_usage_mb > 1000:  # 1GB
            logging.warning(f"High memory usage: {metrics.memory_usage_mb:.1f}MB")
        
        if metrics.cpu_usage_percent > 80:
            logging.warning(f"High CPU usage: {metrics.cpu_usage_percent:.1f}%")
        
        if metrics.average_response_time > 5.0:  # 5 seconds
            logging.warning(f"Slow response times: {metrics.average_response_time:.2f}s")
        
        if metrics.error_rate > 5.0:  # 5% error rate
            logging.warning(f"High error rate: {metrics.error_rate:.1f}%")

# Global performance monitor instance
performance_monitor = PerformanceMonitor()

# FastAPI middleware for performance monitoring
from fastapi import Request
import time

async def performance_middleware(request: Request, call_next):
    """Middleware to track request performance"""
    start_time = time.time()
    
    try:
        response = await call_next(request)
        success = response.status_code < 400
    except Exception as e:
        success = False
        raise e
    finally:
        process_time = time.time() - start_time
        performance_monitor.record_request(process_time, success)
    
    return response
```

#### **Thread Pool Configuration and Optimization:**

```python
# core/thread_config.py
import os
import multiprocessing
from typing import Dict, Any
from dataclasses import dataclass

@dataclass
class ThreadingConfig:
    """Configuration for threading and concurrency"""
    # Scraping thread pools
    io_workers: int = min(32, (os.cpu_count() or 1) * 4)  # I/O bound operations
    cpu_workers: int = min(16, (os.cpu_count() or 1) * 2)  # CPU bound operations
    
    # Database connections
    db_pool_size: int = 20
    db_max_overflow: int = 10
    db_pool_timeout: int = 30
    
    # Redis connections
    redis_pool_size: int = 10
    redis_timeout: int = 5
    
    # WebSocket connections
    max_websocket_connections: int = 1000
    websocket_ping_interval: int = 30
    websocket_ping_timeout: int = 10
    
    # Rate limiting
    api_rate_limit: int = 100  # requests per second
    scraping_rate_limit: int = 10  # requests per second for external APIs
    
    # Performance thresholds
    max_memory_mb: int = 2048  # 2GB
    max_cpu_percent: float = 80.0
    max_response_time: float = 5.0
    
    # Background task configuration
    notification_queue_size: int = 10000
    webhook_queue_size: int = 5000
    cleanup_interval: int = 300  # 5 minutes
    
    @classmethod
    def from_environment(cls) -> 'ThreadingConfig':
        """Create configuration from environment variables"""
        return cls(
            io_workers=int(os.getenv('IO_WORKERS', cls.io_workers)),
            cpu_workers=int(os.getenv('CPU_WORKERS', cls.cpu_workers)),
            db_pool_size=int(os.getenv('DB_POOL_SIZE', cls.db_pool_size)),
            max_websocket_connections=int(os.getenv('MAX_WEBSOCKET_CONNECTIONS', cls.max_websocket_connections)),
            api_rate_limit=int(os.getenv('API_RATE_LIMIT', cls.api_rate_limit)),
            # ... other environment variable mappings
        )

# Example usage in application initialization
def setup_threading_architecture():
    """Setup the complete threading architecture"""
    config = ThreadingConfig.from_environment()
    
    # Initialize scraper with configured thread pools
    scraper = ConcurrentScraper(
        max_workers=config.cpu_workers,
        io_workers=config.io_workers
    )
    
    # Initialize notification manager
    notification_manager = ClientNotificationManager(
        redis_url=os.getenv('REDIS_URL', 'redis://localhost:6379')
    )
    
    # Initialize performance monitoring
    performance_monitor.start_monitoring(interval_seconds=30)
    
    # Setup database connection pool
    # (configuration would be used in SQLAlchemy engine creation)
    
    return {
        'scraper': scraper,
        'notification_manager': notification_manager,
        'performance_monitor': performance_monitor,
        'config': config
    }
```

---

## **Threading Architecture Summary**

### **Key Components:**

1. **Concurrent Scraper**: Dual thread pools for I/O and CPU-bound operations with priority queues
2. **Client Notification Manager**: Supports both WebSocket persistent connections and webhook alternatives
3. **Thread-Safe Utilities**: Connection pooling, caching, and rate limiting
4. **Performance Monitoring**: Real-time metrics collection and alerting
5. **FastAPI Integration**: Middleware and endpoints for real-time features

### **Threading Strategy Benefits:**

- **Scalability**: Separate thread pools prevent I/O blocking CPU operations
- **Reliability**: Webhook fallback ensures delivery without persistent connections
- **Performance**: Thread-safe caching and connection pooling optimize resource usage
- **Monitoring**: Real-time performance tracking enables proactive optimization
- **Flexibility**: Priority queues ensure critical market data gets processed first

### **Production Considerations:**

- Use Redis for distributed pub/sub across multiple server instances
- Implement circuit breakers for external API calls
- Configure thread pool sizes based on server resources
- Monitor thread exhaustion and connection leaks
- Use async patterns where possible to reduce thread overhead

---

## **2. Database Design (SQLite for local, PostgreSQL for production)**

### **Database Schema:**
```sql
-- Companies table
CREATE TABLE companies (
    id INTEGER PRIMARY KEY,
    symbol VARCHAR(10) UNIQUE,
    name VARCHAR(200),
    sector VARCHAR(100),
    industry VARCHAR(100),
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);

-- Stock prices table
CREATE TABLE stock_prices (
    id INTEGER PRIMARY KEY,
    company_id INTEGER,
    date DATE,
    open_price DECIMAL(10,2),
    close_price DECIMAL(10,2),
    high_price DECIMAL(10,2),
    low_price DECIMAL(10,2),
    volume BIGINT,
    FOREIGN KEY (company_id) REFERENCES companies(id)
);

-- Quarterly reports table
CREATE TABLE quarterly_reports (
    id INTEGER PRIMARY KEY,
    company_id INTEGER,
    quarter VARCHAR(6), -- '2024Q1'
    revenue DECIMAL(15,2),
    net_income DECIMAL(15,2),
    eps DECIMAL(8,4),
    total_assets DECIMAL(15,2),
    total_debt DECIMAL(15,2),
    report_url VARCHAR(500),
    filed_date DATE,
    FOREIGN KEY (company_id) REFERENCES companies(id)
);

-- Financial ratios (preprocessed data)
CREATE TABLE financial_ratios (
    id INTEGER PRIMARY KEY,
    company_id INTEGER,
    quarter VARCHAR(6),
    pe_ratio DECIMAL(8,4),
    debt_to_equity DECIMAL(8,4),
    roe DECIMAL(8,4),
    roa DECIMAL(8,4),
    profit_margin DECIMAL(8,4),
    FOREIGN KEY (company_id) REFERENCES companies(id)
);
```

### **Database Setup (SQLAlchemy):**
```python
# database/models.py
from sqlalchemy import Column, Integer, String, DateTime, Decimal, ForeignKey
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship

Base = declarative_base()

class Company(Base):
    __tablename__ = "companies"
    id = Column(Integer, primary_key=True)
    symbol = Column(String(10), unique=True)
    name = Column(String(200))
    # ... other fields
    
    stock_prices = relationship("StockPrice", back_populates="company")
    quarterly_reports = relationship("QuarterlyReport", back_populates="company")
```

---

## **3. Data Processing & Analysis**

### **Financial Data Processor:**
```python
# processors/financial_analyzer.py
import pandas as pd
import numpy as np

class FinancialAnalyzer:
    def calculate_ratios(self, financial_data):
        # PE Ratio, Debt-to-Equity, ROE, ROA, etc.
        pass
    
    def trend_analysis(self, quarterly_data):
        # Growth trends, seasonality analysis
        pass
    
    def benchmark_analysis(self, company_data, sector_data):
        # Compare against sector averages
        pass
```

---

## **4. API Layer (FastAPI)**

### **API Structure:**
```python
# api/main.py
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Financial Data API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure for production
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/companies")
async def get_companies():
    pass

@app.get("/api/companies/{symbol}/quarterly")
async def get_quarterly_data(symbol: str):
    pass

@app.get("/api/companies/{symbol}/analysis")
async def get_financial_analysis(symbol: str):
    pass
```

---

## **5. Frontend - Cross-Platform Solution**

### **Option A: React + Electron (Desktop) + React Native (Mobile)**

### **Project Structure:**
```
frontend/
├── web/                    # React web app
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   └── services/
│   └── package.json
├── desktop/                # Electron wrapper
│   ├── main.js
│   └── package.json
├── mobile/                 # React Native
│   ├── src/
│   └── package.json
└── shared/                 # Shared components/utils
    └── components/
```

### **Core Frontend Features:**
```javascript
// Key components needed
- Dashboard (overview of all stocks)
- Company Detail View
- Quarterly Reports Viewer
- Charts & Graphs (using Chart.js or Recharts)
- Data Export functionality
- Search & Filter
- Settings/Configuration
```

### **Required Frontend Libraries:**
```bash
# Web/Desktop
npm install react react-dom
npm install @tanstack/react-query  # Data fetching
npm install recharts  # Charts
npm install @mui/material  # UI components
npm install axios

# Desktop (Electron)
npm install electron electron-builder

# Mobile (React Native)
npm install react-native
npm install @react-navigation/native
npm install react-native-chart-kit
```

---

## **6. Task Scheduling & Background Jobs**

### **Scheduler Setup (Celery + Redis):**
```python
# scheduler/tasks.py
from celery import Celery

app = Celery('financial_scraper')

@app.task
def scrape_daily_prices():
    # Run daily at market close
    pass

@app.task
def scrape_quarterly_reports():
    # Run weekly to check for new filings
    pass

@app.task
def calculate_financial_ratios():
    # Run after new data is scraped
    pass
```

### **Cron Schedule:**
```bash
# Daily price updates
0 18 * * 1-5  # 6 PM weekdays (after market close)

# Weekly quarterly report checks
0 9 * * 1     # 9 AM Mondays

# Monthly full data refresh
0 2 1 * *     # 2 AM first day of month
```

---

## **7. Development Phases**

### **Phase 1 (Foundation - 2-3 weeks)**
- ✅ Database design and setup
- ✅ Basic scraper for stock prices (Yahoo Finance)
- ✅ Simple FastAPI with basic endpoints
- ✅ Basic React frontend with dashboard

### **Phase 2 (Core Features - 3-4 weeks)**
- ✅ SEC EDGAR quarterly report scraper
- ✅ Concurrent scraping implementation
- ✅ Data processing and ratio calculations
- ✅ Enhanced frontend with charts

### **Phase 3 (Advanced Features - 2-3 weeks)**
- ✅ Background task scheduling
- ✅ Advanced analytics and comparisons
- ✅ Desktop app (Electron packaging)
- ✅ Mobile app basics

### **Phase 4 (Polish & Deploy - 1-2 weeks)**
- ✅ Error handling and logging
- ✅ Performance optimization
- ✅ Testing and bug fixes
- ✅ Documentation

---

## **8. Deployment & Distribution**

### **Local Development:**
```bash
# Backend
cd backend && uvicorn api.main:app --reload

# Frontend
cd frontend/web && npm start

# Desktop
cd frontend/desktop && npm run electron-dev
```

### **Production Deployment:**
```bash
# Docker containers for backend
# Static hosting for web app (Netlify/Vercel)
# Electron builder for desktop distribution
# App store deployment for mobile
```

---

## **9. Performance Considerations**

### **Concurrency Strategy:**
- **API Rate Limits:** Respect SEC EDGAR (10 requests/second), Yahoo Finance limits
- **Database Connection Pooling:** SQLAlchemy pool configuration
- **Caching:** Redis for frequently accessed data
- **Batch Processing:** Group similar scraping tasks

### **Monitoring:**
- **Logging:** Structured logging with rotation
- **Error Tracking:** Sentry integration
- **Performance Metrics:** Database query monitoring

Would you like me to elaborate on any specific section or provide detailed code examples for particular components?