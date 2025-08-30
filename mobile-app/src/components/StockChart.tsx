import React from 'react';
import { View, Text, Dimensions, StyleSheet } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { useTheme } from '../context/ThemeContext';
import { StockPrice } from '../types';

const { width } = Dimensions.get('window');

interface StockChartProps {
  data: StockPrice[];
  period: string;
}

const StockChart: React.FC<StockChartProps> = ({ data, period }) => {
  const { theme, isDark } = useTheme();

  if (!data || data.length === 0) {
    return (
      <View style={[styles.emptyContainer, { backgroundColor: theme.card }]}>
        <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
          No chart data available
        </Text>
      </View>
    );
  }

  // Prepare chart data
  const prices = data.map(item => item.close_price);
  const labels = data.map((item, index) => {
    const date = new Date(item.date);
    if (period === '1D') {
      return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    } else if (period === '1W' || period === '1M') {
      return `${date.getMonth() + 1}/${date.getDate()}`;
    } else {
      return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear().toString().substr(2)}`;
    }
  });

  // Sample every nth point for better display
  const sampleSize = Math.max(1, Math.floor(data.length / 8));
  const sampledPrices = prices.filter((_, index) => index % sampleSize === 0);
  const sampledLabels = labels.filter((_, index) => index % sampleSize === 0);

  const chartData = {
    labels: sampledLabels,
    datasets: [
      {
        data: sampledPrices,
        color: (opacity = 1) => theme.primary,
        strokeWidth: 2,
      },
    ],
  };

  const chartConfig = {
    backgroundColor: theme.card,
    backgroundGradientFrom: theme.card,
    backgroundGradientTo: theme.card,
    decimalPlaces: 2,
    color: (opacity = 1) => `rgba(${isDark ? '255, 255, 255' : '0, 0, 0'}, ${opacity})`,
    labelColor: (opacity = 1) => `rgba(${isDark ? '255, 255, 255' : '0, 0, 0'}, ${opacity * 0.7})`,
    style: {
      borderRadius: 16,
    },
    propsForDots: {
      r: '0',
    },
    propsForBackgroundLines: {
      strokeDasharray: '',
      stroke: theme.border,
      strokeWidth: 1,
    },
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.card }]}>
      <LineChart
        data={chartData}
        width={width - 32}
        height={220}
        chartConfig={chartConfig}
        bezier
        style={styles.chart}
        withInnerLines={true}
        withOuterLines={false}
        withVerticalLines={false}
        withHorizontalLines={true}
        withDots={false}
        withShadow={false}
        withVerticalLabels={true}
        withHorizontalLabels={true}
        fromZero={false}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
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
  chart: {
    marginVertical: 8,
    borderRadius: 16,
  },
  emptyContainer: {
    height: 220,
    borderRadius: 16,
    justifyContent: 'center',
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
  emptyText: {
    fontSize: 16,
    fontWeight: '500',
  },
});

export default StockChart;