import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { mockApi } from '../services/api';
import { formatCurrency, formatPercentage, getChangeColor } from '../utils';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import { RootStackParamList } from '../types';

const { width } = Dimensions.get('window');

type NavigationProp = StackNavigationProp<RootStackParamList>;

interface MarketSummary {
  totalCompanies: number;
  topGainers: Array<{
    symbol: string;
    name: string;
    price: number;
    change: number;
    changePercent: number;
  }>;
  topLosers: Array<{
    symbol: string;
    name: string;
    price: number;
    change: number;
    changePercent: number;
  }>;
  sectorPerformance: Array<{
    sector: string;
    change: number;
    changePercent: number;
  }>;
}

const DashboardScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const [marketData, setMarketData] = useState<MarketSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchMarketData();
  }, []);

  const fetchMarketData = async () => {
    try {
      setError(null);
      const data = await mockApi.getMarketSummary();
      setMarketData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load market data');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchMarketData();
    setRefreshing(false);
  };

  const navigateToStockDetail = (symbol: string, name: string) => {
    navigation.navigate('StockDetail', { symbol, name });
  };

  const renderStockItem = (stock: any, index: number) => (
    <TouchableOpacity
      key={index}
      style={[styles.stockItem, { borderBottomColor: theme.border }]}
      onPress={() => navigateToStockDetail(stock.symbol, stock.name)}
    >
      <View style={styles.stockInfo}>
        <Text style={[styles.stockSymbol, { color: theme.text }]}>
          {stock.symbol}
        </Text>
        <Text style={[styles.stockName, { color: theme.textSecondary }]} numberOfLines={1}>
          {stock.name}
        </Text>
      </View>
      <View style={styles.stockPrice}>
        <Text style={[styles.price, { color: theme.text }]}>
          {formatCurrency(stock.price)}
        </Text>
        <Text style={[styles.change, { color: getChangeColor(stock.change, theme) }]}>
          {formatPercentage(stock.changePercent)}
        </Text>
      </View>
    </TouchableOpacity>
  );

  const renderSectorItem = (sector: any, index: number) => (
    <View
      key={index}
      style={[styles.sectorItem, { borderBottomColor: theme.border }]}
    >
      <Text style={[styles.sectorName, { color: theme.text }]}>
        {sector.sector}
      </Text>
      <Text style={[styles.sectorChange, { color: getChangeColor(sector.change, theme) }]}>
        {formatPercentage(sector.changePercent)}
      </Text>
    </View>
  );

  if (loading) {
    return <LoadingSpinner message="Loading market data..." />;
  }

  if (error || !marketData) {
    return (
      <ErrorMessage
        message={error || 'Failed to load market data'}
        onRetry={fetchMarketData}
      />
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Market Overview */}
      <View style={[styles.section, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Market Overview
        </Text>
        <View style={styles.overviewGrid}>
          <View style={[styles.overviewItem, { borderColor: theme.border }]}>
            <Ionicons name="business-outline" size={24} color={theme.primary} />
            <Text style={[styles.overviewValue, { color: theme.text }]}>
              {marketData.totalCompanies}
            </Text>
            <Text style={[styles.overviewLabel, { color: theme.textSecondary }]}>
              Companies
            </Text>
          </View>
          <View style={[styles.overviewItem, { borderColor: theme.border }]}>
            <Ionicons name="trending-up-outline" size={24} color={theme.success} />
            <Text style={[styles.overviewValue, { color: theme.text }]}>
              {marketData.topGainers.length}
            </Text>
            <Text style={[styles.overviewLabel, { color: theme.textSecondary }]}>
              Gainers
            </Text>
          </View>
          <View style={styles.overviewItem}>
            <Ionicons name="trending-down-outline" size={24} color={theme.error} />
            <Text style={[styles.overviewValue, { color: theme.text }]}>
              {marketData.topLosers.length}
            </Text>
            <Text style={[styles.overviewLabel, { color: theme.textSecondary }]}>
              Losers
            </Text>
          </View>
        </View>
      </View>

      {/* Top Gainers */}
      <View style={[styles.section, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Top Gainers
          </Text>
          <Ionicons name="trending-up" size={20} color={theme.success} />
        </View>
        {marketData.topGainers.map(renderStockItem)}
      </View>

      {/* Top Losers */}
      <View style={[styles.section, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>
            Top Losers
          </Text>
          <Ionicons name="trending-down" size={20} color={theme.error} />
        </View>
        {marketData.topLosers.map(renderStockItem)}
      </View>

      {/* Sector Performance */}
      <View style={[styles.section, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Sector Performance
        </Text>
        {marketData.sectorPerformance.map(renderSectorItem)}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  section: {
    margin: 16,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  overviewGrid: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  overviewItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 16,
    borderRightWidth: 1,
  },
  overviewValue: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 8,
    marginBottom: 4,
  },
  overviewLabel: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  stockItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  stockInfo: {
    flex: 1,
  },
  stockSymbol: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  stockName: {
    fontSize: 12,
    fontWeight: '400',
  },
  stockPrice: {
    alignItems: 'flex-end',
  },
  price: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  change: {
    fontSize: 14,
    fontWeight: '600',
  },
  sectorItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  sectorName: {
    fontSize: 16,
    fontWeight: '500',
  },
  sectorChange: {
    fontSize: 16,
    fontWeight: '600',
  },
});

export default DashboardScreen;