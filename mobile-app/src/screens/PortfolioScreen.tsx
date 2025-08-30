import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { mockApi } from '../services/api';
import { Portfolio, RootStackParamList } from '../types';
import { formatCurrency, formatPercentage, getChangeColor, generateId } from '../utils';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';

type NavigationProp = StackNavigationProp<RootStackParamList>;

const PortfolioScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<NavigationProp>();
  
  const [portfolio, setPortfolio] = useState<Portfolio[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadPortfolio();
  }, []);

  const loadPortfolio = async () => {
    try {
      setError(null);
      
      // Load portfolio from AsyncStorage
      const portfolioData = await AsyncStorage.getItem('portfolio');
      const savedPortfolio: Portfolio[] = portfolioData ? JSON.parse(portfolioData) : [];
      
      // Update current prices for all holdings
      if (savedPortfolio.length > 0) {
        const updatedPortfolio = await Promise.all(
          savedPortfolio.map(async (holding) => {
            try {
              const currentPrice = await mockApi.getCurrentPrice(holding.symbol);
              const totalValue = holding.shares * currentPrice.price;
              const costBasis = holding.shares * holding.averagePrice;
              const gainLoss = totalValue - costBasis;
              const gainLossPercent = (gainLoss / costBasis) * 100;
              
              return {
                ...holding,
                currentPrice: currentPrice.price,
                totalValue,
                gainLoss,
                gainLossPercent,
              };
            } catch {
              return holding;
            }
          })
        );
        
        setPortfolio(updatedPortfolio);
        // Save updated portfolio
        await AsyncStorage.setItem('portfolio', JSON.stringify(updatedPortfolio));
      } else {
        // Add some sample data for demonstration
        const samplePortfolio = await createSamplePortfolio();
        setPortfolio(samplePortfolio);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load portfolio');
    } finally {
      setLoading(false);
    }
  };

  const createSamplePortfolio = async (): Promise<Portfolio[]> => {
    const sampleStocks = [
      { symbol: 'AAPL', shares: 10, averagePrice: 150.00 },
      { symbol: 'MSFT', shares: 5, averagePrice: 300.00 },
      { symbol: 'GOOGL', shares: 3, averagePrice: 2800.00 },
    ];

    const portfolio = await Promise.all(
      sampleStocks.map(async (stock) => {
        try {
          const currentPrice = await mockApi.getCurrentPrice(stock.symbol);
          const totalValue = stock.shares * currentPrice.price;
          const costBasis = stock.shares * stock.averagePrice;
          const gainLoss = totalValue - costBasis;
          const gainLossPercent = (gainLoss / costBasis) * 100;

          return {
            id: generateId(),
            symbol: stock.symbol,
            shares: stock.shares,
            averagePrice: stock.averagePrice,
            currentPrice: currentPrice.price,
            totalValue,
            gainLoss,
            gainLossPercent,
            dateAdded: new Date().toISOString(),
          };
        } catch {
          const totalValue = stock.shares * stock.averagePrice;
          return {
            id: generateId(),
            symbol: stock.symbol,
            shares: stock.shares,
            averagePrice: stock.averagePrice,
            currentPrice: stock.averagePrice,
            totalValue,
            gainLoss: 0,
            gainLossPercent: 0,
            dateAdded: new Date().toISOString(),
          };
        }
      })
    );

    await AsyncStorage.setItem('portfolio', JSON.stringify(portfolio));
    return portfolio;
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadPortfolio();
    setRefreshing(false);
  };

  const removeFromPortfolio = async (id: string) => {
    try {
      const updatedPortfolio = portfolio.filter(holding => holding.id !== id);
      setPortfolio(updatedPortfolio);
      await AsyncStorage.setItem('portfolio', JSON.stringify(updatedPortfolio));
    } catch (err) {
      Alert.alert('Error', 'Failed to remove from portfolio');
    }
  };

  const handleRemove = (holding: Portfolio) => {
    Alert.alert(
      'Remove from Portfolio',
      `Remove ${holding.symbol} from your portfolio?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => removeFromPortfolio(holding.id),
        },
      ]
    );
  };

  const navigateToStockDetail = (symbol: string) => {
    navigation.navigate('StockDetail', { symbol, name: symbol });
  };

  // Calculate portfolio totals
  const portfolioValue = portfolio.reduce((sum, holding) => sum + holding.totalValue, 0);
  const totalGainLoss = portfolio.reduce((sum, holding) => sum + holding.gainLoss, 0);
  const totalCostBasis = portfolio.reduce((sum, holding) => sum + (holding.shares * holding.averagePrice), 0);
  const totalGainLossPercent = totalCostBasis > 0 ? (totalGainLoss / totalCostBasis) * 100 : 0;

  const renderPortfolioItem = ({ item }: { item: Portfolio }) => (
    <TouchableOpacity
      style={[styles.portfolioItem, { backgroundColor: theme.card, borderColor: theme.border }]}
      onPress={() => navigateToStockDetail(item.symbol)}
    >
      <View style={styles.itemHeader}>
        <View style={styles.symbolInfo}>
          <Text style={[styles.symbol, { color: theme.text }]}>
            {item.symbol}
          </Text>
          <Text style={[styles.shares, { color: theme.textSecondary }]}>
            {item.shares} shares
          </Text>
        </View>
        <TouchableOpacity
          style={styles.removeButton}
          onPress={() => handleRemove(item)}
        >
          <Ionicons name="trash-outline" size={20} color={theme.error} />
        </TouchableOpacity>
      </View>
      
      <View style={styles.itemDetails}>
        <View style={styles.priceInfo}>
          <Text style={[styles.currentPrice, { color: theme.text }]}>
            {formatCurrency(item.currentPrice)}
          </Text>
          <Text style={[styles.averagePrice, { color: theme.textSecondary }]}>
            Avg: {formatCurrency(item.averagePrice)}
          </Text>
        </View>
        
        <View style={styles.valueInfo}>
          <Text style={[styles.totalValue, { color: theme.text }]}>
            {formatCurrency(item.totalValue)}
          </Text>
          <Text style={[styles.gainLoss, { color: getChangeColor(item.gainLoss, theme) }]}>
            {item.gainLoss >= 0 ? '+' : ''}{formatCurrency(item.gainLoss)} ({formatPercentage(item.gainLossPercent)})
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  const EmptyPortfolio = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="wallet-outline" size={64} color={theme.textSecondary} />
      <Text style={[styles.emptyTitle, { color: theme.text }]}>
        Your Portfolio is Empty
      </Text>
      <Text style={[styles.emptyMessage, { color: theme.textSecondary }]}>
        Start building your portfolio by adding stocks from the Stock Scanner
      </Text>
      <TouchableOpacity
        style={[styles.exploreButton, { backgroundColor: theme.primary }]}
        onPress={() => navigation.navigate('Main')}
      >
        <Text style={styles.exploreButtonText}>
          Explore Stocks
        </Text>
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return <LoadingSpinner message="Loading portfolio..." />;
  }

  if (error) {
    return (
      <ErrorMessage
        message={error}
        onRetry={loadPortfolio}
      />
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {portfolio.length === 0 ? (
        <EmptyPortfolio />
      ) : (
        <>
          {/* Portfolio Summary */}
          <View style={[styles.summary, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.summaryTitle, { color: theme.text }]}>
              Portfolio Value
            </Text>
            <Text style={[styles.portfolioValue, { color: theme.text }]}>
              {formatCurrency(portfolioValue)}
            </Text>
            <View style={styles.summaryDetails}>
              <Text style={[styles.gainLossText, { color: getChangeColor(totalGainLoss, theme) }]}>
                {totalGainLoss >= 0 ? '+' : ''}{formatCurrency(totalGainLoss)}
              </Text>
              <Text style={[styles.gainLossPercent, { color: getChangeColor(totalGainLoss, theme) }]}>
                ({formatPercentage(totalGainLossPercent)})
              </Text>
            </View>
            <Text style={[styles.costBasis, { color: theme.textSecondary }]}>
              Cost Basis: {formatCurrency(totalCostBasis)}
            </Text>
          </View>

          {/* Holdings List */}
          <FlatList
            data={portfolio}
            renderItem={renderPortfolioItem}
            keyExtractor={(item) => item.id}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={theme.primary}
              />
            }
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
          />
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  summary: {
    margin: 16,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  portfolioValue: {
    fontSize: 32,
    fontWeight: '700',
    marginBottom: 8,
  },
  summaryDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  gainLossText: {
    fontSize: 18,
    fontWeight: '600',
    marginRight: 8,
  },
  gainLossPercent: {
    fontSize: 18,
    fontWeight: '600',
  },
  costBasis: {
    fontSize: 14,
    fontWeight: '500',
  },
  listContent: {
    paddingBottom: 20,
  },
  portfolioItem: {
    marginHorizontal: 16,
    marginVertical: 4,
    padding: 16,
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
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  symbolInfo: {
    flex: 1,
  },
  symbol: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 2,
  },
  shares: {
    fontSize: 14,
    fontWeight: '500',
  },
  removeButton: {
    padding: 8,
  },
  itemDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  priceInfo: {
    alignItems: 'flex-start',
  },
  currentPrice: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  averagePrice: {
    fontSize: 12,
    fontWeight: '500',
  },
  valueInfo: {
    alignItems: 'flex-end',
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 2,
  },
  gainLoss: {
    fontSize: 14,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '700',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyMessage: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  exploreButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  exploreButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default PortfolioScreen;