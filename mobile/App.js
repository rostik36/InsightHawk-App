import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Alert, Modal, ScrollView, Dimensions, Platform } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { StatusBar } from 'expo-status-bar';
// Charts removed due to web compatibility issues

const Stack = createStackNavigator();
const screenWidth = Dimensions.get("window").width;

// Simple API service
const API_BASE_URL = 'http://127.0.0.1:8000';

const apiService = {
  async getCompanies(limit = 20, offset = 0) {
    try {
      const url = `${API_BASE_URL}/api/companies?limit=${limit}&offset=${offset}`;
      console.log('🌐 Fetching companies:', url);
      
      const response = await fetch(url);
      console.log('🌐 Response status:', response.status, response.statusText);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('🌐 Response error:', errorText);
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }
      
      const data = await response.json();
      console.log('📦 Received data:', {
        companies: data.companies?.length || 0,
        total: data.total,
        offset: data.offset,
        hasMore: data.has_more,
        rawData: data
      });
      
      // Validate the response structure
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid response format - not an object');
      }
      
      if (!Array.isArray(data.companies)) {
        console.warn('⚠️ Companies is not an array:', typeof data.companies, data.companies);
        data.companies = [];
      }
      
      return data;
    } catch (error) {
      console.error('❌ API Error:', error);
      console.error('❌ Error type:', typeof error);
      console.error('❌ Error message:', error.message);
      throw error;
    }
  },

  async getHealth() {
    try {
      const response = await fetch(`${API_BASE_URL}/health`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.json();
    } catch (error) {
      console.error('Health Check Error:', error);
      throw error;
    }
  }
};

