import * as Notifications from 'expo-notifications';
import { Alert } from '../types';
import { formatCurrency } from '../utils';

export class NotificationService {
  static async scheduleNotification(title: string, body: string, data?: any) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data,
          sound: true,
        },
        trigger: null, // Show immediately
      });
    } catch (error) {
      console.error('Failed to schedule notification:', error);
    }
  }

  static async checkPriceAlerts(alerts: Alert[], currentPrices: Record<string, { price: number; change: number; changePercent: number }>) {
    const triggeredAlerts: Alert[] = [];

    for (const alert of alerts) {
      if (!alert.isActive || alert.triggeredAt) continue;

      const currentPrice = currentPrices[alert.symbol]?.price;
      if (!currentPrice) continue;

      let shouldTrigger = false;

      switch (alert.type) {
        case 'price_above':
          shouldTrigger = currentPrice >= alert.condition;
          break;
        case 'price_below':
          shouldTrigger = currentPrice <= alert.condition;
          break;
        default:
          break;
      }

      if (shouldTrigger) {
        triggeredAlerts.push(alert);
        
        // Send notification
        await this.scheduleNotification(
          `${alert.symbol} Alert Triggered`,
          alert.message || `${alert.symbol} is now ${formatCurrency(currentPrice)}`,
          { symbol: alert.symbol, alertId: alert.id }
        );
      }
    }

    return triggeredAlerts;
  }

  static async sendPortfolioUpdateNotification(totalValue: number, totalChange: number) {
    const title = 'Portfolio Update';
    const changeText = totalChange >= 0 ? 'gained' : 'lost';
    const body = `Your portfolio ${changeText} ${formatCurrency(Math.abs(totalChange))} today. Total value: ${formatCurrency(totalValue)}`;

    await this.scheduleNotification(title, body, { type: 'portfolio_update' });
  }

  static async sendMarketNewsNotification(title: string, message: string) {
    await this.scheduleNotification(title, message, { type: 'market_news' });
  }

  static async requestPermissions() {
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  }

  static async getPermissions() {
    const settings = await Notifications.getPermissionsAsync();
    return settings;
  }
}