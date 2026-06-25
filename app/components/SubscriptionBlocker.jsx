import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';

const BACKEND_URL = Constants.expoConfig.extra.BACKEND_URL;

export default function SubscriptionBlocker({ children }) {
  const [loading, setLoading] = useState(true);
  const [subscription, setSubscription] = useState(null);
  const [canAccess, setCanAccess] = useState(false);
  const router = useRouter();

  useEffect(() => {
    checkSubscription();
    
    // Check subscription every 5 minutes
    const interval = setInterval(checkSubscription, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const checkSubscription = async () => {
    try {
      const token = await SecureStore.getItemAsync('shopkeeperToken');
      if (!token) {
        setLoading(false);
        return;
      }

      const response = await fetch(`${BACKEND_URL}/api/shopkeeper/subscription/check-access`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (data.success) {
        setSubscription(data.subscription);
        setCanAccess(data.canAccess);
      }
    } catch (error) {
      console.error('Subscription check error:', error);
      // On error, allow access but log the issue
      setCanAccess(true);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await SecureStore.deleteItemAsync('shopkeeperToken');
      await AsyncStorage.removeItem('userId');
      await AsyncStorage.removeItem('shopId');
      router.replace('/signin');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const handleContactSupport = () => {
    Alert.alert(
      'Contact Support',
      'Please contact NexKirana support for assistance with your subscription.',
      [{ text: 'OK' }]
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#10b981" />
        <Text style={styles.loadingText}>Checking subscription status...</Text>
      </View>
    );
  }

  // If account is suspended, show blocker
  if (!canAccess && subscription?.isAccountSuspended) {
    return (
      <View style={styles.container}>
        <View style={styles.blockerCard}>
          <View style={styles.iconContainer}>
            <Text style={styles.iconText}>⚠️</Text>
          </View>
          
          <Text style={styles.title}>Account Suspended</Text>
          <Text style={styles.message}>
            Your account has been suspended due to payment overdue.
          </Text>
          
          <View style={styles.infoBox}>
            <Text style={styles.infoLabel}>Payment Status:</Text>
            <Text style={styles.infoValue}>Overdue by {subscription.daysOverdue} days</Text>
            
            <Text style={[styles.infoLabel, { marginTop: 12 }]}>Grace Period:</Text>
            <Text style={styles.infoValue}>Expired</Text>
          </View>

          <Text style={styles.instructions}>
            Please make the payment to reactivate your account. Go to the Dashboard to view payment details and make payment.
          </Text>

          <View style={styles.buttonContainer}>
            <TouchableOpacity 
              style={[styles.button, styles.primaryButton]}
              onPress={handleContactSupport}
            >
              <Text style={styles.buttonText}>Contact Support</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.button, styles.secondaryButton]}
              onPress={handleLogout}
            >
              <Text style={[styles.buttonText, styles.secondaryButtonText]}>Logout</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // If payment is overdue but in grace period, show warning but allow access
  if (subscription?.isInGracePeriod) {
    return (
      <View style={{ flex: 1 }}>
        <View style={styles.warningBanner}>
          <Text style={styles.warningIcon}>⚠️</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.warningTitle}>Payment Overdue</Text>
            <Text style={styles.warningText}>
              {subscription.graceDaysRemaining} grace days remaining. Please make payment to avoid suspension.
            </Text>
          </View>
        </View>
        {children}
      </View>
    );
  }

  // Allow access
  return children;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f9fafb',
    padding: 20,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#6b7280',
  },
  blockerCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 32,
    maxWidth: 400,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
    alignItems: 'center',
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#fef3c7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  iconText: {
    fontSize: 40,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#dc2626',
    marginBottom: 12,
    textAlign: 'center',
  },
  message: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 24,
  },
  infoBox: {
    width: '100%',
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  instructions: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  buttonContainer: {
    width: '100%',
    gap: 12,
  },
  button: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: '#10b981',
  },
  secondaryButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  secondaryButtonText: {
    color: '#6b7280',
  },
  warningBanner: {
    backgroundColor: '#fef3c7',
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: '#f59e0b',
  },
  warningIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  warningTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#92400e',
    marginBottom: 2,
  },
  warningText: {
    fontSize: 12,
    color: '#78350f',
  },
});
