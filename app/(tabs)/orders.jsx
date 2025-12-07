import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    useColorScheme,
    View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { io } from "socket.io-client";

import OrderCard from "../components/orderscard";



// Compact Timer Component for Active Orders
const CompactOrderTimer = ({ order, onStopTimer, onTimerExpired, isDark }) => {
  const [timeLeft, setTimeLeft] = useState(420); // 7 minutes in seconds
  const [stopCode, setStopCode] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [hasExpired, setHasExpired] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    // Get timer from backend or use default 7 minutes
    if (order.timer_duration !== undefined) {
      setTimeLeft(order.timer_duration);
      // If timer is already 0 (expired), set as expired immediately
      if (order.timer_duration === 0) {
        setIsActive(false);
        setHasExpired(true);
      }
    }
  }, [order.timer_duration]);

  useEffect(() => {
    let interval = null;
    if (isActive && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft(timeLeft => timeLeft - 1);
      }, 1000);
    } else if (timeLeft === 0 && !hasExpired) {
      setIsActive(false);
      setHasExpired(true);
      
      // Timer expired - immediately remove from active timers and show as regular pending order
      if (onTimerExpired) {
        onTimerExpired(order.id);
      }
      
      Alert.alert(
        "Timer Expired", 
        "The 7-minute pickup timer has expired. Customer will receive reduced rewards if they pick up now.",
        [{ text: "OK" }]
      );
    }
    return () => clearInterval(interval);
  }, [isActive, timeLeft, hasExpired, order.id, onTimerExpired]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleStopTimer = () => {
    if (!stopCode.trim()) {
      Alert.alert("Error", "Please enter the pickup code");
      return;
    }
    
    // Verify stop code with backend
    onStopTimer(order.id, stopCode.trim());
  };

  const timerStyles = getCompactTimerStyles(isDark);

  return (
    <View style={timerStyles.container}>
      {/* Compact Header */}
      <TouchableOpacity 
        style={timerStyles.header}
        onPress={() => setShowDetails(!showDetails)}
        activeOpacity={0.7}
      >
        <View style={timerStyles.headerLeft}>
          <View style={timerStyles.orderRow}>
            <Text style={timerStyles.orderCode}>{order.order_code || order.id}</Text>
            {timeLeft <= 60 && (
              <View style={timerStyles.urgentBadge}>
                <Text style={timerStyles.urgentText}>URGENT</Text>
              </View>
            )}
          </View>
          <Text style={[timerStyles.customerName, { 
            color: timeLeft <= 60 ? '#dc2626' : (isDark ? "#e5e7eb" : "#374151")
          }]}>
            👤 {order.customer?.name || 'N/A'}
          </Text>
          <Text style={timerStyles.customerPhone}>📞 {order.customer?.phone || ''}</Text>
        </View>
        <View style={timerStyles.headerRight}>
          <Text style={[timerStyles.timer, { color: timeLeft <= 60 ? '#dc2626' : '#059669' }]}>
            {formatTime(timeLeft)}
          </Text>
          <Text style={timerStyles.expandIcon}>{showDetails ? '▼' : '▶'}</Text>
        </View>
      </TouchableOpacity>

      {/* Expandable Details */}
      {showDetails && (
        <View style={timerStyles.details}>
          <View style={timerStyles.infoRow}>
            <Text style={timerStyles.label}>Amount:</Text>
            <Text style={timerStyles.value}>₹{order.total_amount || 0}</Text>
          </View>
          <Text style={timerStyles.address} numberOfLines={2}>
            📍 {order.customer?.landmark || 'N/A'}, {order.customer?.subLocality || 'Area'} - {order.customer?.pincode || 'PIN'}
          </Text>
          
          <View style={timerStyles.actionSection}>
            <TextInput
              style={timerStyles.codeInput}
              value={stopCode}
              onChangeText={setStopCode}
              placeholder="Pickup code"
              placeholderTextColor={isDark ? '#9ca3af' : '#6b7280'}
              maxLength={6}
              keyboardType="numeric"
            />
            <TouchableOpacity
              style={[timerStyles.stopButton, { opacity: !stopCode.trim() ? 0.5 : 1 }]}
              onPress={handleStopTimer}
              disabled={!stopCode.trim()}
            >
              <Text style={timerStyles.stopButtonText}>PICKUP</Text>
            </TouchableOpacity>

          </View>
        </View>
      )}
    </View>
  );
};



const CustomerOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(null);
  const [userId, setUserId] = useState(null);
  const [activeTimerOrders, setActiveTimerOrders] = useState([]);

  const [selectedTab, setSelectedTab] = useState('all'); // 'all', 'pending', 'delivered', 'cancelled'


  // Sort orders function
  const sortOrders = (ordersList) => {
    return ordersList.sort((a, b) => {
      // Priority order: Delivered/Cancelled first, then Pending
      const statusPriority = { 'Delivered': 0, 'Cancelled': 1, 'Pending': 2 };
      const aPriority = statusPriority[a.status] || 3;
      const bPriority = statusPriority[b.status] || 3;
      
      if (aPriority !== bPriority) {
        return aPriority - bPriority;
      }
      
      // Within same status, sort by creation date (newest first)
      return new Date(b.created_at || b.date || 0) - new Date(a.created_at || a.date || 0);
    });
  };

  // Filter orders by status
  const getFilteredOrders = () => {
    switch (selectedTab) {
      case 'pending':
        return orders.filter(order => order.status === 'Pending');
      case 'delivered':
        return orders.filter(order => order.status === 'Delivered');
      case 'cancelled':
        return orders.filter(order => order.status === 'Cancelled');
      default:
        return orders;
    }
  };

  // Get order counts for tabs
  const getOrderCounts = () => {
    return {
      all: orders.length,
      pending: orders.filter(order => order.status === 'Pending').length,
      delivered: orders.filter(order => order.status === 'Delivered').length,
      cancelled: orders.filter(order => order.status === 'Cancelled').length,
    };
  };

  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  const styles = getStyles(isDark);

  const BACKEND_URL = Constants.expoConfig?.extra?.BACKEND_URL;



  // Load token from AsyncStorage
  useEffect(() => {
    const getAuth = async () => {
      try {
        const storedToken = await AsyncStorage.getItem("token");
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
  const fetchOrders = useCallback(async () => {
    if (!token || !userId) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/shopkeeper/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        // Normalize each order to match backend response structure
        const normalizedOrders = Array.isArray(data.orders)
          ? data.orders.map((order) => {
              return {
                ...order,
                id: order.order_id || order.id,
                customer: {
                  name: order.customer_name,
                  phone: order.customer_phone,
                  email: order.customer_email,
                  address: order.delivery_address,
                },
                // Parse items if it's a JSON string, otherwise use as array
                items: typeof order.items === 'string' 
                  ? JSON.parse(order.items) 
                  : Array.isArray(order.items) ? order.items : [],
              };
            })
          : [];
        setOrders(sortOrders(normalizedOrders));
        
        // Filter orders that need timer (Pending status)
        const timerOrders = normalizedOrders.filter(order => 
          order.status === 'Pending' && order.has_timer
        );
        setActiveTimerOrders(timerOrders);
      }
    } catch (_err) {
      Alert.alert("Error", "Cannot fetch orders from server.");
    } finally {
      setLoading(false);
    }
  }, [BACKEND_URL, token, userId]);

  // Setup Socket.IO connection
  useEffect(() => {
    if (!token) return;
    const socket = io(BACKEND_URL, { transports: ["websocket"], auth: { token } });

    socket.on("newOrder", (order) => {
      const normalizedOrder = {
        ...order,
        id: order.order_id || order.id,
        customer: {
          name: order.customer_name,
          phone: order.customer_phone,
          email: order.customer_email,
          address: order.delivery_address,
        },
        // Parse items if it's a JSON string, otherwise use as array
        items: typeof order.items === 'string' 
          ? JSON.parse(order.items) 
          : Array.isArray(order.items) ? order.items : [],
      };
      setOrders((prev) => [normalizedOrder, ...prev]);
      
      // Add to timer orders if it has timer
      if (normalizedOrder.status === 'Pending' && normalizedOrder.has_timer) {
        setActiveTimerOrders((prev) => [normalizedOrder, ...prev]);
      }

    });

    socket.on("orderStatusUpdate", ({ orderId, status }) => {
      setOrders((prev) =>
        prev.map((o) =>
          Number(o.id) === Number(orderId) ? { ...o, status } : o
        )
      );
      
      // Remove from timer orders if status changed from Pending
      if (status !== 'Pending') {
        setActiveTimerOrders((prev) => 
          prev.filter(o => Number(o.id) !== Number(orderId))
        );
      }
    });

    socket.on("connect_error", (err) => {});

    return () => socket.disconnect();
  }, [BACKEND_URL, token]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  if (!token || !userId) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={[styles.title, { marginTop: 40, color: 'red' }]}>You are not logged in. Please sign in to view your orders.</Text>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color={isDark ? "#38bdf8" : "#2563eb"} />
      </SafeAreaView>
    );
  }

  if (!orders.length) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={[styles.title, { marginTop: 40 }]}>No orders yet.</Text>
      </SafeAreaView>
    );
  }





  // Handler for timer expiration - remove from active timers, keep as pending
  const handleTimerExpired = (orderId) => {
    // Remove from active timer orders (order remains Pending in main orders list)
    setActiveTimerOrders((prev) => 
      prev.filter(o => Number(o.id) !== Number(orderId))
    );
  };

  // Handler for starting timer for an order
  const handleStartTimer = async (orderId) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/shopkeeper/orders/${orderId}/start-timer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ timer_duration: 420 }), // 7 minutes
      });
      
      const data = await res.json();
      
      if (data.success) {
        // Update the order to show it has a timer and pickup code
        setOrders((prev) => {
          const updated = prev.map((o) =>
            Number(o.id) === Number(orderId) 
              ? { 
                  ...o, 
                  has_timer: true, 
                  pickup_code: data.pickup_code,
                  timer_started_at: new Date().toISOString(),
                  timer_expires_at: data.expires_at
                } 
              : o
          );
          return sortOrders(updated);
        });
        
        Alert.alert(
          "Timer Started", 
          `7-minute pickup timer started!\n\nPickup Code: ${data.pickup_code}\n\nShare this code with the customer when they arrive.`
        );
      } else {
        Alert.alert("Error", data.message || "Failed to start timer");
      }
    } catch (err) {
      console.error("Start timer error:", err);
      Alert.alert("Error", "Failed to start timer. Please try again.");
    }
  };

  // Handler for stopping timer with code verification - automatically set to Delivered
  const handleStopTimer = async (orderId, stopCode) => {
    // Find the order to check if timer expired (check both timer orders and all orders)
    const timerOrder = activeTimerOrders.find(o => Number(o.id) === Number(orderId));
    const allOrder = orders.find(o => Number(o.id) === Number(orderId));
    const order = timerOrder || allOrder;
    const timerExpired = timerOrder && timerOrder.timeLeft <= 0;
    
    if (stopCode === order.pickupCode) {
      // Remove from active timer orders if it was there
      setActiveTimerOrders((prev) => 
        prev.filter(o => Number(o.id) !== Number(orderId))
      );
      
      // Update order status to Delivered automatically
      setOrders((prev) => {
        const updated = prev.map((o) =>
          Number(o.id) === Number(orderId) ? { ...o, status: 'Delivered' } : o
        );
        return sortOrders(updated);
      });
      
      // Show different message based on timer status
      const message = timerOrder
        ? (timerExpired 
            ? "Pickup code verified! Order completed (customer receives reduced rewards due to late pickup)."
            : "Pickup code verified! Order completed on time (customer receives full rewards).")
        : order?.timer_expired
          ? "Pickup code verified! Order completed (customer receives reduced rewards due to late pickup)."
          : "Pickup code verified! Order completed successfully.";
      
      Alert.alert("Success", message);
      return;
    }

    // Use backend timer API to stop timer and complete order
    try {
      const res = await fetch(`${BACKEND_URL}/api/shopkeeper/orders/${orderId}/stop-timer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ pickup_code: stopCode }),
      });
      
      const data = await res.json();
      
      if (data.success) {
        // Remove from active timer orders if it was there
        setActiveTimerOrders((prev) => 
          prev.filter(o => Number(o.id) !== Number(orderId))
        );
        
        // Update order status to Delivered automatically
        setOrders((prev) => {
          const updated = prev.map((o) =>
            Number(o.id) === Number(orderId) ? { ...o, status: 'Delivered' } : o
          );
          return sortOrders(updated);
        });
        
        // Show message from backend
        Alert.alert("Success", data.message);
      } else {
        Alert.alert("Error", data.message || "Invalid pickup code");
      }
    } catch (_err) {
      Alert.alert("Error", "Failed to stop timer. Please try again.");
    }
  };

  // Handler for status change from OrderCard - Only allow Cancelled
  const handleStatusChange = async (orderId, newStatus) => {
    // Only allow Cancelled status changes (Delivered only through stop code)
    if (newStatus !== 'Cancelled') {
      Alert.alert("Error", "Only 'Cancelled' status change is allowed. Use pickup code to mark as completed.");
      return;
    }

    // Ensure orderId is a valid positive integer
    const numericId = Number(orderId);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      Alert.alert("Error", `Invalid order ID: ${orderId}`);
      return;
    }
    
    setOrders((prev) => {
      const updated = prev.map((o) =>
        Number(o.id) === numericId ? { ...o, status: newStatus } : o
      );
      return sortOrders(updated);
    });
    
    // Remove from timer orders when cancelled
    setActiveTimerOrders((prev) => 
      prev.filter(o => Number(o.id) !== numericId)
    );
    
    // Show confirmation message
    Alert.alert("Order Cancelled", "Order has been cancelled.");
    
    try {
      const res = await fetch(`${BACKEND_URL}/api/shopkeeper/orders/${numericId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!data.success) {
        Alert.alert("Error", data.message || "Failed to update status");
      }
    } catch (_err) {
      Alert.alert("Error", "Failed to update status");
    }
  };

  const renderItem = ({ item }) => (
    <OrderCard 
      order={item} 
      onStatusChange={handleStatusChange}
      onDeliverWithCode={handleStopTimer}
      onStartTimer={handleStartTimer}
    />
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>My Orders</Text>
        
        {/* Data Source Toggle */}



        
        {/* Active Timer Orders Section - Compact & Scrollable */}
        {activeTimerOrders.length > 0 && (
          <View style={styles.timerSection}>
            <View style={styles.timerHeader}>
              <Text style={styles.sectionTitle}>Active Pickup Timers ({activeTimerOrders.length})</Text>
              <Text style={styles.timerSubtitle}>Tap to expand • Swipe to scroll</Text>
            </View>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.timerScrollContainer}
              style={styles.timerScrollView}
            >
              {activeTimerOrders.map((order) => (
                <CompactOrderTimer
                  key={`timer-${order.id}`}
                  order={order}
                  onStopTimer={handleStopTimer}
                  onTimerExpired={handleTimerExpired}
                  isDark={isDark}
                />
              ))}
            </ScrollView>
          </View>
        )}
        
        {/* Order Tabs */}
        <View style={styles.tabsContainer}>
          {[
            { key: 'all', label: 'All Orders', count: getOrderCounts().all },
            { key: 'pending', label: 'Pending', count: getOrderCounts().pending },
            { key: 'delivered', label: 'Delivered', count: getOrderCounts().delivered },
            { key: 'cancelled', label: 'Cancelled', count: getOrderCounts().cancelled },
          ].map((tab) => (
            <TouchableOpacity
              key={tab.key}
              style={[
                styles.tab,
                {
                  backgroundColor: selectedTab === tab.key 
                    ? (isDark ? '#3b82f6' : '#dbeafe')
                    : (isDark ? '#374151' : '#f3f4f6'),
                  borderColor: selectedTab === tab.key 
                    ? '#3b82f6' 
                    : (isDark ? '#4b5563' : '#d1d5db')
                }
              ]}
              onPress={() => setSelectedTab(tab.key)}
            >
              <Text style={[
                styles.tabText,
                {
                  color: selectedTab === tab.key 
                    ? (isDark ? '#fff' : '#1e40af')
                    : (isDark ? '#d1d5db' : '#6b7280')
                }
              ]}>
                {tab.label}
              </Text>
              <Text style={[
                styles.tabCount,
                {
                  color: selectedTab === tab.key 
                    ? (isDark ? '#e0e7ff' : '#3730a3')
                    : (isDark ? '#9ca3af' : '#9ca3af')
                }
              ]}>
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
              (item && item.id !== undefined && item.id !== null)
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
                <Text style={[styles.emptyText, { color: isDark ? '#9ca3af' : '#6b7280' }]}>
                  {selectedTab === 'all' ? 'No orders found' : `No ${selectedTab} orders`}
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
      flexDirection: 'row', 
      justifyContent: 'space-between', 
      alignItems: 'center', 
      paddingHorizontal: 16, 
      marginTop: 20, 
      marginBottom: 16 
    },
    title: { fontSize: 26, fontWeight: "bold", color: isDark ? "#fff" : "#000" },



    timerSection: { marginBottom: 20 },
    timerHeader: { 
      paddingHorizontal: 16, 
      marginBottom: 12 
    },
    timerSubtitle: {
      fontSize: 12,
      color: isDark ? "#9ca3af" : "#6b7280",
      marginTop: 2,
      fontStyle: 'italic'
    },
    timerScrollView: {
      paddingLeft: 16,
    },
    timerScrollContainer: {
      paddingRight: 16,
      gap: 12,
    },
    tabsContainer: {
      flexDirection: 'row',
      paddingHorizontal: 16,
      marginBottom: 16,
      gap: 8,
    },
    tab: {
      flex: 1,
      paddingVertical: 12,
      paddingHorizontal: 8,
      borderRadius: 8,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabText: {
      fontSize: 12,
      fontWeight: '600',
      marginBottom: 2,
      textAlign: 'center',
    },
    tabCount: {
      fontSize: 14,
      fontWeight: '700',
      textAlign: 'center',
    },
    ordersSection: { 
      flex: 1,
      paddingHorizontal: 16, 
      paddingBottom: 20 
    },
    sectionTitle: { fontSize: 18, fontWeight: "600", marginBottom: 12, color: isDark ? "#fff" : "#000" },
    listContent: { paddingBottom: 24 },
    emptyContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 40,
    },
    emptyText: {
      fontSize: 16,
      fontStyle: 'italic',
    },
  });

const getCompactTimerStyles = (isDark) =>
  StyleSheet.create({
    container: {
      backgroundColor: isDark ? "#1f2937" : "#fff",
      borderRadius: 12,
      borderWidth: 2,
      borderColor: '#dc2626',
      width: 280,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: isDark ? '#374151' : '#e5e7eb',
    },
    headerLeft: {
      flex: 1,
    },
    orderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 4,
    },
    headerRight: {
      alignItems: 'flex-end',
      justifyContent: 'center',
    },
    orderCode: {
      fontSize: 16,
      fontWeight: '700',
      color: isDark ? "#fff" : "#000",
      marginRight: 8,
    },
    urgentBadge: {
      backgroundColor: '#dc2626',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
    },
    urgentText: {
      color: '#fff',
      fontSize: 10,
      fontWeight: '700',
    },
    customerName: {
      fontSize: 15,
      fontWeight: '600',
      color: isDark ? "#e5e7eb" : "#374151",
      marginBottom: 2,
    },
    customerPhone: {
      fontSize: 12,
      color: isDark ? "#9ca3af" : "#6b7280",
    },
    timer: {
      fontSize: 20,
      fontWeight: '700',
      marginBottom: 2,
    },
    expandIcon: {
      fontSize: 12,
      color: isDark ? "#9ca3af" : "#6b7280",
    },
    details: {
      padding: 16,
      borderTopWidth: 1,
      borderTopColor: isDark ? '#374151' : '#e5e7eb',
    },
    infoRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    label: {
      fontSize: 14,
      color: isDark ? "#9ca3af" : "#6b7280",
    },
    value: {
      fontSize: 14,
      fontWeight: '600',
      color: isDark ? "#fff" : "#000",
    },
    address: {
      fontSize: 12,
      color: isDark ? "#d1d5db" : "#6b7280",
      marginBottom: 12,
      lineHeight: 16,
    },
    actionSection: {
      flexDirection: 'row',
      gap: 8,
      alignItems: 'center',
    },
    codeInput: {
      flex: 1,
      height: 36,
      borderWidth: 1,
      borderColor: isDark ? '#4b5563' : '#d1d5db',
      borderRadius: 6,
      paddingHorizontal: 8,
      fontSize: 14,
      color: isDark ? "#fff" : "#000",
      backgroundColor: isDark ? '#374151' : '#f9fafb',
      textAlign: 'center',
    },
    stopButton: {
      backgroundColor: '#dc2626',
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 6,
    },
    stopButtonText: {
      color: '#fff',
      fontSize: 12,
      fontWeight: '600',
    },

  });

