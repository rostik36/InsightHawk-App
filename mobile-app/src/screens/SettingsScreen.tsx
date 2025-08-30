import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Switch,
  Alert,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';

const SettingsScreen: React.FC = () => {
  const { theme, isDark, toggleTheme, setThemeMode, themeMode } = useTheme();
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [priceAlertsEnabled, setPriceAlertsEnabled] = useState(true);
  const [newsAlertsEnabled, setNewsAlertsEnabled] = useState(false);

  const clearAllData = () => {
    Alert.alert(
      'Clear All Data',
      'This will remove all your portfolio holdings, alerts, and preferences. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            try {
              await AsyncStorage.multiRemove(['portfolio', 'alerts', 'themeMode']);
              Alert.alert('Success', 'All data has been cleared');
            } catch (error) {
              Alert.alert('Error', 'Failed to clear data');
            }
          },
        },
      ]
    );
  };

  const exportData = () => {
    Alert.alert(
      'Export Data',
      'Export your portfolio and alerts data (coming soon)',
      [{ text: 'OK' }]
    );
  };

  const ThemeModal = () => (
    <Modal
      visible={showThemeModal}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setShowThemeModal(false)}
    >
      <View style={[styles.modalContainer, { backgroundColor: theme.background }]}>
        <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
          <Text style={[styles.modalTitle, { color: theme.text }]}>
            Choose Theme
          </Text>
          <TouchableOpacity onPress={() => setShowThemeModal(false)}>
            <Ionicons name="close" size={24} color={theme.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.modalContent}>
          {[
            { value: 'system' as const, label: 'System Default', icon: 'phone-portrait-outline' },
            { value: 'light' as const, label: 'Light Mode', icon: 'sunny-outline' },
            { value: 'dark' as const, label: 'Dark Mode', icon: 'moon-outline' },
          ].map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.themeOption,
                {
                  backgroundColor: themeMode === option.value ? theme.primary + '20' : 'transparent',
                  borderColor: theme.border,
                }
              ]}
              onPress={() => {
                setThemeMode(option.value);
                setShowThemeModal(false);
              }}
            >
              <Ionicons
                name={option.icon as keyof typeof Ionicons.glyphMap}
                size={24}
                color={themeMode === option.value ? theme.primary : theme.text}
              />
              <Text style={[styles.themeOptionText, { color: theme.text }]}>
                {option.label}
              </Text>
              {themeMode === option.value && (
                <Ionicons name="checkmark" size={20} color={theme.primary} />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </Modal>
  );

  const SettingSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <View style={[styles.section, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Text style={[styles.sectionTitle, { color: theme.text }]}>{title}</Text>
      {children}
    </View>
  );

  const SettingItem = ({
    icon,
    title,
    subtitle,
    onPress,
    rightElement,
    showChevron = false,
  }: {
    icon: string;
    title: string;
    subtitle?: string;
    onPress?: () => void;
    rightElement?: React.ReactNode;
    showChevron?: boolean;
  }) => (
    <TouchableOpacity
      style={[styles.settingItem, { borderBottomColor: theme.border }]}
      onPress={onPress}
      disabled={!onPress}
    >
      <Ionicons
        name={icon as keyof typeof Ionicons.glyphMap}
        size={24}
        color={theme.primary}
        style={styles.settingIcon}
      />
      <View style={styles.settingContent}>
        <Text style={[styles.settingTitle, { color: theme.text }]}>{title}</Text>
        {subtitle && (
          <Text style={[styles.settingSubtitle, { color: theme.textSecondary }]}>
            {subtitle}
          </Text>
        )}
      </View>
      {rightElement}
      {showChevron && (
        <Ionicons name="chevron-forward" size={20} color={theme.textSecondary} />
      )}
    </TouchableOpacity>
  );

  const getThemeDisplayText = () => {
    switch (themeMode) {
      case 'light':
        return 'Light Mode';
      case 'dark':
        return 'Dark Mode';
      case 'system':
        return 'System Default';
      default:
        return 'System Default';
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Appearance */}
      <SettingSection title="Appearance">
        <SettingItem
          icon="color-palette-outline"
          title="Theme"
          subtitle={getThemeDisplayText()}
          onPress={() => setShowThemeModal(true)}
          showChevron
        />
      </SettingSection>

      {/* Notifications */}
      <SettingSection title="Notifications">
        <SettingItem
          icon="notifications-outline"
          title="Push Notifications"
          subtitle="Receive notifications for alerts and updates"
          rightElement={
            <Switch
              value={notificationsEnabled}
              onValueChange={setNotificationsEnabled}
              trackColor={{ false: theme.border, true: theme.primary + '40' }}
              thumbColor={notificationsEnabled ? theme.primary : theme.textSecondary}
            />
          }
        />
        <SettingItem
          icon="trending-up-outline"
          title="Price Alerts"
          subtitle="Get notified when price targets are hit"
          rightElement={
            <Switch
              value={priceAlertsEnabled}
              onValueChange={setPriceAlertsEnabled}
              trackColor={{ false: theme.border, true: theme.primary + '40' }}
              thumbColor={priceAlertsEnabled ? theme.primary : theme.textSecondary}
              disabled={!notificationsEnabled}
            />
          }
        />
        <SettingItem
          icon="newspaper-outline"
          title="News Alerts"
          subtitle="Receive market news and updates"
          rightElement={
            <Switch
              value={newsAlertsEnabled}
              onValueChange={setNewsAlertsEnabled}
              trackColor={{ false: theme.border, true: theme.primary + '40' }}
              thumbColor={newsAlertsEnabled ? theme.primary : theme.textSecondary}
              disabled={!notificationsEnabled}
            />
          }
        />
      </SettingSection>

      {/* Data & Storage */}
      <SettingSection title="Data & Storage">
        <SettingItem
          icon="download-outline"
          title="Export Data"
          subtitle="Export your portfolio and alerts"
          onPress={exportData}
          showChevron
        />
        <SettingItem
          icon="trash-outline"
          title="Clear All Data"
          subtitle="Remove all stored data and reset app"
          onPress={clearAllData}
          showChevron
        />
      </SettingSection>

      {/* About */}
      <SettingSection title="About">
        <SettingItem
          icon="information-circle-outline"
          title="App Version"
          subtitle="1.0.0"
        />
        <SettingItem
          icon="business-outline"
          title="InsightHawk"
          subtitle="Financial market insight platform"
        />
        <SettingItem
          icon="server-outline"
          title="API Status"
          subtitle="Connected to http://127.0.0.1:8001"
        />
      </SettingSection>

      {/* Legal */}
      <SettingSection title="Legal">
        <SettingItem
          icon="document-text-outline"
          title="Privacy Policy"
          onPress={() => Alert.alert('Privacy Policy', 'Privacy policy coming soon')}
          showChevron
        />
        <SettingItem
          icon="shield-checkmark-outline"
          title="Terms of Service"
          onPress={() => Alert.alert('Terms of Service', 'Terms of service coming soon')}
          showChevron
        />
      </SettingSection>

      <ThemeModal />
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
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    padding: 16,
    paddingBottom: 8,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  settingIcon: {
    marginRight: 16,
  },
  settingContent: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  settingSubtitle: {
    fontSize: 14,
    fontWeight: '400',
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
    padding: 16,
  },
  themeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  themeOptionText: {
    fontSize: 16,
    fontWeight: '500',
    marginLeft: 16,
    flex: 1,
  },
});

export default SettingsScreen;