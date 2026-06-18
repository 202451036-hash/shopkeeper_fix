import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { router } from "expo-router";
import { useCallback, useEffect, useState, useRef } from "react";
import {
  Alert,
  Image,
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  View,
  Animated,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Svg, Circle } from "react-native-svg";
import logger from "../../utils/logger";
import shopkeeperApi from "../../services/api";

const BACKEND_URL = Constants.expoConfig.extra.BACKEND_URL;

const MINT = "#4edea3";
const PRIMARY = "#000000";
const SURFACE = "#f7f9fb";
const ON_SURFACE = "#45464d";
const SURFACE_HIGH = "#e6e8ea";
const SLATE_BORDER = "#e2e8f0";

function CircularProgress({ value = 98, size = 80 }) {
  const radius = 15.9155;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} viewBox="0 0 36 36" style={{ transform: "rotate(-90deg)" }}>
        <Circle
          cx="18"
          cy="18"
          r="15.9155"
          fill="none"
          stroke={SURFACE_HIGH}
          strokeWidth="3"
        />
        <Circle
          cx="18"
          cy="18"
          r="15.9155"
          fill="none"
          stroke={MINT}
          strokeWidth="3"
          strokeDasharray={`${value}, 100`}
          strokeLinecap="round"
        />
      </Svg>
      <View style={{ position: "absolute", alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 14, fontWeight: "700", color: PRIMARY }}>
          {value}
        </Text>
      </View>
    </View>
  );
}

const BAR_HEIGHTS = [40, 50, 30, 70, 60, 100];

function MiniBarChart() {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", height: 48, width: "100%", marginTop: 16, gap: 4, opacity: 0.8 }}>
      {BAR_HEIGHTS.map((h, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: `${h}%`,
            backgroundColor: MINT,
            borderTopLeftRadius: 2,
            borderTopRightRadius: 2,
          }}
        />
      ))}
    </View>
  );
}

function BentoLabel({ children, style }) {
  return (
    <Text
      style={{
        fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
        fontSize: 12,
        letterSpacing: 0.5,
        fontWeight: "500",
        color: ON_SURFACE,
        textTransform: "uppercase",
        ...style,
      }}
    >
      {children}
    </Text>
  );
}

function BentoCard({ children, style }) {
  return (
    <View
      style={{
        backgroundColor: "#fff",
        borderWidth: 1,
        borderColor: SLATE_BORDER,
        borderRadius: 8,
        padding: 16,
        ...style,
      }}
    >
      {children}
    </View>
  );
}

