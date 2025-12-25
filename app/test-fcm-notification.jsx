import { View, Text, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { useState, useEffect } from 'react';
import firebaseNotifications from '../services/firebaseNotifications';
import notificationIntegration from '../utils/notificationIntegration';
import shopkeeperApi from '../services/api';
import * as SecureStore from 'expo-secure-store';

export default function TestFCMNotification() {
  const [fcmToken, setFcmToken] = useState(null);
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState([]);
  const [shopkeeperId, setShopkeeperId] = useState(null);

  useEffect(() => {
    loadInitialData();
  }, []);

  const addLog = (message, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [...prev, { message, type, timestamp }]);
  };

  const loadInitialData = async () => {
    try {
      const id = await SecureStore.getItemAsync('userId');
      setShopkeeperId(id);
      addLog(`Shopkeeper ID: ${id}`, 'success');

      const token = await firebaseNotifications.getFCMToken();
      if (token) {
        setFcmToken(token);
        addLog(`FCM Token loaded: ${token.substring(0, 30)}...`, 'success');
      } else {
        addLog('No FCM token found', 'error');
      }
    } catch (error) {
      addLog(`Error loading data: ${error.message}`, 'error');
    }
  };

  const handleInitialize = async () => {
    setLoading(true);
    addLog('Initializing FCM...', 'info');
    
    try {
      const success = await notificationIntegration.initialize();
      
      if (success) {
        addLog('✅ FCM initialized successfully', 'success');
        const token = await firebaseNotifications.getFCMToken();
        setFcmToken(token);
        addLog(`Token: ${token.substring(0, 30)}...`, 'success');
      } else {
        addLog('❌ FCM initialization failed', 'error');
      }
    } catch (error) {
      addLog(`❌ Error: ${error.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSendToken = async () => {
    if (!fcmToken) {
      Alert.alert('Error', 'No FCM token available. Initialize first.');
      return;
    }

    setLoading(true);
    addLog('Sending token to backend...', 'info');
    
    try {
      const result = await shopkeeperApi.updateExpoPushToken(fcmToken);
      addLog('✅ Token sent successfully', 'success');
      addLog(`Response: ${JSON.stringify(result)}`, 'info');
      Alert.alert('Success', 'FCM token sent to backend!');
    } catch (error) {
      addLog(`❌ Failed to send token: ${error.message}`, 'error');
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubscribeTopics = async () => {
    if (!shopkeeperId) {
      Alert.alert('Error', 'Shopkeeper ID not found');
      return;
    }

    setLoading(true);
    addLog('Subscribing to topics...', 'info');
    
    try {
      await notificationIntegration.subscribeToShopkeeperTopics(shopkeeperId);
      addLog(`✅ Subscribed to shopkeeper_${shopkeeperId}`, 'success');
      addLog('✅ Subscribed to all_shopkeepers', 'success');
      Alert.alert('Success', 'Subscribed to notification topics!');
    } catch (error) {
      addLog(`❌ Failed to subscribe: ${error.message}`, 'error');
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyToken = () => {
    if (fcmToken) {
      // In a real app, you'd use Clipboard API
      Alert.alert(
        'FCM Token',
        fcmToken,
        [
          { text: 'OK' }
        ]
      );
    }
  };

  const handleClearLogs = () => {
    setLogs([]);
  };

  const getLogColor = (type) => {
    switch (type) {
      case 'success': return '#10b981';
      case 'error': return '#ef4444';
      case 'warning': return '#f59e0b';
      default: return '#6b7280';
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f9fafb' }}>
      <View style={{ padding: 20 }}>
        {/* Header */}
        <View style={{ marginBottom: 20 }}>
          <Text style={{ fontSize: 24, fontWeight: 'bold', color: '#111827', marginBottom: 8 }}>
            FCM Test Screen
          </Text>
          <Text style={{ fontSize: 14, color: '#6b7280' }}>
            Test Firebase Cloud Messaging integration
          </Text>
        </View>

        {/* Info Card */}
        <View style={{ 
          backgroundColor: '#fff', 
          padding: 16, 
          borderRadius: 12, 
          marginBottom: 16,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.1,
          shadowRadius: 2,
          elevation: 2
        }}>
          <Text style={{ fontSize: 12, fontWeight: '600', color: '#6b7280', marginBottom: 8 }}>
            SHOPKEEPER ID
          </Text>
          <Text style={{ fontSize: 16, color: '#111827', marginBottom: 16 }}>
            {shopkeeperId || 'Not found'}
          </Text>

          <Text style={{ fontSize: 12, fontWeight: '600', color: '#6b7280', marginBottom: 8 }}>
            FCM TOKEN
          </Text>
          <Text 
            style={{ fontSize: 12, color: '#111827', fontFamily: 'monospace' }}
            numberOfLines={2}
          >
            {fcmToken ? `${fcmToken.substring(0, 50)}...` : 'Not initialized'}
          </Text>
        </View>

        {/* Action Buttons */}
        <View style={{ marginBottom: 16 }}>
          <TouchableOpacity
            onPress={handleInitialize}
            disabled={loading}
            style={{
              backgroundColor: '#3b82f6',
              padding: 16,
              borderRadius: 12,
              marginBottom: 12,
              opacity: loading ? 0.6 : 1
            }}
          >
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600', textAlign: 'center' }}>
              {loading ? 'Processing...' : '🔄 Initialize FCM'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleSendToken}
            disabled={loading || !fcmToken}
            style={{
              backgroundColor: '#10b981',
              padding: 16,
              borderRadius: 12,
              marginBottom: 12,
              opacity: (loading || !fcmToken) ? 0.6 : 1
            }}
          >
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600', textAlign: 'center' }}>
              📤 Send Token to Backend
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleSubscribeTopics}
            disabled={loading || !shopkeeperId}
            style={{
              backgroundColor: '#8b5cf6',
              padding: 16,
              borderRadius: 12,
              marginBottom: 12,
              opacity: (loading || !shopkeeperId) ? 0.6 : 1
            }}
          >
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600', textAlign: 'center' }}>
              🔔 Subscribe to Topics
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleCopyToken}
            disabled={!fcmToken}
            style={{
              backgroundColor: '#6b7280',
              padding: 16,
              borderRadius: 12,
              opacity: !fcmToken ? 0.6 : 1
            }}
          >
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600', textAlign: 'center' }}>
              📋 View Full Token
            </Text>
          </TouchableOpacity>
        </View>

        {/* Logs Section */}
        <View style={{ marginBottom: 20 }}>
          <View style={{ 
            flexDirection: 'row', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            marginBottom: 12 
          }}>
            <Text style={{ fontSize: 18, fontWeight: '600', color: '#111827' }}>
              Logs
            </Text>
            <TouchableOpacity onPress={handleClearLogs}>
              <Text style={{ color: '#ef4444', fontSize: 14, fontWeight: '600' }}>
                Clear
              </Text>
            </TouchableOpacity>
          </View>

          <View style={{ 
            backgroundColor: '#1f2937', 
            padding: 16, 
            borderRadius: 12,
            maxHeight: 400
          }}>
            {logs.length === 0 ? (
              <Text style={{ color: '#9ca3af', fontSize: 14, fontStyle: 'italic' }}>
                No logs yet. Start by initializing FCM.
              </Text>
            ) : (
              logs.map((log, index) => (
                <View key={index} style={{ marginBottom: 8 }}>
                  <Text style={{ color: '#9ca3af', fontSize: 11, marginBottom: 2 }}>
                    {log.timestamp}
                  </Text>
                  <Text style={{ 
                    color: getLogColor(log.type), 
                    fontSize: 13,
                    fontFamily: 'monospace'
                  }}>
                    {log.message}
                  </Text>
                </View>
              ))
            )}
          </View>
        </View>

        {/* Instructions */}
        <View style={{ 
          backgroundColor: '#fef3c7', 
          padding: 16, 
          borderRadius: 12,
          borderLeftWidth: 4,
          borderLeftColor: '#f59e0b'
        }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: '#92400e', marginBottom: 8 }}>
            📝 Testing Instructions
          </Text>
          <Text style={{ fontSize: 13, color: '#78350f', lineHeight: 20 }}>
            1. Tap "Initialize FCM" to get token{'\n'}
            2. Tap "Send Token to Backend" to save it{'\n'}
            3. Tap "Subscribe to Topics" for topic notifications{'\n'}
            4. Use Firebase Console to send test notification{'\n'}
            5. Or place an order from customer app
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}
