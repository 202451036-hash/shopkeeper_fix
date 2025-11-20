import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from "expo-constants";
import React, { useEffect, useState } from "react";
import { 
  Alert, 
  Dimensions, 
  StyleSheet, 
  Text, 
  TouchableOpacity, 
  useColorScheme, 
  View 
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const BACKEND_URL = Constants.expoConfig.extra.BACKEND_URL;

const PaymentBlocker = ({ children }) => {
  const theme = useColorScheme();
  const isDark = theme === "dark";
  const [isBlocked, setIsBlocked] = useState(false);
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  const zinc = {
    50:  '#fafafa',
    100: '#f4f4f5',
    200: '#e4e4e7',
    300: '#d4d4d8',
    400: '#a1a1aa',
    500: '#71717a',
    600: '#52525b',
    700: '#3f3f46',
    800: '#27272a',
    900: '#18181b',
  };

  const checkPaymentStatus = async () => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token) {
        setLoading(false);
        return;
      }

      const response = await fetch(`${BACKEND_URL}/api/shopkeeper/earnings/status`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setIsBlocked(data.isBlocked);
          setPaymentInfo({
            status: data.status,
            pendingAmount: data.pendingAmount,
            nextPaymentDate: data.nextPaymentDate
          });
        }
      }
    } catch (err) {
      console.error("Payment status check error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkPaymentStatus();
    
    // Check payment status every 30 seconds
    const interval = setInterval(checkPaymentStatus, 30000);
    
    return () => clearInterval(interval);
  }, []);

  const handlePayNow = () => {
    Alert.alert(
      "Platform Fee Payment",
      `Please pay the platform fee of ₹${paymentInfo?.pendingAmount || 0} to continue using NexKirana services. Contact support for payment details.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Contact Support", onPress: () => {
          Alert.alert("Contact Support", "Please contact support at support@nexkirana.com or call +91-XXXXXXXXXX for payment details.");
        }},
        { text: "Refresh", onPress: checkPaymentStatus }
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: isDark ? zinc[900] : zinc[50] }]}>
        <View style={styles.centerContent}>
          <Text style={[styles.loadingText, { color: isDark ? zinc[100] : zinc[900] }]}>
            Checking payment status...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (isBlocked) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: isDark ? zinc[900] : zinc[50] }]}>
        <View style={styles.centerContent}>
          <View style={[styles.blockedCard, { backgroundColor: isDark ? zinc[800] : '#fff' }]}>
            <Text style={styles.blockedIcon}>🚫</Text>
            <Text style={[styles.blockedTitle, { color: isDark ? zinc[100] : zinc[900] }]}>
              Payment Required
            </Text>
            <Text style={[styles.blockedMessage, { color: isDark ? zinc[300] : zinc[700] }]}>
              Your platform fee of ₹{paymentInfo?.pendingAmount || 0} is overdue.
            </Text>
            <Text style={[styles.blockedSubMessage, { color: isDark ? zinc[400] : zinc[600] }]}>
              Please complete the payment to continue using the service.
            </Text>
            
            <TouchableOpacity 
              style={styles.payButton}
              onPress={handlePayNow}
            >
              <Text style={styles.payButtonText}>
                Pay Now - ₹{paymentInfo?.pendingAmount || 0}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.refreshButton, { backgroundColor: isDark ? zinc[700] : zinc[200] }]}
              onPress={checkPaymentStatus}
            >
              <Text style={[styles.refreshButtonText, { color: isDark ? zinc[100] : zinc[900] }]}>
                Refresh Status
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // If not blocked, render children normally
  return children;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    fontSize: 18,
    fontWeight: '500',
  },
  blockedCard: {
    padding: 30,
    borderRadius: 20,
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
    maxWidth: 350,
    width: '100%',
  },
  blockedIcon: {
    fontSize: 60,
    marginBottom: 20,
  },
  blockedTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  blockedMessage: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  blockedSubMessage: {
    fontSize: 16,
    marginBottom: 30,
    textAlign: 'center',
    lineHeight: 22,
  },
  payButton: {
    backgroundColor: '#dc2626',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    marginBottom: 16,
    width: '100%',
    alignItems: 'center',
  },
  payButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  refreshButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    width: '100%',
    alignItems: 'center',
  },
  refreshButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});

export default PaymentBlocker;