// Hamburger Menu Component
const HamburgerMenu = ({ navigation, isVisible, setMenuVisible }) => {
  const menuItems = [
    { title: 'Dashboard', screen: 'Home', icon: '📊' },
    { title: 'Stocks', screen: 'Stocks', icon: '📈' },
    { title: 'Charts', screen: 'Charts', icon: '📉' },
    { title: 'Events', screen: 'Events', icon: '📰' },
    { title: 'Portfolio', screen: 'Portfolio', icon: '💼' },
    { title: 'Settings', screen: 'Settings', icon: '⚙️' },
  ];

  const navigateToScreen = (screenName) => {
    navigation.navigate(screenName);
    setMenuVisible(false);
  };

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={isVisible}
      onRequestClose={() => setMenuVisible(false)}
    >
      <View style={styles.modalOverlay}>
        <TouchableOpacity 
          style={styles.modalBackground} 
          onPress={() => setMenuVisible(false)}
        />
        <View style={styles.menuContainer}>
          <View style={styles.menuHeader}>
            <Text style={styles.menuTitle}>InsightHawk</Text>
            <TouchableOpacity 
              onPress={() => setMenuVisible(false)}
              style={styles.closeButton}
            >
              <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>
          </View>
          
          <ScrollView style={styles.menuItems}>
            {menuItems.map((item, index) => (
              <TouchableOpacity
                key={index}
                style={styles.menuItem}
                onPress={() => navigateToScreen(item.screen)}
              >
                <Text style={styles.menuIcon}>{item.icon}</Text>
                <Text style={styles.menuItemText}>{item.title}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// Header Component with Hamburger
const HeaderWithMenu = ({ navigation, title }) => {
  const [menuVisible, setMenuVisible] = useState(false);

  return (
    <View style={styles.headerContainer}>
      <TouchableOpacity 
        style={styles.menuButton}
        onPress={() => setMenuVisible(true)}
      >
        <Text style={styles.menuButtonText}>☰</Text>
      </TouchableOpacity>
      <Text style={styles.headerTitle}>{title}</Text>
      <View style={styles.headerSpacer} />
      
      <HamburgerMenu 
        navigation={navigation}
        isVisible={menuVisible}
        setMenuVisible={setMenuVisible}
      />
    </View>
  );
};

// Home Screen
function HomeScreen({ navigation }) {
  const [healthStatus, setHealthStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const checkHealth = async () => {
    try {
      setLoading(true);
      setError(null);
      const health = await apiService.getHealth();
      setHealthStatus(health);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  const onRefresh = () => {
    checkHealth();
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Connection Error: {error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={onRefresh}>
          <Text style={styles.retryButtonText}>Retry Connection</Text>
        </TouchableOpacity>
        <Text style={styles.helpText}>
          Make sure your backend server is running at:
          {'\n'}http://127.0.0.1:8000
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <HeaderWithMenu navigation={navigation} title="Dashboard" />
      
      <View style={styles.statusCard}>
        <Text style={styles.cardTitle}>Backend Status</Text>
        <Text style={[styles.status, { color: healthStatus?.status === 'healthy' ? '#4CAF50' : '#F44336' }]}>
          {healthStatus?.status || 'Unknown'}
        </Text>
        <Text style={styles.detail}>
          Companies in DB: {healthStatus?.components?.database?.companies || 'N/A'}
        </Text>
        <Text style={styles.detail}>
          Uptime: {healthStatus?.uptime ? Math.round(healthStatus.uptime) + 's' : 'N/A'}
        </Text>
      </View>

      <TouchableOpacity style={styles.refreshButton} onPress={onRefresh}>
        <Text style={styles.refreshButtonText}>Refresh Status</Text>
      </TouchableOpacity>
    </View>
  );
}

// Charts Screen - Simple Mock Charts
function ChartsScreen({ navigation }) {
  const [chartData] = useState([
    { quarter: "Q1", earnings: 13000, height: 60 },
    { quarter: "Q2", earnings: 16500, height: 80 },
    { quarter: "Q3", earnings: 14250, height: 70 },
    { quarter: "Q4", earnings: 19000, height: 95 }
  ]);

  const [metrics] = useState({
    totalRevenue: "$2.1M",
    growth: "+15.3%",
    activeUsers: "45.2K",
    conversion: "3.2%"
  });

  const SimpleBarChart = ({ data, title }) => (
    <View style={styles.chartContainer}>
      <Text style={styles.chartTitle}>{title}</Text>
      <View style={styles.barChartContainer}>
        {data.map((item, index) => (
          <View key={index} style={styles.barChartItem}>
            <View style={[styles.bar, { height: item.height, backgroundColor: '#2196F3' }]} />
            <Text style={styles.barLabel}>{item.quarter}</Text>
            <Text style={styles.barValue}>${(item.earnings / 1000).toFixed(0)}k</Text>
          </View>
        ))}
      </View>
    </View>
  );

  const MetricCard = ({ title, value, change, color = '#4CAF50' }) => (
    <View style={styles.metricCard}>
      <Text style={styles.metricTitle}>{title}</Text>
      <Text style={styles.metricValue}>{value}</Text>
      {change && (
        <Text style={[styles.metricChange, { color }]}>{change}</Text>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <HeaderWithMenu navigation={navigation} title="Charts & Analytics" />
      <ScrollView style={styles.content}>
        <View style={styles.metricsRow}>
          <MetricCard title="Revenue" value={metrics.totalRevenue} change={metrics.growth} />
          <MetricCard title="Users" value={metrics.activeUsers} change="+8.2%" />
        </View>
        
        <View style={styles.metricsRow}>
          <MetricCard title="Conversion" value={metrics.conversion} change="+0.3%" />
          <MetricCard title="Growth" value="12.5%" change="-2.1%" color="#F44336" />
        </View>

        <SimpleBarChart data={chartData} title="Quarterly Earnings" />
        
        <View style={styles.chartContainer}>
          <Text style={styles.chartTitle}>Stock Performance</Text>
          <View style={styles.stockChart}>
            <View style={styles.stockLine} />
            <Text style={styles.stockTrend}>📈 Trending upward (+5.2% this week)</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// Events Screen
function EventsScreen({ navigation }) {
  const [events] = useState([
    { id: 1, title: "Market Opens Higher", time: "09:30 AM", type: "Market", color: "#4CAF50" },
    { id: 2, title: "Fed Rate Decision", time: "02:00 PM", type: "Economic", color: "#FF9800" },
    { id: 3, title: "Apple Earnings Report", time: "04:00 PM", type: "Earnings", color: "#2196F3" },
    { id: 4, title: "GDP Release", time: "Tomorrow", type: "Economic", color: "#9C27B0" },
    { id: 5, title: "Oil Prices Surge", time: "11:45 AM", type: "Commodities", color: "#F44336" }
  ]);

  const renderEvent = ({ item }) => (
    <View style={[styles.eventCard, { borderLeftColor: item.color }]}>
      <View style={styles.eventHeader}>
        <Text style={styles.eventTitle}>{item.title}</Text>
        <Text style={styles.eventTime}>{item.time}</Text>
      </View>
      <View style={[styles.eventType, { backgroundColor: item.color }]}>
        <Text style={styles.eventTypeText}>{item.type}</Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <HeaderWithMenu navigation={navigation} title="Market Events" />
      <View style={styles.content}>
        <Text style={styles.sectionTitle}>Today's Events</Text>
        <FlatList
          data={events}
          renderItem={renderEvent}
          keyExtractor={(item) => item.id.toString()}
          style={styles.eventsList}
        />
      </View>
    </View>
  );
}

// Portfolio Screen
function PortfolioScreen({ navigation }) {
  const [portfolio] = useState([
    { symbol: "AAPL", shares: 10, price: 175.50, change: "+2.3%" },
    { symbol: "GOOGL", shares: 5, price: 2745.20, change: "-1.2%" },
    { symbol: "MSFT", shares: 8, price: 365.80, change: "+0.8%" },
    { symbol: "TSLA", shares: 3, price: 245.60, change: "+5.7%" }
  ]);

  const totalValue = portfolio.reduce((sum, item) => sum + (item.shares * item.price), 0);

  const renderHolding = ({ item }) => (
    <View style={styles.holdingCard}>
      <View style={styles.holdingHeader}>
        <Text style={styles.holdingSymbol}>{item.symbol}</Text>
        <Text style={[styles.holdingChange, { 
          color: item.change.startsWith('+') ? '#4CAF50' : '#F44336' 
        }]}>
          {item.change}
        </Text>
      </View>
      <Text style={styles.holdingShares}>{item.shares} shares</Text>
      <Text style={styles.holdingValue}>${(item.shares * item.price).toLocaleString()}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <HeaderWithMenu navigation={navigation} title="Portfolio" />
      <View style={styles.content}>
        <View style={styles.portfolioSummary}>
          <Text style={styles.portfolioTitle}>Total Value</Text>
          <Text style={styles.portfolioValue}>${totalValue.toLocaleString()}</Text>
        </View>
        
        <Text style={styles.sectionTitle}>Holdings</Text>
        <FlatList
          data={portfolio}
          renderItem={renderHolding}
          keyExtractor={(item) => item.symbol}
          style={styles.holdingsList}
        />
      </View>
    </View>
  );
}

// Stocks Screen
function StocksScreen({ navigation }) {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [total, setTotal] = useState(0);
  const flatListRef = useRef(null);

  const fetchCompanies = async (reset = false, currentCount = null) => {
    try {
      setError(null);
      // Use the passed currentCount or get it from state
      const offset = reset ? 0 : (currentCount !== null ? currentCount : companies.length);
      console.log('📋 Fetching companies - Reset:', reset, 'Offset:', offset, 'Current count:', companies.length, 'Passed count:', currentCount);
      
      const response = await apiService.getCompanies(20, offset);
      
      if (reset) {
        console.log('🔄 Resetting companies list');
        setCompanies(response.companies || []);
      } else {
        console.log('➕ Adding to companies list - Adding:', response.companies?.length, 'Previous:', companies.length);
        console.log('📝 Current companies before update:', companies.map(c => c.symbol));
        console.log('📝 New companies to add:', response.companies?.map(c => c.symbol) || []);
        
        setCompanies(prev => {
          const newList = [...prev, ...(response.companies || [])];
          console.log('📝 Updated companies list length:', newList.length);
          console.log('📝 First 5 symbols:', newList.slice(0, 5).map(c => c.symbol));
          console.log('📝 Last 5 symbols:', newList.slice(-5).map(c => c.symbol));
          return newList;
        });
      }
      
      setHasMore(response.has_more || false);
      setTotal(response.total || 0);
      console.log('📊 State updated - HasMore:', response.has_more, 'Total:', response.total);
    } catch (err) {
      console.error('❌ fetchCompanies error:', err);
      setError(err.message);
      if (reset) {
        Alert.alert('Error', 'Failed to load companies: ' + err.message);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  };

  const loadMoreCompanies = async () => {
    console.log('🔄🔄🔄 LOAD MORE COMPANIES CALLED', {
      loadingMore,
      hasMore,
      companiesLength: companies.length,
      total,
      timestamp: new Date().toLocaleTimeString()
    });
    
    if (loadingMore || !hasMore) {
      console.log('⚠️⚠️⚠️ LOAD MORE BLOCKED', {
        reason: loadingMore ? 'Already loading' : 'No more data',
        loadingMore,
        hasMore
      });
      return;
    }
    
    console.log('✅✅✅ STARTING LOAD MORE COMPANIES');
    setLoadingMore(true);
    
    try {
      const currentOffset = companies.length;
      console.log('🔗 BACKEND REQUEST - Sending request with offset:', currentOffset);
      
      const response = await apiService.getCompanies(20, currentOffset);
      
      console.log('📦 BACKEND RESPONSE:', {
        newCompanies: response.companies?.length || 0,
        hasMore: response.has_more,
        total: response.total,
        offset: response.offset
      });
      
      if (response.companies && response.companies.length > 0) {
        setCompanies(prev => {
          // Create a Set of existing symbols for fast lookup
          const existingSymbols = new Set(prev.map(company => company.symbol));
          
          // Filter out duplicates
          const newCompanies = response.companies.filter(company => {
            if (existingSymbols.has(company.symbol)) {
              console.log('🔄 DUPLICATE FILTERED:', company.symbol);
              return false;
            }
            return true;
          });
          
          console.log('🔍 DUPLICATE CHECK:', {
            received: response.companies.length,
            existing: prev.length,
            filtered: newCompanies.length,
            duplicates: response.companies.length - newCompanies.length
          });
          
          if (newCompanies.length === 0) {
            console.log('⚠️ ALL COMPANIES WERE DUPLICATES - No new companies to add');
            return prev; // Return unchanged if no new companies
          }
          
          const updated = [...prev, ...newCompanies];
          console.log('✅ STATE UPDATE - Companies list updated:', {
            before: prev.length,
            added: newCompanies.length,
            after: updated.length,
            newSymbols: newCompanies.map(c => c.symbol)
          });
          return updated;
        });
        
        setHasMore(response.has_more || false);
        setTotal(response.total || 0);
        
        console.log('🎉 LOAD MORE SUCCESS - New total:', response.total, 'HasMore:', response.has_more);
      } else {
        console.log('⚠️ NO NEW COMPANIES - Response contained no new data');
      }
    } catch (error) {
      console.error('❌ LOAD MORE ERROR:', error);
      setError(error.message);
    } finally {
      setLoadingMore(false);
    }
  };

  // Add onEndReached handler with debugging
  const onEndReachedHandler = () => {
    console.log('📱📱📱 ON END REACHED TRIGGERED', {
      hasMore,
      loadingMore,
      companiesCount: companies.length,
      timestamp: new Date().toLocaleTimeString()
    });
    loadMoreCompanies();
  };

  // Custom scroll handler for web compatibility
  const handleScroll = (event) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const isCloseToBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - 100;
    const distanceFromBottom = contentSize.height - (layoutMeasurement.height + contentOffset.y);
    
    // Only log when close to bottom to reduce noise
    if (distanceFromBottom < 200) {
      console.log('📏 SCROLL DEBUG - Close to bottom:', {
        layoutHeight: Math.round(layoutMeasurement.height),
        offsetY: Math.round(contentOffset.y),
        contentHeight: Math.round(contentSize.height),
        distanceFromBottom: Math.round(distanceFromBottom),
        isCloseToBottom,
        hasMore,
        loadingMore,
        companiesCount: companies.length,
        total
      });
    }

    if (isCloseToBottom && hasMore && !loadingMore) {
      console.log('🎯🎯🎯 TRIGGERING LOAD MORE FROM SCROLL');
      loadMoreCompanies();
    }
  };

  useEffect(() => {
    fetchCompanies(true);
  }, []);

  // Debug effect for state changes
  useEffect(() => {
    console.log('🔍 STATE CHANGE DEBUG:', {
      companiesCount: companies.length,
      total,
      hasMore,
      loadingMore,
      loading,
      error: !!error,
      timestamp: new Date().toLocaleTimeString()
    });
  }, [companies.length, total, hasMore, loadingMore, loading, error]);

  // Web scroll listener with proper debouncing
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    
    let isLoadingTriggered = false;
    
    const handleWebScroll = () => {
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      const scrollHeight = document.documentElement.scrollHeight;
      const clientHeight = window.innerHeight;
      const distanceFromBottom = scrollHeight - (scrollTop + clientHeight);
      
      // Only trigger when very close to bottom (within 50px) and not already loading
      if (distanceFromBottom < 50 && hasMore && !loadingMore && !isLoadingTriggered) {
        isLoadingTriggered = true;
        console.log('🌐📥 Auto-loading more companies at bottom of page');
        
        loadMoreCompanies().finally(() => {
          // Reset the flag after a delay to prevent immediate re-triggering
          setTimeout(() => {
            isLoadingTriggered = false;
          }, 1000);
        });
      }
    };

    // Debounce scroll events
    let scrollTimeout;
    const debouncedScroll = () => {
      clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(handleWebScroll, 150);
    };

    window.addEventListener('scroll', debouncedScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', debouncedScroll);
      clearTimeout(scrollTimeout);
    };
  }, [hasMore, loadingMore, loadMoreCompanies]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchCompanies(true);
  };

  const renderCompany = ({ item }) => (
    <TouchableOpacity 
      style={styles.companyCard}
      onPress={() => navigation.navigate('StockDetail', { stock: item })}
    >
      <View>
        <Text style={styles.companySymbol}>{item.symbol}</Text>
        <Text style={styles.companyName}>{item.name}</Text>
        <Text style={styles.companySector}>{item.sector}</Text>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading Companies...</Text>
      </View>
    );
  }

  const renderFooter = () => {
    if (!loadingMore) return null;
    return (
      <View style={styles.loadingFooter}>
        <Text style={styles.loadingText}>Loading more companies...</Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <HeaderWithMenu navigation={navigation} title="Stock List" />
      <View style={styles.content}>
        <View style={styles.stocksHeader}>
          <Text style={styles.subtitle}>
            {companies.length} of {total} Companies
          </Text>
          <View style={styles.debugInfo}>
            <Text style={styles.debugText}>
              HasMore: {hasMore ? 'YES' : 'NO'} | Loading: {loadingMore ? 'YES' : 'NO'}
            </Text>
            <Text style={styles.debugText}>
              Companies: {companies.length}/{total} | Error: {error ? 'YES' : 'NO'}
            </Text>
            <Text style={styles.debugText}>
              Time: {new Date().toLocaleTimeString()}
            </Text>
          </View>
          {hasMore && !loadingMore && (
            <Text style={styles.moreIndicator}>Scroll for more</Text>
          )}
          
        </View>
      
      {error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Error: {error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => fetchCompanies(true)}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={companies}
          renderItem={renderCompany}
          keyExtractor={(item) => item.symbol}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          onEndReached={Platform.OS === 'web' ? null : onEndReachedHandler}
          onEndReachedThreshold={Platform.OS === 'web' ? null : 0.05}
          onScroll={Platform.OS === 'web' ? null : handleScroll}
          scrollEventThrottle={Platform.OS === 'web' ? null : 200}
          ListFooterComponent={() => (
            <View>
              {renderFooter()}
              {hasMore && !loadingMore && (
                <TouchableOpacity 
                  style={[styles.loadMoreButton, Platform.OS === 'web' && styles.loadMoreButtonWeb]}
                  onPress={() => {
                    console.log('🔘 MANUAL LOAD MORE BUTTON CLICKED');
                    loadMoreCompanies();
                  }}
                >
                  <Text style={styles.loadMoreButtonText}>
                    📥 Load More Companies ({companies.length}/{total})
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          style={styles.list}
        />
      )}
      </View>
    </View>
  );
}

// Stock Chart Component
/**
 * StockChart Component - Professional Trading Chart with Candlestick Visualization
 * 
 * Features:
 * - Interactive OHLC candlestick chart with real-time positioning
 * - Drag-to-navigate: horizontal for time, vertical for price adjustment
 * - Auto-centering Y-axis that focuses on newest candlesticks
 * - Deterministic data generation (same data per timeframe)
 * - Smart boundary detection to keep candlesticks within chart area
 * 
 * @param {Array} data - Array of OHLC candlestick data
 * @param {string} timeFrame - Current timeframe (1m, 5m, 15m, 30m, 1h, 4h, 1d)
 * @param {Function} onTimeFrameChange - Callback when timeframe changes
 */
const StockChart = ({ data, timeFrame, onTimeFrameChange }) => {
  // Chart dimensions - fixed height for consistent layout
  const chartHeight = 200;
  const chartWidth = screenWidth - 80; // Account for padding

  // === SIMPLE STATE ===
  const [xAxisOffset, setXAxisOffset] = useState(0);
  const [yAxisScale, setYAxisScale] = useState({ min: null, max: null });
  const [isDragging, setIsDragging] = useState(false);
  const [isChartDragging, setIsChartDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0, minValue: 0, maxValue: 0, xOffset: 0 });
  
  // === BASIC CHART STATE (Infinite scroll temporarily removed) ===
  
  // === SIMPLE CHART RENDERING ===
  
  /**
   * Simple data calculations
   * 
   * This function implements intelligent Y-axis scaling that:
   * 1. Identifies currently visible candlesticks based on X-offset
   * 2. Centers the Y-axis around the newest (rightmost) visible candlestick
   * 3. Ensures all visible data fits within the chart area
   * 
   * Key Features:
   * - Focuses on newest candlesticks for better trading context
   * - Handles edge cases (no visible candles, extreme offsets)
   * - Creates balanced range (60% below, 40% above center point)
   * - Only triggers after drag ends or timeframe changes
   * 
   * @param {Array} data - Array of OHLC candlestick data
   * @param {number} xOffset - Current X-axis offset for visible area calculation
   */
  const autoScaleYAxis = (data, xOffset = 0) => {
    // Debug: Log function entry with parameters
    console.log('🎯 [AUTO-SCALE] Starting Y-axis auto-centering:', { 
      dataLength: data?.length, 
      xOffset: xOffset.toFixed(2),
      timestamp: new Date().toLocaleTimeString()
    });
    
    // Early return if no data available
    if (!data || data.length === 0) {
      console.log('⚠️ [AUTO-SCALE] No data available, skipping auto-scale');
      return;
    }
    
    // === STEP 1: CALCULATE VISIBLE CANDLES ===
    // Determine which candlesticks are currently visible on screen
    let visibleCandles = [];
    data.forEach((candle, index) => {
      // Calculate X position with current offset (same logic as rendering)
      const baseXPosition = (index / Math.max(data.length - 1, 1)) * 100;
      const xPosition = baseXPosition + (xOffset / data.length) * 100;
      
      // Include candles that are within the visible chart area (0% to 100%)
      if (xPosition >= 0 && xPosition <= 100) {
        visibleCandles.push(candle);
      }
    });
    
    // Fallback: If no candles are visible (extreme offset), use recent data
    if (visibleCandles.length === 0) {
      console.log('📊 [AUTO-SCALE] No candles visible, using fallback (last 20 candles)');
      const startIndex = Math.max(0, data.length - 20);
      visibleCandles = data.slice(startIndex);
    }
    
    // === STEP 2: IDENTIFY CENTER POINT ===
    // Focus on the newest (rightmost) visible candle for centering
    const newestCandle = visibleCandles[visibleCandles.length - 1];
    const newestCandlePrice = (newestCandle.high + newestCandle.low) / 2; // Middle of the newest candle
    
    // === STEP 3: CALCULATE PRICE RANGE ===
    // Get all OHLC values from visible candles to determine the data range
    const allVisibleValues = visibleCandles.reduce((acc, candle) => {
      return [...acc, candle.open, candle.high, candle.low, candle.close];
    }, []);
    
    const dataMin = Math.min(...allVisibleValues);
    const dataMax = Math.max(...allVisibleValues);
    const dataRange = dataMax - dataMin;
    
    // === STEP 4: CREATE BALANCED RANGE ===
    // Create a range that centers the newest candle with good visibility
    // Use 1.5x multiplier to ensure adequate spacing around data
    const rangeAroundNewest = Math.max(dataRange, newestCandle.high - newestCandle.low) * 1.5;
    
    // Asymmetric centering: 60% below, 40% above (more downside visibility)
    // This follows trading chart conventions where downside is more important
    const newMin = newestCandlePrice - (rangeAroundNewest * 0.6); // 60% below center
    const newMax = newestCandlePrice + (rangeAroundNewest * 0.4); // 40% above center
    
    // === STEP 5: APPLY NEW SCALE ===
    // Debug: Log the calculated scaling values
    console.log('📈 [AUTO-SCALE] Y-axis centering complete:', {
      centerPrice: newestCandlePrice.toFixed(2),
      dataRange: `${dataMin.toFixed(2)} - ${dataMax.toFixed(2)}`,
      newRange: `${newMin.toFixed(2)} - ${newMax.toFixed(2)}`,
      visibleCandles: visibleCandles.length,
      rangeMultiplier: '1.5x',
      distribution: '60% below, 40% above'
    });
    
    // Update the Y-axis scale state - this triggers re-rendering with new bounds
    setYAxisScale({ min: newMin, max: newMax });
  };

  // === AUTO-SCALE TRIGGERS ===
  
  /**
   * Automatic Y-axis scaling trigger
   * 
   * This useEffect monitors for data changes and timeframe switches,
   * automatically centering the Y-axis when:
   * - New data is loaded (timeframe change)
   * - Initial component mount
   * 
   * Note: This does NOT trigger during drag operations to avoid interruptions
   */
  useEffect(() => {
    if (data && data.length > 0) {
      console.log('🔄 [AUTO-SCALE] Triggered by data/timeFrame change:', {
        timeFrame,
        dataLength: data.length,
        currentXOffset: xAxisOffset
      });
      autoScaleYAxis(data, xAxisOffset);
    }
  }, [data, timeFrame]); // Only re-run when data or timeFrame changes
  
  // === EARLY RETURN FOR NO DATA ===
  // Show loading state if no chart data is available
  if (!data || data.length === 0) {
    return (
      <View style={styles.chartMock}>
        <Text style={styles.chartText}>📈 Loading chart data...</Text>
      </View>
    );
  }

  // === Y-AXIS SCALING CALCULATIONS ===
  
  /**
   * Y-axis scaling system with smart padding logic
   * 
   * This system handles two scaling modes:
   * 1. Custom Scale Mode: Uses yAxisScale.min/max from auto-centering
   * 2. Auto Scale Mode: Uses data min/max with 10% padding
   * 
   * Key Fix: Prevents double-padding when custom scale is active
   * - Before: Custom scale + 10% padding = candlesticks outside bounds
   * - After: Custom scale with no padding = proper positioning
   */
  
    // Simple data calculations
  if (!data || data.length === 0) {
    return <Text>No data available</Text>;
  }
  
  const allValues = data.reduce((acc, d) => [...acc, d.open, d.high, d.low, d.close], []);
  const dataMinValue = Math.min(...allValues);
  const dataMaxValue = Math.max(...allValues);
  const dataRange = dataMaxValue - dataMinValue;
  const padding = dataRange * 0.1;
  const paddedMinValue = dataMinValue - padding;
  const paddedMaxValue = dataMaxValue + padding;
  const paddedRange = paddedMaxValue - paddedMinValue;

  // Step 3: Apply padding only when NOT using custom auto-scale
  // This prevents the double-padding bug that pushed candlesticks outside chart bounds
  const isUsingCustomScale = yAxisScale.min !== null || yAxisScale.max !== null;
  const finalPadding = isUsingCustomScale ? 0 : dataRange * 0.1; // 10% padding only for auto-scale
  const finalPaddedMinValue = dataMinValue - finalPadding;
  const finalPaddedMaxValue = dataMaxValue + finalPadding;
  const finalPaddedRange = finalPaddedMaxValue - finalPaddedMinValue;
  
  // Debug: Log scaling calculations for troubleshooting
  console.log('📊 [SCALING] Y-axis scaling values calculated:', {
    mode: isUsingCustomScale ? 'CUSTOM (auto-centered)' : 'AUTO (data-based)',
    dataRange: `${dataMinValue.toFixed(2)} - ${dataMaxValue.toFixed(2)}`,
    activeRange: `${dataMinValue.toFixed(2)} - ${dataMaxValue.toFixed(2)}`,
    finalRange: `${finalPaddedMinValue.toFixed(2)} - ${finalPaddedMaxValue.toFixed(2)}`,
    paddingApplied: finalPadding.toFixed(2),
    customScaleActive: isUsingCustomScale
  });

  // Handle Y-axis drag for scaling
  const handleYAxisPanStart = (event) => {
    event.preventDefault();
    setIsDragging(true);
    setDragStart({
      y: event.nativeEvent.pageY,
      minValue: finalPaddedMinValue,
      maxValue: finalPaddedMaxValue
    });
  };
  
  const handleYAxisPanMove = (event) => {
    if (!isDragging) return;
    event.preventDefault();
    
    const deltaY = event.nativeEvent.pageY - dragStart.y;
    const sensitivity = 0.5; // Reduce sensitivity for better control
    const scaleChange = (deltaY / chartHeight) * finalPaddedRange * sensitivity;
    
    // Pan the entire range instead of scaling
    const newMin = dragStart.minValue + scaleChange;
    const newMax = dragStart.maxValue + scaleChange;
    
    setYAxisScale({ min: newMin, max: newMax });
  };
  
  const handleYAxisPanEnd = () => {
    setIsDragging(false);
  };
  
  // Handle mouse wheel for zoom
  const handleWheel = (event) => {
    event.preventDefault();
    const zoomSensitivity = 0.1;
    const zoomFactor = event.nativeEvent.deltaY > 0 ? (1 + zoomSensitivity) : (1 - zoomSensitivity);
    
    const currentMin = yAxisScale.min !== null ? yAxisScale.min : finalPaddedMinValue;
    const currentMax = yAxisScale.max !== null ? yAxisScale.max : finalPaddedMaxValue;
    const currentRange = currentMax - currentMin;
    const center = (currentMin + currentMax) / 2;
    
    const newRange = currentRange * zoomFactor;
    const newMin = center - newRange / 2;
    const newMax = center + newRange / 2;
    
    setYAxisScale({ min: newMin, max: newMax });
  };
  
  // Reset scale function
  const resetScale = () => {
    setXAxisOffset(0);
    // Auto-scale instead of completely resetting
    setTimeout(() => {
      autoScaleYAxis(data, 0);
    }, 100);
  };
  
  // Handle chart area dragging
  const handleChartDragStart = (event) => {
    event.preventDefault();
    setIsChartDragging(true);
    setDragStart({
      x: event.nativeEvent.pageX,
      y: event.nativeEvent.pageY,
      minValue: finalPaddedMinValue,
      maxValue: finalPaddedMaxValue,
      xOffset: xAxisOffset
    });
  };
  
  const handleChartDragMove = (event) => {
    if (!isChartDragging) return;
    event.preventDefault();
    
    const deltaX = event.nativeEvent.pageX - dragStart.x;
    const deltaY = event.nativeEvent.pageY - dragStart.y;
    
    // Handle X-axis (time) dragging
    const xSensitivity = 0.5;
    const timeShift = (deltaX / chartWidth) * data.length * xSensitivity;
    const newXOffset = Math.max(-data.length * 0.8, Math.min(data.length * 0.8, dragStart.xOffset + timeShift));
    setXAxisOffset(newXOffset);
    
    // Handle Y-axis (price) dragging
    const ySensitivity = 0.3;
    const scaleChange = (deltaY / chartHeight) * finalPaddedRange * ySensitivity;
    const newMin = dragStart.minValue + scaleChange;
    const newMax = dragStart.maxValue + scaleChange;
    
    setYAxisScale({ min: newMin, max: newMax });
    
    // Store drag info for potential auto-scaling on drag end
    dragStart.hadHorizontalMovement = Math.abs(deltaX) > Math.abs(deltaY) * 2 && Math.abs(deltaX) > 50;
    dragStart.finalXOffset = newXOffset;
  };
  
  const handleChartDragEnd = () => {
    setIsChartDragging(false);
    
    // Auto-scale Y-axis if there was significant horizontal movement during drag
    if (dragStart.hadHorizontalMovement && dragStart.finalXOffset !== undefined) {
      console.log('Auto-scaling after drag end due to horizontal movement');
      setTimeout(() => {
        autoScaleYAxis(data, dragStart.finalXOffset);
      }, 100); // Short delay to ensure state updates are complete
    }
    
    // Clear drag start info
    setDragStart({ x: 0, y: 0, minValue: 0, maxValue: 0, xOffset: 0, hadHorizontalMovement: false, finalXOffset: undefined });
  };

  return (
    <View style={styles.chartContainer}>
      <View style={styles.timeFrameSelector}>
        {['1m', '5m', '15m', '30m', '1h', '4h', '1d'].map(frame => (
          <TouchableOpacity
            key={frame}
            style={[
              styles.timeFrameButton,
              timeFrame === frame && styles.timeFrameButtonActive
            ]}
            onPress={() => onTimeFrameChange(frame)}
          >
            <Text style={[
              styles.timeFrameText,
              timeFrame === frame && styles.timeFrameTextActive
            ]}>
              {frame}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      
      <View style={styles.chartWrapper}>
        {/* Y-axis labels with drag functionality and resize cursor */}
        <View 
          style={[styles.yAxisLabels, isDragging && styles.yAxisDragging]}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={handleYAxisPanStart}
          onResponderMove={handleYAxisPanMove}
          onResponderRelease={handleYAxisPanEnd}
          onWheel={Platform.OS === 'web' ? handleWheel : undefined}
        >
          <Text style={[styles.axisLabel, styles.unselectable, isDragging && styles.dragging]}>
            ${paddedMaxValue.toFixed(2)}
          </Text>
          <Text style={[styles.axisLabel, styles.unselectable, isDragging && styles.dragging]}>
            ${((paddedMaxValue + paddedMinValue) / 2).toFixed(2)}
          </Text>
          <Text style={[styles.axisLabel, styles.unselectable, isDragging && styles.dragging]}>
            ${paddedMinValue.toFixed(2)}
          </Text>
          
          {/* Resize indicator */}
          <View style={styles.resizeIndicator}>
            <Text style={[styles.resizeIcon, styles.unselectable]}>⟷</Text>
          </View>
          
          {/* Invisible overlay for better drag area */}
          <View style={styles.dragOverlay} />
        </View>
        
        {/* Chart area */}
        <View 
          style={[styles.chartArea, isChartDragging && styles.chartDragging]}
          onWheel={Platform.OS === 'web' ? handleWheel : undefined}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={handleChartDragStart}
          onResponderMove={handleChartDragMove}
          onResponderRelease={handleChartDragEnd}
        >
          {/* Background grid */}
          <View style={styles.gridContainer}>
            {[0, 1, 2, 3, 4].map(i => (
              <View key={i} style={[styles.gridLine, { top: `${i * 25}%` }]} />
            ))}
          </View>
          
          {/* Candlestick bars */}
          <View style={styles.candlestickContainer}>
            {data.map((candle, index) => {
              // === CANDLESTICK POSITIONING SYSTEM ===
              // This is the core positioning logic that ensures candlesticks stay within chart borders
              
              /**
               * STEP 1: Calculate Dynamic Candlestick Width
               * 
               * Width calculation ensures:
               * - More data points = narrower candles
               * - Minimum width of 0.5% for visibility
               * - Maximum width of 4% to prevent overlap
               * - Base calculation: 70 / data.length (responsive sizing)
               */
              const candleWidth = Math.min(Math.max(70 / data.length, 0.5), 4);
              console.log(`💡 [POSITIONING] Candle ${index}: width=${candleWidth.toFixed(2)}% (dataLength=${data.length})`);
              
              /**
               * STEP 2: X-Axis Positioning with Horizontal Margins
               * 
               * X-positioning system:
               * - 2.5% margin on left and right (total 5% margins)
               * - 95% usable width for candlesticks
               * - Prevents overflow outside GREEN border (right edge fix)
               * 
               * Formula: marginLeft + (index / max_index) * usableWidth
               * Result: First candle at 2.5%, last candle at 97.5%
               */
              const marginLeft = 2.5;      // Left margin to keep away from left edge
              const usableWidth = 95;      // 95% usable width (2.5% margins each side)
              
              // Calculate base position (0-95% range) and apply X-offset for dragging
              const baseXPosition = marginLeft + (index / Math.max(data.length - 1, 1)) * usableWidth;
              const xPosition = baseXPosition + (xAxisOffset / data.length) * usableWidth;
              
              /**
               * STEP 3: Smooth Border Transitions
               * 
               * Instead of hard culling, implement smooth fade-in/fade-out at borders
               * This creates a professional appearance when candlesticks enter/exit the viewport
               */
              
              // Calculate opacity based on distance from borders
              let opacity = 1;
              const fadeZone = 5; // 5% fade zone at each edge
              
              if (xPosition < marginLeft + fadeZone) {
                // Fading in from left edge
                opacity = Math.max(0, (xPosition - marginLeft) / fadeZone);
              } else if (xPosition > 100 - marginLeft - fadeZone) {
                // Fading out at right edge
                opacity = Math.max(0, (100 - marginLeft - xPosition) / fadeZone);
              }
              
              // Skip rendering if completely transparent or outside bounds
              if (opacity <= 0.01 || xPosition < -candleWidth || xPosition > 100 + candleWidth) {
                return null;
              }
              
              /**
               * STEP 4: Y-Axis Positioning with Vertical Margins  
               * 
               * Y-positioning system:
               * - 5% margin on top and bottom (total 10% margins)
               * - 90% usable height for candlesticks
               * - Prevents overflow outside GREEN border (vertical containment)
               * 
               * Key insight: Y-axis is inverted in CSS (0% = top, 100% = bottom)
               * Formula: marginTop + ((maxPrice - candlePrice) / priceRange) * usableHeight
               */
              const marginTop = 5;         // Top margin to keep away from top edge  
              const usableHeight = 90;     // 90% usable height (5% margins top/bottom)
              
              // Calculate Y positions for all OHLC values with margin constraints
              // Math.max/Math.min ensure values stay within 5%-95% range
              const highY = Math.max(marginTop, Math.min(95, marginTop + ((finalPaddedMaxValue - candle.high) / finalPaddedRange) * usableHeight));
              const lowY = Math.max(marginTop, Math.min(95, marginTop + ((finalPaddedMaxValue - candle.low) / finalPaddedRange) * usableHeight));
              const openY = Math.max(marginTop, Math.min(95, marginTop + ((finalPaddedMaxValue - candle.open) / finalPaddedRange) * usableHeight));
              const closeY = Math.max(marginTop, Math.min(95, marginTop + ((finalPaddedMaxValue - candle.close) / finalPaddedRange) * usableHeight));
              
              /**
               * STEP 5: Debug Logging for Edge Candlesticks
               * 
               * Log positioning data for first and last few candlesticks
               * This helps debug boundary issues and positioning problems
               * 
               * Debug format: "Candle X: xPosition=Y%, width=Z%, highY=A%, lowY=B%"
               */
              if (index < 3 || index >= data.length - 3) {
                console.log(`🕯️ [CANDLESTICK-${index}] Position data:`, {
                  xPosition: `${xPosition.toFixed(1)}%`,
                  width: `${candleWidth.toFixed(1)}%`, 
                  yRange: `${highY.toFixed(1)}% - ${lowY.toFixed(1)}%`,
                  prices: `H:${candle.high.toFixed(2)} L:${candle.low.toFixed(2)}`,
                  withinBounds: xPosition >= 0 && xPosition <= 100 && highY >= 5 && lowY <= 95
                });
              }
              
              const isGreen = candle.close >= candle.open;
              const bodyTop = Math.min(openY, closeY);
              const bodyHeight = Math.max(Math.abs(closeY - openY), 1); // Minimum 1% height
              const wickHeight = Math.max(lowY - highY, 0.5); // Minimum wick height
              
              // Only render if within visible bounds
              if (highY > 100 || lowY < 0) return null;
              
              return (
                <View 
                  key={`candle-${index}`}
                  style={{ 
                    position: 'absolute', 
                    left: `${xPosition}%`,
                    width: `${candleWidth}%`,
                    height: '100%',
                    marginLeft: `${-candleWidth/2}%`,
                    opacity: opacity, // 🌊 Smooth border fade
                    transform: [{ scaleX: opacity > 0.5 ? 1 : opacity * 2 }] // Subtle scale effect
                  }}
                >
                  {/* High-Low wick line */}
                  <View style={[
                    styles.candleWick,
                    {
                      position: 'absolute',
                      top: `${highY}%`,
                      height: `${wickHeight}%`,
                      width: 2,
                      left: '50%',
                      marginLeft: -1,
                      backgroundColor: isGreen ? '#22C55E' : '#EF4444',
                    }
                  ]} />
                  
                  {/* Open-Close body */}
                  <View style={[
                    styles.candleBody,
                    {
                      position: 'absolute',
                      top: `${bodyTop}%`,
                      height: `${bodyHeight}%`,
                      width: '100%',
                      backgroundColor: isGreen ? '#22C55E' : '#EF4444',
                      borderColor: isGreen ? '#16A34A' : '#DC2626',
                      borderWidth: 1,
                    }
                  ]} />
                </View>
              );
            })}
          </View>
        </View>
      </View>
      
      {/* X-axis labels - adjusted for offset */}
      <View style={styles.xAxisLabels}>
        {(() => {
          const startIndex = Math.max(0, Math.floor(-xAxisOffset));
          const midIndex = Math.max(0, Math.min(data.length - 1, Math.floor(data.length / 2 - xAxisOffset)));
          const endIndex = Math.min(data.length - 1, Math.floor(data.length - 1 - xAxisOffset));
          
          return (
            <>
              <Text style={[styles.axisLabel, styles.unselectable]}>
                {data[startIndex]?.time || ''}
              </Text>
              <Text style={[styles.axisLabel, styles.unselectable]}>
                {data[midIndex]?.time || ''}
              </Text>
              <Text style={[styles.axisLabel, styles.unselectable]}>
                {data[endIndex]?.time || ''}
              </Text>
            </>
          );
        })()}
      </View>
      
      <View style={styles.chartControls}>
        {(yAxisScale.min !== null || yAxisScale.max !== null || xAxisOffset !== 0) && (
          <TouchableOpacity style={styles.resetScaleButton} onPress={resetScale}>
            <Text style={styles.resetScaleText}>Reset View</Text>
          </TouchableOpacity>
        )}
        
        <TouchableOpacity 
          style={styles.centerButton} 
          onPress={() => autoScaleYAxis(data, xAxisOffset)}
        >
          <Text style={styles.centerButtonText}>Center</Text>
        </TouchableOpacity>
      </View>
      
      <View style={styles.chartInstructions}>
        <Text style={styles.instructionText}>
          🔄 Drag chart: ↔️ time, ↕️ price | 🖱️ Wheel: zoom | Y-axis: pan price
        </Text>
      </View>
    </View>
  );
};

// Stock Detail Screen
function StockDetailScreen({ route, navigation }) {
  const { stock } = route.params;
  const [loading, setLoading] = useState(true);
  const [stockData, setStockData] = useState(null);
  const [error, setError] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [timeFrame, setTimeFrame] = useState('1d');
  
  // === DETERMINISTIC DATA GENERATION SYSTEM ===
  
  /**
   * Generate Mock Chart Data - Deterministic OHLC Candlestick Data
   * 
   * This function creates realistic trading data that:
   * 1. Is consistent per timeframe (same data every time)
   * 2. Has realistic price movements and volatility
   * 3. Includes proper OHLC relationships (High ≥ Open/Close ≥ Low)
   * 4. Uses appropriate data point counts per timeframe
   * 5. Generates realistic timestamps for each timeframe
   * 
   * @param {string} timeFrame - Target timeframe (1m, 5m, 15m, 30m, 1h, 4h, 1d)
   * @returns {Array} - Array of OHLC candlestick objects with time labels
   */
  const generateChartData = (timeFrame) => {
    console.log('📊 [DATA-GEN] Generating deterministic chart data:', {
      timeFrame,
      timestamp: new Date().toLocaleTimeString()
    });
    
    const dataPoints = {
      '1m': 1000,   // 1000 data points for infinite scroll (16+ hours)
      '5m': 1500,   // 1500 data points for infinite scroll (5+ days) 
      '15m': 1200,  // 1200 data points for infinite scroll (12+ days)
      '30m': 1000,  // 1000 data points for infinite scroll (20+ days)
      '1h': 1500,   // 1500 data points for infinite scroll (2+ months)
      '4h': 1200,   // 1200 data points for infinite scroll (6+ months)
      '1d': 800     // 800 data points for infinite scroll (2+ years)
    };
    
    const count = dataPoints[timeFrame] || 30;
    
    // Create a seed based on timeFrame for consistent data
    const timeFrameSeeds = {
      '1m': 1001,
      '5m': 5005,
      '15m': 15015,
      '30m': 30030,
      '1h': 60060,
      '4h': 240240,
      '1d': 1440001
    };
    
    const baseSeed = timeFrameSeeds[timeFrame] || 12345;
    
    // Generate base price around $200 with some variation per timeframe
    const basePrice = 195 + (baseSeed % 100) / 10;
    const data = [];
    
    // Generate candlestick data points
    for (let i = 0; i < count; i++) {
      const seed = baseSeed + i;
      
      // Generate realistic price movement
      const trend = Math.sin(i / 20) * 0.02; // Overall trend
      const volatility = 0.05; // 5% volatility
      
      const randomPrice = basePrice + basePrice * trend + basePrice * (seededRandom(seed) - 0.5) * volatility;
      
      // Generate OHLC with realistic relationships
      const open = randomPrice;
      const volatilityRange = open * 0.03;
      
      const high = open + seededRandom(seed + 1) * volatilityRange;
      const low = open - seededRandom(seed + 2) * volatilityRange;
      const close = open + (seededRandom(seed + 3) - 0.5) * volatilityRange * 0.8;
      
      // Generate timestamps based on timeframe
      const timeMultipliers = {
        '1m': 60000,
        '5m': 300000,
        '15m': 900000,
        '30m': 1800000,
        '1h': 3600000,
        '4h': 14400000,
        '1d': 86400000
      };
      
      const multiplier = timeMultipliers[timeFrame] || 86400000;
      const timestamp = new Date(Date.now() - (count - i) * multiplier);
      
      data.push({
        time: timestamp.toLocaleString(),
        open: Math.max(0.01, open),
        high: Math.max(Math.max(open, close), high),
        low: Math.min(Math.min(open, close), low),
        close: Math.max(0.01, close)
      });
    }
    
    console.log('✅ [DATA-GEN] Generated', count, 'data points for', timeFrame, 'timeframe');
    return data;
  };
  
  /**
   * Seeded Random Number Generator for Consistent Data
   */
  const seededRandom = (seed) => {
    let x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  };
  
  // Handle timeframe changes
  const handleTimeFrameChange = (newTimeFrame) => {
    setTimeFrame(newTimeFrame);
    setError(null);
    setLoading(true);

    try {
      // Generate new chart data for the timeframe
      const newData = generateChartData(newTimeFrame);
      setChartData(newData);
      
      console.log('📊 [TIMEFRAME] Changed to:', newTimeFrame, 'with', newData.length, 'data points');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  };
  
  // === CHART RENDERING (Infinite scroll removed for now) ===

  // === STOCK DATA FETCHING ===
  
  // Handle timeframe changes
  const handleTimeFrameChange = (newTimeFrame) => {
    setTimeFrame(newTimeFrame);
    setError(null);
    setLoading(true);

    try {
      // Generate new chart data for the timeframe
      const newData = generateChartData(newTimeFrame);
      setChartData(newData);
      
      console.log('📊 [TIMEFRAME] Changed to:', newTimeFrame, 'with', newData.length, 'data points');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Simulate loading stock data
    const loadStockData = async () => {
      /**
       * @param {number} seed - Seed value for deterministic random generation
       * @returns {number} - Pseudo-random number between 0 and 1
       */
      const seededRandom = (seed) => {
    let x = Math.sin(seed) * 10000;
    return x - Math.floor(x);
  };

  /**
   * Generate Mock Chart Data - Deterministic OHLC Candlestick Data
   * 
   * This function creates realistic trading data that:
   * 1. Is consistent per timeframe (same data every time)
   * 2. Has realistic price movements and volatility
   * 3. Includes proper OHLC relationships (High ≥ Open/Close ≥ Low)
   * 4. Uses appropriate data point counts per timeframe
   * 5. Generates realistic timestamps for each timeframe
   * 
   * Data Point Strategy (Expanded for Infinite Scroll):
   * - 1m: 1000 points (16+ hours of historical data)
   * - 5m: 1500 points (5+ days of historical data)
   * - 15m: 1200 points (12+ days of historical data)
   * - 30m: 1000 points (20+ days of historical data)
   * - 1h: 1500 points (2+ months of historical data)
   * - 4h: 1200 points (6+ months of historical data)  
   * - 1d: 800 points (2+ years of historical data)
   * 
   * Initial Window: Show last 100-150 candles, load more as user scrolls
   * 
   * @param {string} timeFrame - Target timeframe (1m, 5m, 15m, 30m, 1h, 4h, 1d)
   * @returns {Array} - Array of OHLC candlestick objects with time labels
   */
  
  // === STOCK DATA FETCHING ===
  
  // Handle timeframe changes
    console.log('📊 [DATA-GEN] Generating deterministic chart data:', {
      timeFrame,
      timestamp: new Date().toLocaleTimeString()
    });
    
    const dataPoints = {
      '1m': 1000,   // 1000 data points for infinite scroll (16+ hours)
      '5m': 1500,   // 1500 data points for infinite scroll (5+ days) 
      '15m': 1200,  // 1200 data points for infinite scroll (12+ days)
      '30m': 1000,  // 1000 data points for infinite scroll (20+ days)
      '1h': 1500,   // 1500 data points for infinite scroll (2+ months)
      '4h': 1200,   // 1200 data points for infinite scroll (6+ months)
      '1d': 800     // 800 data points for infinite scroll (2+ years)
    };
    
    const count = dataPoints[timeFrame] || 30;
    
    // Create a seed based on timeFrame for consistent data
    const timeFrameSeeds = {
      '1m': 1001,
      '5m': 5005, 
      '15m': 15015,
      '30m': 30030,
      '1h': 60060,
      '4h': 240240,
      '1d': 1440144
    };
    
    const baseSeed = timeFrameSeeds[timeFrame] || 1000;
    const basePrice = 100 + seededRandom(baseSeed) * 100; // Consistent base price per timeframe
    const data = [];
    let currentPrice = basePrice;
    
    for (let i = 0; i < count; i++) {
      // Generate realistic price movement with seeded random
      const changeSeed = baseSeed + i * 123; // Unique seed for each data point
      const change = (seededRandom(changeSeed) - 0.5) * (basePrice * 0.02); // ±2% max change
      currentPrice += change;
      currentPrice = Math.max(currentPrice, basePrice * 0.8); // Don't go below 80% of base
      currentPrice = Math.min(currentPrice, basePrice * 1.2); // Don't go above 120% of base
      
      let timeLabel = '';
      const now = new Date();
      
      switch(timeFrame) {
        case '1m':
          timeLabel = new Date(now.getTime() - (count - i) * 60000).toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'});
          break;
        case '5m':
          timeLabel = new Date(now.getTime() - (count - i) * 300000).toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'});
          break;
        case '15m':
          timeLabel = new Date(now.getTime() - (count - i) * 900000).toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'});
          break;
        case '30m':
          timeLabel = new Date(now.getTime() - (count - i) * 1800000).toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'});
          break;
        case '1h':
          timeLabel = new Date(now.getTime() - (count - i) * 3600000).toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'});
          break;
        case '4h':
          timeLabel = new Date(now.getTime() - (count - i) * 14400000).toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
          break;
        case '1d':
          timeLabel = new Date(now.getTime() - (count - i) * 86400000).toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
          break;
      }
      
      // Generate realistic OHLC data for candlestick
      const openPrice = i === 0 ? currentPrice : data[i-1]?.close || currentPrice;
      const maxMove = basePrice * 0.03; // 3% max move per period
      
      // Generate realistic high/low around the trend with seeded random
      const trendSeed = baseSeed + i * 456;
      const trendMove = (seededRandom(trendSeed) - 0.5) * maxMove;
      const close = openPrice + trendMove;
      
      const volatility = basePrice * 0.01; // 1% volatility for wicks
      const highSeed = baseSeed + i * 789;
      const lowSeed = baseSeed + i * 101112;
      const high = Math.max(openPrice, close) + seededRandom(highSeed) * volatility;
      const low = Math.min(openPrice, close) - seededRandom(lowSeed) * volatility;
      
      currentPrice = close; // Update for next iteration
      
      data.push({
        time: timeLabel,
        open: Math.round(openPrice * 100) / 100,
        high: Math.round(high * 100) / 100,
        low: Math.round(low * 100) / 100,
        close: Math.round(close * 100) / 100,
        value: Math.round(close * 100) / 100, // Keep for compatibility
        index: i
      });
    }
    
    return data;
  };

  /**
   * Generate older mock data for infinite scroll
   * Creates historical data going backwards from the oldest existing data
   */
  const generateOlderMockData = (timeFrame, oldestTimestamp, count) => {
    console.log('⏪ [MOCK-DATA] Generating older historical data:', {
      timeFrame,
      count,
      oldestTimestamp
    });
    
    const data = [];
    const timeFrameSeeds = {
      '1m': 1001, '5m': 5005, '15m': 15015, '30m': 30030,
      '1h': 60060, '4h': 240240, '1d': 1440144
    };
    const baseSeed = timeFrameSeeds[timeFrame] || 1000;
    const basePrice = 100 + seededRandom(baseSeed) * 100;
    
    // Start from older timestamps and work backwards
    const intervals = {
      '1m': 60000, '5m': 300000, '15m': 900000, '30m': 1800000,
      '1h': 3600000, '4h': 14400000, '1d': 86400000
    };
    const interval = intervals[timeFrame] || 60000;
    
    let currentTime = oldestTimestamp ? new Date(oldestTimestamp).getTime() : Date.now();
    let currentPrice = basePrice;
    
    for (let i = count - 1; i >= 0; i--) {
      // Generate price with seeded randomness
      const changeSeed = baseSeed + (oldestTimestamp ? oldestTimestamp : Date.now()) + i * 456;
      const priceChange = (seededRandom(changeSeed) - 0.5) * (basePrice * 0.02);
      currentPrice += priceChange;
      currentPrice = Math.max(currentPrice, basePrice * 0.8);
      currentPrice = Math.min(currentPrice, basePrice * 1.2);
      
      // Calculate timestamp going backwards
      const timestamp = currentTime - (count - i) * interval;
      
      // Generate OHLC data
      const trendSeed = baseSeed + i * 789;
      const maxMove = basePrice * 0.03;
      const trendMove = (seededRandom(trendSeed) - 0.5) * maxMove;
      const close = currentPrice + trendMove;
      const open = i === count - 1 ? currentPrice : data[i + 1]?.close || currentPrice;
      
      const volatility = basePrice * 0.01;
      const highSeed = baseSeed + i * 101112;
      const lowSeed = baseSeed + i * 131415;
      const high = Math.max(open, close) + seededRandom(highSeed) * volatility;
      const low = Math.min(open, close) - seededRandom(lowSeed) * volatility;
      
      data.unshift({
        time: new Date(timestamp).toLocaleString(),
        timestamp: timestamp,
        open: Math.round(open * 100) / 100,
        high: Math.round(high * 100) / 100,
        low: Math.round(low * 100) / 100,
        close: Math.round(close * 100) / 100,
        value: Math.round(close * 100) / 100,
        index: i
      });
      
      currentPrice = close;
    }
    
    return data;
  };

  /**
   * Generate newer mock data for infinite scroll
   * Creates future data going forward from the newest existing data
   */
  const generateNewerMockData = (timeFrame, newestTimestamp, count) => {
    console.log('⏩ [MOCK-DATA] Generating newer data:', {
      timeFrame,
      count,
      newestTimestamp
    });
    
    const data = [];
    const timeFrameSeeds = {
      '1m': 1001, '5m': 5005, '15m': 15015, '30m': 30030,
      '1h': 60060, '4h': 240240, '1d': 1440144
    };
    const baseSeed = timeFrameSeeds[timeFrame] || 1000;
    const basePrice = 100 + seededRandom(baseSeed) * 100;
    
    // Start from newer timestamps and work forwards
    const intervals = {
      '1m': 60000, '5m': 300000, '15m': 900000, '30m': 1800000,
      '1h': 3600000, '4h': 14400000, '1d': 86400000
    };
    const interval = intervals[timeFrame] || 60000;
    
    let currentTime = newestTimestamp ? new Date(newestTimestamp).getTime() : Date.now();
    let currentPrice = basePrice;
    
    for (let i = 0; i < count; i++) {
      // Generate price with seeded randomness
      const changeSeed = baseSeed + (newestTimestamp ? newestTimestamp : Date.now()) + i * 456;
      const priceChange = (seededRandom(changeSeed) - 0.5) * (basePrice * 0.02);
      currentPrice += priceChange;
      currentPrice = Math.max(currentPrice, basePrice * 0.8);
      currentPrice = Math.min(currentPrice, basePrice * 1.2);
      
      // Calculate timestamp going forwards
      const timestamp = currentTime + (i + 1) * interval;
      
      // Generate OHLC data
      const trendSeed = baseSeed + i * 789;
      const maxMove = basePrice * 0.03;
      const trendMove = (seededRandom(trendSeed) - 0.5) * maxMove;
      const close = currentPrice + trendMove;
      const open = i === 0 ? currentPrice : data[i - 1]?.close || currentPrice;
      
      const volatility = basePrice * 0.01;
      const highSeed = baseSeed + i * 101112;
      const lowSeed = baseSeed + i * 131415;
      const high = Math.max(open, close) + seededRandom(highSeed) * volatility;
      const low = Math.min(open, close) - seededRandom(lowSeed) * volatility;
      
      data.push({
        time: new Date(timestamp).toLocaleString(),
        timestamp: timestamp,
        open: Math.round(open * 100) / 100,
        high: Math.round(high * 100) / 100,
        low: Math.round(low * 100) / 100,
        close: Math.round(close * 100) / 100,
        value: Math.round(close * 100) / 100,
        index: i
      });
      
      currentPrice = close;
    }
    
    return data;
  };

  useEffect(() => {
    // Simulate loading stock data
    const loadStockData = async () => {
      try {
        setLoading(true);
        // Mock data for now - in real app, fetch from API
        await new Promise(resolve => setTimeout(resolve, 500));
        
        const mockPrice = 100 + Math.random() * 100;
        setStockData({
          symbol: stock.symbol,
          name: stock.name,
          sector: stock.sector,
          industry: stock.industry,
          price: '$' + mockPrice.toFixed(2),
          change: (Math.random() > 0.5 ? '+' : '-') + (Math.random() * 10).toFixed(2) + '%',
          volume: Math.floor(Math.random() * 10000000).toLocaleString(),
          marketCap: '$' + (Math.random() * 100 + 10).toFixed(1) + 'B',
          peRatio: (Math.random() * 30 + 5).toFixed(1),
          dividend: (Math.random() * 5).toFixed(2) + '%',
        });
        
        // Generate chart data for the selected timeframe
        const newData = generateChartData(timeFrame);
        setChartData(newData);
        
        console.log('📊 [INIT] Chart data loaded:', {
          dataPoints: newData.length,
          timeFrame
        });
        
        // Y-axis will auto-scale via useEffect in StockChart
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadStockData();
  }, [stock]);
  
  
  // Handle timeframe changes
  const handleTimeFrameChange = (newTimeFrame) => {
    setTimeFrame(newTimeFrame);
    const newData = generateChartData(newTimeFrame);
    setChartData(newData);
    
    // Y-axis will auto-scale via useEffect in StockChart
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <HeaderWithMenu navigation={navigation} title={stock.symbol} />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading stock data...</Text>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <HeaderWithMenu navigation={navigation} title={stock.symbol} />
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Error: {error}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <HeaderWithMenu navigation={navigation} title={stockData.symbol} />
      <ScrollView style={styles.content}>
        <View style={styles.stockHeader}>
          <Text style={styles.stockTitle}>{stockData.name}</Text>
          <Text style={styles.stockSymbol}>{stockData.symbol}</Text>
          <Text style={styles.stockSector}>{stockData.sector}</Text>
        </View>

        <View style={styles.priceSection}>
          <Text style={styles.stockPrice}>{stockData.price}</Text>
          <Text style={[styles.stockChange, { 
            color: stockData.change.startsWith('+') ? '#4CAF50' : '#F44336' 
          }]}>
            {stockData.change}
          </Text>
        </View>

        <View style={styles.metricsGrid}>
          <View style={styles.metricRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Volume</Text>
              <Text style={styles.metricValue}>{stockData.volume}</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Market Cap</Text>
              <Text style={styles.metricValue}>{stockData.marketCap}</Text>
            </View>
          </View>
          
          <View style={styles.metricRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>P/E Ratio</Text>
              <Text style={styles.metricValue}>{stockData.peRatio}</Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Dividend</Text>
              <Text style={styles.metricValue}>{stockData.dividend}</Text>
            </View>
          </View>
        </View>

        <View style={styles.chartSection}>
          <Text style={styles.chartTitle}>Price Chart</Text>
          <StockChart 
            data={chartData} 
            timeFrame={timeFrame} 
            onTimeFrameChange={handleTimeFrameChange}
          />
        </View>
      </ScrollView>
    </View>
  );
}

// Settings Screen
function SettingsScreen({ navigation }) {
  return (
    <View style={styles.container}>
      <HeaderWithMenu navigation={navigation} title="Settings" />
      <View style={styles.content}>
        <Text style={styles.subtitle}>App Configuration</Text>
      
      <View style={styles.settingItem}>
        <Text style={styles.settingLabel}>Backend URL:</Text>
        <Text style={styles.settingValue}>http://127.0.0.1:8000</Text>
      </View>
      
      <View style={styles.settingItem}>
        <Text style={styles.settingLabel}>Version:</Text>
        <Text style={styles.settingValue}>1.0.0</Text>
      </View>
      
      <View style={styles.settingItem}>
        <Text style={styles.settingLabel}>Platform:</Text>
        <Text style={styles.settingValue}>React Native</Text>
      </View>
      </View>
    </View>
  );
}

// Main App Component
export default function App() {
  return (
    <NavigationContainer>
      <StatusBar style="auto" />
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={{
          headerShown: false,
        }}
      >
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Stocks" component={StocksScreen} />
        <Stack.Screen name="Charts" component={ChartsScreen} />
        <Stack.Screen name="Events" component={EventsScreen} />
        <Stack.Screen name="Portfolio" component={PortfolioScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="StockDetail" component={StockDetailScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  // Header Styles
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2196F3',
    paddingTop: 50,
    paddingBottom: 15,
    paddingHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  menuButton: {
    padding: 8,
  },
  menuButtonText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  headerSpacer: {
    width: 40,
  },
  // Modal Menu Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalBackground: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  menuContainer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '80%',
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  menuHeader: {
    backgroundColor: '#2196F3',
    padding: 20,
    paddingTop: 50,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  menuTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  closeButton: {
    padding: 5,
  },
  closeButtonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  menuItems: {
    flex: 1,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  menuIcon: {
    fontSize: 20,
    marginRight: 15,
  },
  menuItemText: {
    fontSize: 18,
    color: '#333',
    fontWeight: '500',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
    color: '#333',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 15,
    color: '#666',
  },
  stocksHeader: {
    marginBottom: 15,
    alignItems: 'center',
  },
  moreIndicator: {
    fontSize: 12,
    color: '#2196F3',
    fontStyle: 'italic',
    marginTop: 4,
  },
  loadingFooter: {
    padding: 20,
    alignItems: 'center',
  },
  debugInfo: {
    marginVertical: 5,
  },
  debugText: {
    fontSize: 10,
    color: '#999',
    textAlign: 'center',
    fontFamily: 'monospace',
  },
  loadMoreButton: {
    backgroundColor: '#2196F3',
    padding: 15,
    borderRadius: 8,
    margin: 20,
    alignItems: 'center',
  },
  loadMoreButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loadMoreButtonWeb: {
    backgroundColor: '#FF5722',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 8,
  },
  statusCard: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  status: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
    textTransform: 'uppercase',
  },
  detail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 3,
  },
  refreshButton: {
    backgroundColor: '#2196F3',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  refreshButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loadingText: {
    fontSize: 18,
    textAlign: 'center',
    color: '#666',
    marginTop: 50,
  },
  errorText: {
    fontSize: 16,
    color: '#F44336',
    textAlign: 'center',
    marginBottom: 20,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  retryButton: {
    backgroundColor: '#F44336',
    padding: 12,
    borderRadius: 6,
    marginBottom: 20,
  },
  retryButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  helpText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  list: {
    flex: 1,
  },
  companyCard: {
    backgroundColor: 'white',
    padding: 15,
    marginBottom: 10,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  companySymbol: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2196F3',
  },
  companyName: {
    fontSize: 14,
    color: '#333',
    marginTop: 2,
  },
  companySector: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  settingItem: {
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 8,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  settingValue: {
    fontSize: 16,
    color: '#666',
  },
  // Chart Styles
  chartContainer: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333',
    textAlign: 'center',
  },
  // Simple Charts
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  metricCard: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    flex: 0.48,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    alignItems: 'center',
  },
  metricTitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  metricValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  metricChange: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  barChartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    height: 120,
    marginTop: 20,
  },
  barChartItem: {
    alignItems: 'center',
    flex: 1,
  },
  bar: {
    width: 30,
    backgroundColor: '#2196F3',
    marginBottom: 8,
  },
  barLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  barValue: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#333',
  },
  stockChart: {
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    marginTop: 10,
  },
  stockLine: {
    width: '80%',
    height: 3,
    backgroundColor: '#4CAF50',
    marginBottom: 10,
    borderRadius: 2,
  },
  stockTrend: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '500',
  },
  // Events Styles
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333',
  },
  eventsList: {
    flex: 1,
  },
  eventCard: {
    backgroundColor: 'white',
    padding: 15,
    marginBottom: 10,
    borderRadius: 8,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  eventTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
  },
  eventTime: {
    fontSize: 12,
    color: '#666',
  },
  eventType: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  eventTypeText: {
    fontSize: 12,
    color: 'white',
    fontWeight: 'bold',
  },
  // Portfolio Styles
  portfolioSummary: {
    backgroundColor: '#2196F3',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
    alignItems: 'center',
  },
  portfolioTitle: {
    fontSize: 16,
    color: 'white',
    marginBottom: 5,
  },
  portfolioValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: 'white',
  },
  holdingsList: {
    flex: 1,
  },
  holdingCard: {
    backgroundColor: 'white',
    padding: 15,
    marginBottom: 10,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  holdingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  holdingSymbol: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2196F3',
  },
  holdingChange: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  holdingShares: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  holdingValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  // Stock Detail Styles
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stockHeader: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  stockTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  stockSymbol: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2196F3',
    marginBottom: 5,
  },
  stockSector: {
    fontSize: 16,
    color: '#666',
  },
  priceSection: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    alignItems: 'center',
  },
  stockPrice: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  stockChange: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  metricsGrid: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  metricBox: {
    flex: 0.48,
    padding: 15,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  chartSection: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
    textAlign: 'center',
  },
  chartContainer: {
    width: '100%',
  },
  timeFrameSelector: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 15,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 4,
  },
  timeFrameButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  timeFrameButtonActive: {
    backgroundColor: '#2196F3',
  },
  timeFrameText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  timeFrameTextActive: {
    color: 'white',
    fontWeight: 'bold',
  },
  // === DEBUG BORDER SYSTEM ===
  // These borders help visualize chart boundaries and debug positioning issues
  chartWrapper: {
    flexDirection: 'row',
    height: 200,
    borderWidth: 3,
    borderColor: 'blue',    // 🔵 BLUE BORDER = Outer chart container (200px height)
    borderStyle: 'solid',
  },
  yAxisLabels: {
    width: 50,
    justifyContent: 'space-between',
    paddingRight: 8,
    paddingVertical: 10,
    cursor: Platform.OS === 'web' ? 'ns-resize' : 'default',
    position: 'relative',
  },
  yAxisDragging: {
    cursor: Platform.OS === 'web' ? 'grabbing' : 'default',
    backgroundColor: 'rgba(33, 150, 243, 0.1)',
  },
  chartArea: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#fafafa',
    borderRadius: 4,
    borderWidth: 2,
    borderColor: 'green',  // 🟢 GREEN BORDER = Chart rendering area (candlesticks should stay within)
    borderStyle: 'solid',
    cursor: Platform.OS === 'web' ? 'grab' : 'default',
  },
  chartDragging: {
    cursor: Platform.OS === 'web' ? 'grabbing' : 'default',
    backgroundColor: '#f0f8ff',
  },
  gridContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  gridLine: {
    position: 'absolute',
    width: '100%',
    height: 1,
    backgroundColor: '#e0e0e0',
  },
  candlestickContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderWidth: 2,
    borderColor: 'red',     // 🔴 RED BORDER = Candlestick container (positioning layer)
    borderStyle: 'solid',
  },
  candleWick: {
    position: 'absolute',
    width: 1,
    zIndex: 1,
  },
  candleBody: {
    position: 'absolute',
    borderWidth: 1,
    borderRadius: 1,
    minHeight: 2,
    zIndex: 2,
  },
  dragging: {
    color: '#2196F3',
    fontWeight: 'bold',
  },
  chartControls: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    gap: 8,
  },
  resetScaleButton: {
    backgroundColor: '#2196F3',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  resetScaleText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  centerButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  centerButtonText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  resizeIndicator: {
    position: 'absolute',
    right: -15,
    top: '50%',
    marginTop: -8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(33, 150, 243, 0.1)',
    borderRadius: 8,
  },
  resizeIcon: {
    fontSize: 12,
    color: '#2196F3',
    fontWeight: 'bold',
  },
  dragOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
  },
  chartInstructions: {
    marginTop: 8,
    alignItems: 'center',
  },
  instructionText: {
    fontSize: 10,
    color: '#999',
    fontStyle: 'italic',
    textAlign: 'center',
  },
  xAxisLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingLeft: 50,
  },
  axisLabel: {
    fontSize: 10,
    color: '#666',
  },
  unselectable: {
    userSelect: Platform.OS === 'web' ? 'none' : 'auto',
    pointerEvents: 'none',
  },
  chartMock: {
    height: 200,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chartText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
});