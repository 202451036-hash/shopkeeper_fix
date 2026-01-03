import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { router } from "expo-router";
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
import logger from "../../utils/logger";
import shopkeeperApi from "../../services/api";
import { TextInput } from "react-native";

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


  const [transactionId, setTransactionId] = useState("");
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);

  // Shop scale state
  const [shopScale, setShopScale] = useState(null);

  // Shopkeeper profile state
  const [shopkeeperProfile, setShopkeeperProfile] = useState(null);

  // Subscription state
  const [subscription, setSubscription] = useState(null);

  // Shop online/offline status
  const [isShopOnline, setIsShopOnline] = useState(true);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  // Payment info from backend (UPI ID and QR code)
  const [paymentInfo, setPaymentInfo] = useState({
    upi_id: "",
    qr_code: null,
    bank_account: "",
    bank_name: "",
    ifsc_code: "",
    account_holder: "NexKirana Admin",
  });

  // Expandable card states
  const [expandedCard, setExpandedCard] = useState(null);

  // Calculate payment due per order (shopkeeper pays to admin)
  const calculateOrderPayment = (orderAmount) => {
    if (orderAmount <= 100) return 3;
    if (orderAmount <= 300) return 5;
    return 10;
  };

  // Get scale-based pricing
  // const getScalePricing = (scale) => {
  //   const pricing = {
  //     small: 299,
  //     medium: 599,
  //     large: 999
  //   };
  //   return pricing[scale] || 299;
  // };

  // Fetch business metrics with proper HTTP-only requests
  const fetchBusinessMetrics = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync("shopkeeperToken");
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

                  // Separate orders by status (support both Delivered and Completed)
                  const deliveredOrders = orders.filter(
                    (o) => o.status === "Delivered" || o.status === "Completed"
                  );
                  const pendingOrders = orders.filter(
                    (o) => o.status === "Pending"
                  );
                  const cancelledOrders = orders.filter(
                    (o) => o.status === "Cancelled"
                  );

                  // ⚠️ IMPORTANT: Calculate total sales ONLY from delivered/completed orders
                  // EXCLUDING pending orders (not yet completed) and cancelled orders
                  // This ensures accurate revenue reporting and invoice generation
                  const totalSales = deliveredOrders.reduce(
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
              } catch (_parseError) {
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

        xhr.open("GET", `${BACKEND_URL}/api/shopkeeper/orders`, true);
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.send();
      });
    } catch (_err) {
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

  // Fetch shop scale
  const fetchShopScale = useCallback(async () => {
    try {
      const storedScale = await AsyncStorage.getItem("shopScale");
      if (storedScale) {
        setShopScale(storedScale);
      }
    } catch (err) {
      logger.error("Error fetching shop scale:", err);
    }
  }, []);

  // Fetch shopkeeper profile
  const fetchShopkeeperProfile = useCallback(async () => {
    try {
      const shopkeeperId = await AsyncStorage.getItem("userId");
      if (!shopkeeperId) {
        logger.error("No shopkeeper ID found");
        return;
      }
      const response = await shopkeeperApi.getProfile(shopkeeperId);
      if (response.success && response.user) {
        setShopkeeperProfile(response.user);
      }
    } catch (err) {
      logger.error("Error fetching shopkeeper profile:", err);
    }
  }, []);

  // Fetch shop online/offline status
  const fetchShopStatus = useCallback(async () => {
    try {
      const response = await shopkeeperApi.getShopStatus();
      if (response.success) {
        setIsShopOnline(response.is_online);
      }
    } catch (err) {
      logger.error("Error fetching shop status:", err);
      // Default to online if fetch fails
      setIsShopOnline(true);
    }
  }, []);

  // Toggle shop online/offline status
  const toggleShopStatus = useCallback(async () => {
    try {
      setIsTogglingStatus(true);
      const newStatus = !isShopOnline;
      const response = await shopkeeperApi.updateShopStatus(newStatus);
      if (response.success) {
        setIsShopOnline(response.is_online);
        Alert.alert(
          newStatus ? "Shop Online" : "Shop Offline",
          response.message
        );
      }
    } catch (err) {
      logger.error("Error toggling shop status:", err);
      Alert.alert("Error", "Failed to update shop status. Please try again.");
    } finally {
      setIsTogglingStatus(false);
    }
  }, [isShopOnline]);

  // Fetch subscription status
  const fetchSubscription = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync("shopkeeperToken");
      if (!token || !BACKEND_URL) return;

      const response = await fetch(`${BACKEND_URL}/api/shopkeeper/subscription`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();
      if (data.success && data.subscription) {
        setSubscription(data.subscription);
      }
    } catch (err) {
      logger.error("Error fetching subscription:", err);
    }
  }, []);

  // Fetch payment info (UPI ID and QR code) from backend
  const fetchPaymentInfo = useCallback(async () => {
    try {
      const response = await shopkeeperApi.getPaymentInfo();
      if (response.success && response.data) {
        setPaymentInfo({
          upi_id: response.data.upi_id || "",
          qr_code: response.data.qr_code || null,
          bank_account: response.data.bank_account || "",
          ifsc_code: response.data.ifsc_code || "",
          account_holder: response.data.account_holder || "NexKirana Admin",
        });
      }
    } catch (err) {
      logger.error("Error fetching payment info:", err);
      // Keep default values on error
    }
  }, []);

  // Fetch payment cycle with proper HTTP-only requests
  const fetchCommissionCycle = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync("shopkeeperToken");
      if (!token || !BACKEND_URL) {
        setCommissionCycle({
          currentCycleDue: 0,
          currentCycleOrders: 0,
          cycleStartDate: new Date(),
          cycleEndDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
          paymentStatus: "paid",
          isTrialPeriod: false,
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
            isTrialPeriod: false,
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
                  // ⚠️ IMPORTANT: Only count Delivered/Completed orders for commission
                  // EXCLUDING Pending (not yet completed) and Cancelled orders
                  const cycleOrders = data.orders.filter(
                    (o) => o.status === "Delivered" || o.status === "Completed"
                  );

                  // Check if shopkeeper is in trial period (from subscription state)
                  // If in trial, fees are ZERO
                  const isInTrial = subscription?.status === 'trial';

                  // Calculate payment for current cycle with tier breakdown
                  let basicTierOrders = 0;
                  let standardTierOrders = 0;
                  let premiumTierOrders = 0;

                  const paymentDue = isInTrial ? 0 : cycleOrders.reduce((sum, order) => {
                    const orderAmount = Number(order.total_amount) || 0;
                    const fee = calculateOrderPayment(orderAmount);
                    
                    // Count orders by tier
                    if (orderAmount <= 100) {
                      basicTierOrders++;
                    } else if (orderAmount <= 300) {
                      standardTierOrders++;
                    } else {
                      premiumTierOrders++;
                    }
                    
                    return sum + fee;
                  }, 0);

                  // Still count tiers even during trial (for display purposes)
                  if (isInTrial) {
                    cycleOrders.forEach((order) => {
                      const orderAmount = Number(order.total_amount) || 0;
                      if (orderAmount <= 100) {
                        basicTierOrders++;
                      } else if (orderAmount <= 300) {
                        standardTierOrders++;
                      } else {
                        premiumTierOrders++;
                      }
                    });
                  }

                  setCommissionCycle({
                    currentCycleDue: paymentDue,
                    currentCycleOrders: cycleOrders.length,
                    basicTierOrders,
                    standardTierOrders,
                    premiumTierOrders,
                    cycleStartDate: new Date(cycleStartDate),
                    cycleEndDate: new Date(
                      Date.now() + 5 * 24 * 60 * 60 * 1000
                    ),
                    paymentStatus: paymentDue > 0 ? "due" : "paid",
                    isTrialPeriod: isInTrial,
                  });
                  resolve();
                  return;
                }
              } catch (_parseError) {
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

        xhr.open("GET", `${BACKEND_URL}/api/shopkeeper/orders`, true);
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.send();
      });
    } catch (_err) {
      setCommissionCycle({
        currentCycleDue: 0,
        currentCycleOrders: 0,
        cycleStartDate: new Date(),
        cycleEndDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
        paymentStatus: "paid",
        isTrialPeriod: false,
      });
    }
  }, [subscription]);

  // Combined fetch function with proper backend connectivity
  const fetchAllData = useCallback(async () => {
    try {
      setLoading(true);
      const token = await SecureStore.getItemAsync("shopkeeperToken");

      if (!token) {
        setError("You are not logged in. Please sign in again.");
        setLoading(false);
        return;
      }

      // First fetch subscription to know trial status
      await fetchSubscription();
      
      // Then fetch other data (commission calculation depends on subscription status)
      await Promise.all([
        fetchBusinessMetrics(), 
        fetchCommissionCycle(), 
        fetchShopScale(), 
        fetchPaymentInfo(), 
        fetchShopkeeperProfile(),
        fetchShopStatus()
      ]);

      setError(null);
    } catch (_err) {
      setError("Failed to load dashboard data. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchBusinessMetrics, fetchCommissionCycle, fetchShopScale, fetchPaymentInfo, fetchShopStatus, fetchSubscription]);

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

  // Calculate total due payment amount (transaction fees only)
  // const calculateDuePayment = () => {
  //   if (!commissionCycle) return 0;
  //   
  //   // Only transaction fees, no subscription fees
  //   const transactionFees = commissionCycle.currentCycleDue || 0;
  //   const gst = transactionFees * 0.18; // 18% GST
  //   return transactionFees + gst; // Total amount due
  // };

  // Get detailed payment breakdown with tier information
  const getPaymentBreakdown = () => {
    if (!commissionCycle) return { transactionFees: 0, gst: 0, total: 0, tiers: [] };

    const transactionFees = commissionCycle.currentCycleDue || 0;
    const gst = transactionFees * 0.18;
    const total = transactionFees + gst;

    // Calculate tier breakdown from orders
    const tiers = commissionCycle.tierBreakdown || [];

    return { transactionFees, gst, total, tiers };
  };

  // Generate incremental invoice number
  const generateInvoiceNumber = () => {
    const baseNumber = 11145;
    const date = new Date();
    const yearMonth = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}`;
    const dayIncrement = date.getDate();
    const invoiceNum = baseNumber + dayIncrement;
    return `NK-${yearMonth}-${invoiceNum}`;
  };

  // Generate detailed HTML invoice for printing
  const generateInvoiceHTML = () => {
    const breakdown = getPaymentBreakdown();
    const invoiceNumber = generateInvoiceNumber();
    const invoiceDate = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    
    // Calculate tier breakdown from delivered orders
    const basicTierOrders = commissionCycle?.basicTierOrders || 0;
    const standardTierOrders = commissionCycle?.standardTierOrders || 0;
    const premiumTierOrders = commissionCycle?.premiumTierOrders || 0;
    
    const basicTierFees = basicTierOrders * 3;
    const standardTierFees = standardTierOrders * 5;
    const premiumTierFees = premiumTierOrders * 10;

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Invoice ${invoiceNumber}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Helvetica', 'Arial', sans-serif; padding: 40px; color: #333; }
          .invoice-container { max-width: 800px; margin: 0 auto; border: 2px solid #10b981; padding: 30px; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 30px; border-bottom: 3px solid #10b981; padding-bottom: 20px; }
          .logo { font-size: 32px; font-weight: bold; color: #10b981; }
          .logo-sub { font-size: 12px; color: #666; margin-top: 5px; }
          .invoice-title { font-size: 28px; font-weight: bold; color: #333; letter-spacing: 2px; }
          .invoice-meta { text-align: right; margin-top: 10px; }
          .invoice-meta div { margin: 5px 0; font-size: 13px; color: #666; }
          .section { margin: 25px 0; }
          .section-title { font-size: 11px; font-weight: bold; color: #666; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px; }
          .bill-to { font-size: 16px; font-weight: bold; color: #333; margin-bottom: 3px; }
          .bill-shop { font-size: 14px; font-weight: 600; color: #555; margin-bottom: 3px; }
          .bill-details { font-size: 12px; color: #666; }
          table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          thead { background: #f3f4f6; }
          th { padding: 12px; text-align: left; font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid #10b981; }
          td { padding: 12px; font-size: 13px; border-bottom: 1px solid #e5e7eb; }
          .text-right { text-align: right; }
          .text-center { text-align: center; }
          .tier-section { background: #f9fafb; padding: 15px; margin: 10px 0; border-left: 4px solid #10b981; }
          .tier-title { font-weight: bold; font-size: 14px; margin-bottom: 8px; color: #333; }
          .tier-basic { border-left-color: #10b981; }
          .tier-standard { border-left-color: #3b82f6; }
          .tier-premium { border-left-color: #8b5cf6; }
          .subtotal-row { font-weight: 600; background: #f9fafb; }
          .total-row { font-weight: bold; font-size: 16px; background: #10b98110; border-top: 2px solid #10b981; }
          .total-amount { color: #dc2626; font-size: 20px; font-weight: 900; }
          .footer { margin-top: 40px; padding-top: 20px; border-top: 2px solid #e5e7eb; }
          .footer-note { font-size: 11px; color: #666; margin: 5px 0; font-style: italic; }
          .payment-terms { background: #fef3c7; padding: 15px; margin-top: 20px; border-left: 4px solid #f59e0b; }
          .payment-terms-title { font-weight: bold; font-size: 13px; margin-bottom: 8px; color: #92400e; }
          .payment-terms-text { font-size: 12px; color: #78350f; }
          .summary-box { background: #eff6ff; padding: 15px; margin: 20px 0; border-radius: 8px; }
          .summary-item { display: flex; justify-content: space-between; margin: 8px 0; font-size: 13px; }
          .summary-label { color: #1e40af; font-weight: 600; }
          .summary-value { color: #1e3a8a; font-weight: bold; }
          @media print {
            body { padding: 20px; }
            .invoice-container { border: none; }
          }
        </style>
      </head>
      <body>
        <div class="invoice-container">
          <!-- Header -->
          <div class="header">
            <div>
              <div class="logo">NexKirana</div>
              <div class="logo-sub">Business Services Platform</div>
            </div>
            <div>
              <div class="invoice-title">PAYMENT INVOICE</div>
              <div class="invoice-meta">
                <div><strong>Invoice #:</strong> ${invoiceNumber}</div>
                <div><strong>Date:</strong> ${invoiceDate}</div>
                <div><strong>Status:</strong> <span style="color: #dc2626; font-weight: bold;">DUE</span></div>
              </div>
            </div>
          </div>

          <!-- Bill To Section -->
          <div class="section">
            <div class="section-title">BILL TO:</div>
            <div class="bill-to">${shopkeeperProfile?.name || 'Shopkeeper Account'}</div>
            ${shopkeeperProfile?.shop_name ? `<div class="bill-shop">${shopkeeperProfile.shop_name}</div>` : ''}
            <div class="bill-details">
              Billing Period: ${commissionCycle?.cycleStartDate ? new Date(commissionCycle.cycleStartDate).toLocaleDateString('en-IN') : 'N/A'} - ${commissionCycle?.cycleEndDate ? new Date(commissionCycle.cycleEndDate).toLocaleDateString('en-IN') : 'N/A'}
            </div>
            ${shopkeeperProfile?.phone ? `<div class="bill-details">Phone: ${shopkeeperProfile.phone}</div>` : ''}
          </div>

          <!-- Business Summary -->
          <div class="summary-box">
            <div class="summary-item">
              <span class="summary-label">Total Orders Completed:</span>
              <span class="summary-value">${commissionCycle?.currentCycleOrders || 0} orders</span>
            </div>
            <div class="summary-item">
              <span class="summary-label">Total Order Value:</span>
              <span class="summary-value">₹${(businessMetrics?.totalSales || 0).toLocaleString()}</span>
            </div>
            <div class="summary-item">
              <span class="summary-label">Products Sold:</span>
              <span class="summary-value">${businessMetrics?.topSellingProducts?.length || 0} unique items</span>
            </div>
          </div>

          <!-- Transaction Fee Breakdown by Tier -->
          <div class="section">
            <div class="section-title">TRANSACTION FEE BREAKDOWN BY TIER:</div>
            
            <div class="tier-section tier-basic">
              <div class="tier-title">BASIC TIER (Orders up to ₹100)</div>
              <table>
                <thead>
                  <tr>
                    <th>Description</th>
                    <th class="text-center">Orders</th>
                    <th class="text-right">Rate</th>
                    <th class="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Transaction Processing Fee</td>
                    <td class="text-center">${basicTierOrders}</td>
                    <td class="text-right">₹3 per order</td>
                    <td class="text-right">₹${basicTierFees.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="tier-section tier-standard">
              <div class="tier-title">STANDARD TIER (Orders ₹100-₹300)</div>
              <table>
                <thead>
                  <tr>
                    <th>Description</th>
                    <th class="text-center">Orders</th>
                    <th class="text-right">Rate</th>
                    <th class="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Transaction Processing Fee</td>
                    <td class="text-center">${standardTierOrders}</td>
                    <td class="text-right">₹5 per order</td>
                    <td class="text-right">₹${standardTierFees.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="tier-section tier-premium">
              <div class="tier-title">PREMIUM TIER (Orders above ₹300)</div>
              <table>
                <thead>
                  <tr>
                    <th>Description</th>
                    <th class="text-center">Orders</th>
                    <th class="text-right">Rate</th>
                    <th class="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Transaction Processing Fee</td>
                    <td class="text-center">${premiumTierOrders}</td>
                    <td class="text-right">₹10 per order</td>
                    <td class="text-right">₹${premiumTierFees.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Total Summary Table -->
          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th class="text-center">Quantity</th>
                <th class="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr class="subtotal-row">
                <td><strong>Subtotal (Transaction Fees)</strong></td>
                <td class="text-center">${commissionCycle?.currentCycleOrders || 0} orders</td>
                <td class="text-right"><strong>₹${breakdown.transactionFees.toFixed(2)}</strong></td>
              </tr>
              <tr>
                <td>GST @ 18%</td>
                <td class="text-center">-</td>
                <td class="text-right">₹${breakdown.gst.toFixed(2)}</td>
              </tr>
              <tr class="total-row">
                <td colspan="2"><strong>TOTAL AMOUNT DUE</strong></td>
                <td class="text-right total-amount"><strong>₹${breakdown.total.toFixed(2)}</strong></td>
              </tr>
            </tbody>
          </table>

          <!-- Payment Terms -->
          <div class="payment-terms">
            <div class="payment-terms-title">PAYMENT TERMS & CONDITIONS</div>
            <div class="payment-terms-text">
              • Payment is due within 5 days from the invoice date<br>
              • Late payments may result in service suspension<br>
              • All payments are subject to admin approval<br>
              • GST (18%) is applicable on all transaction fees as per government regulations
            </div>
          </div>

          <!-- Footer -->
          <div class="footer">
            <div class="footer-note">This is a computer-generated invoice and does not require a physical signature.</div>
            <div class="footer-note">For any queries, please contact NexKirana Support.</div>
            <div class="footer-note" style="margin-top: 15px; text-align: center; font-weight: bold; color: #10b981;">
              Thank you for your business!
            </div>
          </div>
        </div>
      </body>
      </html>
    `;
  };

  // Print invoice
  const handlePrintInvoice = async () => {
    try {
      // Refresh data before printing to ensure accuracy
      await fetchCommissionCycle();
      await fetchBusinessMetrics();
      
      const html = generateInvoiceHTML();
      await Print.printAsync({ html });
    } catch (error) {
      logger.error("Error printing invoice:", error);
      Alert.alert("Error", "Failed to print invoice. Please try again.");
    }
  };

  // Share invoice as PDF
  const handleShareInvoice = async () => {
    try {
      // Refresh data before generating PDF to ensure accuracy
      await fetchCommissionCycle();
      await fetchBusinessMetrics();
      
      const html = generateInvoiceHTML();
      const { uri } = await Print.printToFileAsync({ html });
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Share Invoice',
          UTI: 'com.adobe.pdf'
        });
      } else {
        Alert.alert("Success", "Invoice saved successfully!");
      }
    } catch (error) {
      logger.error("Error sharing invoice:", error);
      Alert.alert("Error", "Failed to generate PDF. Please try again.");
    }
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
    } catch (_error) {
      // Payment approval error
    }
  };

  // Copy text to clipboard
  const copyToClipboard = async (text, label) => {
    try {
      await Clipboard.setStringAsync(text);
      Alert.alert("Copied!", `${label} copied to clipboard`);
    } catch (_error) {
      Alert.alert("Error", "Failed to copy to clipboard");
    }
  };

  // Handle Payment Submission to Backend
  const handleSubmitPayment = async () => {
    if (!transactionId.trim()) {
      Alert.alert("Error", "Please enter the Transaction ID / Reference Number");
      return;
    }

    const amount = getPaymentBreakdown().total;
    
    if (!amount || amount <= 0) {
      Alert.alert("Error", "No payment amount due. Cannot submit payment.");
      return;
    }

    try {
      setIsSubmittingPayment(true);

      // Call backend API
      await shopkeeperApi.submitPaymentRequest(amount, "UPI", transactionId.trim());

      setPaymentStatus("pending");
      setTransactionId(""); // Clear input

      Alert.alert(
        "Payment Submitted!",
        "Your payment has been submitted for admin approval. Thank you!",
        [{ text: "OK" }]
      );

    } catch (err) {
      console.error("Payment submission error:", err);
      Alert.alert("Error", err.message || "Failed to submit payment. Please try again.");
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  // Handle UPI payment flow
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
        // After opening UPI app, prompt user to confirm and enter transaction ID
        setPaymentStatus("input_required");
      })
      .catch(() => {
        Alert.alert(
          "UPI App Not Found",
          "Please install a UPI app to make payments. You can also pay manually and enter the Transaction ID.",
          [
            { text: "OK", onPress: () => setPaymentStatus("input_required") }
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
                  { color: isDark ? zinc[400] : zinc[500], textAlign: 'center' },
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

        {/* Shop Online/Offline Toggle */}
        <TouchableOpacity
          style={[
            styles.shopStatusToggle,
            {
              backgroundColor: isShopOnline 
                ? (isDark ? '#064e3b' : '#d1fae5') 
                : (isDark ? '#7f1d1d' : '#fee2e2'),
              borderColor: isShopOnline 
                ? (isDark ? '#10b981' : '#10b981') 
                : (isDark ? '#ef4444' : '#ef4444'),
            }
          ]}
          onPress={toggleShopStatus}
          disabled={isTogglingStatus}
          activeOpacity={0.7}
        >
          <View style={styles.shopStatusContent}>
            <View style={[
              styles.shopStatusIndicator,
              { backgroundColor: isShopOnline ? '#10b981' : '#ef4444' }
            ]} />
            <Text style={[
              styles.shopStatusText,
              { color: isShopOnline 
                ? (isDark ? '#6ee7b7' : '#065f46') 
                : (isDark ? '#fca5a5' : '#991b1b') 
              }
            ]}>
              {isTogglingStatus 
                ? 'Updating...' 
                : isShopOnline 
                  ? 'Shop is Online - Visible to customers' 
                  : 'Shop is Offline - Hidden from customers'}
            </Text>
          </View>
          <Text style={[
            styles.shopStatusAction,
            { color: isDark ? zinc[400] : zinc[500] }
          ]}>
            Tap to {isShopOnline ? 'go offline' : 'go online'}
          </Text>
        </TouchableOpacity>

        {/* Subscription Status Banner */}
        {subscription && (
          <View style={[
            styles.subscriptionBanner,
            { 
              backgroundColor: subscription.status === 'trial' 
                ? '#eff6ff' 
                : subscription.status === 'overdue' 
                ? '#fef3c7' 
                : '#f0fdf4',
              borderLeftColor: subscription.status === 'trial'
                ? '#3b82f6'
                : subscription.status === 'overdue'
                ? '#f59e0b'
                : '#10b981'
            }
          ]}>
            <View style={styles.subscriptionContent}>
              <Text style={[
                styles.subscriptionTitle,
                { 
                  color: subscription.status === 'trial'
                    ? '#1e40af'
                    : subscription.status === 'overdue'
                    ? '#92400e'
                    : '#065f46'
                }
              ]}>
                {subscription.status === 'trial' && `Trial Period: ${subscription.trialDaysRemaining} days remaining`}
                {subscription.status === 'active' && 'Subscription Active'}
                {subscription.status === 'overdue' && `Payment Overdue: ${subscription.graceDaysRemaining} grace days left`}
              </Text>
              <Text style={[
                styles.subscriptionMessage,
                { 
                  color: subscription.status === 'trial'
                    ? '#1e3a8a'
                    : subscription.status === 'overdue'
                    ? '#78350f'
                    : '#064e3b'
                }
              ]}>
                {subscription.message}
              </Text>
            </View>
          </View>
        )}

        {/* Key Metrics Section - Card Based */}
        <View style={styles.metricsSection}>
          <View style={styles.metricsGrid}>
            {/* Total Sales Card */}
            <TouchableOpacity
              style={[
                styles.metricCard,
                {
                  backgroundColor: isDark ? zinc[800] : "#fff",
                  borderColor: isDark ? zinc[700] : zinc[200],
                  minHeight: expandedCard === "sales" ? 180 : 130,
                },
              ]}
              onPress={() => setExpandedCard(expandedCard === "sales" ? null : "sales")}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.metricValue,
                  { color: isDark ? zinc[100] : zinc[900] },
                ]}
              >
                ₹{businessMetrics ? (businessMetrics.totalSales || 0).toLocaleString() : "0"}
              </Text>
              <Text
                style={[
                  styles.metricLabel,
                  { color: isDark ? zinc[400] : zinc[600] },
                ]}
              >
                TOTAL SALES
              </Text>
              {expandedCard === "sales" && (
                <View style={[styles.expandedSection, { borderTopColor: isDark ? zinc[700] : zinc[200] }]}>
                  <View style={styles.expandedRow}>
                    <Text style={[styles.expandedLabel, { color: isDark ? zinc[400] : zinc[600] }]}>Delivered</Text>
                    <Text style={[styles.expandedValue, { color: isDark ? zinc[100] : zinc[900] }]}>{businessMetrics?.totalDelivered || 0}</Text>
                  </View>
                  <View style={styles.expandedRow}>
                    <Text style={[styles.expandedLabel, { color: isDark ? zinc[400] : zinc[600] }]}>Pending</Text>
                    <Text style={[styles.expandedValue, { color: isDark ? zinc[100] : zinc[900] }]}>{businessMetrics?.totalPending || 0}</Text>
                  </View>
                </View>
              )}
              <View style={styles.cardFooter}>
                <Text style={{ color: isDark ? zinc[400] : zinc[600], fontSize: 14 }}>
                  {expandedCard === "sales" ? "▼" : "▲"}
                </Text>
              </View>
            </TouchableOpacity>

            {/* Orders Delivered Card */}
            <TouchableOpacity
              style={[
                styles.metricCard,
                {
                  backgroundColor: isDark ? zinc[800] : "#fff",
                  borderColor: isDark ? zinc[700] : zinc[200],
                  minHeight: expandedCard === "delivered" ? 180 : 130,
                },
              ]}
              onPress={() => setExpandedCard(expandedCard === "delivered" ? null : "delivered")}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.metricValue,
                  { color: isDark ? zinc[100] : zinc[900] },
                ]}
              >
                {businessMetrics ? (businessMetrics.totalDelivered || 0) : 0}
              </Text>
              <Text
                style={[
                  styles.metricLabel,
                  { color: isDark ? zinc[400] : zinc[600] },
                ]}
              >
                ORDERS DELIVERED
              </Text>
              {expandedCard === "delivered" && (
                <View style={[styles.expandedSection, { borderTopColor: isDark ? zinc[700] : zinc[200] }]}>
                  <View style={styles.expandedRow}>
                    <Text style={[styles.expandedLabel, { color: isDark ? zinc[400] : zinc[600] }]}>Total Sales</Text>
                    <Text style={[styles.expandedValue, { color: isDark ? zinc[100] : zinc[900] }]}>₹{businessMetrics?.totalSales || 0}</Text>
                  </View>
                  <View style={styles.expandedRow}>
                    <Text style={[styles.expandedLabel, { color: isDark ? zinc[400] : zinc[600] }]}>Cancelled</Text>
                    <Text style={[styles.expandedValue, { color: isDark ? zinc[100] : zinc[900] }]}>{businessMetrics?.totalCancelled || 0}</Text>
                  </View>
                </View>
              )}
              <View style={styles.cardFooter}>
                <Text style={{ color: isDark ? zinc[400] : zinc[600], fontSize: 14 }}>
                  {expandedCard === "delivered" ? "▼" : "▲"}
                </Text>
              </View>
            </TouchableOpacity>

            {/* Top Selling Product Card */}
            <TouchableOpacity
              style={[
                styles.metricCard,
                {
                  backgroundColor: isDark ? zinc[800] : "#fff",
                  borderColor: isDark ? zinc[700] : zinc[200],
                  minHeight: expandedCard === "product" ? 200 : 130,
                },
              ]}
              onPress={() => setExpandedCard(expandedCard === "product" ? null : "product")}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.metricLabel,
                  { color: isDark ? zinc[400] : zinc[600] },
                ]}
              >
                TOP SELLING
              </Text>
              <Text
                style={[
                  styles.metricText,
                  { color: isDark ? zinc[100] : zinc[900], marginTop: 6 },
                ]}
                numberOfLines={2}
              >
                {businessMetrics?.topSellingProducts?.length > 0
                  ? businessMetrics.topSellingProducts[0].name
                  : "No products"}
              </Text>
              <Text
                style={[
                  styles.metricValue,
                  { color: isDark ? zinc[100] : zinc[900], marginTop: 4 },
                ]}
              >
                {businessMetrics?.topSellingProducts?.length > 0
                  ? businessMetrics.topSellingProducts[0].sold
                  : 0}
              </Text>
              <Text
                style={[
                  styles.topProductText,
                  { color: isDark ? zinc[500] : zinc[500], marginTop: 2 },
                ]}
              >
                units sold
              </Text>
              {expandedCard === "product" && businessMetrics?.topSellingProducts?.length > 1 && (
                <View style={[styles.expandedSection, { borderTopColor: isDark ? zinc[700] : zinc[200] }]}>
                  <View style={styles.expandedRow}>
                    <Text style={[styles.expandedLabel, { color: isDark ? zinc[400] : zinc[600] }]}>
                      2nd Top
                    </Text>
                    <Text style={[styles.expandedValue, { color: isDark ? zinc[100] : zinc[900] }]} numberOfLines={1}>
                      {businessMetrics.topSellingProducts[1].name}
                    </Text>
                  </View>
                  <View style={styles.expandedRow}>
                    <Text style={[styles.expandedLabel, { color: isDark ? zinc[400] : zinc[600] }]}>
                      Units
                    </Text>
                    <Text style={[styles.expandedValue, { color: isDark ? zinc[100] : zinc[900] }]}>
                      {businessMetrics.topSellingProducts[1].sold}
                    </Text>
                  </View>
                </View>
              )}
              <View style={styles.cardFooter}>
                <Text style={{ color: isDark ? zinc[400] : zinc[600], fontSize: 14 }}>
                  {expandedCard === "product" ? "▼" : "▲"}
                </Text>
              </View>
            </TouchableOpacity>

            {/* Cancelled Orders Card */}
            <TouchableOpacity
              style={[
                styles.metricCard,
                {
                  backgroundColor: isDark ? zinc[800] : "#fff",
                  borderColor: isDark ? zinc[700] : zinc[200],
                  minHeight: expandedCard === "cancelled" ? 200 : 130,
                },
              ]}
              onPress={() => setExpandedCard(expandedCard === "cancelled" ? null : "cancelled")}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.metricValue,
                  { color: isDark ? zinc[100] : zinc[900] },
                ]}
              >
                {businessMetrics ? (businessMetrics.totalCancelled || 0) : 0}
              </Text>
              <Text
                style={[
                  styles.metricLabel,
                  { color: isDark ? zinc[400] : zinc[600] },
                ]}
              >
                CANCELLED ORDERS
              </Text>
              {expandedCard === "cancelled" && (
                <View style={[styles.expandedSection, { borderTopColor: isDark ? zinc[700] : zinc[200] }]}>
                  <View style={styles.expandedRow}>
                    <Text style={[styles.expandedLabel, { color: isDark ? zinc[400] : zinc[600] }]}>Success Rate</Text>
                    <Text style={[styles.expandedValue, { color: isDark ? zinc[100] : zinc[900] }]}>
                      {businessMetrics?.totalDelivered > 0
                        ? Math.round(
                          (businessMetrics.totalDelivered /
                            (businessMetrics.totalDelivered +
                              businessMetrics.totalPending +
                              (businessMetrics.totalCancelled || 0))) *
                          100
                        )
                        : 0}%
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.viewAllButton, { backgroundColor: isDark ? zinc[700] : zinc[200], marginTop: 8 }]}
                    onPress={() => router.push("/(tabs)/orders?status=Cancelled")}
                  >
                    <Text style={[styles.viewAllText, { color: isDark ? zinc[100] : zinc[900] }]}>View Cancelled</Text>
                  </TouchableOpacity>
                </View>
              )}
              <View style={styles.cardFooter}>
                <Text style={{ color: isDark ? zinc[400] : zinc[600], fontSize: 14 }}>
                  {expandedCard === "cancelled" ? "▼" : "▲"}
                </Text>
              </View>
            </TouchableOpacity>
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

          {/* Trial Period Banner */}
          {commissionCycle?.isTrialPeriod && (
            <View style={[
              styles.trialBanner,
              { backgroundColor: isDark ? '#1e3a5f' : '#dbeafe', borderColor: isDark ? '#3b82f6' : '#3b82f6' }
            ]}>
              <Text style={[styles.trialBannerTitle, { color: isDark ? '#93c5fd' : '#1e40af' }]}>
                🎉 Trial Period Active
              </Text>
              <Text style={[styles.trialBannerText, { color: isDark ? '#bfdbfe' : '#1e3a8a' }]}>
                No transaction fees during your 90-day trial period. Enjoy free usage!
              </Text>
              {subscription?.days_remaining && (
                <Text style={[styles.trialBannerDays, { color: isDark ? '#60a5fa' : '#2563eb' }]}>
                  {subscription.days_remaining} days remaining
                </Text>
              )}
            </View>
          )}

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
                  {commissionCycle?.isTrialPeriod 
                    ? "Trial period - No fees required" 
                    : "Track and manage your transaction fees"}
                </Text>
                {shopScale && (
                  <Text
                    style={[
                      styles.scaleInfo,
                      { color: isDark ? zinc[300] : zinc[700] },
                    ]}
                  >
                    Shop Scale: {shopScale.toUpperCase()}
                  </Text>
                )}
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
                onPress={async () => {
                  // Refresh data before showing payment modal
                  await fetchCommissionCycle();
                  await fetchBusinessMetrics();
                  setShowPaymentModal(true);
                }}
              >
                <Text style={styles.actionButtonText}>
                  {getPaymentBreakdown().total > 0 ? "Pay Now" : "View"}
                </Text>
              </TouchableOpacity>
            </View>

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
                  GST (18%)
                </Text>
                <Text style={[styles.financialStatValue, { color: "#f59e0b" }]}>
                  ₹{getPaymentBreakdown().gst.toFixed(2)}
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

            {/* Professional Invoice Section */}
            <View style={[styles.invoiceSection, { backgroundColor: isDark ? zinc[700] : '#fff', borderWidth: 1, borderColor: isDark ? zinc[600] : zinc[300] }]}>
              <View style={styles.invoiceHeader}>
                <View>
                  <Text style={[styles.invoiceTitle, { color: isDark ? zinc[100] : zinc[900] }]}>
                    PAYMENT INVOICE
                  </Text>
                  <Text style={[styles.invoiceNumber, { color: isDark ? zinc[400] : zinc[600] }]}>
                    Invoice #: NK-{new Date().getFullYear()}-{String(new Date().getMonth() + 1).padStart(2, '0')}-{String(new Date().getDate()).padStart(2, '0')}
                  </Text>
                  <Text style={[styles.invoiceDate, { color: isDark ? zinc[400] : zinc[600] }]}>
                    Date: {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </Text>
                </View>
                <View style={styles.invoiceLogo}>
                  <Text style={[styles.logoText, { color: '#10b981' }]}>NexKirana</Text>
                  <Text style={[styles.logoSubtext, { color: isDark ? zinc[400] : zinc[600] }]}>Business Services</Text>
                </View>
              </View>

              <View style={[styles.invoiceDivider, { backgroundColor: isDark ? zinc[600] : zinc[300] }]} />

              {/* Bill To Section */}
              <View style={styles.billToSection}>
                <Text style={[styles.billToLabel, { color: isDark ? zinc[400] : zinc[600] }]}>BILL TO:</Text>
                <Text style={[styles.billToName, { color: isDark ? zinc[100] : zinc[900] }]}>
                  {shopkeeperProfile?.name || 'Shopkeeper Account'}
                </Text>
                {shopkeeperProfile?.shop_name && (
                  <Text style={[styles.billToShop, { color: isDark ? zinc[300] : zinc[700] }]}>
                    {shopkeeperProfile.shop_name}
                  </Text>
                )}
                <Text style={[styles.billToDetails, { color: isDark ? zinc[400] : zinc[600] }]}>
                  Billing Period: {commissionCycle?.cycleStartDate ? new Date(commissionCycle.cycleStartDate).toLocaleDateString('en-IN') : 'N/A'} - {commissionCycle?.cycleEndDate ? new Date(commissionCycle.cycleEndDate).toLocaleDateString('en-IN') : 'N/A'}
                </Text>
              </View>

              <View style={[styles.invoiceDivider, { backgroundColor: isDark ? zinc[600] : zinc[300] }]} />

              {/* Invoice Items Table */}
              <View style={styles.invoiceTable}>
                <View style={[styles.tableHeader, { backgroundColor: isDark ? zinc[800] : zinc[100] }]}>
                  <Text style={[styles.tableHeaderText, { color: isDark ? zinc[300] : zinc[700], flex: 2 }]}>Description</Text>
                  <Text style={[styles.tableHeaderText, { color: isDark ? zinc[300] : zinc[700], flex: 1, textAlign: 'center' }]}>Qty</Text>
                  <Text style={[styles.tableHeaderText, { color: isDark ? zinc[300] : zinc[700], flex: 1, textAlign: 'right' }]}>Amount</Text>
                </View>

                <View style={styles.tableRow}>
                  <Text style={[styles.tableCell, { color: isDark ? zinc[200] : zinc[800], flex: 2 }]}>
                    Transaction Processing Fees
                  </Text>
                  <Text style={[styles.tableCell, { color: isDark ? zinc[200] : zinc[800], flex: 1, textAlign: 'center' }]}>
                    {commissionCycle?.currentCycleOrders || 0}
                  </Text>
                  <Text style={[styles.tableCell, { color: isDark ? zinc[200] : zinc[800], flex: 1, textAlign: 'right' }]}>
                    ₹{getPaymentBreakdown().transactionFees.toFixed(2)}
                  </Text>
                </View>

                <View style={[styles.invoiceDivider, { backgroundColor: isDark ? zinc[600] : zinc[300] }]} />

                {/* Subtotal */}
                <View style={styles.tableRow}>
                  <Text style={[styles.tableCellBold, { color: isDark ? zinc[200] : zinc[800], flex: 2 }]}>
                    Subtotal
                  </Text>
                  <Text style={[styles.tableCellBold, { color: isDark ? zinc[200] : zinc[800], flex: 1 }]}></Text>
                  <Text style={[styles.tableCellBold, { color: isDark ? zinc[200] : zinc[800], flex: 1, textAlign: 'right' }]}>
                    ₹{getPaymentBreakdown().transactionFees.toFixed(2)}
                  </Text>
                </View>

                {/* GST */}
                <View style={styles.tableRow}>
                  <Text style={[styles.tableCell, { color: isDark ? zinc[200] : zinc[800], flex: 2 }]}>
                    GST @ 18%
                  </Text>
                  <Text style={[styles.tableCell, { color: isDark ? zinc[200] : zinc[800], flex: 1 }]}></Text>
                  <Text style={[styles.tableCell, { color: isDark ? zinc[200] : zinc[800], flex: 1, textAlign: 'right' }]}>
                    ₹{getPaymentBreakdown().gst.toFixed(2)}
                  </Text>
                </View>

                <View style={[styles.invoiceDivider, { backgroundColor: isDark ? zinc[600] : zinc[300], height: 2 }]} />

                {/* Total */}
                <View style={[styles.tableRow, { backgroundColor: isDark ? zinc[800] : zinc[50], paddingVertical: 12 }]}>
                  <Text style={[styles.tableTotalLabel, { color: isDark ? zinc[100] : zinc[900], flex: 2 }]}>
                    TOTAL AMOUNT DUE
                  </Text>
                  <Text style={[styles.tableTotalLabel, { color: isDark ? zinc[100] : zinc[900], flex: 1 }]}></Text>
                  <Text style={[styles.tableTotalValue, { color: '#dc2626', flex: 1, textAlign: 'right' }]}>
                    ₹{getPaymentBreakdown().total.toFixed(2)}
                  </Text>
                </View>
              </View>

              {/* Invoice Footer */}
              <View style={styles.invoiceFooter}>
                <Text style={[styles.invoiceNote, { color: isDark ? zinc[400] : zinc[600] }]}>
                  Note: Payment is due within 5 days from the invoice date.
                </Text>
                <Text style={[styles.invoiceNote, { color: isDark ? zinc[400] : zinc[600] }]}>
                  Thank you for your business!
                </Text>
              </View>

              {/* Print and Share Buttons */}
              <View style={styles.invoiceActions}>
                <TouchableOpacity
                  style={[styles.invoiceActionButton, { backgroundColor: "#3b82f6" }]}
                  onPress={handlePrintInvoice}
                >
                  <Text style={styles.invoiceActionButtonText}>Print Invoice</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.invoiceActionButton, { backgroundColor: "#10b981" }]}
                  onPress={handleShareInvoice}
                >
                  <Text style={styles.invoiceActionButtonText}>Share PDF</Text>
                </TouchableOpacity>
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
                    UPI ID: {paymentInfo.upi_id || "Not available"}
                  </Text>
                  {paymentInfo.upi_id && (
                    <TouchableOpacity
                      style={styles.copyButton}
                      onPress={() =>
                        copyToClipboard(paymentInfo.upi_id, "UPI ID")
                      }
                    >
                      <Text style={styles.copyButtonText}>Copy</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {/* Bank Account Details */}
                {paymentInfo.bank_account && (
                  <View style={[styles.bankDetails, { marginTop: 12, padding: 12, backgroundColor: isDark ? zinc[700] : zinc[100], borderRadius: 8 }]}>
                    <Text style={[styles.bankTitle, { color: isDark ? zinc[200] : zinc[800], fontWeight: '600', marginBottom: 8 }]}>
                      Bank Transfer Details:
                    </Text>
                    <View style={styles.bankRow}>
                      <Text style={[styles.bankLabel, { color: isDark ? zinc[400] : zinc[600] }]}>Account Holder:</Text>
                      <Text style={[styles.bankValue, { color: isDark ? zinc[200] : zinc[800] }]}>{paymentInfo.account_holder}</Text>
                    </View>
                    {paymentInfo.bank_name && (
                      <View style={styles.bankRow}>
                        <Text style={[styles.bankLabel, { color: isDark ? zinc[400] : zinc[600] }]}>Bank Name:</Text>
                        <Text style={[styles.bankValue, { color: isDark ? zinc[200] : zinc[800] }]}>{paymentInfo.bank_name}</Text>
                      </View>
                    )}
                    <View style={styles.bankRow}>
                      <Text style={[styles.bankLabel, { color: isDark ? zinc[400] : zinc[600] }]}>Account No:</Text>
                      <Text style={[styles.bankValue, { color: isDark ? zinc[200] : zinc[800] }]}>{paymentInfo.bank_account}</Text>
                      <TouchableOpacity
                        style={[styles.copyButton, { marginLeft: 8 }]}
                        onPress={() => copyToClipboard(paymentInfo.bank_account, "Account Number")}
                      >
                        <Text style={styles.copyButtonText}>Copy</Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.bankRow}>
                      <Text style={[styles.bankLabel, { color: isDark ? zinc[400] : zinc[600] }]}>IFSC Code:</Text>
                      <Text style={[styles.bankValue, { color: isDark ? zinc[200] : zinc[800] }]}>{paymentInfo.ifsc_code}</Text>
                      <TouchableOpacity
                        style={[styles.copyButton, { marginLeft: 8 }]}
                        onPress={() => copyToClipboard(paymentInfo.ifsc_code, "IFSC Code")}
                      >
                        <Text style={styles.copyButtonText}>Copy</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                <View style={styles.qrContainer}>
                  <Image
                    source={{
                      uri: paymentInfo.qr_code || `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=upi://pay?pa=${paymentInfo.upi_id}&pn=NexKirana&am=${getPaymentBreakdown().total.toFixed(2)}&cu=INR&tn=NexKirana Payment`,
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

                {(paymentStatus === "input_required" || paymentStatus === "pending") && (
                  <View style={styles.transactionInputContainer}>
                    <Text style={[styles.inputLabel, { color: isDark ? zinc[300] : zinc[700] }]}>
                      Enter Transaction ID / Reference No:
                    </Text>
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: isDark ? zinc[700] : "#fff",
                          color: isDark ? "#fff" : "#000",
                          borderColor: isDark ? zinc[600] : zinc[300]
                        }
                      ]}
                      placeholder="e.g. T23081912345"
                      placeholderTextColor={isDark ? zinc[500] : zinc[400]}
                      value={transactionId}
                      onChangeText={setTransactionId}
                      editable={paymentStatus !== "pending"}
                    />

                    {paymentStatus === "input_required" && (
                      <TouchableOpacity
                        style={[
                          styles.submitButton,
                          { backgroundColor: isSubmittingPayment ? "#9ca3af" : "#2563eb" }
                        ]}
                        onPress={handleSubmitPayment}
                        disabled={isSubmittingPayment}
                      >
                        <Text style={styles.submitButtonText}>
                          {isSubmittingPayment ? "Submitting..." : "Submit Payment Details"}
                        </Text>
                      </TouchableOpacity>
                    )}

                    {paymentStatus === "pending" && (
                      <View style={styles.pendingMessage}>
                        <Text style={{ color: "#f59e0b", textAlign: "center", fontWeight: '600' }}>
                          Payment submitted. Waiting for Admin Approval.
                        </Text>
                      </View>
                    )}
                  </View>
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
        {commissionCycle && commissionCycle.currentCycleDue > 0 && (
          <TouchableOpacity
            style={[styles.quickPayButton, { backgroundColor: "#dc2626" }]}
            onPress={handleUpiPayment}
          >
            <Text style={styles.quickPayButtonText}>
              Pay Now - ₹{getPaymentBreakdown().total.toFixed(2)}
            </Text>
          </TouchableOpacity>
        )}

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
                NOTE: Transaction fees are charged per order based on order value. Payments are processed every 15 days after admin approval. GST (18%) is applicable on all transaction fees.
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
  // Trial Banner Styles
  trialBanner: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    marginBottom: 16,
    alignItems: 'center',
  },
  trialBannerTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  trialBannerText: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 20,
  },
  trialBannerDays: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
  },
  // Shop Status Toggle Styles
  shopStatusToggle: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    marginBottom: 16,
  },
  shopStatusContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  shopStatusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 10,
  },
  shopStatusText: {
    fontSize: 15,
    fontWeight: '600',
  },
  shopStatusAction: {
    fontSize: 12,
    fontWeight: '400',
    marginTop: 4,
  },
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
    marginBottom: 16,
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 16,
  },
  metricCard: {
    width: "48%",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 130,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
    position: "relative",
    justifyContent: "flex-start",
  },
  cardFooter: {
    marginTop: "auto",
    paddingTop: 12,
    alignItems: "flex-end",
  },
  expandedSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  expandedRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  expandedLabel: {
    fontSize: 11,
    fontWeight: "500",
  },
  expandedValue: {
    fontSize: 12,
    fontWeight: "600",
  },
  metricValue: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 6,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.3,
    textTransform: "uppercase",
  },
  metricText: {
    fontSize: 13,
    fontWeight: "500",
    marginBottom: 2,
    lineHeight: 18,
    textAlign: "left",
  },
  topProductText: {
    fontSize: 11,
    fontWeight: "400",
    marginBottom: 0,
    marginLeft: 0,
    lineHeight: 16,
    textAlign: "left",
  },
  expandedInfo: {
    fontSize: 12,
    fontWeight: "500",
    lineHeight: 18,
  },
  viewAllButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  viewAllText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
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
  transactionInputContainer: {
    width: "100%",
    marginTop: 16,
    padding: 12,
    backgroundColor: "rgba(0,0,0,0.02)",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.05)",
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "500",
    marginBottom: 8,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
    fontSize: 16,
  },
  submitButton: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  submitButtonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 15,
  },
  pendingMessage: {
    padding: 12,
    backgroundColor: "rgba(245, 158, 11, 0.1)",
    borderRadius: 8,
    marginTop: 8,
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
  // Bank Details Styles
  bankDetails: {
    width: "100%",
  },
  bankTitle: {
    fontSize: 14,
  },
  bankRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
    flexWrap: "wrap",
  },
  bankLabel: {
    fontSize: 13,
    marginRight: 8,
    minWidth: 100,
  },
  bankValue: {
    fontSize: 13,
    fontWeight: "500",
    flex: 1,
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
  scaleInfo: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 4,
    textTransform: "uppercase",
    letterSpacing: 0.5,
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

  // Invoice Styles
  invoiceSection: {
    marginTop: 20,
    marginBottom: 20,
    borderRadius: 12,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  invoiceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  invoiceTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 1,
  },
  invoiceNumber: {
    fontSize: 12,
    marginTop: 4,
  },
  invoiceDate: {
    fontSize: 12,
    marginTop: 2,
  },
  invoiceLogo: {
    alignItems: 'flex-end',
  },
  logoText: {
    fontSize: 20,
    fontWeight: '700',
  },
  logoSubtext: {
    fontSize: 11,
    marginTop: 2,
  },
  invoiceDivider: {
    height: 1,
    marginVertical: 12,
  },
  billToSection: {
    marginBottom: 8,
  },
  billToLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
  },
  billToName: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  billToShop: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  billToDetails: {
    fontSize: 12,
  },
  invoiceTable: {
    marginTop: 8,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  tableHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  tableCell: {
    fontSize: 13,
  },
  tableCellBold: {
    fontSize: 13,
    fontWeight: '600',
  },
  tableTotalLabel: {
    fontSize: 15,
    fontWeight: '800',
  },
  tableTotalValue: {
    fontSize: 20,
    fontWeight: '900',
  },
  invoiceFooter: {
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  invoiceNote: {
    fontSize: 11,
    fontStyle: 'italic',
    marginBottom: 4,
  },
  invoiceActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
    justifyContent: 'center',
  },
  invoiceActionButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  invoiceActionButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  subscriptionBanner: {
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
  },
  subscriptionContent: {
    gap: 4,
  },
  subscriptionTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  subscriptionMessage: {
    fontSize: 13,
    fontWeight: '500',
  },
});
