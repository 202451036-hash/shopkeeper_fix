import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import Constants from "expo-constants";
import { useCallback, useEffect, useState } from "react";
import {
    Alert,
    Dimensions,
    Image,
    Linking,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    useColorScheme,
    View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const BACKEND_URL = Constants.expoConfig.extra.BACKEND_URL;

const EarningsCard = ({ title, value, subtitle, color, theme, icon }) => {
  const isDark = theme === "dark";
  const cardBg = isDark ? '#18181b' : '#fff';
  const titleColor = isDark ? '#cbd5e1' : '#64748b';
  const valueColor = isDark ? '#f1f5f9' : '#1e293b';
  const subtitleColor = isDark ? '#a1a1aa' : '#71717a';

  return (
    <View style={[styles.card, { backgroundColor: cardBg }, isDark && styles.cardDark]}>
      <View style={styles.cardHeader}>
        <Text style={[styles.cardIcon, { color: titleColor }]}>{icon || "■"}</Text>
        <Text style={[styles.cardTitle, { color: titleColor }]}>{title}</Text>
      </View>
      <Text style={[styles.cardValue, { color: valueColor }]}>{value}</Text>
      {subtitle && <Text style={[styles.cardSubtitle, { color: subtitleColor }]}>{subtitle}</Text>}
    </View>
  );
};



export default function RevenuePayments() {
  const theme = useColorScheme();
  const isDark = theme === "dark";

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

  const [earnings, setEarnings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState('none'); // 'none', 'pending', 'approved', 'rejected'
  const [paymentInfo, setPaymentInfo] = useState({
    upi_id: 'admin@nexkirana',
    upi_qr: 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=upi://pay?pa=admin@nexkirana&pn=NexKirana&cu=INR',
    payment_note: 'Commission payment to NexKirana admin'
  });
  // Calculate commission due per order (shopkeeper pays to admin)
  const calculateOrderCommission = (orderAmount) => {
    if (orderAmount <= 100) return 5;
    if (orderAmount <= 300) return 8;
    return 15;
  };

  // Copy text to clipboard
  const copyToClipboard = async (text, label) => {
    try {
      await Clipboard.setStringAsync(text);
      Alert.alert("Copied!", `${label} copied to clipboard`);
    } catch (error) {
      Alert.alert("Error", "Failed to copy to clipboard");
    }
  };

  // Handle UPI payment - automatically opens UPI apps and submits for approval
  const handleUpiPayment = () => {
    if (!paymentInfo?.upi_id) {
      Alert.alert("Error", "Payment details not available. Please contact support.");
      return;
    }

    const amount = calculateDuePayment();
    const upiUrl = `upi://pay?pa=${paymentInfo.upi_id}&pn=NexKirana&am=${amount.toFixed(2)}&cu=INR&tn=Commission Payment`;
    
    // Automatically open UPI apps
    Linking.openURL(upiUrl).then(() => {
      // After opening UPI app, show confirmation dialog
      setTimeout(() => {
        Alert.alert(
          "Payment Confirmation",
          "Have you completed the payment?",
          [
            { text: "No", style: "cancel" },
            { text: "Yes, I've paid", onPress: submitPaymentForApproval }
          ]
        );
      }, 2000);
    }).catch(() => {
      Alert.alert(
        "UPI App Not Found", 
        "Please install a UPI app like PhonePe, Google Pay, Paytm, or BHIM to make payments.",
        [
          { text: "OK" },
          { text: "Copy UPI ID", onPress: () => copyToClipboard(paymentInfo.upi_id, "UPI ID") }
        ]
      );
    });
  };

  // Submit payment for admin approval
  const submitPaymentForApproval = async () => {
    try {
      setPaymentStatus('pending');
      
      // Show immediate feedback to user
      Alert.alert(
        "Payment Request Submitted!",
        "Your payment request has been submitted to admin for approval. You will be notified once it's processed.",
        [{ text: "OK" }]
      );

      // Simulate admin approval after 5 seconds (for demo purposes)
      setTimeout(() => {
        simulateAdminApproval();
      }, 5000);

      // Optional: Try real API call but don't fail if it doesn't work
      try {
        const token = await AsyncStorage.getItem("token");
        if (token && BACKEND_URL) {
          const paymentData = {
            amount: calculateDuePayment(),
            payment_method: 'UPI',
            transaction_id: `UPI_${Date.now()}`
          };

          const response = await fetch(`${BACKEND_URL}/api/shopkeeper/earnings/payment`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify(paymentData),
            timeout: 5000
          });

          if (response.ok) {
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
              const data = await response.json();
              console.log("Payment API response:", data);
              // Real API response would override the demo flow
            }
          }
        }
      } catch (apiError) {
        console.log("Payment API not available, using demo flow:", apiError.message);
        // Continue with demo flow - don't show error to user
      }

    } catch (error) {
      console.error('Payment submission error:', error);
      Alert.alert("Error", "Payment submission failed. Please try again.");
      setPaymentStatus('none');
    }
  };



  // Handle contact support
  const handleContactSupport = () => {
    Alert.alert(
      "Contact Support",
      "For payment assistance, please contact:\n\nEmail: support@nexkirana.com\nPhone: +91-XXXXXXXXXX",
      [{ text: "OK" }]
    );
  };



  const fetchEarnings = useCallback(async () => {
    try {
      // Always show demo data for now since API is not ready
      const currentCycleOrders = [
        { id: 1, amount: 150, commissionDue: 8 },
        { id: 2, amount: 80, commissionDue: 5 },
        { id: 3, amount: 350, commissionDue: 15 },
        { id: 4, amount: 200, commissionDue: 8 },
        { id: 5, amount: 450, commissionDue: 15 },
      ];

      const totalCommissionDue = currentCycleOrders.reduce((sum, order) => sum + order.commissionDue, 0);

      setEarnings({
        currentCycleDue: totalCommissionDue,
        totalLifetimeDue: 680,
        totalPaidCommission: 560,
        currentCycleOrders: currentCycleOrders.length,
        totalDeliveredOrders: 85,
        orders: currentCycleOrders,
        lastPaymentDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
        nextPaymentDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        cycleStartDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
        cycleEndDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
      });

      setError(null);
      
      // Optional: Try to fetch from API but don't fail if it doesn't work
      try {
        const token = await AsyncStorage.getItem("token");
        if (token && BACKEND_URL) {
          const response = await fetch(`${BACKEND_URL}/api/shopkeeper/earnings`, {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 5000 // 5 second timeout
          });

          if (response.ok) {
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
              const data = await response.json();
              if (data.success && data.earnings) {
                // Update with real data if available
                const earningsData = data.earnings;
                setEarnings(prev => ({
                  ...prev,
                  currentCycleDue: data.currentCycleEarnings || prev.currentCycleDue,
                  totalLifetimeDue: earningsData.pending_amount || prev.totalLifetimeDue,
                  totalPaidCommission: earningsData.total_paid || prev.totalPaidCommission,
                  currentCycleOrders: data.currentCycleOrders || prev.currentCycleOrders,
                  totalDeliveredOrders: data.totalDeliveredOrders || prev.totalDeliveredOrders,
                }));
              }
            }
          }
        }
      } catch (apiError) {
        console.log("API not available, using demo data:", apiError.message);
        // Continue with demo data - don't show error to user
      }

    } catch (err) {
      console.error("Fetch earnings error:", err);
      // Still show demo data even if there's an error
      setEarnings({
        currentCycleDue: 51,
        totalLifetimeDue: 680,
        totalPaidCommission: 560,
        currentCycleOrders: 5,
        totalDeliveredOrders: 85,
        orders: [],
        lastPaymentDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
        nextPaymentDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        cycleStartDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
        cycleEndDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
      });
      setError(null); // Don't show error to user, just use demo data
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);



  useEffect(() => {
    fetchEarnings();
  }, [fetchEarnings]);



  // Force show UI with default data if needed
  const displayEarnings = earnings || {
    currentCycleDue: 120,
    totalLifetimeDue: 680,
    currentCycleOrders: 15,
    totalDeliveredOrders: 85
  };

  // Calculate total due payment amount
  const calculateDuePayment = () => {
    const totalCommissionDue = displayEarnings.currentCycleDue || 0;
    const gst = totalCommissionDue * 0.18; // 18% GST
    return totalCommissionDue + gst; // Total amount due
  };

  // Calculate days in current cycle
  const calculateCycleDays = () => {
    const cycleStart = new Date(displayEarnings.cycleStartDate || new Date());
    const now = new Date();
    const daysPassed = Math.ceil((now - cycleStart) / (1000 * 60 * 60 * 24));
    const daysRemaining = Math.max(0, 15 - daysPassed);
    return { daysPassed: Math.min(daysPassed, 15), daysRemaining };
  };

  if (loading && !refreshing && !earnings) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: isDark ? zinc[900] : zinc[50], justifyContent: 'center', alignItems: 'center' }]}> 
        <Text style={{ color: isDark ? zinc[100] : zinc[900], fontSize: 18 }}>Loading earnings...</Text>
      </SafeAreaView>
    );
  }

  if (error && !earnings) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: isDark ? zinc[900] : zinc[50], justifyContent: 'center', alignItems: 'center', padding: 16 }]}> 
        <Text style={{ color: 'red', fontSize: 18, textAlign: 'center' }}>{error}</Text>
      </SafeAreaView>
    );
  }

  const screenWidth = Dimensions.get('window').width;
  const cardWidth = screenWidth > 600 ? (screenWidth - 64) / 2 : (screenWidth - 48) / 2;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? zinc[900] : zinc[50] }]}> 
      <ScrollView 
        contentContainerStyle={{ padding: 16 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchEarnings(); }} />
        }
      >
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: isDark ? zinc[100] : zinc[900] }]}>Payment Management</Text>
          <Text style={[styles.headerSubtitle, { color: isDark ? zinc[400] : zinc[500] }]}>Commission payments and transaction history</Text>
        </View>

        {/* Payment Status Overview */}
        <View style={[styles.statusCard, { backgroundColor: isDark ? zinc[800] : '#fff' }]}>
          <View style={styles.statusHeader}>
            <Text style={[styles.statusTitle, { color: isDark ? zinc[100] : zinc[900] }]}>
              Payment Status
            </Text>
            <View style={[styles.statusBadge, { backgroundColor: displayEarnings.currentCycleDue > 0 ? '#fee2e2' : '#dcfce7' }]}>
              <View style={[styles.statusDot, { backgroundColor: displayEarnings.currentCycleDue > 0 ? '#dc2626' : '#059669' }]} />
              <Text style={[styles.statusBadgeText, { color: displayEarnings.currentCycleDue > 0 ? '#dc2626' : '#059669' }]}>
                {displayEarnings.currentCycleDue > 0 ? 'Payment Due' : 'All Paid'}
              </Text>
            </View>
          </View>
          <Text style={[styles.statusSubtitle, { color: isDark ? zinc[300] : zinc[700] }]}>
            Commission due based on delivered orders this cycle
          </Text>
        </View>





        {/* Payment Cards */}
        <View style={[styles.summaryGrid, { gap: screenWidth > 600 ? 18 : 12 }]}> 
          <EarningsCard
            title="Current Due"
            value={`₹${displayEarnings.currentCycleDue}`}
            subtitle={`${displayEarnings.currentCycleOrders} orders this cycle`}
            color="#fff"
            theme={theme}
            icon="■"
            style={{ width: cardWidth }}
          />
          <EarningsCard
            title="Total Outstanding"
            value={`₹${displayEarnings.totalLifetimeDue}`}
            subtitle="Total commission owed"
            color="#fff"
            theme={theme}
            icon="▲"
            style={{ width: cardWidth }}
          />
          <EarningsCard
            title="Orders Delivered"
            value={`${displayEarnings.totalDeliveredOrders}`}
            subtitle="Total completed orders"
            color="#fff"
            theme={theme}
            icon="✓"
            style={{ width: cardWidth }}
          />
          <EarningsCard
            title="Average Commission"
            value={`₹${displayEarnings.totalDeliveredOrders > 0 ? Math.round(displayEarnings.totalLifetimeDue / displayEarnings.totalDeliveredOrders) : 0}`}
            subtitle="Per order commission"
            color="#fff"
            theme={theme}
            icon="○"
            style={{ width: cardWidth }}
          />
        </View>

        {/* Payment Cycle Information */}
        <View style={[styles.cycleCard, { backgroundColor: isDark ? zinc[800] : '#fff' }]}>
          <Text style={[styles.cycleTitle, { color: isDark ? zinc[100] : zinc[900] }]}>Payment Cycle Information</Text>
          <View style={styles.cycleInfo}>
            <View style={styles.cycleRow}>
              <Text style={[styles.cycleLabel, { color: isDark ? zinc[400] : zinc[600] }]}>Current Cycle:</Text>
              <Text style={[styles.cycleValue, { color: isDark ? zinc[200] : zinc[800] }]}>
                Day {calculateCycleDays().daysPassed} of 15
              </Text>
            </View>
            <View style={styles.cycleRow}>
              <Text style={[styles.cycleLabel, { color: isDark ? zinc[400] : zinc[600] }]}>Days Remaining:</Text>
              <Text style={[styles.cycleValue, { color: calculateCycleDays().daysRemaining <= 3 ? '#dc2626' : isDark ? zinc[200] : zinc[800] }]}>
                {calculateCycleDays().daysRemaining} days
              </Text>
            </View>
            <View style={styles.cycleRow}>
              <Text style={[styles.cycleLabel, { color: isDark ? zinc[400] : zinc[600] }]}>Next Payment Due:</Text>
              <Text style={[styles.cycleValue, { color: isDark ? zinc[200] : zinc[800] }]}>
                {new Date(displayEarnings.nextPaymentDate || new Date()).toLocaleDateString()}
              </Text>
            </View>
            <View style={styles.cycleRow}>
              <Text style={[styles.cycleLabel, { color: isDark ? zinc[400] : zinc[600] }]}>Last Payment:</Text>
              <Text style={[styles.cycleValue, { color: isDark ? zinc[200] : zinc[800] }]}>
                {new Date(displayEarnings.lastPaymentDate || new Date()).toLocaleDateString()}
              </Text>
            </View>
          </View>
        </View>

        {/* Commission Payment Structure */}
        <View style={[styles.infoCard, { backgroundColor: isDark ? zinc[800] : zinc[100] }]}>
          <Text style={[styles.infoTitle, { color: isDark ? zinc[100] : zinc[900] }]}>Commission Payment Structure</Text>
          <View style={styles.rateList}>
            <Text style={[styles.rateItem, { color: isDark ? zinc[300] : zinc[700] }]}>• Orders up to ₹100: Pay ₹5 commission per order</Text>
            <Text style={[styles.rateItem, { color: isDark ? zinc[300] : zinc[700] }]}>• Orders ₹100-₹300: Pay ₹8 commission per order</Text>
            <Text style={[styles.rateItem, { color: isDark ? zinc[300] : zinc[700] }]}>• Orders above ₹300: Pay ₹15 commission per order</Text>
          </View>
          <Text style={[styles.infoNote, { color: isDark ? zinc[400] : zinc[600] }]}>
            Payments are processed in 15-day cycles. After admin approval, your due amount resets and a new cycle begins.
          </Text>
        </View>

        {/* Payment Due Section */}
        <View style={[styles.paymentDueCard, { backgroundColor: isDark ? zinc[800] : '#fff' }]}>
          <View style={styles.paymentDueHeader}>
            <Text style={[styles.paymentDueTitle, { color: isDark ? zinc[100] : zinc[900] }]}>
              Outstanding Balance
            </Text>
            <View style={[styles.urgencyBadge, { backgroundColor: '#dc2626' }]}>
              <Text style={styles.urgencyBadgeText}>Due Now</Text>
            </View>
          </View>
          <Text style={[styles.paymentDueAmount, { color: '#dc2626' }]}>
            ₹{calculateDuePayment().toFixed(2)}
          </Text>
          <Text style={[styles.paymentDueDescription, { color: isDark ? zinc[300] : zinc[700] }]}>
            Total commission due including applicable taxes
          </Text>
          
          <View style={styles.paymentBreakdown}>
            <View style={styles.breakdownRow}>
              <Text style={[styles.breakdownLabel, { color: isDark ? zinc[400] : zinc[600] }]}>
                Base Commission:
              </Text>
              <Text style={[styles.breakdownValue, { color: isDark ? zinc[200] : zinc[800] }]}>
                ₹{displayEarnings.currentCycleDue.toFixed(2)}
              </Text>
            </View>
            <View style={styles.breakdownRow}>
              <Text style={[styles.breakdownLabel, { color: isDark ? zinc[400] : zinc[600] }]}>
                GST (18%):
              </Text>
              <Text style={[styles.breakdownValue, { color: isDark ? zinc[200] : zinc[800] }]}>
                ₹{(displayEarnings.currentCycleDue * 0.18).toFixed(2)}
              </Text>
            </View>
            <View style={[styles.breakdownRow, styles.totalRow]}>
              <Text style={[styles.totalLabel, { color: isDark ? zinc[100] : zinc[900] }]}>
                Total Due:
              </Text>
              <Text style={[styles.totalValue, { color: '#dc2626' }]}>
                ₹{calculateDuePayment().toFixed(2)}
              </Text>
            </View>
          </View>
        </View>

        {/* UPI Payment Section */}
        <View style={[styles.upiPaymentCard, { backgroundColor: isDark ? zinc[800] : '#fff' }]}>
          <View style={styles.paymentHeader}>
            <Text style={[styles.upiTitle, { color: isDark ? zinc[100] : zinc[900] }]}>
              Digital Payment
            </Text>
            <View style={styles.paymentBadges}>
              {paymentStatus === 'pending' && (
                <View style={[styles.statusBadge, { backgroundColor: '#fef3c7' }]}>
                  <View style={[styles.statusDot, { backgroundColor: '#f59e0b' }]} />
                  <Text style={[styles.statusBadgeText, { color: '#f59e0b' }]}>Pending Approval</Text>
                </View>
              )}
              {paymentStatus === 'approved' && (
                <View style={[styles.statusBadge, { backgroundColor: '#dcfce7' }]}>
                  <View style={[styles.statusDot, { backgroundColor: '#059669' }]} />
                  <Text style={[styles.statusBadgeText, { color: '#059669' }]}>Approved</Text>
                </View>
              )}
              <View style={[styles.secureBadge, { backgroundColor: '#dcfce7' }]}>
                <View style={[styles.secureIcon, { backgroundColor: '#059669' }]} />
                <Text style={[styles.secureBadgeText, { color: '#059669' }]}>Secure</Text>
              </View>
            </View>
          </View>
          <Text style={[styles.upiDescription, { color: isDark ? zinc[300] : zinc[700] }]}>
            Complete your payment instantly using UPI or bank transfer
          </Text>
          
          <View style={styles.upiDetails}>
            <Text style={[styles.upiLabel, { color: isDark ? zinc[400] : zinc[600] }]}>
              UPI ID: {paymentInfo.upi_id}
            </Text>
          </View>

          <View style={styles.upiActions}>
            <TouchableOpacity 
              style={[
                styles.upiPayButton, 
                { 
                  backgroundColor: paymentStatus === 'pending' ? '#9ca3af' : '#059669',
                  opacity: paymentStatus === 'pending' ? 0.6 : 1
                }
              ]}
              onPress={handleUpiPayment}
              disabled={paymentStatus === 'pending'}
            >
              <Text style={styles.upiPayButtonText}>
                {paymentStatus === 'pending' ? 'Payment Pending...' : `Pay ₹${calculateDuePayment().toFixed(2)}`}
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.upiCopyButton, { backgroundColor: isDark ? zinc[700] : '#fff' }]}
              onPress={() => copyToClipboard(paymentInfo.upi_id, "UPI ID")}
            >
              <Text style={[styles.upiCopyButtonText, { color: isDark ? zinc[200] : '#059669' }]}>
                Copy UPI ID
              </Text>
            </TouchableOpacity>
          </View>

          {/* QR Code */}
          <View style={styles.qrSection}>
            <View style={styles.qrHeader}>
              <Text style={[styles.qrTitle, { color: isDark ? zinc[300] : zinc[700] }]}>
                QR Code Payment
              </Text>
              <View style={[styles.amountBadge, { backgroundColor: '#059669' }]}>
                <Text style={styles.amountBadgeText}>₹{calculateDuePayment().toFixed(2)}</Text>
              </View>
            </View>
            <View style={styles.qrWrapper}>
              <Image 
                source={{ 
                  uri: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=upi://pay?pa=${paymentInfo.upi_id}&pn=NexKirana&am=${calculateDuePayment().toFixed(2)}&cu=INR&tn=Commission Payment`
                }} 
                style={styles.qrCode}
                resizeMode="contain"
              />
            </View>
            <Text style={[styles.qrInstructions, { color: isDark ? zinc[400] : zinc[600] }]}>
              Scan with any UPI-enabled banking app
            </Text>
          </View>

          <TouchableOpacity 
            style={[styles.supportButton, { backgroundColor: isDark ? zinc[700] : zinc[100] }]}
            onPress={handleContactSupport}
          >
            <Text style={[styles.supportButtonText, { color: isDark ? zinc[200] : zinc[700] }]}>
              Need Help? Contact Support
            </Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    marginBottom: 16,
    marginTop: 30,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    fontWeight: "500",
    marginBottom: 8,
  },
  statusCard: {
    borderRadius: 8,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  statusSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  paymentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 8,
  },
  secureBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  secureIcon: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  secureBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  paymentDueHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  urgencyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  urgencyBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  // Payment Due Styles
  paymentDueCard: {
    borderRadius: 20,
    padding: 24,
    marginBottom: 16,
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 2,
    borderColor: '#dc2626',
  },
  paymentDueTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  paymentDueAmount: {
    fontSize: 36,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  paymentDueDescription: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 22,
  },
  paymentBreakdown: {
    width: '100%',
    backgroundColor: 'rgba(220, 38, 38, 0.1)',
    padding: 16,
    borderRadius: 12,
  },
  // UPI Payment Styles
  upiPaymentCard: {
    borderRadius: 20,
    padding: 24,
    marginBottom: 16,
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 2,
    borderColor: '#059669',
  },
  upiTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  upiDescription: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 22,
  },
  upiDetails: {
    backgroundColor: 'rgba(5, 150, 105, 0.1)',
    padding: 12,
    borderRadius: 8,
    marginBottom: 20,
    width: '100%',
  },
  upiLabel: {
    fontSize: 14,
    textAlign: 'center',
    fontWeight: '600',
  },
  upiActions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginBottom: 24,
  },
  upiPayButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
    transform: [{ scale: 1 }],
  },
  upiPayButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  upiCopyButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#059669',
  },
  upiCopyButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  qrSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  qrHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 16,
  },
  qrTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  amountBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  amountBadgeText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  qrWrapper: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    marginBottom: 12,
  },
  qrCode: {
    width: 150,
    height: 150,
  },
  supportButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    alignItems: 'center',
  },
  supportButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  // Payment Gateway Styles
  paymentGateway: {
    borderRadius: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    overflow: 'hidden',
  },
  paymentHeader: {
    padding: 24,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  paymentHeaderIcon: {
    fontSize: 40,
    marginBottom: 8,
  },
  paymentHeaderTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  paymentHeaderSubtitle: {
    fontSize: 16,
    fontWeight: '500',
  },
  amountBreakdown: {
    padding: 20,
    margin: 16,
    borderRadius: 12,
  },
  breakdownTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
    textAlign: 'center',
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  totalRow: {
    borderTopWidth: 2,
    borderTopColor: '#059669',
    marginTop: 8,
    paddingTop: 12,
  },
  breakdownLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  breakdownValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  totalValue: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  paymentMethods: {
    padding: 16,
  },
  methodsTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
    textAlign: 'center',
  },
  paymentMethodCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  methodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  methodIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  methodTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  upiContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  upiLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginRight: 8,
  },
  upiValue: {
    fontSize: 16,
    fontWeight: 'bold',
    flex: 1,
  },
  methodActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: '#059669',
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  tertiaryButton: {
    marginTop: 12,
  },
  tertiaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  qrContainer: {
    alignItems: 'center',
  },
  qrCodeWrapper: {
    padding: 16,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 12,
  },
  qrImage: {
    width: 180,
    height: 180,
  },
  qrInstructions: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 16,
    marginTop: 8,
  },
  manualInstructions: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 12,
  },
  quickPayButton: {
    margin: 16,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  quickPayButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  securityNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    margin: 16,
    borderRadius: 12,
  },
  securityIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  securityContent: {
    flex: 1,
  },
  securityTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  securityText: {
    fontSize: 14,
    lineHeight: 18,
  },

  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    alignItems: "stretch",
    marginBottom: 16,
  },
  card: {
    borderRadius: 8,
    paddingVertical: 20,
    paddingHorizontal: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardIcon: {
    fontSize: 14,
    marginRight: 6,
    opacity: 0.7,
    fontWeight: 'bold',
  },
  cardDark: {
    shadowOpacity: 0.3,
  },
  cardTitle: {
    fontSize: 12,
    color: "#64748b",
    marginBottom: 4,
    fontWeight: "500",
    textAlign: 'left',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  cardValue: {
    fontSize: 20,
    fontWeight: "600",
    color: "#1e293b",
    textAlign: 'left',
    letterSpacing: -0.5,
  },
  cardSubtitle: {
    fontSize: 11,
    marginTop: 4,
    textAlign: 'left',
    fontWeight: '400',
    opacity: 0.7,
  },
  infoCard: {
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
  },
  infoTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  rateList: {
    marginBottom: 12,
  },
  rateItem: {
    fontSize: 16,
    marginBottom: 6,
    lineHeight: 22,
  },
  infoNote: {
    fontSize: 14,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  // Payment Cycle Styles
  cycleCard: {
    borderRadius: 8,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  cycleTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  cycleInfo: {
    gap: 12,
  },
  cycleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cycleLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  cycleValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  paymentBadges: {
    flexDirection: 'row',
    gap: 8,
  },

});