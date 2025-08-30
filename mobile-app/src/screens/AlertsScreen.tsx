import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert as AlertDialog,
  Modal,
  TextInput,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { Alert } from '../types';
import { formatCurrency, generateId, calculateDaysAgo } from '../utils';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';

const AlertsScreen: React.FC = () => {
  const { theme } = useTheme();
  
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newAlert, setNewAlert] = useState({
    symbol: '',
    type: 'price_above' as Alert['type'],
    condition: '',
    message: '',
  });

  useEffect(() => {
    loadAlerts();
  }, []);

  const loadAlerts = async () => {
    try {
      setError(null);
      
      // Load alerts from AsyncStorage
      const alertsData = await AsyncStorage.getItem('alerts');
      const savedAlerts: Alert[] = alertsData ? JSON.parse(alertsData) : [];
      
      if (savedAlerts.length === 0) {
        // Create sample alerts for demonstration
        const sampleAlerts = createSampleAlerts();
        setAlerts(sampleAlerts);
        await AsyncStorage.setItem('alerts', JSON.stringify(sampleAlerts));
      } else {
        setAlerts(savedAlerts);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load alerts');
    } finally {
      setLoading(false);
    }
  };

  const createSampleAlerts = (): Alert[] => [
    {
      id: generateId(),
      symbol: 'AAPL',
      type: 'price_above',
      condition: 180,
      isActive: true,
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      message: 'AAPL reached target price of $180',
    },
    {
      id: generateId(),
      symbol: 'TSLA',
      type: 'price_below',
      condition: 200,
      isActive: true,
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      message: 'TSLA dropped below $200',
    },
    {
      id: generateId(),
      symbol: 'GOOGL',
      type: 'price_above',
      condition: 150,
      isActive: false,
      createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      triggeredAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
      message: 'GOOGL reached $150 - Alert triggered!',
    },
  ];

  const saveAlerts = async (updatedAlerts: Alert[]) => {
    try {
      await AsyncStorage.setItem('alerts', JSON.stringify(updatedAlerts));
      setAlerts(updatedAlerts);
    } catch (err) {
      AlertDialog.alert('Error', 'Failed to save alerts');
    }
  };

  const toggleAlert = async (id: string) => {
    const updatedAlerts = alerts.map(alert =>
      alert.id === id ? { ...alert, isActive: !alert.isActive } : alert
    );
    await saveAlerts(updatedAlerts);
  };

  const deleteAlert = async (id: string) => {
    const updatedAlerts = alerts.filter(alert => alert.id !== id);
    await saveAlerts(updatedAlerts);
  };

  const handleDeleteAlert = (alert: Alert) => {
    AlertDialog.alert(
      'Delete Alert',
      `Delete alert for ${alert.symbol}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteAlert(alert.id),
        },
      ]
    );
  };

  const createAlert = async () => {
    if (!newAlert.symbol || !newAlert.condition) {
      AlertDialog.alert('Error', 'Please fill in all required fields');
      return;
    }

    const alert: Alert = {
      id: generateId(),
      symbol: newAlert.symbol.toUpperCase(),
      type: newAlert.type,
      condition: parseFloat(newAlert.condition),
      isActive: true,
      createdAt: new Date().toISOString(),
      message: newAlert.message || `${newAlert.symbol} ${newAlert.type.replace('_', ' ')} ${formatCurrency(parseFloat(newAlert.condition))}`,
    };

    const updatedAlerts = [alert, ...alerts];
    await saveAlerts(updatedAlerts);
    setShowCreateModal(false);
    setNewAlert({ symbol: '', type: 'price_above', condition: '', message: '' });
  };

  const getAlertIcon = (type: Alert['type']) => {
    switch (type) {
      case 'price_above':
        return 'trending-up-outline';
      case 'price_below':
        return 'trending-down-outline';
      case 'volume':
        return 'bar-chart-outline';
      case 'news':
        return 'newspaper-outline';
      default:
        return 'notifications-outline';
    }
  };

  const getAlertTypeText = (type: Alert['type']) => {
    switch (type) {
      case 'price_above':
        return 'Price Above';
      case 'price_below':
        return 'Price Below';
      case 'volume':
        return 'Volume Alert';
      case 'news':
        return 'News Alert';
      default:
        return 'Alert';
    }
  };

  const renderAlertItem = ({ item }: { item: Alert }) => (
    <View style={[styles.alertItem, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.alertHeader}>
        <View style={styles.alertInfo}>
          <View style={styles.symbolRow}>
            <Text style={[styles.symbol, { color: theme.text }]}>
              {item.symbol}
            </Text>
            <View style={[
              styles.statusBadge,
              {
                backgroundColor: item.isActive
                  ? theme.success + '20'
                  : item.triggeredAt
                  ? theme.warning + '20'
                  : theme.textSecondary + '20'
              }
            ]}>
              <Text style={[
                styles.statusText,
                {
                  color: item.isActive
                    ? theme.success
                    : item.triggeredAt
                    ? theme.warning
                    : theme.textSecondary
                }
              ]}>
                {item.isActive ? 'Active' : item.triggeredAt ? 'Triggered' : 'Inactive'}
              </Text>
            </View>
          </View>
          <Text style={[styles.alertType, { color: theme.textSecondary }]}>
            {getAlertTypeText(item.type)} {formatCurrency(item.condition)}
          </Text>
          <Text style={[styles.alertMessage, { color: theme.text }]}>
            {item.message}
          </Text>
          <Text style={[styles.createdAt, { color: theme.textSecondary }]}>
            Created {calculateDaysAgo(item.createdAt)}
            {item.triggeredAt && ` • Triggered ${calculateDaysAgo(item.triggeredAt)}`}
          </Text>
        </View>
        <View style={styles.alertActions}>
          <Ionicons 
            name={getAlertIcon(item.type)} 
            size={24} 
            color={theme.primary} 
            style={styles.alertIcon}
          />
          <Switch
            value={item.isActive && !item.triggeredAt}
            onValueChange={() => toggleAlert(item.id)}
            trackColor={{ false: theme.border, true: theme.primary + '40' }}
            thumbColor={item.isActive ? theme.primary : theme.textSecondary}
            disabled={!!item.triggeredAt}
          />
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => handleDeleteAlert(item)}
          >
            <Ionicons name="trash-outline" size={20} color={theme.error} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const CreateAlertModal = () => (
    <Modal
      visible={showCreateModal}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setShowCreateModal(false)}
    >
      <View style={[styles.modalContainer, { backgroundColor: theme.background }]}>
        <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
          <Text style={[styles.modalTitle, { color: theme.text }]}>
            Create Alert
          </Text>
          <TouchableOpacity onPress={() => setShowCreateModal(false)}>
            <Ionicons name="close" size={24} color={theme.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.modalContent}>
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: theme.text }]}>Symbol</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
              placeholder="e.g., AAPL"
              placeholderTextColor={theme.textSecondary}
              value={newAlert.symbol}
              onChangeText={(text) => setNewAlert({ ...newAlert, symbol: text.toUpperCase() })}
              autoCapitalize="characters"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: theme.text }]}>Alert Type</Text>
            <View style={styles.typeButtons}>
              {[
                { value: 'price_above' as const, label: 'Price Above' },
                { value: 'price_below' as const, label: 'Price Below' },
              ].map((type) => (
                <TouchableOpacity
                  key={type.value}
                  style={[
                    styles.typeButton,
                    {
                      backgroundColor: newAlert.type === type.value ? theme.primary : theme.card,
                      borderColor: theme.border,
                    }
                  ]}
                  onPress={() => setNewAlert({ ...newAlert, type: type.value })}
                >
                  <Text
                    style={[
                      styles.typeButtonText,
                      { color: newAlert.type === type.value ? '#FFFFFF' : theme.text }
                    ]}
                  >
                    {type.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: theme.text }]}>Price Condition</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
              placeholder="e.g., 150.00"
              placeholderTextColor={theme.textSecondary}
              value={newAlert.condition}
              onChangeText={(text) => setNewAlert({ ...newAlert, condition: text })}
              keyboardType="numeric"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: theme.text }]}>Custom Message (Optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
              placeholder="Custom alert message..."
              placeholderTextColor={theme.textSecondary}
              value={newAlert.message}
              onChangeText={(text) => setNewAlert({ ...newAlert, message: text })}
              multiline
              numberOfLines={3}
            />
          </View>

          <TouchableOpacity
            style={[styles.createButton, { backgroundColor: theme.primary }]}
            onPress={createAlert}
          >
            <Text style={styles.createButtonText}>Create Alert</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  const EmptyAlerts = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="notifications-outline" size={64} color={theme.textSecondary} />
      <Text style={[styles.emptyTitle, { color: theme.text }]}>
        No Price Alerts
      </Text>
      <Text style={[styles.emptyMessage, { color: theme.textSecondary }]}>
        Create alerts to get notified when your favorite stocks hit target prices
      </Text>
      <TouchableOpacity
        style={[styles.createFirstButton, { backgroundColor: theme.primary }]}
        onPress={() => setShowCreateModal(true)}
      >
        <Text style={styles.createFirstButtonText}>
          Create First Alert
        </Text>
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return <LoadingSpinner message="Loading alerts..." />;
  }

  if (error) {
    return (
      <ErrorMessage
        message={error}
        onRetry={loadAlerts}
      />
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {alerts.length === 0 ? (
        <EmptyAlerts />
      ) : (
        <>
          <FlatList
            data={alerts}
            renderItem={renderAlertItem}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
          />
          
          <TouchableOpacity
            style={[styles.fab, { backgroundColor: theme.primary }]}
            onPress={() => setShowCreateModal(true)}
          >
            <Ionicons name="add" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </>
      )}

      <CreateAlertModal />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  alertItem: {
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  alertHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 16,
  },
  alertInfo: {
    flex: 1,
    marginRight: 16,
  },
  symbolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  symbol: {
    fontSize: 18,
    fontWeight: '700',
    marginRight: 12,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  alertType: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  alertMessage: {
    fontSize: 14,
    fontWeight: '400',
    marginBottom: 8,
    lineHeight: 20,
  },
  createdAt: {
    fontSize: 12,
    fontWeight: '500',
  },
  alertActions: {
    alignItems: 'center',
    gap: 12,
  },
  alertIcon: {
    marginBottom: 8,
  },
  deleteButton: {
    padding: 8,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.15,
    shadowRadius: 4,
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
  createFirstButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  createFirstButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  modalContent: {
    flex: 1,
    padding: 16,
  },
  inputGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  typeButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  typeButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  typeButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  createButton: {
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 24,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default AlertsScreen;