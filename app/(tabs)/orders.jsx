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



// Timer Component for Active Orders
const OrderTimer = ({ order, onStopTimer, onTimerExpired, isDark }) => {
  const [timeLeft, setTimeLeft] = useState(420); // 7 minutes in seconds
  const [stopCode, setStopCode] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [hasExpired, setHasExpired] = useState(false);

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
        "The 7-minute timer has expired. Order moved to pending status. Customer will receive reduced rewards if delivered.",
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
      Alert.alert("Error", "Please enter the stop code");
      return;
    }
    
    // Verify stop code with backend
    onStopTimer(order.id, stopCode.trim());
  };

  const timerStyles = getTimerStyles(isDark);

  return (
    <View style={timerStyles.container}>
      <View style={timerStyles.header}>
        <Text style={timerStyles.title}>Active Order Timer</Text>
        <View style={[timerStyles.statusBadge, { backgroundColor: '#dc2626' }]}>
          <Text style={timerStyles.statusText}>ACTIVE</Text>
        </View>
      </View>

      <View style={timerStyles.orderInfo}>
        <View style={timerStyles.infoRow}>
          <Text style={timerStyles.label}>Order Code:</Text>
          <Text style={timerStyles.value}>{order.order_code || order.id}</Text>
        </View>
        <View style={timerStyles.infoRow}>
          <Text style={timerStyles.label}>Customer:</Text>
          <Text style={timerStyles.value}>{order.customer?.name || 'N/A'}</Text>
        </View>
        <View style={timerStyles.infoRow}>
          <Text style={timerStyles.label}>Address:</Text>
          <Text style={timerStyles.valueAddress}>{order.customer?.address || 'N/A'}</Text>
        </View>
        <View style={timerStyles.infoRow}>
          <Text style={timerStyles.label}>Total Amount:</Text>
          <Text style={timerStyles.valuePrice}>₹{order.total_amount || 0}</Text>
        </View>
      </View>

      <View style={timerStyles.timerSection}>
        <Text style={timerStyles.timerLabel}>Time Remaining</Text>
        <Text style={[timerStyles.timerDisplay, { color: timeLeft <= 60 ? '#dc2626' : '#059669' }]}>
          {formatTime(timeLeft)}
        </Text>
        <Text style={timerStyles.timerSubtext}>
          {timeLeft <= 60 
            ? 'URGENT: Less than 1 minute left!' 
            : 'Complete order within time limit'
          }
        </Text>
      </View>

      <View style={timerStyles.stopSection}>
        <Text style={timerStyles.stopLabel}>Enter Stop Code from Customer App</Text>
        <TextInput
          style={timerStyles.codeInput}
          value={stopCode}
          onChangeText={setStopCode}
          placeholder="Enter 6-digit code"
          placeholderTextColor={isDark ? '#6b7280' : '#9ca3af'}
          maxLength={6}
          keyboardType="numeric"
        />
        <TouchableOpacity
          style={[timerStyles.stopButton, { opacity: !stopCode.trim() ? 0.5 : 1 }]}
          onPress={handleStopTimer}
          disabled={!stopCode.trim()}
        >
          <Text style={timerStyles.stopButtonText}>STOP TIMER</Text>
        </TouchableOpacity>

      </View>
    </View>
  );
};

const CustomerOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(null);
  const [userId, setUserId] = useState(null);
  const [activeTimerOrders, setActiveTimerOrders] = useState([]);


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
      } catch (e) {
        console.error("Failed to load token/userId:", e);
      }
    };
    getAuth();
  }, []);



  // Fetch initial orders
  const fetchOrders = useCallback(async () => {
    if (!token || !userId) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/orders/live`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      console.log("Fetched orders:", data);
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
    } catch (err) {
      console.error("Fetch orders error:", err);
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
      
      console.log("New order received:", normalizedOrder);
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

    socket.on("connect_error", (err) => console.error("Socket error:", err));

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
    console.log(`Timer expired for order ${orderId}, removing from active timers`);
    
    // Remove from active timer orders (order remains Pending in main orders list)
    setActiveTimerOrders((prev) => 
      prev.filter(o => Number(o.id) !== Number(orderId))
    );
    
    console.log(`Order ${orderId} removed from active timers, remains as Pending`);
  };

  // Handler for stopping timer with code verification - automatically set to Delivered
  const handleStopTimer = async (orderId, stopCode) => {
    // Find the order to check if timer expired (check both timer orders and all orders)
    const timerOrder = activeTimerOrders.find(o => Number(o.id) === Number(orderId));
    const allOrder = orders.find(o => Number(o.id) === Number(orderId));
    const order = timerOrder || allOrder;
    const timerExpired = timerOrder && timerOrder.timeLeft <= 0;
    
    // Test mode - accept test code
    if (stopCode === '123456') {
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
            ? "Code verified! Order delivered (customer receives reduced rewards due to timer expiry)."
            : "Code verified! Order delivered on time (customer receives full rewards).")
        : order?.timer_expired
          ? "Code verified! Order delivered (customer receives reduced rewards due to timer expiry)."
          : "Code verified! Order delivered successfully.";
      
      Alert.alert("Success", message);
      return;
    }

    // Production mode - call backend API
    try {
      const res = await fetch(`${BACKEND_URL}/api/orders/${orderId}/stop-timer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ stop_code: stopCode }),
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
        
        // Show different message based on timer status
        const message = timerOrder
          ? (timerExpired 
              ? "Code verified! Order delivered (customer receives reduced rewards due to timer expiry)."
              : "Code verified! Order delivered on time (customer receives full rewards).")
          : order?.timer_expired
            ? "Code verified! Order delivered (customer receives reduced rewards due to timer expiry)."
            : "Code verified! Order delivered successfully.";
        
        Alert.alert("Success", message);
      } else {
        Alert.alert("Error", data.message || "Invalid stop code");
      }
    } catch (err) {
      console.error("Stop timer error:", err);
      Alert.alert("Error", "Failed to stop timer. Please try again.");
    }
  };

  // Handler for status change from OrderCard - Only allow Cancelled
  const handleStatusChange = async (orderId, newStatus) => {
    // Only allow Cancelled status changes (Delivered only through stop code)
    if (newStatus !== 'Cancelled') {
      Alert.alert("Error", "Only 'Cancelled' status change is allowed. Use stop code to mark as delivered.");
      return;
    }

    // Ensure orderId is a valid positive integer
    const numericId = Number(orderId);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      console.warn("Invalid order ID: ", orderId);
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
      const res = await fetch(`${BACKEND_URL}/api/orders/${numericId}/status`, {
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
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "Failed to update status");
    }
  };

  const renderItem = ({ item }) => (
    <OrderCard 
      order={item} 
      onStatusChange={handleStatusChange}
      onDeliverWithCode={handleStopTimer}
    />
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>My Orders</Text>
        

        
        {/* Active Timer Orders Section */}
        {activeTimerOrders.length > 0 && (
          <View style={styles.timerSection}>
            <Text style={styles.sectionTitle}>Active Order Timers</Text>
            {activeTimerOrders.map((order) => (
              <OrderTimer
                key={`timer-${order.id}`}
                order={order}
                onStopTimer={handleStopTimer}
                onTimerExpired={handleTimerExpired}
                isDark={isDark}
              />
            ))}
          </View>
        )}
        
        {/* All Orders List */}
        <View style={styles.ordersSection}>
          <Text style={styles.sectionTitle}>All Orders</Text>
          <FlatList
            data={orders}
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
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const getStyles = (isDark) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: isDark ? "#0a0a0a" : "#fff" },
    title: { fontSize: 26, fontWeight: "bold", marginBottom: 16, alignSelf: "center", color: isDark ? "#fff" : "#000", marginTop: 20, paddingHorizontal: 16 },

    timerSection: { marginBottom: 24, paddingHorizontal: 16 },
    ordersSection: { paddingHorizontal: 16, paddingBottom: 20 },
    sectionTitle: { fontSize: 18, fontWeight: "600", marginBottom: 12, color: isDark ? "#fff" : "#000" },
    listContent: { paddingBottom: 24 },
  });

const getTimerStyles = (isDark) =>
  StyleSheet.create({
    container: {
      backgroundColor: isDark ? "#1f2937" : "#fff",
      borderRadius: 12,
      padding: 20,
      marginBottom: 16,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 8,
      elevation: 4,
      borderWidth: 2,
      borderColor: '#dc2626',
    },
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
      letterSpacing: 0.5,
    },

  });

export default CustomerOrders;
