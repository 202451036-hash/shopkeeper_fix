import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';
import LoadingOverlay from '../components/LoadingOverlay';
import CustomAlert from '../components/CustomAlert';

const ScaleSelection = () => {
  const [selectedScale, setSelectedScale] = useState(null);
  const [loading, setLoading] = useState(false);
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({});
  const router = useRouter();

  const scales = [
    {
      id: 'small',
      title: 'Small Scale Shop',
      description: 'Local neighborhood store\n• Basic product catalog\n• Standard features\n• ₹299/month after trial',
      features: ['Basic inventory', 'Order management', 'Customer support'],
      price: '₹299/month'
    },
    {
      id: 'medium', 
      title: 'Medium Scale Shop',
      description: 'Growing business store\n• Extended product catalog\n• Advanced features\n• ₹599/month after trial',
      features: ['Advanced inventory', 'Analytics dashboard', 'Priority support', 'Bulk ordering'],
      price: '₹599/month'
    },
    {
      id: 'large',
      title: 'Large Scale Shop', 
      description: 'Enterprise level store\n• Full product catalog\n• Premium features\n• ₹999/month after trial',
      features: ['Complete inventory', 'Advanced analytics', '24/7 support', 'Custom integrations', 'Multi-location'],
      price: '₹999/month'
    }
  ];

  const showAlert = (title, message, type = 'info', buttons = [{ text: 'OK' }]) => {
    setAlertConfig({ title, message, type, buttons });
    setAlertVisible(true);
  };

  const handleScaleSelection = async () => {
    if (!selectedScale) {
      showAlert('Selection Required', 'Please select your shop scale to continue.', 'warning');
      return;
    }

    setLoading(true);
    try {
      const token = await AsyncStorage.getItem('shopkeeperToken');
      const shopkeeperId = await AsyncStorage.getItem('shopkeeperId');
      
      if (!token || !shopkeeperId) {
        showAlert('Error', 'Authentication error. Please login again.', 'error');
        return;
      }

      const response = await api.updateShopScale(shopkeeperId, selectedScale);
      
      if (response.success) {
        // Set trial period (90 days from now)
        const trialEndDate = new Date();
        trialEndDate.setDate(trialEndDate.getDate() + 90);
        
        await AsyncStorage.setItem('shopScale', selectedScale);
        await AsyncStorage.setItem('trialEndsAt', trialEndDate.toISOString());
        await AsyncStorage.setItem('subscriptionStatus', 'trial');
        
        showAlert(
          'Welcome to NexKirana!', 
          `Your ${scales.find(s => s.id === selectedScale)?.title} is now active!\n\n🎉 You get 90 days FREE trial\n💰 Billing starts after trial period\n📱 Enjoy all features during trial`,
          'success',
          [{ 
            text: 'Start Shopping', 
            onPress: () => router.replace('/(tabs)/dashboard')
          }]
        );
      } else {
        throw new Error(response.message || 'Failed to update shop scale');
      }
    } catch (error) {
      console.error('Scale selection error:', error);
      showAlert('Error', error.message || 'Failed to set shop scale. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <LoadingOverlay visible={loading} message="Setting up your shop..." />
      
      <CustomAlert
        visible={alertVisible}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        buttons={alertConfig.buttons}
        onClose={() => setAlertVisible(false)}
      />

      <View style={styles.content}>
        <Text style={styles.title}>Choose Your Shop Scale</Text>
        <Text style={styles.subtitle}>
          Select the scale that best fits your business size.
          You can upgrade anytime from your profile.
        </Text>

        <View style={styles.scalesContainer}>
          {scales.map((scale) => (
            <TouchableOpacity
              key={scale.id}
              style={[
                styles.scaleCard,
                selectedScale === scale.id && styles.selectedCard
              ]}
              onPress={() => setSelectedScale(scale.id)}
            >
              <View style={styles.cardHeader}>
                <Text style={[
                  styles.scaleTitle,
                  selectedScale === scale.id && styles.selectedText
                ]}>
                  {scale.title}
                </Text>
                <Text style={[
                  styles.scalePrice,
                  selectedScale === scale.id && styles.selectedText
                ]}>
                  {scale.price}
                </Text>
              </View>
              
              <Text style={[
                styles.scaleDescription,
                selectedScale === scale.id && styles.selectedText
              ]}>
                {scale.description}
              </Text>

              <View style={styles.featuresContainer}>
                {scale.features.map((feature, index) => (
                  <Text key={index} style={[
                    styles.feature,
                    selectedScale === scale.id && styles.selectedText
                  ]}>
                    ✓ {feature}
                  </Text>
                ))}
              </View>

              {selectedScale === scale.id && (
                <View style={styles.selectedIndicator}>
                  <Text style={styles.selectedIndicatorText}>✓ Selected</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.trialInfo}>
          <Text style={styles.trialText}>
            🎉 90 Days FREE Trial for all new shopkeepers!
          </Text>
          <Text style={styles.trialSubtext}>
            No charges during trial period. Billing starts after 90 days.
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.continueButton,
            !selectedScale && styles.disabledButton
          ]}
          onPress={handleScaleSelection}
          disabled={!selectedScale || loading}
        >
          <Text style={[
            styles.continueButtonText,
            !selectedScale && styles.disabledButtonText
          ]}>
            Continue with {selectedScale ? scales.find(s => s.id === selectedScale)?.title : 'Selected Scale'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
    color: '#1a1a1a',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666',
    marginBottom: 30,
    lineHeight: 22,
  },
  scalesContainer: {
    gap: 16,
    marginBottom: 20,
  },
  scaleCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    borderWidth: 2,
    borderColor: '#e1e5e9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  selectedCard: {
    borderColor: '#007AFF',
    backgroundColor: '#007AFF',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  scaleTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  scalePrice: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  scaleDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
    lineHeight: 20,
  },
  featuresContainer: {
    gap: 6,
  },
  feature: {
    fontSize: 14,
    color: '#444',
  },
  selectedText: {
    color: '#fff',
  },
  selectedIndicator: {
    position: 'absolute',
    top: 15,
    right: 15,
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  selectedIndicatorText: {
    color: '#007AFF',
    fontSize: 12,
    fontWeight: '600',
  },
  trialInfo: {
    backgroundColor: '#e8f5e8',
    borderRadius: 8,
    padding: 16,
    marginBottom: 20,
    borderLeftWidth: 4,
    borderLeftColor: '#28a745',
  },
  trialText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#155724',
    marginBottom: 4,
  },
  trialSubtext: {
    fontSize: 14,
    color: '#155724',
  },
  continueButton: {
    backgroundColor: '#007AFF',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  continueButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  disabledButtonText: {
    color: '#999',
  },
});

export default ScaleSelection;