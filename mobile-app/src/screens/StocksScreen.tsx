import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Dimensions,
  RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { api, mockApi } from '../services/api';
import { Company, RootStackParamList } from '../types';
import { debounce, sortCompanies, filterCompanies } from '../utils';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';
import StockCard from '../components/StockCard';

const { height } = Dimensions.get('window');

type NavigationProp = StackNavigationProp<RootStackParamList>;

interface StockWithPrice extends Company {
  price: number;
  change: number;
  changePercent: number;
}

const StocksScreen: React.FC = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<NavigationProp>();
  
  // State
  const [companies, setCompanies] = useState<Company[]>([]);
  const [stockPrices, setStockPrices] = useState<Record<string, { price: number; change: number; changePercent: number }>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSector, setSelectedSector] = useState<string>('');
  const [sortBy, setSortBy] = useState<'name' | 'symbol' | 'sector'>('name');
  const [showFilters, setShowFilters] = useState(false);

  // Get unique sectors
  const sectors = useMemo(() => {
    const uniqueSectors = [...new Set(companies.map(c => c.sector).filter(Boolean))].sort();
    return uniqueSectors;
  }, [companies]);

  // Filtered and sorted companies
  const filteredStocks = useMemo(() => {
    let filtered = filterCompanies(companies, searchQuery, selectedSector);
    filtered = sortCompanies(filtered, sortBy);
    
    return filtered.map(company => ({
      ...company,
      price: stockPrices[company.symbol]?.price || 0,
      change: stockPrices[company.symbol]?.change || 0,
      changePercent: stockPrices[company.symbol]?.changePercent || 0,
    }));
  }, [companies, stockPrices, searchQuery, selectedSector, sortBy]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setError(null);
      
      // Fetch companies
      const companiesResponse = await api.getCompanies();
      setCompanies(companiesResponse.companies);
      
      // Fetch price data for all companies (using mock for now)
      const pricesPromises = companiesResponse.companies.map(async (company) => {
        try {
          const priceData = await mockApi.getCurrentPrice(company.symbol);
          return { symbol: company.symbol, ...priceData };
        } catch {
          return {
            symbol: company.symbol,
            price: 0,
            change: 0,
            changePercent: 0,
          };
        }
      });
      
      const priceResults = await Promise.all(pricesPromises);
      const pricesMap = priceResults.reduce((acc, price) => {
        acc[price.symbol] = {
          price: price.price,
          change: price.change,
          changePercent: price.changePercent,
        };
        return acc;
      }, {} as Record<string, { price: number; change: number; changePercent: number }>);
      
      setStockPrices(pricesMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load stocks');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const debouncedSearch = useMemo(
    () => debounce((query: string) => setSearchQuery(query), 300),
    []
  );

  const handleSearchChange = (text: string) => {
    debouncedSearch(text);
  };

  const navigateToStockDetail = (symbol: string, name: string) => {
    navigation.navigate('StockDetail', { symbol, name });
  };

  const renderStockItem = ({ item }: { item: StockWithPrice }) => (
    <StockCard
      company={item}
      price={item.price}
      change={item.change}
      changePercent={item.changePercent}
      onPress={() => navigateToStockDetail(item.symbol, item.name)}
    />
  );

  const FilterModal = () => (
    <Modal
      visible={showFilters}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setShowFilters(false)}
    >
      <View style={[styles.filterModal, { backgroundColor: theme.background }]}>
        <View style={[styles.filterHeader, { borderBottomColor: theme.border }]}>
          <Text style={[styles.filterTitle, { color: theme.text }]}>
            Filters & Sort
          </Text>
          <TouchableOpacity onPress={() => setShowFilters(false)}>
            <Ionicons name="close" size={24} color={theme.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.filterContent}>
          {/* Sort Options */}
          <View style={styles.filterSection}>
            <Text style={[styles.filterSectionTitle, { color: theme.text }]}>
              Sort By
            </Text>
            {['name', 'symbol', 'sector'].map((option) => (
              <TouchableOpacity
                key={option}
                style={[
                  styles.filterOption,
                  { backgroundColor: sortBy === option ? theme.primary + '20' : 'transparent' }
                ]}
                onPress={() => setSortBy(option as 'name' | 'symbol' | 'sector')}
              >
                <Text style={[styles.filterOptionText, { color: theme.text }]}>
                  {option.charAt(0).toUpperCase() + option.slice(1)}
                </Text>
                {sortBy === option && (
                  <Ionicons name="checkmark" size={20} color={theme.primary} />
                )}
              </TouchableOpacity>
            ))}
          </View>

          {/* Sector Filter */}
          <View style={styles.filterSection}>
            <Text style={[styles.filterSectionTitle, { color: theme.text }]}>
              Sector
            </Text>
            <TouchableOpacity
              style={[
                styles.filterOption,
                { backgroundColor: selectedSector === '' ? theme.primary + '20' : 'transparent' }
              ]}
              onPress={() => setSelectedSector('')}
            >
              <Text style={[styles.filterOptionText, { color: theme.text }]}>
                All Sectors
              </Text>
              {selectedSector === '' && (
                <Ionicons name="checkmark" size={20} color={theme.primary} />
              )}
            </TouchableOpacity>
            {sectors.map((sector) => (
              <TouchableOpacity
                key={sector}
                style={[
                  styles.filterOption,
                  { backgroundColor: selectedSector === sector ? theme.primary + '20' : 'transparent' }
                ]}
                onPress={() => setSelectedSector(sector)}
              >
                <Text style={[styles.filterOptionText, { color: theme.text }]}>
                  {sector}
                </Text>
                {selectedSector === sector && (
                  <Ionicons name="checkmark" size={20} color={theme.primary} />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );

  if (loading) {
    return <LoadingSpinner message="Loading stocks..." />;
  }

  if (error) {
    return (
      <ErrorMessage
        message={error}
        onRetry={fetchData}
      />
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Search and Filter Bar */}
      <View style={[styles.searchContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={[styles.searchInputContainer, { backgroundColor: theme.background, borderColor: theme.border }]}>
          <Ionicons name="search" size={20} color={theme.textSecondary} />
          <TextInput
            style={[styles.searchInput, { color: theme.text }]}
            placeholder="Search stocks..."
            placeholderTextColor={theme.textSecondary}
            onChangeText={handleSearchChange}
          />
        </View>
        <TouchableOpacity
          style={[styles.filterButton, { backgroundColor: theme.primary }]}
          onPress={() => setShowFilters(true)}
        >
          <Ionicons name="funnel" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Results Info */}
      <View style={styles.resultsInfo}>
        <Text style={[styles.resultsText, { color: theme.textSecondary }]}>
          {filteredStocks.length} stocks
          {selectedSector && ` in ${selectedSector}`}
        </Text>
      </View>

      {/* Stock List */}
      <FlatList
        data={filteredStocks}
        renderItem={renderStockItem}
        keyExtractor={(item) => item.symbol}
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

      <FilterModal />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchContainer: {
    flexDirection: 'row',
    padding: 16,
    borderBottomWidth: 1,
    alignItems: 'center',
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
  },
  filterButton: {
    padding: 10,
    borderRadius: 8,
  },
  resultsInfo: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  resultsText: {
    fontSize: 14,
    fontWeight: '500',
  },
  listContent: {
    paddingBottom: 20,
  },
  filterModal: {
    flex: 1,
  },
  filterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  filterTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  filterContent: {
    flex: 1,
    padding: 16,
  },
  filterSection: {
    marginBottom: 32,
  },
  filterSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  filterOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 4,
  },
  filterOptionText: {
    fontSize: 16,
    fontWeight: '500',
  },
});

export default StocksScreen;