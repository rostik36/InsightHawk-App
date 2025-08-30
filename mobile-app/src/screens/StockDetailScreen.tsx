import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Alert,
} from 'react-native';
import { RouteProp, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { api, mockApi } from '../services/api';
import { Company, StockPrice, RootStackParamList } from '../types';
import { formatCurrency, formatPercentage, formatVolume, getChangeColor } from '../utils';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import StockChart from '../components/StockChart';

type StockDetailRouteProp = RouteProp<RootStackParamList, 'StockDetail'>;

interface StockData {
  company: Company;
  currentPrice: { price: number; change: number; changePercent: number };
  priceHistory: StockPrice[];
}

const StockDetailScreen: React.FC = () => {
  const { theme } = useTheme();
  const route = useRoute<StockDetailRouteProp>();
  const { symbol, name } = route.params;

  // State
  const [stockData, setStockData] = useState<StockData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState('1M');

  const periods = [
    { label: '1D', value: '1D', days: 1 },
    { label: '1W', value: '1W', days: 7 },
    { label: '1M', value: '1M', days: 30 },
    { label: '3M', value: '3M', days: 90 },
    { label: '1Y', value: '1Y', days: 365 },
  ];

  useEffect(() => {
    fetchStockData();
  }, [symbol, selectedPeriod]);

  const fetchStockData = async () => {
    try {
      setError(null);
      
      // Get selected period days
      const selectedPeriodObj = periods.find(p => p.value === selectedPeriod);
      const days = selectedPeriodObj?.days || 30;
      
      // Fetch company data and price information
      const [companyData, currentPriceData, priceHistoryData] = await Promise.all([
        api.getCompany(symbol),
        mockApi.getCurrentPrice(symbol),
        mockApi.getStockPrices(symbol, days),
      ]);

      setStockData({
        company: companyData,
        currentPrice: currentPriceData,
        priceHistory: priceHistoryData,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load stock data');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchStockData();
    setRefreshing(false);
  };

  const handleAddToPortfolio = () => {
    if (!stockData) return;
    
    Alert.alert(
      'Add to Portfolio',
      `Add ${symbol} to your portfolio?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add',
          onPress: () => {
            // TODO: Navigate to add to portfolio screen
            Alert.alert('Success', `${symbol} added to portfolio!`);
          },
        },
      ]
    );
  };

  const handleCreateAlert = () => {
    if (!stockData) return;
    
    Alert.alert(
      'Create Alert',
      `Create a price alert for ${symbol}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Create',
          onPress: () => {
            // TODO: Navigate to create alert screen
            Alert.alert('Success', `Alert created for ${symbol}!`);
          },
        },
      ]
    );
  };

  if (loading) {
    return <LoadingSpinner message="Loading stock data..." />;
  }

  if (error || !stockData) {
    return (
      <ErrorMessage
        message={error || 'Failed to load stock data'}
        onRetry={fetchStockData}
      />
    );
  }

  const { company, currentPrice, priceHistory } = stockData;
  const changeColor = getChangeColor(currentPrice.change, theme);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Stock Header */}
      <View style={[styles.header, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.headerContent}>
          <View style={styles.stockInfo}>
            <Text style={[styles.companyName, { color: theme.text }]}>
              {company.name}
            </Text>
            <Text style={[styles.sector, { color: theme.textSecondary }]}>
              {company.sector} • {company.industry}
            </Text>
          </View>
          <View style={styles.priceInfo}>
            <Text style={[styles.currentPrice, { color: theme.text }]}>
              {formatCurrency(currentPrice.price)}
            </Text>
            <View style={styles.changeContainer}>
              <Text style={[styles.change, { color: changeColor }]}>
                {currentPrice.change >= 0 ? '+' : ''}{formatCurrency(currentPrice.change)}
              </Text>
              <Text style={[styles.changePercent, { color: changeColor }]}>
                ({formatPercentage(currentPrice.changePercent)})
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Action Buttons */}
      <View style={[styles.actions, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: theme.primary }]}
          onPress={handleAddToPortfolio}
        >
          <Ionicons name="wallet-outline" size={20} color="#FFFFFF" />
          <Text style={styles.actionButtonText}>Add to Portfolio</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: theme.secondary }]}
          onPress={handleCreateAlert}
        >
          <Ionicons name="notifications-outline" size={20} color="#FFFFFF" />
          <Text style={styles.actionButtonText}>Create Alert</Text>
        </TouchableOpacity>
      </View>

      {/* Chart Period Selector */}
      <View style={[styles.periodSelector, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Price Chart
        </Text>
        <View style={styles.periodButtons}>
          {periods.map(period => (
            <TouchableOpacity
              key={period.value}
              style={[
                styles.periodButton,
                {
                  backgroundColor: selectedPeriod === period.value
                    ? theme.primary
                    : theme.background,
                  borderColor: theme.border,
                }
              ]}
              onPress={() => setSelectedPeriod(period.value)}
            >
              <Text
                style={[
                  styles.periodButtonText,
                  {
                    color: selectedPeriod === period.value
                      ? '#FFFFFF'
                      : theme.text,
                  }
                ]}
              >
                {period.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Stock Chart */}
      <View style={styles.chartContainer}>
        <StockChart data={priceHistory} period={selectedPeriod} />
      </View>

      {/* Key Statistics */}
      <View style={[styles.section, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Key Statistics
        </Text>
        <View style={styles.statsGrid}>
          <View style={[styles.statItem, { borderColor: theme.border }]}>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
              Market Cap
            </Text>
            <Text style={[styles.statValue, { color: theme.text }]}>
              {company.market_cap ? `$${(company.market_cap / 1000000).toFixed(2)}B` : 'N/A'}
            </Text>
          </View>
          <View style={[styles.statItem, { borderColor: theme.border }]}>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
              Day High
            </Text>
            <Text style={[styles.statValue, { color: theme.text }]}>
              {formatCurrency(Math.max(...priceHistory.map(p => p.high_price)))}
            </Text>
          </View>
          <View style={[styles.statItem, { borderColor: theme.border }]}>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
              Day Low
            </Text>
            <Text style={[styles.statValue, { color: theme.text }]}>
              {formatCurrency(Math.min(...priceHistory.map(p => p.low_price)))}
            </Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>
              Volume
            </Text>
            <Text style={[styles.statValue, { color: theme.text }]}>
              {priceHistory.length > 0 ? formatVolume(priceHistory[priceHistory.length - 1].volume) : 'N/A'}
            </Text>
          </View>
        </View>
      </View>

      {/* Company Info */}
      <View style={[styles.section, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>
          Company Information
        </Text>
        <View style={styles.infoGrid}>
          <View style={styles.infoItem}>
            <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>
              Symbol
            </Text>
            <Text style={[styles.infoValue, { color: theme.text }]}>
              {company.symbol}
            </Text>
          </View>
          <View style={styles.infoItem}>
            <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>
              Sector
            </Text>
            <Text style={[styles.infoValue, { color: theme.text }]}>
              {company.sector}
            </Text>
          </View>
          <View style={styles.infoItem}>
            <Text style={[styles.infoLabel, { color: theme.textSecondary }]}>
              Industry
            </Text>
            <Text style={[styles.infoValue, { color: theme.text }]}>
              {company.industry}
            </Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    margin: 16,
    borderRadius: 12,
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  headerContent: {
    padding: 16,
  },
  stockInfo: {
    marginBottom: 12,
  },
  companyName: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  sector: {
    fontSize: 14,
    fontWeight: '500',
  },
  priceInfo: {
    alignItems: 'flex-start',
  },
  currentPrice: {
    fontSize: 32,
    fontWeight: '700',
    marginBottom: 4,
  },
  changeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  change: {
    fontSize: 16,
    fontWeight: '600',
    marginRight: 8,
  },
  changePercent: {
    fontSize: 16,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    marginHorizontal: 4,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  periodSelector: {
    margin: 16,
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  periodButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  periodButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    minWidth: 50,
    alignItems: 'center',
  },
  periodButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  chartContainer: {
    marginHorizontal: 16,
    marginBottom: 16,
  },
  section: {
    margin: 16,
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  statItem: {
    width: '50%',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderRightWidth: 1,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  infoGrid: {
    gap: 16,
  },
  infoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '600',
  },
});

export default StockDetailScreen;