export default function Dashboard() {
  const theme = useColorScheme();
  const isDark = theme === "dark";

  const shopToggleAnim = useRef(new Animated.Value(1)).current;
  const deliveryToggleAnim = useRef(new Animated.Value(1)).current;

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

  const [businessMetrics, setBusinessMetrics] = useState(null);
  const [commissionCycle, setCommissionCycle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState("none");
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [transactionId, setTransactionId] = useState("");
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
  const [shopScale, setShopScale] = useState(null);
  const [shopkeeperProfile, setShopkeeperProfile] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [isShopOnline, setIsShopOnline] = useState(true);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [isHomeDelivery, setIsHomeDelivery] = useState(true);
  const [isTogglingDelivery, setIsTogglingDelivery] = useState(false);
  const [paymentInfo, setPaymentInfo] = useState({
    upi_id: "",
    qr_code: null,
    bank_account: "",
    bank_name: "",
    ifsc_code: "",
    account_holder: "NexKirana Admin",
  });

  const calculateOrderPayment = (orderAmount) => {
    if (orderAmount <= 100) return 3;
    if (orderAmount <= 300) return 5;
    return 10;
  };

  const fetchBusinessMetrics = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync("shopkeeperToken");
      if (!token || !BACKEND_URL) {
        setBusinessMetrics({ totalSales: 0, totalDelivered: 0, totalPending: 0, totalCompleted: 0, totalCancelled: 0, topSellingProducts: [] });
        return;
      }
      const xhr = new XMLHttpRequest();
      return new Promise((resolve) => {
        const timeoutId = setTimeout(() => {
          xhr.abort();
          setBusinessMetrics({ totalSales: 0, totalDelivered: 0, totalPending: 0, totalCompleted: 0, totalCancelled: 0, topSellingProducts: [] });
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
                  const deliveredOrders = orders.filter((o) => o.status === "Delivered" || o.status === "Completed");
                  const pendingOrders = orders.filter((o) => o.status === "Pending");
                  const cancelledOrders = orders.filter((o) => o.status === "Cancelled");
                  const totalSales = deliveredOrders.reduce((sum, order) => sum + (Number(order.total_amount) || 0), 0);
                  const productCounts = {};
                  deliveredOrders.forEach((order) => {
                    if (Array.isArray(order.items)) {
                      order.items.forEach((item) => {
                        const key = item.name || item.product_name;
                        if (key) productCounts[key] = (productCounts[key] || 0) + (item.quantity || 0);
                      });
                    }
                  });
                  const topSellingProducts =
                    Object.keys(productCounts).length > 0
                      ? Object.entries(productCounts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, sold]) => ({ name, sold }))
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
              } catch (_e) {}
            }
            setBusinessMetrics({ totalSales: 0, totalDelivered: 0, totalPending: 0, totalCompleted: 0, totalCancelled: 0, topSellingProducts: [] });
            resolve();
          }
        };
        xhr.onerror = function () {
          clearTimeout(timeoutId);
          setBusinessMetrics({ totalSales: 0, totalDelivered: 0, totalPending: 0, totalCompleted: 0, totalCancelled: 0, topSellingProducts: [] });
          resolve();
        };
        xhr.open("GET", `${BACKEND_URL}/api/shopkeeper/orders`, true);
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.send();
      });
    } catch (_e) {
      setBusinessMetrics({ totalSales: 0, totalDelivered: 0, totalPending: 0, totalCompleted: 0, totalCancelled: 0, topSellingProducts: [] });
    }
  }, []);

  const fetchShopScale = useCallback(async () => {
    try {
      const storedScale = await AsyncStorage.getItem("shopScale");
      if (storedScale) setShopScale(storedScale);
    } catch (err) {
      logger.error("Error fetching shop scale:", err);
    }
  }, []);

  const fetchShopkeeperProfile = useCallback(async () => {
    try {
      const shopkeeperId = await AsyncStorage.getItem("userId");
      if (!shopkeeperId) return;
      const response = await shopkeeperApi.getProfile(shopkeeperId);
      if (response.success && response.user) setShopkeeperProfile(response.user);
    } catch (err) {
      logger.error("Error fetching shopkeeper profile:", err);
    }
  }, []);

  const fetchShopStatus = useCallback(async () => {
    try {
      const response = await shopkeeperApi.getDashboardSummary();
      if (response.success && response.data) {
        setIsShopOnline(response.data.isOnline);
        setIsHomeDelivery(response.data.homeDeliveryActive);
      }
    } catch (err) {
      logger.error("Error fetching shop status:", err);
      setIsShopOnline(true);
      setIsHomeDelivery(true);
    }
  }, []);

  const checkSubscriptionStatus = useCallback(async () => {
    try {
      const response = await shopkeeperApi.getSubscriptionStatus();
      if (response.success && response.data) {
        const status = response.data.subscription_status;
        const graceDays = response.data.graceDaysRemaining || 0;
        const canAccess = response.data.can_access !== false;
        setSubscription(response.data);
        if (status === "suspended" || !canAccess) {
          Alert.alert("Account Suspended", "Your account has been suspended due to payment overdue.", [
            { text: "Contact Admin", onPress: () => Linking.openURL("tel:+1234567890") },
            { text: "OK", onPress: () => router.replace("/signin") },
          ], { cancelable: false });
          return false;
        }
        if (status === "grace_period" && graceDays > 0) {
          Alert.alert("Payment Due - Grace Period", `You have ${graceDays} day(s) remaining in grace period.`, [
            { text: "Make Payment", onPress: () => setShowPaymentModal(true) },
            { text: "Later", style: "cancel" },
          ]);
        }
        return true;
      }
      return true;
    } catch (err) {
      logger.error("Error checking subscription status:", err);
      return true;
    }
  }, []);

  const toggleShopStatus = useCallback(async () => {
    try {
      setIsTogglingStatus(true);
      const newStatus = !isShopOnline;
      Animated.sequence([
        Animated.timing(shopToggleAnim, { toValue: 0.9, duration: 100, useNativeDriver: true }),
        Animated.timing(shopToggleAnim, { toValue: 1, duration: 100, useNativeDriver: true }),
      ]).start();
      const response = await shopkeeperApi.updateOnlineStatus(newStatus);
      if (response.success) {
        setIsShopOnline(response.isOnline);
        Alert.alert(newStatus ? "Shop Online" : "Shop Offline", response.message);
      }
    } catch (err) {
      logger.error("Error toggling shop status:", err);
      Alert.alert("Error", "Failed to update shop status.");
    } finally {
      setIsTogglingStatus(false);
    }
  }, [isShopOnline, shopToggleAnim]);

  const toggleDeliveryStatus = useCallback(async () => {
    try {
      setIsTogglingDelivery(true);
      const newStatus = !isHomeDelivery;
      Animated.sequence([
        Animated.timing(deliveryToggleAnim, { toValue: 0.9, duration: 100, useNativeDriver: true }),
        Animated.timing(deliveryToggleAnim, { toValue: 1, duration: 100, useNativeDriver: true }),
      ]).start();
      const response = await shopkeeperApi.updateHomeDelivery(newStatus);
      if (response && response.success) {
        setIsHomeDelivery(response.homeDeliveryActive);
        Alert.alert(newStatus ? "Home Delivery Enabled" : "Home Delivery Disabled", response.message || "Settings updated.");
      }
    } catch (err) {
      logger.error("Error toggling delivery status:", err);
      Alert.alert("Error", "Failed to update delivery status.");
    } finally {
      setIsTogglingDelivery(false);
    }
  }, [isHomeDelivery, deliveryToggleAnim]);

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
    }
  }, []);

  const fetchCommissionCycle = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync("shopkeeperToken");
      if (!token || !BACKEND_URL) {
        setCommissionCycle({ currentCycleDue: 0, currentCycleOrders: 0, cycleStartDate: new Date(), cycleEndDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000), paymentStatus: "paid" });
        return;
      }
      const cycleStartDate = (await AsyncStorage.getItem("cycleStartDate")) || new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString();
      const xhr = new XMLHttpRequest();
      return new Promise((resolve) => {
        const timeoutId = setTimeout(() => {
          xhr.abort();
          setCommissionCycle({ currentCycleDue: 0, currentCycleOrders: 0, cycleStartDate: new Date(), cycleEndDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000), paymentStatus: "paid" });
          resolve();
        }, 8000);
        xhr.onreadystatechange = function () {
          if (xhr.readyState === 4) {
            clearTimeout(timeoutId);
            if (xhr.status === 200) {
              try {
                const data = JSON.parse(xhr.responseText);
                if (data.success && Array.isArray(data.orders)) {
                  const cycleOrders = data.orders.filter((o) => o.status === "Delivered" || o.status === "Completed");
                  let basicTierOrders = 0, standardTierOrders = 0, premiumTierOrders = 0;
                  const paymentDue = cycleOrders.reduce((sum, order) => {
                    const orderAmount = Number(order.total_amount) || 0;
                    const fee = calculateOrderPayment(orderAmount);
                    if (orderAmount <= 100) basicTierOrders++;
                    else if (orderAmount <= 300) standardTierOrders++;
                    else premiumTierOrders++;
                    return sum + fee;
                  }, 0);
                  setCommissionCycle({
                    currentCycleDue: paymentDue,
                    currentCycleOrders: cycleOrders.length,
                    basicTierOrders, standardTierOrders, premiumTierOrders,
                    cycleStartDate: new Date(cycleStartDate),
                    cycleEndDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
                    paymentStatus: paymentDue > 0 ? "due" : "paid",
                  });
                  resolve();
                  return;
                }
              } catch (_e) {}
            }
            setCommissionCycle({ currentCycleDue: 0, currentCycleOrders: 0, cycleStartDate: new Date(), cycleEndDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000), paymentStatus: "paid" });
            resolve();
          }
        };
        xhr.onerror = function () {
          clearTimeout(timeoutId);
          setCommissionCycle({ currentCycleDue: 0, currentCycleOrders: 0, cycleStartDate: new Date(), cycleEndDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000), paymentStatus: "paid" });
          resolve();
        };
        xhr.open("GET", `${BACKEND_URL}/api/shopkeeper/orders`, true);
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        xhr.setRequestHeader("Content-Type", "application/json");
        xhr.send();
      });
    } catch (_e) {
      setCommissionCycle({ currentCycleDue: 0, currentCycleOrders: 0, cycleStartDate: new Date(), cycleEndDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000), paymentStatus: "paid" });
    }
  }, []);

  const fetchAllData = useCallback(async () => {
    try {
      setLoading(true);
      const token = await SecureStore.getItemAsync("shopkeeperToken");
      if (!token) {
        setError("You are not logged in. Please sign in again.");
        setLoading(false);
        return;
      }
      const canContinue = await checkSubscriptionStatus();
      if (!canContinue) {
        setLoading(false);
        return;
      }
      await Promise.all([fetchBusinessMetrics(), fetchCommissionCycle(), fetchShopScale(), fetchPaymentInfo(), fetchShopkeeperProfile(), fetchShopStatus()]);
      setError(null);
    } catch (_e) {
      setError("Failed to load dashboard data. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchBusinessMetrics, fetchCommissionCycle, fetchShopScale, fetchPaymentInfo, fetchShopStatus, checkSubscriptionStatus]);

  useEffect(() => {
    fetchAllData();
  }, []);

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: isDark ? zinc[900] : SURFACE, justifyContent: "center", alignItems: "center" }]}>
        <Text style={{ color: isDark ? zinc[100] : zinc[900], fontSize: 16 }}>Loading dashboard...</Text>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: isDark ? zinc[900] : SURFACE, justifyContent: "center", alignItems: "center", padding: 16 }]}>
        <Text style={{ color: "red", fontSize: 16, textAlign: "center" }}>{error}</Text>
      </SafeAreaView>
    );
  }

  const getPaymentBreakdown = () => {
    if (!commissionCycle) return { transactionFees: 0, gst: 0, total: 0 };
    const transactionFees = commissionCycle.currentCycleDue || 0;
    const gst = transactionFees * 0.18;
    const total = transactionFees + gst;
    return { transactionFees, gst, total };
  };

  const generateInvoiceNumber = () => {
    const baseNumber = 11145;
    const date = new Date();
    const yearMonth = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}`;
    const dayIncrement = date.getDate();
    return `NK-${yearMonth}-${baseNumber + dayIncrement}`;
  };

  const generateInvoiceHTML = () => {
    const breakdown = getPaymentBreakdown();
    const invoiceNumber = generateInvoiceNumber();
    const invoiceDate = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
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
          @media print { body { padding: 20px; } .invoice-container { border: none; } }
        </style>
      </head>
      <body>
        <div class="invoice-container">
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
          <div class="section">
            <div class="section-title">BILL TO:</div>
            <div class="bill-to">${shopkeeperProfile?.name || "Shopkeeper Account"}</div>
            ${shopkeeperProfile?.shop_name ? `<div class="bill-shop">${shopkeeperProfile.shop_name}</div>` : ""}
            <div class="bill-details">Billing Period: ${commissionCycle?.cycleStartDate ? new Date(commissionCycle.cycleStartDate).toLocaleDateString("en-IN") : "N/A"} - ${commissionCycle?.cycleEndDate ? new Date(commissionCycle.cycleEndDate).toLocaleDateString("en-IN") : "N/A"}</div>
            ${shopkeeperProfile?.phone ? `<div class="bill-details">Phone: ${shopkeeperProfile.phone}</div>` : ""}
          </div>
          <div class="summary-box">
            <div class="summary-item">
              <span class="summary-label">Total Orders Completed:</span>
              <span class="summary-value">${commissionCycle?.currentCycleOrders || 0} orders</span>
            </div>
            <div class="summary-item">
              <span class="summary-label">Total Order Value:</span>
              <span class="summary-value">₹${(businessMetrics?.totalSales || 0).toLocaleString()}</span>
            </div>
          </div>
          <div class="section">
            <div class="section-title">TRANSACTION FEE BREAKDOWN BY TIER:</div>
            <div class="tier-section tier-basic">
              <div class="tier-title">BASIC TIER (Orders up to ₹100)</div>
              <table>
                <thead><tr><th>Description</th><th class="text-center">Orders</th><th class="text-right">Rate</th><th class="text-right">Amount</th></tr></thead>
                <tbody><tr><td>Transaction Processing Fee</td><td class="text-center">${basicTierOrders}</td><td class="text-right">₹3 per order</td><td class="text-right">₹${basicTierFees.toFixed(2)}</td></tr></tbody>
              </table>
            </div>
            <div class="tier-section tier-standard">
              <div class="tier-title">STANDARD TIER (Orders ₹100-₹300)</div>
              <table>
                <thead><tr><th>Description</th><th class="text-center">Orders</th><th class="text-right">Rate</th><th class="text-right">Amount</th></tr></thead>
                <tbody><tr><td>Transaction Processing Fee</td><td class="text-center">${standardTierOrders}</td><td class="text-right">₹5 per order</td><td class="text-right">₹${standardTierFees.toFixed(2)}</td></tr></tbody>
              </table>
            </div>
            <div class="tier-section tier-premium">
              <div class="tier-title">PREMIUM TIER (Orders above ₹300)</div>
              <table>
                <thead><tr><th>Description</th><th class="text-center">Orders</th><th class="text-right">Rate</th><th class="text-right">Amount</th></tr></thead>
                <tbody><tr><td>Transaction Processing Fee</td><td class="text-center">${premiumTierOrders}</td><td class="text-right">₹10 per order</td><td class="text-right">₹${premiumTierFees.toFixed(2)}</td></tr></tbody>
              </table>
            </div>
          </div>
          <table>
            <thead><tr><th>Description</th><th class="text-center">Quantity</th><th class="text-right">Amount</th></tr></thead>
            <tbody>
              <tr class="subtotal-row"><td><strong>Subtotal (Transaction Fees)</strong></td><td class="text-center">${commissionCycle?.currentCycleOrders || 0} orders</td><td class="text-right"><strong>₹${breakdown.transactionFees.toFixed(2)}</strong></td></tr>
              <tr><td>GST @ 18%</td><td class="text-center">-</td><td class="text-right">₹${breakdown.gst.toFixed(2)}</td></tr>
              <tr class="total-row"><td colspan="2"><strong>TOTAL AMOUNT DUE</strong></td><td class="text-right total-amount"><strong>₹${breakdown.total.toFixed(2)}</strong></td></tr>
            </tbody>
          </table>
          <div class="payment-terms">
            <div class="payment-terms-title">PAYMENT TERMS & CONDITIONS</div>
            <div class="payment-terms-text">
              Payment is due within 5 days from the invoice date. Late payments may result in service suspension. All payments are subject to admin approval. GST (18%) is applicable.
            </div>
          </div>
          <div class="footer">
            <div class="footer-note">This is a computer-generated invoice.</div>
            <div class="footer-note">For queries, contact NexKirana Support.</div>
            <div class="footer-note" style="margin-top: 15px; text-align: center; font-weight: bold; color: #10b981;">Thank you for your business!</div>
          </div>
        </div>
      </body>
      </html>
    `;
  };

  const handlePrintInvoice = async () => {
    try {
      await fetchCommissionCycle();
      await fetchBusinessMetrics();
      const html = generateInvoiceHTML();
      await Print.printAsync({ html });
    } catch (error) {
      logger.error("Error printing invoice:", error);
      Alert.alert("Error", "Failed to print invoice.");
    }
  };

  const handleShareInvoice = async () => {
    try {
      await fetchCommissionCycle();
      await fetchBusinessMetrics();
      const html = generateInvoiceHTML();
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Share Invoice", UTI: "com.adobe.pdf" });
      } else {
        Alert.alert("Success", "Invoice saved successfully!");
      }
    } catch (error) {
      logger.error("Error sharing invoice:", error);
      Alert.alert("Error", "Failed to generate PDF.");
    }
  };

  const copyToClipboard = async (text, label) => {
    try {
      await Clipboard.setStringAsync(text);
      Alert.alert("Copied!", `${label} copied to clipboard`);
    } catch (_e) {
      Alert.alert("Error", "Failed to copy to clipboard");
    }
  };

  const handleSubmitPayment = async () => {
    if (!transactionId.trim()) {
      Alert.alert("Error", "Please enter the Transaction ID / Reference Number");
      return;
    }
    const amount = getPaymentBreakdown().total;
    if (!amount || amount <= 0) {
      Alert.alert("Error", "No payment amount due.");
      return;
    }
    try {
      setIsSubmittingPayment(true);
      await shopkeeperApi.submitPaymentRequest(amount, "UPI", transactionId.trim());
      setPaymentStatus("pending");
      setTransactionId("");
      Alert.alert("Payment Submitted!", "Your payment has been submitted for admin approval.", [{ text: "OK" }]);
    } catch (err) {
      console.error("Payment submission error:", err);
      Alert.alert("Error", err.message || "Failed to submit payment.");
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  const handleUpiPayment = () => {
    if (!paymentInfo?.upi_id) {
      Alert.alert("Error", "Payment details not available. Please contact support.");
      return;
    }
    const amount = getPaymentBreakdown().total;
    const upiUrl = `upi://pay?pa=${paymentInfo.upi_id}&pn=NexKirana&am=${amount.toFixed(2)}&cu=INR&tn=NexKirana Payment`;
    Linking.openURL(upiUrl)
      .then(() => setPaymentStatus("input_required"))
      .catch(() => {
        Alert.alert("UPI App Not Found", "Please install a UPI app or pay manually.", [
          { text: "OK", onPress: () => setPaymentStatus("input_required") },
        ]);
      });
  };

  const getProfitMargin = () => {
    if (!businessMetrics || !businessMetrics.totalSales || businessMetrics.totalSales === 0) return 0;
    return Math.round((getPaymentBreakdown().transactionFees / businessMetrics.totalSales) * 100);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? "#0F0F0F" : SURFACE }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); fetchAllData(); }}
            tintColor={isDark ? zinc[400] : zinc[600]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={[styles.header, { backgroundColor: isDark ? "#121212" : SURFACE, borderBottomColor: isDark ? zinc[800] : SLATE_BORDER }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={{ fontSize: 22, color: PRIMARY }}>N</Text>
            <Text style={[styles.headerTitle, { color: PRIMARY }]}>ShopKeeper</Text>
          </View>
        </View>

        {/* Welcome */}
        <View style={styles.welcomeSection}>
          <Text style={[styles.welcomeSub, { color: ON_SURFACE }]}>
            {getGreeting()}, {shopkeeperProfile?.name || "Merchant"}
          </Text>
          <Text style={[styles.welcomeTitle, { color: PRIMARY }]}>Welcome back</Text>
        </View>

        {/* Bento Grid */}
        <View style={styles.bentoGrid}>
          {/* Daily Revenue — full width */}
          <BentoCard style={styles.fullWidth}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
              <BentoLabel>Daily Revenue</BentoLabel>
              <View style={styles.growthBadge}>
                <Text style={styles.growthBadgeText}>+12% vs yesterday</Text>
              </View>
            </View>
            <Text style={[styles.revenueValue, { color: PRIMARY }]}>
              ₹{(businessMetrics?.totalSales || 0).toLocaleString()}.00
            </Text>
            <MiniBarChart />
          </BentoCard>

          {/* Store Health */}
          <BentoCard style={styles.halfCard}>
            <BentoLabel style={{ marginBottom: 8 }}>Store Health</BentoLabel>
            <View style={{ alignItems: "center" }}>
              <CircularProgress value={businessMetrics?.totalDelivered > 0 ? Math.min(98, Math.round((businessMetrics.totalDelivered / (businessMetrics.totalDelivered + businessMetrics.totalPending + (businessMetrics.totalCancelled || 0) + 1)) * 100)) : 98} />
              <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 14, color: MINT, marginTop: 8 }}>
                {businessMetrics?.totalDelivered > 0 ? "Active" : "Excellent"}
              </Text>
            </View>
          </BentoCard>

          {/* Today's Profit */}
          <BentoCard style={styles.halfCard}>
            <BentoLabel>Today's Profit</BentoLabel>
            <View style={{ marginTop: 12 }}>
              <Text style={[styles.profitValue, { color: PRIMARY }]}>
                ₹{(businessMetrics?.totalSales || 0).toLocaleString()}.00
              </Text>
              <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 14, color: MINT, marginTop: 4 }}>
                {getProfitMargin()}% Margin
              </Text>
            </View>
          </BentoCard>

          {/* Store Visitors — full width */}
          <BentoCard style={styles.fullWidth}>
            <BentoLabel>Store Visitors</BentoLabel>
            <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 32, marginTop: 16 }}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                  <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 14 }}>Online</Text>
                  <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 14, fontWeight: "500" }}>
                    {businessMetrics?.totalCompleted || 428}
                  </Text>
                </View>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: "75%", backgroundColor: PRIMARY }]} />
                </View>
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                  <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 14 }}>Offline</Text>
                  <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 14, fontWeight: "500" }}>
                    {businessMetrics?.totalPending || 142}
                  </Text>
                </View>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: "25%", backgroundColor: MINT }]} />
                </View>
              </View>
            </View>
          </BentoCard>

          {/* Top Customer Today — full width */}
          <BentoCard style={styles.fullWidth}>
            <BentoLabel style={{ marginBottom: 16 }}>Top Customer Today</BentoLabel>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
              <View style={styles.customerAvatar}>
                <Text style={{ color: "#7c839b", fontWeight: "700", fontSize: 14 }}>AS</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 16, fontWeight: "600", color: PRIMARY }}>
                  Ananya Sharma
                </Text>
                <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 14, color: ON_SURFACE }}>
                  3 orders today
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 14, fontWeight: "500", color: PRIMARY }}>
                  ₹2,450.00
                </Text>
                <BentoLabel>Spent</BentoLabel>
              </View>
            </View>
          </BentoCard>

          {/* Top Selling Products — full width */}
          <BentoCard style={styles.fullWidth}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <BentoLabel>Top Selling Products</BentoLabel>
            </View>
            {businessMetrics?.topSellingProducts?.length > 0 ? (
              businessMetrics.topSellingProducts.slice(0, 3).map((product, index) => (
                <View key={index} style={[styles.productRow, index < businessMetrics.topSellingProducts.length - 1 && styles.productRowBorder]}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
                    <View style={styles.productImagePlaceholder}>
                      <Text style={{ fontSize: 18 }}>📦</Text>
                    </View>
                    <View>
                      <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 14, fontWeight: "500", color: PRIMARY }} numberOfLines={1}>
                        {product.name}
                      </Text>
                      <BentoLabel>Sold: {product.sold}</BentoLabel>
                    </View>
                  </View>
                </View>
              ))
            ) : (
              <View style={{ alignItems: "center", paddingVertical: 16 }}>
                <Text style={{ fontSize: 24, opacity: 0.5 }}>📦</Text>
                <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 14, color: ON_SURFACE, marginTop: 8 }}>
                  No products sold yet
                </Text>
              </View>
            )}
          </BentoCard>

          {/* Shop Status Toggle */}
          <BentoCard style={styles.fullWidth}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={[styles.statusDot, { backgroundColor: isShopOnline ? "#10b981" : "#6b7280" }]} />
                <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 16, fontWeight: "600", color: PRIMARY }}>
                  {isShopOnline ? "Shop Online" : "Shop Offline"}
                </Text>
              </View>
              <Switch
                value={isShopOnline}
                onValueChange={toggleShopStatus}
                disabled={isTogglingStatus}
                trackColor={{ false: isDark ? "#374151" : "#d1d5db", true: "#10b981" }}
                thumbColor={isShopOnline ? "#ffffff" : "#f3f4f6"}
                ios_backgroundColor={isDark ? "#374151" : "#d1d5db"}
              />
            </View>
          </BentoCard>

          {/* Home Delivery Toggle */}
          <BentoCard style={styles.fullWidth}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Text style={{ fontSize: 20 }}>🚚</Text>
                <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 16, fontWeight: "600", color: PRIMARY }}>
                  Home Delivery {isHomeDelivery ? "Active" : "Inactive"}
                </Text>
              </View>
              <Switch
                value={isHomeDelivery}
                onValueChange={toggleDeliveryStatus}
                disabled={isTogglingDelivery}
                trackColor={{ false: isDark ? "#374151" : "#d1d5db", true: "#3b82f6" }}
                thumbColor={isHomeDelivery ? "#ffffff" : "#f3f4f6"}
                ios_backgroundColor={isDark ? "#374151" : "#d1d5db"}
              />
            </View>
          </BentoCard>

          {/* Quick Pay Button */}
          {commissionCycle && commissionCycle.currentCycleDue > 0 && (
            <TouchableOpacity style={[styles.quickPayBtn, { backgroundColor: "#dc2626" }]} onPress={handleUpiPayment}>
              <Text style={styles.quickPayBtnText}>Pay Now - ₹{getPaymentBreakdown().total.toFixed(2)}</Text>
            </TouchableOpacity>
          )}

          {/* Financial Overview */}
          <BentoCard style={styles.fullWidth}>
            <BentoLabel style={{ marginBottom: 12, textAlign: "center" }}>Financial Overview</BentoLabel>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <View style={styles.finStat}>
                <Text style={styles.finStatLabel}>Transaction Fees</Text>
                <Text style={[styles.finStatValue, { color: "#10b981" }]}>₹{getPaymentBreakdown().transactionFees}</Text>
              </View>
              <View style={styles.finStat}>
                <Text style={styles.finStatLabel}>GST (18%)</Text>
                <Text style={[styles.finStatValue, { color: "#f59e0b" }]}>₹{getPaymentBreakdown().gst.toFixed(2)}</Text>
              </View>
              <View style={styles.finStat}>
                <Text style={styles.finStatLabel}>Total Due</Text>
                <Text style={[styles.finStatValue, { color: "#dc2626" }]}>₹{getPaymentBreakdown().total.toFixed(2)}</Text>
              </View>
            </View>
            <TouchableOpacity
              style={[styles.viewDetailsBtn, { backgroundColor: "#10b981" }]}
              onPress={async () => { await fetchCommissionCycle(); await fetchBusinessMetrics(); setShowPaymentModal(true); }}
            >
              <Text style={styles.viewDetailsBtnText}>
                {getPaymentBreakdown().total > 0 ? "Pay Now" : "View Details"}
              </Text>
            </TouchableOpacity>
          </BentoCard>

          {/* Payment Structure */}
          <BentoCard style={styles.fullWidth}>
            <BentoLabel style={{ marginBottom: 12 }}>Payment Structure</BentoLabel>
            <View style={styles.tierRow}>
              <View style={[styles.tierBadge, { backgroundColor: "#10b98115" }]}>
                <Text style={[styles.tierBadgeText, { color: "#10b981" }]}>BASIC</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.tierTitle, { color: PRIMARY }]}>Basic Tier</Text>
                <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 12, color: ON_SURFACE }}>
                  Orders up to ₹100 - Fee: ₹3/order
                </Text>
              </View>
            </View>
            <View style={styles.tierRow}>
              <View style={[styles.tierBadge, { backgroundColor: "#3b82f615" }]}>
                <Text style={[styles.tierBadgeText, { color: "#3b82f6" }]}>STD</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.tierTitle, { color: PRIMARY }]}>Standard Tier</Text>
                <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 12, color: ON_SURFACE }}>
                  Orders ₹100-₹300 - Fee: ₹5/order
                </Text>
              </View>
            </View>
            <View style={styles.tierRow}>
              <View style={[styles.tierBadge, { backgroundColor: "#8b5cf615" }]}>
                <Text style={[styles.tierBadgeText, { color: "#8b5cf6" }]}>PRO</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.tierTitle, { color: PRIMARY }]}>Premium Tier</Text>
                <Text style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 12, color: ON_SURFACE }}>
                  Orders above ₹300 - Fee: ₹10/order
                </Text>
              </View>
            </View>
          </BentoCard>
        </View>

        {/* Payment Modal (inline) */}
        {showPaymentModal && (
          <View style={[styles.modalOverlay, { backgroundColor: "rgba(0,0,0,0.5)" }]}>
            <View style={[styles.modalContent, { backgroundColor: isDark ? zinc[800] : "#fff" }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: PRIMARY }]}>Payment Due</Text>
                <View style={styles.urgentBadge}>
                  <Text style={styles.urgentBadgeText}>URGENT</Text>
                </View>
              </View>

              {/* Invoice Section */}
              <View style={[styles.invoiceSection, { backgroundColor: isDark ? zinc[700] : "#fff", borderWidth: 1, borderColor: isDark ? zinc[600] : zinc[300] }]}>
                <View style={styles.invoiceHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.invoiceTitleText, { color: PRIMARY }]}>PAYMENT INVOICE</Text>
                    <Text style={{ fontSize: 11, color: ON_SURFACE }}>Invoice #: {generateInvoiceNumber()}</Text>
                    <Text style={{ fontSize: 11, color: ON_SURFACE }}>Date: {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ fontSize: 16, fontWeight: "700", color: "#10b981" }}>NexKirana</Text>
                    <Text style={{ fontSize: 10, color: ON_SURFACE }}>Services</Text>
                  </View>
                </View>
                <View style={[styles.divider, { backgroundColor: isDark ? zinc[600] : zinc[300] }]} />
                <View style={{ marginBottom: 8 }}>
                  <Text style={{ fontSize: 11, color: ON_SURFACE }}>BILL TO:</Text>
                  <Text style={{ fontSize: 16, fontWeight: "700", color: PRIMARY }}>{shopkeeperProfile?.name || "Shopkeeper Account"}</Text>
                  {shopkeeperProfile?.shop_name && <Text style={{ fontSize: 14, color: ON_SURFACE }}>{shopkeeperProfile.shop_name}</Text>}
                  <Text style={{ fontSize: 12, color: ON_SURFACE }}>
                    Billing Period: {commissionCycle?.cycleStartDate ? new Date(commissionCycle.cycleStartDate).toLocaleDateString("en-IN") : "N/A"} - {commissionCycle?.cycleEndDate ? new Date(commissionCycle.cycleEndDate).toLocaleDateString("en-IN") : "N/A"}
                  </Text>
                </View>
                <View style={[styles.divider, { backgroundColor: isDark ? zinc[600] : zinc[300] }]} />
                <View style={{ flexDirection: "row", paddingVertical: 10, paddingHorizontal: 12, backgroundColor: isDark ? zinc[800] : zinc[100], borderRadius: 6 }}>
                  <Text style={{ flex: 2, fontSize: 12, fontWeight: "700", color: PRIMARY }}>Description</Text>
                  <Text style={{ flex: 1, fontSize: 12, fontWeight: "700", color: PRIMARY, textAlign: "center" }}>Qty</Text>
                  <Text style={{ flex: 1, fontSize: 12, fontWeight: "700", color: PRIMARY, textAlign: "right" }}>Amount</Text>
                </View>
                <View style={{ flexDirection: "row", paddingVertical: 10, paddingHorizontal: 12 }}>
                  <Text style={{ flex: 2, fontSize: 13, color: PRIMARY }}>Transaction Processing Fees</Text>
                  <Text style={{ flex: 1, fontSize: 13, color: PRIMARY, textAlign: "center" }}>{commissionCycle?.currentCycleOrders || 0}</Text>
                  <Text style={{ flex: 1, fontSize: 13, color: PRIMARY, textAlign: "right" }}>₹{getPaymentBreakdown().transactionFees.toFixed(2)}</Text>
                </View>
                <View style={[styles.divider, { backgroundColor: isDark ? zinc[600] : zinc[300] }]} />
                <View style={{ flexDirection: "row", paddingVertical: 10, paddingHorizontal: 12 }}>
                  <Text style={{ flex: 2, fontSize: 13, fontWeight: "600", color: PRIMARY }}>Subtotal</Text>
                  <Text style={{ flex: 1 }}></Text>
                  <Text style={{ flex: 1, fontSize: 13, fontWeight: "600", color: PRIMARY, textAlign: "right" }}>₹{getPaymentBreakdown().transactionFees.toFixed(2)}</Text>
                </View>
                <View style={{ flexDirection: "row", paddingVertical: 10, paddingHorizontal: 12 }}>
                  <Text style={{ flex: 2, fontSize: 13, color: PRIMARY }}>GST @ 18%</Text>
                  <Text style={{ flex: 1 }}></Text>
                  <Text style={{ flex: 1, fontSize: 13, color: PRIMARY, textAlign: "right" }}>₹{getPaymentBreakdown().gst.toFixed(2)}</Text>
                </View>
                <View style={[styles.divider, { backgroundColor: isDark ? zinc[600] : zinc[300], height: 2 }]} />
                <View style={{ flexDirection: "row", paddingVertical: 12, paddingHorizontal: 12, backgroundColor: isDark ? zinc[800] : zinc[50] }}>
                  <Text style={{ flex: 2, fontSize: 15, fontWeight: "800", color: PRIMARY }}>TOTAL AMOUNT DUE</Text>
                  <Text style={{ flex: 1 }}></Text>
                  <Text style={{ flex: 1, fontSize: 20, fontWeight: "900", color: "#dc2626", textAlign: "right" }}>₹{getPaymentBreakdown().total.toFixed(2)}</Text>
                </View>
                <View style={{ marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: "rgba(0,0,0,0.1)" }}>
                  <Text style={{ fontSize: 11, fontStyle: "italic", color: ON_SURFACE }}>Payment is due within 5 days from the invoice date.</Text>
                  <Text style={{ fontSize: 11, fontStyle: "italic", color: ON_SURFACE }}>Thank you for your business!</Text>
                </View>
                <View style={{ flexDirection: "row", gap: 12, marginTop: 16, justifyContent: "center" }}>
                  <TouchableOpacity style={[styles.invoiceActionBtn, { backgroundColor: "#3b82f6" }]} onPress={handlePrintInvoice}>
                    <Text style={styles.invoiceActionBtnText}>Print Invoice</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.invoiceActionBtn, { backgroundColor: "#10b981" }]} onPress={handleShareInvoice}>
                    <Text style={styles.invoiceActionBtnText}>Share PDF</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* UPI Payment */}
              <Text style={[styles.modalSectionTitle, { color: PRIMARY }]}>Pay Now via UPI</Text>
              {paymentInfo.upi_id && (
                <View style={styles.upiBox}>
                  <Text style={{ flex: 1, fontSize: 14, fontWeight: "600", color: PRIMARY }}>UPI ID: {paymentInfo.upi_id}</Text>
                  <TouchableOpacity style={styles.copyBtn} onPress={() => copyToClipboard(paymentInfo.upi_id, "UPI ID")}>
                    <Text style={styles.copyBtnText}>Copy</Text>
                  </TouchableOpacity>
                </View>
              )}
              {paymentInfo.bank_account && (
                <View style={[styles.bankBox, { backgroundColor: isDark ? zinc[700] : zinc[100] }]}>
                  <Text style={{ fontSize: 14, fontWeight: "600", marginBottom: 8, color: PRIMARY }}>Bank Transfer Details:</Text>
                  <View style={{ flexDirection: "row", marginBottom: 4 }}>
                    <Text style={{ fontSize: 13, color: ON_SURFACE, marginRight: 8 }}>Account Holder:</Text>
                    <Text style={{ fontSize: 13, color: PRIMARY }}>{paymentInfo.account_holder}</Text>
                  </View>
                  {paymentInfo.bank_name && (
                    <View style={{ flexDirection: "row", marginBottom: 4 }}>
                      <Text style={{ fontSize: 13, color: ON_SURFACE, marginRight: 8 }}>Bank Name:</Text>
                      <Text style={{ fontSize: 13, color: PRIMARY }}>{paymentInfo.bank_name}</Text>
                    </View>
                  )}
                  <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 4 }}>
                    <Text style={{ fontSize: 13, color: ON_SURFACE, marginRight: 8 }}>Account No:</Text>
                    <Text style={{ fontSize: 13, color: PRIMARY, flex: 1 }}>{paymentInfo.bank_account}</Text>
                    <TouchableOpacity style={styles.copyBtn} onPress={() => copyToClipboard(paymentInfo.bank_account, "Account Number")}>
                      <Text style={styles.copyBtnText}>Copy</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Text style={{ fontSize: 13, color: ON_SURFACE, marginRight: 8 }}>IFSC Code:</Text>
                    <Text style={{ fontSize: 13, color: PRIMARY, flex: 1 }}>{paymentInfo.ifsc_code}</Text>
                    <TouchableOpacity style={styles.copyBtn} onPress={() => copyToClipboard(paymentInfo.ifsc_code, "IFSC Code")}>
                      <Text style={styles.copyBtnText}>Copy</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              <View style={{ alignItems: "center", marginVertical: 16 }}>
                <Image
                  source={{
                    uri: paymentInfo.qr_code || `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=upi://pay?pa=${paymentInfo.upi_id}&pn=NexKirana&am=${getPaymentBreakdown().total.toFixed(2)}&cu=INR&tn=NexKirana Payment`,
                  }}
                  style={{ width: 120, height: 120, marginBottom: 8 }}
                  resizeMode="contain"
                />
                <Text style={{ fontSize: 12, color: ON_SURFACE }}>Scan with any UPI app</Text>
              </View>
              <TouchableOpacity
                style={[styles.payBtn, { backgroundColor: paymentStatus === "pending" ? "#9ca3af" : "#059669" }]}
                onPress={handleUpiPayment}
                disabled={paymentStatus === "pending"}
              >
                <Text style={styles.payBtnText}>
                  {paymentStatus === "pending" ? "Payment Pending..." : `Pay ₹${getPaymentBreakdown().total.toFixed(2)}`}
                </Text>
              </TouchableOpacity>
              {(paymentStatus === "input_required" || paymentStatus === "pending") && (
                <View style={styles.txnContainer}>
                  <Text style={{ fontSize: 14, fontWeight: "500", marginBottom: 8, color: PRIMARY }}>Enter Transaction ID / Reference No:</Text>
                  <TextInput
                    style={[styles.txnInput, { backgroundColor: isDark ? zinc[700] : "#fff", color: PRIMARY, borderColor: isDark ? zinc[600] : zinc[300] }]}
                    placeholder="e.g. T23081912345"
                    placeholderTextColor={isDark ? zinc[500] : zinc[400]}
                    value={transactionId}
                    onChangeText={setTransactionId}
                    editable={paymentStatus !== "pending"}
                  />
                  {paymentStatus === "input_required" && (
                    <TouchableOpacity
                      style={[styles.submitBtn, { backgroundColor: isSubmittingPayment ? "#9ca3af" : "#2563eb" }]}
                      onPress={handleSubmitPayment}
                      disabled={isSubmittingPayment}
                    >
                      <Text style={styles.submitBtnText}>{isSubmittingPayment ? "Submitting..." : "Submit Payment Details"}</Text>
                    </TouchableOpacity>
                  )}
                  {paymentStatus === "pending" && (
                    <View style={{ padding: 12, backgroundColor: "rgba(245, 158, 11, 0.1)", borderRadius: 8, marginTop: 8 }}>
                      <Text style={{ color: "#f59e0b", textAlign: "center", fontWeight: "600" }}>Payment submitted. Waiting for Admin Approval.</Text>
                    </View>
                  )}
                </View>
              )}
              <TouchableOpacity style={[styles.closeBtn, { backgroundColor: "#6b7280" }]} onPress={() => setShowPaymentModal(false)}>
                <Text style={styles.closeBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.5,
  },

  welcomeSection: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 16,
  },
  welcomeSub: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 14,
    marginBottom: 4,
  },
  welcomeTitle: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.5,
  },

  bentoGrid: {
    paddingHorizontal: 16,
    gap: 12,
  },

  fullWidth: {
    width: "100%",
  },
  halfCard: {
    flex: 1,
    minHeight: 160,
    justifyContent: "space-between",
  },

  growthBadge: {
    backgroundColor: `${MINT}33`,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  growthBadgeText: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 12,
    letterSpacing: 0.5,
    fontWeight: "500",
    color: "#009668",
  },

  revenueValue: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.5,
    marginTop: 12,
  },

  profitValue: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 20,
    fontWeight: "700",
  },

  progressTrack: {
    width: "100%",
    backgroundColor: SURFACE_HIGH,
    height: 8,
    borderRadius: 9999,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 9999,
  },

  customerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#131b2e",
    alignItems: "center",
    justifyContent: "center",
  },

  productRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 56,
    paddingBottom: 8,
    marginBottom: 12,
  },
  productRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: SURFACE_HIGH,
  },
  productImagePlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 4,
    backgroundColor: SURFACE,
    alignItems: "center",
    justifyContent: "center",
  },

  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },

  quickPayBtn: {
    width: "100%",
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  quickPayBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },

  finStat: {
    flex: 1,
    alignItems: "center",
  },
  finStatLabel: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 12,
    fontWeight: "500",
    marginBottom: 4,
    textAlign: "center",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    color: ON_SURFACE,
  },
  finStatValue: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  viewDetailsBtn: {
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    alignItems: "center",
  },
  viewDetailsBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },

  tierRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.05)",
    gap: 16,
  },
  tierBadge: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  tierBadgeText: {
    fontSize: 8,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  tierTitle: {
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 4,
  },

  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalContent: {
    width: "100%",
    maxHeight: "90%",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
  urgentBadge: {
    backgroundColor: "#dc2626",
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
  modalSectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
    marginTop: 16,
    marginBottom: 12,
  },

  invoiceSection: {
    marginTop: 8,
    marginBottom: 16,
    borderRadius: 12,
    padding: 16,
  },
  invoiceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  invoiceTitleText: {
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  divider: {
    height: 1,
    marginVertical: 12,
  },

  upiBox: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    backgroundColor: "rgba(5, 150, 105, 0.1)",
    borderRadius: 8,
    marginBottom: 12,
  },
  copyBtn: {
    backgroundColor: "#059669",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  copyBtnText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
  },
  bankBox: {
    width: "100%",
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },

  payBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  payBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },

  txnContainer: {
    width: "100%",
    marginTop: 16,
    padding: 12,
    backgroundColor: "rgba(0,0,0,0.02)",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.05)",
  },
  txnInput: {
    height: 48,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
    fontSize: 16,
  },
  submitBtn: {
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  submitBtnText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 15,
  },

  closeBtn: {
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 8,
    alignItems: "center",
  },
  closeBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },

  invoiceActionBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
  },
  invoiceActionBtnText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },
});
