import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { formatCurrency, formatPercentage, getChangeColor } from '../utils';
import { Company } from '../types';

interface StockCardProps {
  company: Company;
  price?: number;
  change?: number;
  changePercent?: number;
  onPress: () => void;
}

const StockCard: React.FC<StockCardProps> = ({
  company,
  price = 0,
  change = 0,
  changePercent = 0,
  onPress,
}) => {
  const { theme } = useTheme();
  const changeColor = getChangeColor(change, theme);
  
  return (
    <TouchableOpacity
      style={[styles.container, { backgroundColor: theme.card, borderColor: theme.border }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.header}>
        <View style={styles.symbolContainer}>
          <Text style={[styles.symbol, { color: theme.text }]}>
            {company.symbol}
          </Text>
          <Text style={[styles.name, { color: theme.textSecondary }]} numberOfLines={1}>
            {company.name}
          </Text>
        </View>
        <View style={styles.priceContainer}>
          <Text style={[styles.price, { color: theme.text }]}>
            {formatCurrency(price)}
          </Text>
          <View style={styles.changeContainer}>
            <Text style={[styles.change, { color: changeColor }]}>
              {formatPercentage(changePercent)}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.footer}>
        <Text style={[styles.sector, { color: theme.textSecondary }]}>
          {company.sector}
        </Text>
        <Text style={[styles.changeValue, { color: changeColor }]}>
          {change >= 0 ? '+' : ''}{formatCurrency(change)}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 4,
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  symbolContainer: {
    flex: 1,
    marginRight: 16,
  },
  symbol: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 2,
  },
  name: {
    fontSize: 14,
    fontWeight: '400',
  },
  priceContainer: {
    alignItems: 'flex-end',
  },
  price: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 2,
  },
  changeContainer: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    minWidth: 60,
    alignItems: 'center',
  },
  change: {
    fontSize: 14,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sector: {
    fontSize: 12,
    fontWeight: '500',
  },
  changeValue: {
    fontSize: 14,
    fontWeight: '500',
  },
});

export default StockCard;