import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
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
import OrderCard from "../components/orderscard";

const MyOrdersScreen = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [token, setToken] = useState(null);
  const [userId, setUserId] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const socketRef = useRef(null);

  // New state for Delivery Mode separation
  const [deliveryMode, setDeliveryMode] = useState("delivery"); // 'delivery' | 'pickup'
  const [selectedTab, setSelectedTab] = useState("all"); // 'all', 'pending', 'completed', 'cancelled'

  // Sort orders function - newest orders at top
  const sortOrders = (ordersList) => {
    return ordersList.sort((a, b) => {
      // Sort by creation date - newest first (most recent orders at top)
      return (
        new Date(b.created_at || b.date || 0) -
        new Date(a.created_at || a.date || 0)
      );
    });
  };

  // Helper to determine if an order is Pickup or Delivery
  const isPickupOrder = (order) => {
    // Determine pickup vs delivery using backend fields and fallbacks
    const deliveryType = (order.delivery_type || "").toLowerCase();

    if (
      deliveryType === "click_and_collect" ||
      deliveryType === "store_pickup"
    ) {
      return true;
    }

    if (deliveryType === "home_delivery") {
      return false;
    }

    // has_timer flag (pickup orders have has_timer = 1)
    if (order.has_timer === 1 || order.has_timer === true) return true;
    if (
      order.has_timer === 0 ||
      order.has_timer === false ||
      order.has_timer === null
    )
      return false;

    // Fallback: check legacy fields for backward compatibility
    const deliveryMode = (order.delivery_mode || "").toLowerCase();
    const orderType = (order.order_type || "").toLowerCase();
    const method = (order.delivery_method || order.type || "").toLowerCase();

    const isPickup =
      deliveryMode.includes("pickup") ||
      deliveryMode.includes("takeaway") ||
      deliveryMode.includes("collection") ||
      orderType.includes("pickup") ||
      method.includes("pickup") ||
      method.includes("takeaway") ||
      method.includes("collection");

    return isPickup;
  };

  // Filter orders by delivery mode AND status
  const getFilteredOrders = () => {
    // 1. First filter by the selected delivery mode (Home Delivery vs Pickup)
    const modeFiltered = orders.filter((order) => {
      const isPickup = isPickupOrder(order);
      return deliveryMode === "pickup" ? isPickup : !isPickup;
    });

    // 2. Then filter by the status tab
    switch (selectedTab) {
      case "pending":
        return modeFiltered.filter((order) => order.status === "Pending");
      case "completed":
        return modeFiltered.filter((order) => order.status === "Completed");
      case "cancelled":
        return modeFiltered.filter((order) => order.status === "Cancelled");
      default:
        return modeFiltered;
    }
  };

  // Get order counts for tabs (dynamically based on selected delivery mode)
  const getOrderCounts = () => {
    // Filter base set by mode first
    const modeFiltered = orders.filter((order) => {
      const isPickup = isPickupOrder(order);
      return deliveryMode === "pickup" ? isPickup : !isPickup;
    });

    return {
      all: modeFiltered.length,
      pending: modeFiltered.filter((order) => order.status === "Pending")
        .length,
      completed: modeFiltered.filter((order) => order.status === "Completed")
        .length,
      cancelled: modeFiltered.filter((order) => order.status === "Cancelled")
        .length,
    };
  };

  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  const styles = getStyles(isDark);

  const BACKEND_URL =
    Constants.expoConfig?.extra?.BACKEND_URL ||
    process.env.EXPO_PUBLIC_BACKEND_URL ||
    "https://nexbackend.onrender.com";

  // Load token from AsyncStorage
  useEffect(() => {
    const getAuth = async () => {
      try {
        const storedToken = await SecureStore.getItemAsync("shopkeeperToken");
        const storedUserId = await AsyncStorage.getItem("userId");
        if (storedToken) setToken(storedToken);
        if (storedUserId) setUserId(storedUserId);
      } catch (_e) {
        // Failed to load token/userId
      }
    };
    getAuth();
  }, []);

  // Fetch initial orders
  const [verificationStatus, setVerificationStatus] = useState(null);

  const fetchOrders = useCallback(async () => {
    if (!token || !userId) return;
    try {
      logger.log(
        "Fetching orders from:",
        `${BACKEND_URL}/api/shopkeeper/orders`,
      );
      const res = await fetch(`${BACKEND_URL}/api/shopkeeper/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      logger.log(
        "Orders response status:",
        res.status,
        "data:",
        JSON.stringify(data).slice(0, 200),
      );

      // Handle verification status errors
      if (res.status === 403) {
        setVerificationStatus(data.verification_status || "pending");
        setLoading(false);
        return;
      }

      if (data.success) {
        setVerificationStatus("approved");
        logger.log("Orders fetched:", data.orders?.length || 0);
        // Normalize each order to match backend response structure
        const normalizedOrders = Array.isArray(data.orders)
          ? data.orders.map((order) => {
              const normalized = {
                ...order,
                id: order.order_id || order.id,
                // Ensure total_amount is rounded to 1 decimal as a number
                total_amount:
                  Math.round((order.total_amount || order.total || 0) * 10) /
                  10,
                customer: {
                  name: order.customer_name,
                  phone: order.customer_phone,
                  email: order.customer_email,
                  address: order.delivery_address,
                },
                // Parse items if it's a JSON string, otherwise use as array
                items:
                  typeof order.items === "string"
                    ? JSON.parse(order.items)
                    : Array.isArray(order.items)
                      ? order.items
                      : [],
              };

              // Log order details for debugging
              console.log(`📦 Order ${normalized.id}:`, {
                delivery_type: normalized.delivery_type,
                has_timer: normalized.has_timer,
                order_type: normalized.order_type,
                status: normalized.status,
              });

              return normalized;
            })
          : [];
        setOrders(sortOrders(normalizedOrders));
        console.log("🔥 REFRESHED - Orders count:", normalizedOrders.length);
      }
    } catch (_err) {
      logger.error("Fetch orders error:", _err);
    } finally {
      setLoading(false);
    }
  }, [BACKEND_URL, token, userId]);

  // Fetch orders on mount only
  useEffect(() => {
    fetchOrders();
  }, [token, userId]);

  // Setup Socket.IO connection using socket service
  useEffect(() => {
    if (!token || !userId) return;

    // Import and use socket service
    import("../../services/socket").then(({ default: socketService }) => {
      logger.info("Connecting shopkeeper socket service");

      // Connect socket service
      socketService.connect().then(() => {
        const status = socketService.getConnectionStatus();
        setSocketConnected(status.connected);
        logger.info("Socket service connected:", status);
      });

      // Listen for new orders
      const handleNewOrder = (order) => {
        logger.info("Socket: NEW ORDER received via socket!");
        logger.info(
          "Socket: Order data:",
          JSON.stringify(order).substring(0, 200),
        );
        logger.info("Socket: Order ID:", order.orderId || order.id);

        const normalizedOrder = {
          ...order,
          id: order.orderId || order.order_id || order.id,
          // Ensure real-time orders also have rounded total_amount (1 decimal)
          total_amount:
            Math.round((order.total_amount || order.total || 0) * 10) / 10,
          customer: {
            name: order.customer_name,
            phone: order.customer_phone,
            email: order.customer_email,
            address: order.delivery_address || order.address,
          },
          // Parse items if it's a JSON string, otherwise use as array
          items:
            typeof order.items === "string"
              ? JSON.parse(order.items)
              : Array.isArray(order.items)
                ? order.items
                : [],
        };

        setOrders((prev) => {
          logger.info("Socket: Current orders count:", prev.length);
          // Avoid duplicates
          const exists = prev.some(
            (o) => Number(o.id) === Number(normalizedOrder.id),
          );
          if (exists) {
            logger.warn("Socket: Order already exists, skipping");
            return prev;
          }

          const newOrders = sortOrders([normalizedOrder, ...prev]);
          logger.info(
            "Socket: Added new order, total count:",
            newOrders.length,
          );
          return newOrders;
        });

        // Show alert for new order
        Alert.alert("New Order!", `Order #${normalizedOrder.id} received`);
      };

      // Listen for order status updates
      const handleOrderStatusUpdate = ({
        orderId,
        status,
        cancelled_by,
        cancellation_reason,
      }) => {
        logger.info(
          "Socket: Order status update received - orderId:",
          orderId,
          "status:",
          status,
        );

        setOrders((prev) => {
          const updated = prev.map((o) =>
            Number(o.id) === Number(orderId)
              ? {
                  ...o,
                  status,
                  cancelled_by: cancelled_by || o.cancelled_by,
                  cancellation_reason:
                    cancellation_reason || o.cancellation_reason,
                }
              : o,
          );
          return sortOrders(updated);
        });

        // Show notification for cancelled orders
        if (status === "Cancelled") {
          logger.info("Socket: Showing cancellation alert for order", orderId);
          const reasonText = cancellation_reason
            ? `\nReason: ${cancellation_reason}`
            : "";
          Alert.alert(
            "Order Cancelled",
            `Order #${orderId} has been cancelled by the customer.${reasonText}`,
          );
        }
      };

      // Register listeners - listen to BOTH event names for compatibility
      socketService.on("newOrderReceived", handleNewOrder);
      socketService.on("newOrder", handleNewOrder); // Backend emits this
      socketService.on("orderCreated", handleNewOrder); // Backend also emits this
      socketService.on("orderStatusUpdated", handleOrderStatusUpdate);
      socketService.on("orderStatusUpdate", handleOrderStatusUpdate); // Backend emits this

      // Monitor connection status
      const statusInterval = setInterval(() => {
        const status = socketService.getConnectionStatus();
        setSocketConnected(status.connected);
      }, 5000);

      // Cleanup
      return () => {
        clearInterval(statusInterval);
        socketService.off("newOrderReceived", handleNewOrder);
        socketService.off("newOrder", handleNewOrder);
        socketService.off("orderCreated", handleNewOrder);
        socketService.off("orderStatusUpdated", handleOrderStatusUpdate);
        socketService.off("orderStatusUpdate", handleOrderStatusUpdate);
      };
    });
  }, [token, userId]);

  // Pull to refresh handler
  const onRefresh = useCallback(async () => {
    // 🆕 CLEAR OLD STATE FIRST to force fresh data
    setOrders([]);
    setRefreshing(true);
    await fetchOrders();
    setRefreshing(false);
  }, [fetchOrders]);

  // Auto-refresh every 30 seconds as fallback
  useEffect(() => {
    if (!token || !userId) return;

    const interval = setInterval(() => {
      if (!socketConnected) {
        logger.info("Auto-refreshing orders (socket disconnected)");
        fetchOrders();
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [token, userId, socketConnected]);

  if (!token || !userId) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={[styles.title, { marginTop: 40, color: "red" }]}>
          You are not logged in. Please sign in to view your orders.
        </Text>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator
          size="large"
          color={isDark ? "#38bdf8" : "#2563eb"}
        />
      </SafeAreaView>
    );
  }

  if (verificationStatus && verificationStatus !== "approved") {
    return (
      <SafeAreaView style={styles.container}>
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            padding: 24,
          }}
        >
          <Text style={{ fontSize: 48, marginBottom: 16 }}>
            {verificationStatus === "pending" ? "..." : "X"}
          </Text>
          <Text
            style={[styles.title, { textAlign: "center", marginBottom: 12 }]}
          >
            {verificationStatus === "pending"
              ? "Verification Pending"
              : "Account Not Verified"}
          </Text>
          <Text
            style={{
              fontSize: 15,
              color: isDark ? "#9ca3af" : "#6b7280",
              textAlign: "center",
              lineHeight: 22,
            }}
          >
            {verificationStatus === "pending"
              ? "Your account is awaiting admin approval. You will be able to receive orders once verified."
              : "Your account verification was denied. Please contact support for assistance."}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // Handler for verifying pickup code
  const handleVerifyPickupCode = async (orderId, pickupCode) => {
    const numericOrderId = Number(orderId);

    console.log(
      `🔑 Shopkeeper: Verifying pickup code for order ${numericOrderId}, code: ${pickupCode}`,
    );
    console.log(
      `🔑 Shopkeeper: Order ID type: ${typeof orderId}, Numeric: ${numericOrderId}`,
    );

    try {
      console.log(`📡 Shopkeeper: Sending verify-pickup request to backend...`);
      console.log(
        `📡 Shopkeeper: URL: ${BACKEND_URL}/api/shopkeeper/orders/${numericOrderId}/verify-pickup`,
      );
      console.log(`📡 Shopkeeper: Payload: { pickup_code: "${pickupCode}" }`);

      const res = await fetch(
        `${BACKEND_URL}/api/shopkeeper/orders/${numericOrderId}/verify-pickup`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ pickup_code: pickupCode }),
        },
      );

      console.log(`📡 Shopkeeper: Response status: ${res.status}`);
      const data = await res.json();
      console.log(
        `📡 Shopkeeper: Response data:`,
        JSON.stringify(data, null, 2),
      );

      if (res.ok && data.success) {
        console.log(
          `✅ Shopkeeper: Pickup verified successfully for order ${numericOrderId}`,
        );
        console.log(
          `✅ Shopkeeper: Points awarded: ${data.points_awarded}, Was on time: ${data.was_on_time}`,
        );

        // Find the order to check if it's home delivery
        const completedOrder = orders.find(
          (o) => Number(o.id) === numericOrderId,
        );
        const isHomeDelivery =
          completedOrder?.delivery_mode === "delivery" ||
          completedOrder?.order_type === "delivery";

        console.log(
          `✅ Shopkeeper: Order type check - isHomeDelivery: ${isHomeDelivery}`,
        );

        setOrders((prev) => {
          const updated = prev.map((o) =>
            Number(o.id) === numericOrderId ? { ...o, status: "Completed" } : o,
          );
          return sortOrders(updated);
        });

        // Show appropriate message based on order type
        if (isHomeDelivery) {
          Alert.alert("Success", "Order completed");
        } else {
          Alert.alert(
            "Success",
            data.message || "Order completed successfully",
          );
        }
      } else {
        console.error(
          `❌ Shopkeeper: Pickup verification failed:`,
          data.message,
        );
        Alert.alert(
          "Error",
          data.message || "Invalid pickup code. Please check and try again.",
        );
      }
    } catch (err) {
      console.error(
        `❌ Shopkeeper: Network error during pickup verification:`,
        err,
      );
      logger.error("Verify pickup code error:", err);
      Alert.alert(
        "Error",
        "Network error. Please check your connection and try again.",
      );
    }
  };

  // Handler for status change
  const handleStatusChange = async (
    orderId,
    newStatus,
    cancellationReason = null,
  ) => {
    if (newStatus !== "Cancelled") {
      Alert.alert(
        "Error",
        "Only 'Cancelled' status change is allowed. Use pickup code to mark as completed.",
      );
      return;
    }

    const numericId = Number(orderId);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      Alert.alert("Error", `Invalid order ID: ${orderId}`);
      return;
    }

    setOrders((prev) => {
      const updated = prev.map((o) =>
        Number(o.id) === numericId
          ? {
              ...o,
              status: newStatus,
              cancelled_by: "shopkeeper",
              cancellation_reason: cancellationReason,
            }
          : o,
      );
      return sortOrders(updated);
    });

    Alert.alert("Order Cancelled", "Order has been cancelled.");

    try {
      const res = await fetch(
        `${BACKEND_URL}/api/shopkeeper/orders/${numericId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status: newStatus,
            cancellation_reason: cancellationReason,
          }),
        },
      );
      const data = await res.json();
      if (!data.success) {
        Alert.alert("Error", data.message || "Failed to update status");
      }
    } catch (_err) {
      Alert.alert("Error", "Failed to update status");
    }
  };

  const renderItem = ({ item }) => {
    const isDeliveryOrder = !isPickupOrder(item);

    return (
      <View>
        <OrderCard
          order={item}
          onStatusChange={handleStatusChange}
          onDeliverWithCode={handleVerifyPickupCode}
        />
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[isDark ? "#38bdf8" : "#2563eb"]}
            tintColor={isDark ? "#38bdf8" : "#2563eb"}
          />
        }
      >
        <View style={styles.headerRow}>
          <Text style={styles.title}>My Orders</Text>
          <View
            style={[
              styles.connectionBadge,
              { backgroundColor: socketConnected ? "#dcfce7" : "#fef2f2" },
            ]}
          >
            <View
              style={[
                styles.connectionDot,
                { backgroundColor: socketConnected ? "#22c55e" : "#ef4444" },
              ]}
            />
            <Text
              style={[
                styles.connectionText,
                { color: socketConnected ? "#16a34a" : "#dc2626" },
              ]}
            >
              {socketConnected ? "Live" : "Offline"}
            </Text>
          </View>
        </View>

        {/* Delivery Mode Toggle */}
        <View style={styles.modeContainer}>
          <TouchableOpacity
            style={[
              styles.modeButton,
              deliveryMode === "delivery" && styles.modeButtonActive,
            ]}
            onPress={() => setDeliveryMode("delivery")}
          >
            <Text
              style={[
                styles.modeText,
                deliveryMode === "delivery" && styles.modeTextActive,
              ]}
            >
              Home Delivery
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.modeButton,
              deliveryMode === "pickup" && styles.modeButtonActive,
            ]}
            onPress={() => setDeliveryMode("pickup")}
          >
            <Text
              style={[
                styles.modeText,
                deliveryMode === "pickup" && styles.modeTextActive,
              ]}
            >
              Store Pickup
            </Text>
          </TouchableOpacity>
        </View>

        {/* Order Status Tabs */}
        <View style={styles.tabsContainer}>
          {[
            { key: "all", label: "All", count: getOrderCounts().all },
            {
              key: "pending",
              label: "Pending",
              count: getOrderCounts().pending,
            },
            {
              key: "completed",
              label: "Done",
              count: getOrderCounts().completed,
            },
            {
              key: "cancelled",
              label: "Cancel",
              count: getOrderCounts().cancelled,
            },
          ].map((tab) => (
            <TouchableOpacity
              key={tab.key}
              style={[
                styles.tab,
                {
                  backgroundColor:
                    selectedTab === tab.key
                      ? isDark
                        ? "#3b82f6"
                        : "#dbeafe"
                      : isDark
                        ? "#374151"
                        : "#f3f4f6",
                  borderColor:
                    selectedTab === tab.key
                      ? "#3b82f6"
                      : isDark
                        ? "#4b5563"
                        : "#d1d5db",
                },
              ]}
              onPress={() => setSelectedTab(tab.key)}
            >
              <Text
                style={[
                  styles.tabText,
                  {
                    color:
                      selectedTab === tab.key
                        ? isDark
                          ? "#fff"
                          : "#1e40af"
                        : isDark
                          ? "#d1d5db"
                          : "#6b7280",
                  },
                ]}
              >
                {tab.label}
              </Text>
              <Text
                style={[
                  styles.tabCount,
                  {
                    color:
                      selectedTab === tab.key
                        ? isDark
                          ? "#e0e7ff"
                          : "#3730a3"
                        : isDark
                          ? "#9ca3af"
                          : "#9ca3af",
                  },
                ]}
              >
                {tab.count}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Filtered Orders List */}
        <View style={styles.ordersSection}>
          <FlatList
            data={getFilteredOrders()}
            keyExtractor={(item, idx) =>
              item && item.id !== undefined && item.id !== null
                ? item.id.toString()
                : `order-${idx}`
            }
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            scrollEnabled={false}
            nestedScrollEnabled={true}
            ListEmptyComponent={() => (
              <View style={styles.emptyContainer}>
                <Text
                  style={[
                    styles.emptyText,
                    { color: isDark ? "#9ca3af" : "#6b7280" },
                  ]}
                >
                  {selectedTab === "all"
                    ? `No ${deliveryMode === "pickup" ? "pickup" : "delivery"} orders found`
                    : `No ${selectedTab} ${deliveryMode === "pickup" ? "pickup" : "delivery"} orders`}
                </Text>
              </View>
            )}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const getStyles = (isDark) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: isDark ? "#0a0a0a" : "#fff" },
    headerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 16,
      marginTop: 20,
      marginBottom: 16,
    },
    title: {
      fontSize: 26,
      fontWeight: "bold",
      color: isDark ? "#fff" : "#000",
    },
    connectionBadge: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
      gap: 6,
    },
    connectionDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    connectionText: {
      fontSize: 12,
      fontWeight: "600",
    },
    // New Styles for Delivery Mode Toggle
    modeContainer: {
      flexDirection: "row",
      marginHorizontal: 16,
      marginBottom: 16,
      backgroundColor: isDark ? "#1f2937" : "#e5e7eb",
      borderRadius: 12,
      padding: 4,
    },
    modeButton: {
      flex: 1,
      paddingVertical: 8,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 8,
    },
    modeButtonActive: {
      backgroundColor: isDark ? "#374151" : "#fff",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 2,
      elevation: 2,
    },
    modeText: {
      fontSize: 14,
      fontWeight: "600",
      color: isDark ? "#9ca3af" : "#6b7280",
    },
    modeTextActive: {
      color: isDark ? "#fff" : "#111827",
      fontWeight: "700",
    },
    // End New Styles
    tabsContainer: {
      flexDirection: "row",
      paddingHorizontal: 16,
      marginBottom: 16,
      gap: 8,
    },
    tab: {
      flex: 1,
      paddingVertical: 10,
      paddingHorizontal: 4,
      borderRadius: 8,
      borderWidth: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    tabText: {
      fontSize: 11,
      fontWeight: "600",
      marginBottom: 2,
      textAlign: "center",
    },
    tabCount: {
      fontSize: 13,
      fontWeight: "700",
      textAlign: "center",
    },
    ordersSection: {
      flex: 1,
      paddingHorizontal: 16,
      paddingBottom: 20,
    },
    sectionTitle: {
      fontSize: 18,
      fontWeight: "600",
      marginBottom: 12,
      color: isDark ? "#fff" : "#000",
    },
    listContent: { paddingBottom: 24 },
    emptyContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 40,
    },
    emptyText: {
      fontSize: 16,
      fontStyle: "italic",
    },
  });

export default MyOrdersScreen;