// const getTimerStyles = (isDark) =>
//   StyleSheet.create({
//     container: {
//       backgroundColor: isDark ? "#1f2937" : "#fff",
//       borderRadius: 12,
//       padding: 20,
//       marginBottom: 16,
//       shadowColor: "#000",
//       shadowOffset: { width: 0, height: 4 },
//       shadowOpacity: 0.1,
//       shadowRadius: 8,
//       elevation: 4,
//       borderWidth: 2,
//       borderColor: '#dc2626',
//     },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    title: {
      fontSize: 18,
      fontWeight: '700',
      color: isDark ? "#fff" : "#000",
    },
    statusBadge: {
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: 12,
    },
    statusText: {
      color: '#fff',
      fontSize: 12,
      fontWeight: '600',
      textTransform: 'uppercase',
    },
    orderInfo: {
      backgroundColor: isDark ? "#374151" : "#f9fafb",
      borderRadius: 8,
      padding: 16,
      marginBottom: 16,
    },
    infoRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 8,
    },
    label: {
      fontSize: 14,
      fontWeight: '500',
      color: isDark ? "#d1d5db" : "#6b7280",
      flex: 1,
    },
    value: {
      fontSize: 14,
      fontWeight: '600',
      color: isDark ? "#fff" : "#000",
      flex: 2,
      textAlign: 'right',
    },
    valueAddress: {
      fontSize: 14,
      fontWeight: '600',
      color: isDark ? "#fff" : "#000",
      flex: 2,
      textAlign: 'right',
    },
    valuePrice: {
      fontSize: 16,
      fontWeight: '700',
      color: '#059669',
      flex: 2,
      textAlign: 'right',
    },
    timerSection: {
      alignItems: 'center',
      backgroundColor: isDark ? "#374151" : "#f9fafb",
      borderRadius: 8,
      padding: 20,
      marginBottom: 16,
    },
    timerLabel: {
      fontSize: 14,
      fontWeight: '500',
      color: isDark ? "#d1d5db" : "#6b7280",
      marginBottom: 8,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    timerDisplay: {
      fontSize: 36,
      fontWeight: '700',
      marginBottom: 8,
      fontFamily: 'monospace',
    },
    timerSubtext: {
      fontSize: 12,
      color: isDark ? "#9ca3af" : "#6b7280",
      textAlign: 'center',
    },
    stopSection: {
      alignItems: 'center',
    },
    stopLabel: {
      fontSize: 14,
      fontWeight: '500',
      color: isDark ? "#d1d5db" : "#6b7280",
      marginBottom: 12,
      textAlign: 'center',
    },
    codeInput: {
      borderWidth: 2,
      borderColor: isDark ? "#4b5563" : "#d1d5db",
      borderRadius: 8,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: 18,
      fontWeight: '600',
      textAlign: 'center',
      color: isDark ? "#fff" : "#000",
      backgroundColor: isDark ? "#374151" : "#fff",
      marginBottom: 16,
      width: 150,
      letterSpacing: 2,
    },
    stopButton: {
      backgroundColor: '#dc2626',
      paddingHorizontal: 32,
      paddingVertical: 12,
      borderRadius: 8,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
      elevation: 3,
    },
    stopButtonText: {
      color: '#fff',
      fontSize: 16,
      fontWeight: '700',
      textTransform: 'uppercase',
      // letterSpacing: 0.5,
    // },

  // });

export default CustomerOrders;
