import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import Constants from "expo-constants";
import { useCallback, useEffect, useState } from "react";
import {
    Alert,
    Image,
    Linking,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    useColorScheme,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const BACKEND_URL = Constants.expoConfig.extra.BACKEND_URL;

// const SummaryCard = ({ title, value, subtitle, icon, color, theme }) => {
//   const isDark = theme === "dark";
//   const cardBg = isDark ? '#18181b' : '#fff';
//   const titleColor = isDark ? '#cbd5e1' : '#64748b';
//   const valueColor = isDark ? '#f1f5f9' : '#1e293b';
//   const subtitleColor = isDark ? '#a1a1aa' : '#71717a';

//   return (
//     <View style={[styles.card, { backgroundColor: cardBg }, isDark && styles.cardDark]}>
//       <View style={styles.cardHeader}>
//         <View style={[styles.cardIconContainer, { backgroundColor: `${color}15` }]}>
//           <Text style={[styles.cardIcon, { color }]}>{icon}</Text>
//         </View>
//         <View style={styles.cardContent}>
//           <Text style={[styles.cardTitle, { color: titleColor }]}>{title}</Text>
//           <Text style={[styles.cardValue, { color: valueColor }]}>{value}</Text>
//           {subtitle && <Text style={[styles.cardSubtitle, { color: subtitleColor }]}>{subtitle}</Text>}
//         </View>
//       </View>
//     </View>
//   );
// };

// const PaymentCard = ({ title, value, theme, onPress }) => {
//   const isDark = theme === "dark";
//   const cardBg = isDark ? '#18181b' : '#fff';
//   const titleColor = isDark ? '#cbd5e1' : '#64748b';

//   return (
//     <TouchableOpacity
//       style={[
//         styles.card,
//         { backgroundColor: cardBg },
//         isDark && styles.cardDark,
//         styles.paymentCard
//       ]}
//       onPress={onPress}
//       activeOpacity={0.7}
//     >
//       <View style={styles.cardHeader}>
//         <View style={[styles.cardIconContainer, { backgroundColor: '#dc262615' }]}>
//           <Text style={[styles.cardIcon, { color: '#dc2626' }]}>₹</Text>
//         </View>
//         <View style={styles.cardContent}>
//           <Text style={[styles.cardTitle, { color: titleColor }]}>{title}</Text>
//           <Text style={[styles.cardValue, { color: '#dc2626' }]}>{value}</Text>
//           <Text style={[styles.paymentCardSubtitle, { color: '#dc2626' }]}>
//             Tap to pay now
//           </Text>
//         </View>
//       </View>
//     </TouchableOpacity>
//   );
// };

export default function Dashboard() {
  const theme = useColorScheme();
  const isDark = theme === "dark";

  const zinc = {
    50: "#fafafa",
    100: "#f4f4f5",
    200: "#e4e4e7",
    300: "#d4d4d8",
    400: "#a1a1aa",
    500: "#71717a",
    600: "#52525b",
    700: "#3f3f46",
    800: "#27272a",
    900: "#18181b",
  };

  // Business Metrics - Never reset, cumulative data
  const [businessMetrics, setBusinessMetrics] = useState(null);

  // Commission Cycle - Resets after admin approval
  const [commissionCycle, setCommissionCycle] = useState(null);

  // UI States
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState("none");
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  
  // Subscription and billing states
  const [subscriptionStatus, setSubscriptionStatus] = useState(null);
  const [paymentHistory, setPaymentHistory] = useState([]);

  const [paymentInfo] = useState({
    upi_id: "admin@nexkirana",
    upi_qr:
      "https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=upi://pay?pa=admin@nexkirana&pn=NexKirana&cu=INR",
    payment_note: "Commission payment to NexKirana admin",
  });

  // Calculate payment due per order (shopkeeper pays to admin)
  const calculateOrderPayment = (orderAmount) => {
    if (orderAmount <= 100) return 3;
    if (orderAmount <= 300) return 5;
    return 10;
  };

  // Get scale-based pricing
  const getScalePricing = (scale) => {
    const pricing = {
      small: 299,
      medium: 599,
      large: 999
    };
    return pricing[scale] || 299;
  };

  // Fetch business metrics with proper HTTP-only requests
  const fetchBusinessMetrics = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token || !BACKEND_URL) {
        setBusinessMetrics({
          totalSales: 0,
          totalDelivered: 0,
          totalPending: 0,
          totalCompleted: 0,
          totalCancelled: 0,
          topSellingProducts: [],
        });
        return;
      }

      // Use XMLHttpRequest instead of fetch to avoid WebSocket upgrade
      const xhr = new XMLHttpRequest();

      return new Promise((resolve) => {
        const timeoutId = setTimeout(() => {
          xhr.abort();
          setBusinessMetrics({
            totalSales: 0,
            totalDelivered: 0,
            totalPending: 0,
            totalCompleted: 0,
            totalCancelled: 0,
            topSellingProducts: [],
          });
          resolve();
        }, 8000);

        xhr.onreadystatechange = function () {
          if (xhr.readyState === 4) {
            clearTimeout(timeoutId);

            if (xhr.status === 200) {
              try {
                const data = JSON.parse(xhr.responseText);
                if (data.success && Array.isArray(data.orders)) {
                  const orders = data.orders;

                  // Separate orders by status
                  const deliveredOrders = orders.filter(
                    (o) => o.status === "Delivered"
                  );
                  const pendingOrders = orders.filter(
                    (o) => o.status === "Pending"
                  );
                  const cancelledOrders = orders.filter(
                    (o) => o.status === "Cancelled"
                  );

                  // Calculate total sales EXCLUDING cancelled orders
                  const totalSales =
                    deliveredOrders.reduce(
                      (sum, order) => sum + (Number(order.total_amount) || 0),
                      0
                    ) +
                    pendingOrders.reduce(
                      (sum, order) => sum + (Number(order.total_amount) || 0),
                      0
                    );

                  // Calculate top selling products (only from delivered orders)
                  const productCounts = {};
                  deliveredOrders.forEach((order) => {
                    if (Array.isArray(order.items)) {
                      order.items.forEach((item) => {
                        const key = item.name || item.product_name;
                        if (key) {
                          productCounts[key] =
                            (productCounts[key] || 0) + (item.quantity || 0);
                        }
                      });
                    }
                  });

                  const topSellingProducts =
                    Object.keys(productCounts).length > 0
                      ? Object.entries(productCounts)
                          .sort((a, b) => b[1] - a[1])
                          .slice(0, 5)
                          .map(([name, sold]) => ({ name, sold }))
                      : [];

                  setBusinessMetrics({
                    totalSales,
                    totalDelivered: deliveredOrders.length,
                    totalPending: pendingOrders.length,
                    totalCompleted: deliveredOrders.length,
                    totalCancelled: cancelledOrders.length,
                    topSellingProducts,
                  });
                  resolve();
                  return;
                }
              } catch (parseError) {
                // Parse error - no data available
              }
            }

            // Set empty data for any non-200 status or parse error
            setBusinessMetrics({
              totalSales: 0,
              totalDelivered: 0,
              totalPending: 0,
              totalCompleted: 0,
              totalCancelled: 0,
              topSellingProducts: [],
            });
            resolve();
          }
        };

        xhr.onerror = function () {
          clearTimeout(timeoutId);
          setBusinessMetrics({
            totalSales: 0,
            totalDelivered: 0,
            totalPending: 0,
            totalCompleted: 0,
            totalCancelled: 0,
            topSellingProducts: [],
          });
          resolve();
        };

        xhr.open("GET", `${BACKEND_URL}/api/orders/live`, true);
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.send();
      });
    } catch (err) {
      setBusinessMetrics({
        totalSales: 0,
        totalDelivered: 0,
        totalPending: 0,
        totalCompleted: 0,
        totalCancelled: 0,
        topSellingProducts: [],
      });
    }
  }, []);

  // Fetch subscription status
  const fetchSubscriptionStatus = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem("shopkeeperToken");
      if (!token || !BACKEND_URL) {
        setSubscriptionStatus({
          shop_scale: null,
          subscription_status: 'trial',
          days_remaining: 90,
          is_trial_active: true
        });
        return;
      }

      const xhr = new XMLHttpRequest();
      return new Promise((resolve) => {
        const timeoutId = setTimeout(() => {
          xhr.abort();
          setSubscriptionStatus({
            shop_scale: null,
            subscription_status: 'trial',
            days_remaining: 90,
            is_trial_active: true
          });
          resolve();
        }, 8000);

        xhr.onreadystatechange = function () {
          if (xhr.readyState === 4) {
            clearTimeout(timeoutId);
            if (xhr.status === 200) {
              try {
                const data = JSON.parse(xhr.responseText);
                if (data.success) {
                  setSubscriptionStatus(data.data);
                  resolve();
                  return;
                }
              } catch (parseError) {
                // Parse error
              }
            }
            setSubscriptionStatus({
              shop_scale: null,
              subscription_status: 'trial',
              days_remaining: 90,
              is_trial_active: true
            });
            resolve();
          }
        };

        xhr.onerror = function () {
          clearTimeout(timeoutId);
          setSubscriptionStatus({
            shop_scale: null,
            subscription_status: 'trial',
            days_remaining: 90,
            is_trial_active: true
          });
          resolve();
        };

        xhr.open("GET", `${BACKEND_URL}/api/shopkeeper/subscription-status`, true);
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.send();
      });
    } catch (err) {
      setSubscriptionStatus({
        shop_scale: null,
        subscription_status: 'trial',
        days_remaining: 90,
        is_trial_active: true
      });
    }
  }, []);

  // Fetch payment cycle with proper HTTP-only requests
  const fetchCommissionCycle = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (!token || !BACKEND_URL) {
        setCommissionCycle({
          currentCycleDue: 0,
          currentCycleOrders: 0,
          cycleStartDate: new Date(),
          cycleEndDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
          paymentStatus: "paid",
        });
        return;
      }

      // Get current cycle start date
      const cycleStartDate =
        (await AsyncStorage.getItem("cycleStartDate")) ||
        new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString();

      // Use XMLHttpRequest instead of fetch to avoid WebSocket upgrade
      const xhr = new XMLHttpRequest();

      return new Promise((resolve) => {
        const timeoutId = setTimeout(() => {
          xhr.abort();
          setCommissionCycle({
            currentCycleDue: 0,
            currentCycleOrders: 0,
            cycleStartDate: new Date(),
            cycleEndDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
            paymentStatus: "paid",
          });
          resolve();
        }, 8000);

        xhr.onreadystatechange = function () {
          if (xhr.readyState === 4) {
            clearTimeout(timeoutId);

            if (xhr.status === 200) {
              try {
                const data = JSON.parse(xhr.responseText);
                if (data.success && Array.isArray(data.orders)) {
                  const cycleOrders = data.orders.filter(
                    (o) => o.status === "Delivered"
                  );

                  // Calculate payment for current cycle only
                  const paymentDue = cycleOrders.reduce((sum, order) => {
                    const orderAmount = Number(order.total_amount) || 0;
                    return sum + calculateOrderPayment(orderAmount);
                  }, 0);

                  setCommissionCycle({
                    currentCycleDue: paymentDue,
                    currentCycleOrders: cycleOrders.length,
                    cycleStartDate: new Date(cycleStartDate),
                    cycleEndDate: new Date(
                      Date.now() + 5 * 24 * 60 * 60 * 1000
                    ),
                    paymentStatus: paymentDue > 0 ? "due" : "paid",
                  });
                  resolve();
                  return;
                }
              } catch (parseError) {
                // Commission parse error - no data available
              }
            }

            // Set empty data for any non-200 status or parse error
            setCommissionCycle({
              currentCycleDue: 0,
              currentCycleOrders: 0,
              cycleStartDate: new Date(),
              cycleEndDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
              paymentStatus: "paid",
            });
            resolve();
          }
        };

        xhr.onerror = function () {
          clearTimeout(timeoutId);
          setCommissionCycle({
            currentCycleDue: 0,
            currentCycleOrders: 0,
            cycleStartDate: new Date(),
            cycleEndDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
            paymentStatus: "paid",
          });
          resolve();
        };

        xhr.open("GET", `${BACKEND_URL}/api/orders/live`, true);
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.send();
      });
    } catch (err) {
      setCommissionCycle({
        currentCycleDue: 0,
        currentCycleOrders: 0,
        cycleStartDate: new Date(),
        cycleEndDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
        paymentStatus: "paid",
      });
    }
  }, []);

  // Combined fetch function with proper backend connectivity
  const fetchAllData = useCallback(async () => {
    try {
      setLoading(true);
      const token = await AsyncStorage.getItem("token");

      if (!token) {
        setError("You are not logged in. Please sign in again.");
        setLoading(false);
        return;
      }

      // Fetch both business metrics, payment cycle, and subscription status
      await Promise.all([fetchBusinessMetrics(), fetchCommissionCycle(), fetchSubscriptionStatus()]);

      setError(null);
    } catch (err) {
      setError("Failed to load dashboard data. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchBusinessMetrics, fetchCommissionCycle]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  if (loading && !refreshing) {
    return (
      <SafeAreaView
        style={[
          styles.container,
          {
            backgroundColor: isDark ? zinc[900] : zinc[50],
            justifyContent: "center",
            alignItems: "center",
          },
        ]}
      >
        <Text style={{ color: isDark ? zinc[100] : zinc[900], fontSize: 18 }}>
          Loading dashboard...
        </Text>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView
        style={[
          styles.container,
          {
            backgroundColor: isDark ? zinc[900] : zinc[50],
            justifyContent: "center",
            alignItems: "center",
            padding: 16,
          },
        ]}
      >
        <Text style={{ color: "red", fontSize: 18, textAlign: "center" }}>
          {error}
        </Text>
      </SafeAreaView>
    );
  }

  // Calculate total due payment amount (includes subscription + commission)
  const calculateDuePayment = () => {
    if (!commissionCycle || !subscriptionStatus) return 0;
    
    let totalDue = 0;
    
    // Add commission/transaction fees
    const transactionFees = commissionCycle.currentCycleDue || 0;
    totalDue += transactionFees;
    
    // Add subscription fee if not in trial
    if (subscriptionStatus.subscription_status !== 'trial' && subscriptionStatus.shop_scale) {
      const subscriptionFee = getScalePricing(subscriptionStatus.shop_scale);
      totalDue += subscriptionFee;
    }
    
    const gst = totalDue * 0.18; // 18% GST
    return totalDue + gst; // Total amount due
  };

  // Get detailed payment breakdown
  const getPaymentBreakdown = () => {
    if (!commissionCycle || !subscriptionStatus) return { transactionFees: 0, subscriptionFee: 0, gst: 0, total: 0 };
    
    const transactionFees = commissionCycle.currentCycleDue || 0;
    const subscriptionFee = (subscriptionStatus.subscription_status !== 'trial' && subscriptionStatus.shop_scale) 
      ? getScalePricing(subscriptionStatus.shop_scale) : 0;
    const subtotal = transactionFees + subscriptionFee;
    const gst = subtotal * 0.18;
    const total = subtotal + gst;
    
    return { transactionFees, subscriptionFee, gst, total, subtotal };
  };

  // Handle payment approval and cycle reset
  const _handlePaymentApproval = async () => {
    try {
      // Reset commission cycle after admin approval
      const newCycleStartDate = new Date().toISOString();
      await AsyncStorage.setItem("cycleStartDate", newCycleStartDate);

      // Reset commission cycle data
      setCommissionCycle((prev) => ({
        ...prev,
        currentCycleDue: 0,
        currentCycleOrders: 0,
        cycleStartDate: new Date(),
        paymentStatus: "paid",
      }));

      // Business metrics remain unchanged
    } catch (error) {
      // Payment approval error
    }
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

  // Handle UPI payment
  const handleUpiPayment = () => {
    if (!paymentInfo?.upi_id) {
      Alert.alert(
        "Error",
        "Payment details not available. Please contact support."
      );
      return;
    }

    const amount = getPaymentBreakdown().total;
    const upiUrl = `upi://pay?pa=${paymentInfo.upi_id}&pn=NexKirana&am=${amount.toFixed(2)}&cu=INR&tn=NexKirana Payment`;

    Linking.openURL(upiUrl)
      .then(() => {
        setTimeout(() => {
          Alert.alert(
            "Payment Confirmation",
            "Have you completed the payment?",
            [
              { text: "No", style: "cancel" },
              {
                text: "Yes, I've paid",
                onPress: () => {
                  setPaymentStatus("pending");
                  Alert.alert(
                    "Payment Submitted!",
                    "Your payment has been submitted for admin approval."
                  );
                },
              },
            ]
          );
        }, 2000);
      })
      .catch(() => {
        Alert.alert(
          "UPI App Not Found",
          "Please install a UPI app like PhonePe, Google Pay, Paytm, or BHIM to make payments.",
          [
            { text: "OK" },
            {
              text: "Copy UPI ID",
              onPress: () => copyToClipboard(paymentInfo.upi_id, "UPI ID"),
            },
          ]
        );
      });
  };

  // Responsive grid columns
  // responsive layout: no explicit cardWidth needed currently

  return (
    <SafeAreaView
      style={[
        styles.container,
        { backgroundColor: isDark ? zinc[900] : zinc[50] },
      ]}
    >
      <ScrollView
        contentContainerStyle={{ padding: 16, flexGrow: 1, justifyContent: 'center' }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchAllData();
            }}
          />
        }
      >
        {/* Professional Header */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <View>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center" }}>
                <Text
                  style={[
                    styles.headerTitle,
                    { color: isDark ? zinc[100] : zinc[900], marginRight: 10 },
                  ]}
                >
                  Business Dashboard
                </Text>

                <View style={[styles.statusBadge, { backgroundColor: "#10b981" }]}>
                  <View style={styles.statusDot} />
                  <Text style={styles.statusBadgeText}>Live</Text>
                </View>
              </View>

              <Text
                style={[
                  styles.headerSubtitle,
                  { color: isDark ? zinc[400] : zinc[500] , textAlign: 'center' },
                ]}
              >
                {new Date().toLocaleDateString("en-US", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </Text>
            </View>
          </View>
        </View>

        {/* Key Metrics Section */}
        <View style={styles.metricsSection}>
          <Text
            style={[
              styles.sectionTitle,
              { color: isDark ? zinc[100] : zinc[900] },
            ]}
          >
            Key Performance Metrics
          </Text>
          <View style={styles.metricsTextContainer}>
            <Text
              style={[
                styles.metricText,
                { fontWeight: "bold", color: isDark ? zinc[300] : zinc[700] },
              ]}
            >
              Total Sales: ₹
              {Number(businessMetrics?.totalSales || 0).toLocaleString()} (all
              time)
            </Text>
            <Text
              style={[
                styles.metricText,
                { fontWeight: "bold", color: isDark ? zinc[300] : zinc[700] },
              ]}
            >
              Orders Delivered: {businessMetrics?.totalDelivered || 0} completed
              successfully
            </Text>
            <Text
              style={[
                styles.metricText,
                { fontWeight: "bold", color: isDark ? zinc[300] : zinc[700] },
              ]}
            >
              Pending Orders: {businessMetrics?.totalPending || 0} awaiting
              delivery
            </Text>
            <Text
              style={[
                styles.metricText,
                { fontWeight: "bold", color: isDark ? zinc[300] : zinc[700] },
              ]}
            >
              Cancelled Orders: {businessMetrics?.totalCancelled || 0} cancelled
            </Text>
            <Text
              style={[
                styles.metricText,
                { fontWeight: "bold", color: isDark ? zinc[300] : zinc[700] },
              ]}
            >
              Top Selling Products:
            </Text>
            {businessMetrics?.topSellingProducts &&
            businessMetrics.topSellingProducts.length > 0 ? (
              businessMetrics.topSellingProducts.map((product, index) => (
                <Text
                  key={index}
                  style={[
                    styles.topProductText,
                    { fontWeight: "bold", color: isDark ? zinc[400] : zinc[600] },
                  ]}
                >
                  {index + 1}. {product.name} ({product.sold} units sold)
                </Text>
              ))
            ) : (
              <Text
                style={[
                  styles.topProductText,
                  { fontWeight: "bold", color: isDark ? zinc[400] : zinc[600] },
                ]}
              >
                No product data available
              </Text>
            )}
          </View>
        </View>

        {/* Financial Overview Section */}
        <View style={styles.financialSection}>
          <Text
            style={[
              styles.sectionTitle,
              { fontWeight: "bold", color: isDark ? zinc[100] : zinc[900], textAlign: "center" },
            ]}
          >
            Financial Overview
          </Text>
          <View
            style={[
              styles.financialCard,
              { backgroundColor: isDark ? zinc[800] : "#fff" },
            ]}
          >
            <View style={styles.financialHeader}>
              <View style={styles.financialIconContainer}>
                <Text style={styles.financialIcon}>₹</Text>
              </View>
              <View style={styles.financialInfo}>
                <Text
                  style={[
                    styles.financialTitle,
                    { color: isDark ? zinc[100] : zinc[900] },
                  ]}
                >
                  Payment Summary
                </Text>
                <Text
                  style={[
                    styles.financialSubtitle,
                    { color: isDark ? zinc[400] : zinc[600] },
                  ]}
                >
                  Track and manage your commission payments
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.actionButton,
                  {
                    backgroundColor:
                      commissionCycle?.currentCycleDue > 0
                        ? "#10b981"
                        : "#10b981",
                  },
                ]}
                onPress={() => setShowPaymentModal(true)}
              >
                <Text style={styles.actionButtonText}>
                  {getPaymentBreakdown().total > 0 ? "Pay Now" : "View"}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Subscription Status */}
            {subscriptionStatus && (
              <View style={styles.subscriptionStatus}>
                <View style={styles.subscriptionHeader}>
                  <Text style={[styles.subscriptionTitle, { color: isDark ? zinc[100] : zinc[900] }]}>
                    Subscription Status
                  </Text>
                  <View style={[
                    styles.subscriptionBadge,
                    { backgroundColor: subscriptionStatus.subscription_status === 'trial' ? '#10b981' : 
                      subscriptionStatus.subscription_status === 'active' ? '#3b82f6' : '#dc2626' }
                  ]}>
                    <Text style={styles.subscriptionBadgeText}>
                      {subscriptionStatus.subscription_status === 'trial' ? 'FREE TRIAL' :
                       subscriptionStatus.subscription_status === 'active' ? 'ACTIVE' : 'OVERDUE'}
                    </Text>
                  </View>
                </View>
                
                {subscriptionStatus.subscription_status === 'trial' && subscriptionStatus.is_trial_active && (
                  <Text style={[styles.trialInfo, { color: '#10b981' }]}>
                    🎉 {subscriptionStatus.days_remaining} days left in your free trial
                  </Text>
                )}
                
                {subscriptionStatus.shop_scale && (
                  <Text style={[styles.scaleInfo, { color: isDark ? zinc[300] : zinc[700] }]}>
                    Current Plan: {subscriptionStatus.shop_scale.toUpperCase()} Scale - ₹{getScalePricing(subscriptionStatus.shop_scale)}/month
                  </Text>
                )}
              </View>
            )}

            <View style={styles.financialStats}>
              <View style={styles.financialStat}>
                <Text
                  style={[
                    styles.financialStatLabel,
                    { color: isDark ? zinc[400] : zinc[600] },
                  ]}
                >
                  Transaction Fees
                </Text>
                <Text style={[styles.financialStatValue, { color: "#10b981" }]}>
                  ₹{getPaymentBreakdown().transactionFees}
                </Text>
              </View>
              <View style={styles.financialStatDivider} />
              <View style={styles.financialStat}>
                <Text
                  style={[
                    styles.financialStatLabel,
                    { color: isDark ? zinc[400] : zinc[600] },
                  ]}
                >
                  Subscription Fee
                </Text>
                <Text style={[styles.financialStatValue, { color: "#3b82f6" }]}>
                  ₹{getPaymentBreakdown().subscriptionFee}
                </Text>
              </View>
              <View style={styles.financialStatDivider} />
              <View style={styles.financialStat}>
                <Text
                  style={[
                    styles.financialStatLabel,
                    { color: isDark ? zinc[400] : zinc[600] },
                  ]}
                >
                  Total Due
                </Text>
                <Text style={[styles.financialStatValue, { color: "#dc2626" }]}>
                  ₹{getPaymentBreakdown().total.toFixed(2)}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Detailed Payment Section */}
        {showPaymentModal && (
          <View
            style={[
              styles.paymentSection,
              { backgroundColor: isDark ? zinc[800] : "#fff" },
            ]}
          >
            <View style={styles.paymentHeader}>
              <Text
                style={[
                  styles.paymentTitle,
                  { color: isDark ? zinc[100] : zinc[900] },
                ]}
              >
                Payment Due
              </Text>
              <View
                style={[styles.urgentBadge, { backgroundColor: "#dc2626" }]}
              >
                <Text style={styles.urgentBadgeText}>URGENT</Text>
              </View>
            </View>

            <View style={styles.paymentAmount}>
              <Text
                style={[
                  styles.amountLabel,
                  { color: isDark ? zinc[400] : zinc[600] },
                ]}
              >
                Total Amount Due
              </Text>
              <Text style={[styles.amountValue, { color: "#dc2626" }]}>
                ₹{getPaymentBreakdown().total.toFixed(2)}
              </Text>
              
              {/* Detailed Breakdown */}
              <View style={styles.paymentBreakdown}>
                <Text style={[styles.breakdownTitle, { color: isDark ? zinc[300] : zinc[700] }]}>
                  Payment Breakdown:
                </Text>
                
                {/* Products & Orders Summary */}
                <View style={styles.orderSummary}>
                  <Text style={[styles.summaryText, { color: isDark ? zinc[400] : zinc[600] }]}>
                    📦 Total Products: {businessMetrics?.topSellingProducts?.length || 0}
                  </Text>
                  <Text style={[styles.summaryText, { color: isDark ? zinc[400] : zinc[600] }]}>
                    📋 Total Orders: {businessMetrics?.totalDelivered || 0} delivered
                  </Text>
                  <Text style={[styles.summaryText, { color: isDark ? zinc[400] : zinc[600] }]}>
                    💰 Total Order Value: ₹{(businessMetrics?.totalSales || 0).toLocaleString()}
                  </Text>
                </View>
                
                {/* Fee Breakdown */}
                <View style={styles.feeBreakdown}>
                  <View style={styles.feeItem}>
                    <Text style={[styles.feeLabel, { color: isDark ? zinc[400] : zinc[600] }]}>
                      Transaction Fees ({commissionCycle?.currentCycleOrders || 0} orders):
                    </Text>
                    <Text style={[styles.feeValue, { color: "#10b981" }]}>
                      ₹{getPaymentBreakdown().transactionFees}
                    </Text>
                  </View>
                  
                  {getPaymentBreakdown().subscriptionFee > 0 && (
                    <View style={styles.feeItem}>
                      <Text style={[styles.feeLabel, { color: isDark ? zinc[400] : zinc[600] }]}>
                        Subscription Fee ({subscriptionStatus?.shop_scale} scale):
                      </Text>
                      <Text style={[styles.feeValue, { color: "#3b82f6" }]}>
                        ₹{getPaymentBreakdown().subscriptionFee}
                      </Text>
                    </View>
                  )}
                  
                  <View style={styles.feeItem}>
                    <Text style={[styles.feeLabel, { color: isDark ? zinc[400] : zinc[600] }]}>
                      Subtotal:
                    </Text>
                    <Text style={[styles.feeValue, { color: isDark ? zinc[300] : zinc[700] }]}>
                      ₹{getPaymentBreakdown().subtotal}
                    </Text>
                  </View>
                  
                  <View style={styles.feeItem}>
                    <Text style={[styles.feeLabel, { color: isDark ? zinc[400] : zinc[600] }]}>
                      GST (18%):
                    </Text>
                    <Text style={[styles.feeValue, { color: "#f59e0b" }]}>
                      ₹{getPaymentBreakdown().gst.toFixed(2)}
                    </Text>
                  </View>
                  
                  <View style={[styles.feeItem, styles.totalFeeItem]}>
                    <Text style={[styles.feeLabel, styles.totalFeeLabel, { color: isDark ? zinc[100] : zinc[900] }]}>
                      Total Amount:
                    </Text>
                    <Text style={[styles.feeValue, styles.totalFeeValue, { color: "#dc2626" }]}>
                      ₹{getPaymentBreakdown().total.toFixed(2)}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.paymentMethods}>
              <Text
                style={[
                  styles.methodsTitle,
                  { color: isDark ? zinc[200] : zinc[800] },
                ]}
              >
                Pay Now via UPI
              </Text>

              <View style={styles.upiSection}>
                <View style={styles.upiDetails}>
                  <Text
                    style={[
                      styles.upiLabel,
                      { color: isDark ? zinc[300] : zinc[700] },
                    ]}
                  >
                    UPI ID: {paymentInfo.upi_id}
                  </Text>
                  <TouchableOpacity
                    style={styles.copyButton}
                    onPress={() =>
                      copyToClipboard(paymentInfo.upi_id, "UPI ID")
                    }
                  >
                    <Text style={styles.copyButtonText}>Copy</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.qrContainer}>
                  <Image
                    source={{
                      uri: `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=upi://pay?pa=${paymentInfo.upi_id}&pn=NexKirana&am=${getPaymentBreakdown().total.toFixed(2)}&cu=INR&tn=NexKirana Payment`,
                    }}
                    style={styles.qrCode}
                    resizeMode="contain"
                  />
                  <Text
                    style={[
                      styles.qrInstructions,
                      { color: isDark ? zinc[400] : zinc[600] },
                    ]}
                  >
                    Scan with any UPI app
                  </Text>
                </View>

                <TouchableOpacity
                  style={[
                    styles.payButton,
                    {
                      backgroundColor:
                        paymentStatus === "pending" ? "#9ca3af" : "#059669",
                    },
                  ]}
                  onPress={handleUpiPayment}
                  disabled={paymentStatus === "pending"}
                >
                  <Text style={styles.payButtonText}>
                    {paymentStatus === "pending"
                      ? "Payment Pending..."
                      : `Pay ₹${getPaymentBreakdown().total.toFixed(2)}`}
                  </Text>
                </TouchableOpacity>

                {paymentStatus === "pending" && (
                  <TouchableOpacity
                    style={[
                      styles.actionButton,
                      { backgroundColor: "#059669", marginTop: 12 },
                    ]}
                    onPress={_handlePaymentApproval}
                  >
                    <Text style={styles.actionButtonText}>
                      Mark as Paid (Admin)
                    </Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.closeButton, { backgroundColor: "#6b7280" }]}
                  onPress={() => setShowPaymentModal(false)}
                >
                  <Text style={styles.closeButtonText}>Close</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Quick Payment Button */}
        {(commissionCycle && commissionCycle.currentCycleDue > 0) || 
         (subscriptionStatus && subscriptionStatus.subscription_status !== 'trial' && subscriptionStatus.shop_scale) ? (
          <TouchableOpacity
            style={[styles.quickPayButton, { backgroundColor: "#dc2626" }]}
            onPress={handleUpiPayment}
          >
            <Text style={styles.quickPayButtonText}>
              💰 Pay Now - ₹{getPaymentBreakdown().total.toFixed(2)}
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* Performance Insights */}
        <View style={styles.insightsSection}>
          <Text
            style={[
              styles.sectionTitle,
              { color: isDark ? zinc[100] : zinc[900] },
            ]}
          >
            Performance Insights
          </Text>
          <View style={styles.insightsGrid}>
            <View
              style={[
                styles.insightCard,
                { backgroundColor: isDark ? zinc[800] : "#fff" },
              ]}
            >
              <Text
                style={[
                  styles.insightTitle,
                  { color: isDark ? zinc[100] : zinc[900] },
                ]}
              >
                Daily Average
              </Text>
              <Text style={[styles.insightValue, { color: "#10b981" }]}>
                ₹
                {Math.round(
                  (businessMetrics?.totalSales || 0) / 30
                ).toLocaleString()}
              </Text>
              <Text
                style={[
                  styles.insightSubtitle,
                  { color: isDark ? zinc[400] : zinc[600] },
                ]}
              >
                Sales per day
              </Text>
            </View>

            <View
              style={[
                styles.insightCard,
                { backgroundColor: isDark ? zinc[800] : "#fff" },
              ]}
            >
              <Text
                style={[
                  styles.insightTitle,
                  { color: isDark ? zinc[100] : zinc[900] },
                ]}
              >
                Success Rate
              </Text>
              <Text style={[styles.insightValue, { color: "#3b82f6" }]}>
                {businessMetrics?.totalDelivered > 0
                  ? Math.round(
                      (businessMetrics.totalDelivered /
                        (businessMetrics.totalDelivered +
                          businessMetrics.totalPending +
                          (businessMetrics.totalCancelled || 0))) *
                        100
                    )
                  : 0}
                %
              </Text>
              <Text
                style={[
                  styles.insightSubtitle,
                  { color: isDark ? zinc[400] : zinc[600] },
                ]}
              >
                Order completion
              </Text>
            </View>

            <View
              style={[
                styles.insightCard,
                { backgroundColor: isDark ? zinc[800] : "#fff" },
              ]}
            >
              <Text
                style={[
                  styles.insightTitle,
                  { color: isDark ? zinc[100] : zinc[900] },
                ]}
              >
                Growth Trend
              </Text>
              <Text style={[styles.insightValue, { color: "#8b5cf6" }]}>
                +12%
              </Text>
              <Text
                style={[
                  styles.insightSubtitle,
                  { color: isDark ? zinc[400] : zinc[600] },
                ]}
              >
                vs last month
              </Text>
            </View>
          </View>
        </View>

        {/* Payment Structure */}
        <View style={styles.commissionSection}>
          <Text
            style={[
              styles.sectionTitle,
              { color: isDark ? zinc[100] : zinc[900] },
            ]}
          >
            Payment Structure
          </Text>
          <View
            style={[
              styles.commissionCard,
              { backgroundColor: isDark ? zinc[800] : "#fff" },
            ]}
          >
            {/* Transaction Fees */}
            <View style={styles.commissionHeader}>
              <Text
                style={[
                  styles.commissionHeaderTitle,
                  { color: isDark ? zinc[100] : zinc[900] },
                ]}
              >
                Transaction Fee Tiers
              </Text>
              <Text
                style={[
                  styles.commissionHeaderSubtitle,
                  { color: isDark ? zinc[400] : zinc[600] },
                ]}
              >
                Per-order transaction fees based on order value
              </Text>
            </View>

            <View style={styles.commissionTiers}>
              <View style={styles.commissionTier}>
                <View
                  style={[styles.tierIcon, { backgroundColor: "#10b98115" }]}
                >
                  <Text style={[styles.tierIconText, { color: "#10b981" }]}>
                    BASIC
                  </Text>
                </View>
                <View style={styles.tierContent}>
                  <Text
                    style={[
                      styles.tierTitle,
                      { color: isDark ? zinc[100] : zinc[900] },
                    ]}
                  >
                    Basic Tier
                  </Text>
                  <Text
                    style={[
                      styles.tierDescription,
                      { color: isDark ? zinc[400] : zinc[600] },
                    ]}
                  >
                    Orders up to ₹100 • Fee: ₹3 per order
                  </Text>
                </View>
              </View>

              <View style={styles.commissionTier}>
                <View
                  style={[styles.tierIcon, { backgroundColor: "#3b82f615" }]}
                >
                  <Text style={[styles.tierIconText, { color: "#3b82f6" }]}>
                    STD
                  </Text>
                </View>
                <View style={styles.tierContent}>
                  <Text
                    style={[
                      styles.tierTitle,
                      { color: isDark ? zinc[100] : zinc[900] },
                    ]}
                  >
                    Standard Tier
                  </Text>
                  <Text
                    style={[
                      styles.tierDescription,
                      { color: isDark ? zinc[400] : zinc[600] },
                    ]}
                  >
                    Orders ₹100-₹300 • Fee: ₹5 per order
                  </Text>
                </View>
              </View>

              <View style={styles.commissionTier}>
                <View
                  style={[styles.tierIcon, { backgroundColor: "#8b5cf615" }]}
                >
                  <Text style={[styles.tierIconText, { color: "#8b5cf6" }]}>
                    PRO
                  </Text>
                </View>
                <View style={styles.tierContent}>
                  <Text
                    style={[
                      styles.tierTitle,
                      { color: isDark ? zinc[100] : zinc[900] },
                    ]}
                  >
                    Premium Tier
                  </Text>
                  <Text
                    style={[
                      styles.tierDescription,
                      { color: isDark ? zinc[400] : zinc[600] },
                    ]}
                  >
                    Orders above ₹300 • Fee: ₹10 per order
                  </Text>
                </View>
              </View>
            </View>

            {/* Subscription Plans */}
            <View style={[styles.commissionHeader, { marginTop: 20, borderTopWidth: 1, borderTopColor: isDark ? zinc[700] : zinc[200], paddingTop: 20 }]}>
              <Text
                style={[
                  styles.commissionHeaderTitle,
                  { color: isDark ? zinc[100] : zinc[900] },
                ]}
              >
                Subscription Plans
              </Text>
              <Text
                style={[
                  styles.commissionHeaderSubtitle,
                  { color: isDark ? zinc[400] : zinc[600] },
                ]}
              >
                Monthly subscription fees by shop scale
              </Text>
            </View>

            <View style={styles.commissionTiers}>
              <View style={styles.commissionTier}>
                <View
                  style={[styles.tierIcon, { backgroundColor: "#f59e0b15" }]}
                >
                  <Text style={[styles.tierIconText, { color: "#f59e0b" }]}>
                    SMALL
                  </Text>
                </View>
                <View style={styles.tierContent}>
                  <Text
                    style={[
                      styles.tierTitle,
                      { color: isDark ? zinc[100] : zinc[900] },
                    ]}
                  >
                    Small Scale
                  </Text>
                  <Text
                    style={[
                      styles.tierDescription,
                      { color: isDark ? zinc[400] : zinc[600] },
                    ]}
                  >
                    Local neighborhood store • ₹299/month
                  </Text>
                </View>
              </View>

              <View style={styles.commissionTier}>
                <View
                  style={[styles.tierIcon, { backgroundColor: "#3b82f615" }]}
                >
                  <Text style={[styles.tierIconText, { color: "#3b82f6" }]}>
                    MED
                  </Text>
                </View>
                <View style={styles.tierContent}>
                  <Text
                    style={[
                      styles.tierTitle,
                      { color: isDark ? zinc[100] : zinc[900] },
                    ]}
                  >
                    Medium Scale
                  </Text>
                  <Text
                    style={[
                      styles.tierDescription,
                      { color: isDark ? zinc[400] : zinc[600] },
                    ]}
                  >
                    Growing business store • ₹599/month
                  </Text>
                </View>
              </View>

              <View style={styles.commissionTier}>
                <View
                  style={[styles.tierIcon, { backgroundColor: "#8b5cf615" }]}
                >
                  <Text style={[styles.tierIconText, { color: "#8b5cf6" }]}>
                    LARGE
                  </Text>
                </View>
                <View style={styles.tierContent}>
                  <Text
                    style={[
                      styles.tierTitle,
                      { color: isDark ? zinc[100] : zinc[900] },
                    ]}
                  >
                    Large Scale
                  </Text>
                  <Text
                    style={[
                      styles.tierDescription,
                      { color: isDark ? zinc[400] : zinc[600] },
                    ]}
                  >
                    Enterprise level store • ₹999/month
                  </Text>
                </View>
              </View>
            </View>

            <View
              style={[
                styles.commissionNote,
                { backgroundColor: isDark ? zinc[700] : zinc[50] },
              ]}
            >
              <Text
                style={[
                  styles.commissionNoteText,
                  { color: isDark ? zinc[300] : zinc[700] },
                ]}
              >
                NOTE: New shopkeepers get 90 days FREE trial. After trial, payments are processed every 15 days after admin approval. GST (18%) is applicable on all payments.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  // Professional Header Styles
  header: {
    marginBottom: 16,
    marginTop: 8,
  },
  headerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: "700",
    marginBottom: 5,
    letterSpacing: -0.5,
    textAlign: "center",
  },
  headerSubtitle: {
    fontSize: 14,
    fontWeight: "400",
    marginTop: 3,
    opacity: 0.8,
    textAlign: "center",
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#fff",
    marginRight: 6,
  },
  statusBadgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  // Section Styles
  sectionTitle: {
    textAlign: "center",
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 12,
    letterSpacing: -0.3,
  },
  metricsSection: {
    marginBottom: 8,
  },
  metricsTextContainer: {
    paddingHorizontal: 4,
    alignItems: "center",
  },
  metricText: {
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 6,
    lineHeight: 20,
    textAlign: "center",
  },
  topProductText: {
    fontSize: 13,
    fontWeight: "400",
    marginBottom: 4,
    marginLeft: 0,
    lineHeight: 18,
    textAlign: "center",
  },
  financialSection: {
    marginBottom: 8,
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    alignItems: "stretch",
    marginBottom: 8,
  },
  // Professional Card Styles
  card: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
    justifyContent: 'center',
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  cardIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  cardIcon: {
    fontSize: 20,
    fontWeight: "bold",
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    opacity: 0.8,
  },
  cardValue: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 4,
    letterSpacing: -0.5,
  },
  cardSubtitle: {
    fontSize: 12,
    fontWeight: "500",
    opacity: 0.7,
  },
  cardDark: {
    shadowOpacity: 0.2,
  },
  // Payment Section Styles
  paymentSection: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderLeftWidth: 4,
    borderLeftColor: "#6d19d3",
    justifyContent: 'center',
  },
  paymentHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  paymentTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  urgentBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  urgentBadgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  paymentAmount: {
    alignItems: "center",
    marginBottom: 20,
  },
  amountLabel: {
    fontSize: 14,
    marginBottom: 4,
  },
  amountValue: {
    fontSize: 32,
    fontWeight: "bold",
    marginBottom: 8,
  },
  amountBreakdown: {
    fontSize: 12,
    textAlign: "center",
  },
  paymentMethods: {
    marginTop: 16,
  },
  methodsTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 16,
    textAlign: "center",
  },
  upiSection: {
    alignItems: "center",
  },
  upiDetails: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    padding: 12,
    backgroundColor: "rgba(5, 150, 105, 0.1)",
    borderRadius: 8,
  },
  upiLabel: {
    fontSize: 14,
    fontWeight: "600",
    flex: 1,
  },
  copyButton: {
    backgroundColor: "#059669",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  copyButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
  },
  qrContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  qrCode: {
    width: 120,
    height: 120,
    marginBottom: 8,
  },
  qrInstructions: {
    fontSize: 12,
    textAlign: "center",
  },
  payButton: {
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  payButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  // Commission Info Styles
  commissionInfo: {
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
  },
  commissionTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
  },
  commissionRates: {
    marginBottom: 12,
  },
  commissionRate: {
    fontSize: 14,
    marginBottom: 4,
    lineHeight: 20,
  },
  // Payment Card Styles
  paymentCard: {
    borderLeftWidth: 4,
    borderLeftColor: "#dc2626",
  },
  paymentCardSubtitle: {
    fontSize: 11,
    marginTop: 4,
    fontWeight: "600",
  },
  // Payment Overview Styles
  paymentOverview: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderLeftWidth: 4,
    borderLeftColor: "#dc2626",
    justifyContent: 'center',
  },
  paymentOverviewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  paymentOverviewTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  viewPaymentButton: {
    backgroundColor: "#dc2626",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  viewPaymentButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
  },
  paymentStats: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  paymentStat: {
    flex: 1,
    alignItems: "center",
  },
  paymentStatLabel: {
    fontSize: 12,
    fontWeight: "500",
    marginBottom: 4,
    textAlign: "center",
  },
  paymentStatValue: {
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  quickPayButton: {
    marginHorizontal: 16,
    marginBottom: 16,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  quickPayButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  closeButton: {
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 8,
    alignItems: "center",
  },
  closeButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },
  // Financial Card Styles
  financialCard: {
    borderRadius: 16,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
    justifyContent: 'center',
  },
  // Subscription Status Styles
  subscriptionStatus: {
    marginBottom: 20,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    borderLeftWidth: 4,
    borderLeftColor: "#10b981",
  },
  subscriptionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  subscriptionTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  subscriptionBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  subscriptionBadgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  trialInfo: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 4,
  },
  scaleInfo: {
    fontSize: 14,
    fontWeight: "500",
  },
  // Payment Breakdown Styles
  paymentBreakdown: {
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.05)",
  },
  breakdownTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
    textAlign: "center",
  },
  orderSummary: {
    marginBottom: 16,
    padding: 12,
    borderRadius: 8,
    backgroundColor: "rgba(59, 130, 246, 0.1)",
  },
  summaryText: {
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 4,
  },
  feeBreakdown: {
    gap: 8,
  },
  feeItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
  },
  feeLabel: {
    fontSize: 14,
    fontWeight: "500",
    flex: 1,
  },
  feeValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  totalFeeItem: {
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.1)",
    paddingTop: 8,
    marginTop: 8,
  },
  totalFeeLabel: {
    fontSize: 16,
    fontWeight: "700",
  },
  totalFeeValue: {
    fontSize: 18,
    fontWeight: "700",
  },
  financialHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  financialIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: "rgba(16, 185, 129, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  financialIcon: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#10b981",
  },
  financialInfo: {
    flex: 1,
    alignItems: "center",
  },
  financialTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 4,
  },
  financialSubtitle: {
    fontSize: 14,
    fontWeight: "500",
    opacity: 0.7,
  },
  actionButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  actionButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },
  financialStats: {
    flexDirection: "row",
    alignItems: "center",
  },
  financialStat: {
    flex: 1,
    alignItems: "center",
  },
  financialStatDivider: {
    width: 1,
    height: 40,
    backgroundColor: "rgba(0,0,0,0.1)",
    marginHorizontal: 16,
  },
  financialStatLabel: {
    fontSize: 12,
    fontWeight: "500",
    marginBottom: 4,
    textAlign: "center",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  financialStatValue: {
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  statusContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
    marginLeft: 4,
  },

  // Insights Section Styles
  insightsSection: {
    marginBottom: 8,
  },
  insightsGrid: {
    flexDirection: "row",
    gap: 12,
  },
  insightCard: {
    flex: 1,
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    justifyContent: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
  },
  insightTitle: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
    textAlign: "center",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    opacity: 0.8,
  },
  insightValue: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 4,
    textAlign: "center",
  },
  insightSubtitle: {
    fontSize: 11,
    fontWeight: "500",
    textAlign: "center",
    opacity: 0.7,
  },
  // Commission Section Styles
  commissionSection: {
    marginBottom: 20,
  },
  commissionCard: {
    borderRadius: 16,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
    justifyContent: 'center',
  },
  commissionHeader: {
    marginBottom: 20,
  },
  commissionHeaderTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 4,
  },
  commissionHeaderSubtitle: {
    fontSize: 14,
    fontWeight: "500",
    opacity: 0.7,
  },
  commissionTiers: {
    marginBottom: 20,
  },
  commissionTier: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.05)",
    justifyContent: 'center',
  },
  tierIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  tierIconText: {
    fontSize: 8,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  tierContent: {
    flex: 1,
    alignItems: "center",
  },
  tierTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
    textAlign: "center",
    
  },
  tierDescription: {
    fontSize: 14,
    fontWeight: "500",
    opacity: 0.8,
    textAlign: "center",
  },
  commissionNote: {
    borderRadius: 12,
    padding: 16,
  },
  commissionNoteText: {
    fontSize: 14,
    fontWeight: "500",
    lineHeight: 20,
    textAlign: "center",
  },
});
