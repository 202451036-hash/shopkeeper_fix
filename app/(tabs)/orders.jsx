import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from "expo-constants";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  useColorScheme,
} from "react-native";
import { io } from "socket.io-client";
import OrderCard from "../components/orderscard";

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(null);
  const [socket, setSocket] = useState(null);

  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  const styles = getStyles(isDark);

  const BACKEND_URL = Constants.expoConfig?.extra?.BACKEND_URL; // Your backend IP

  // Load token from AsyncStorage
  useEffect(() => {
    const getToken = async () => {
      try {
        const storedToken = await AsyncStorage.getItem("token");
        if (storedToken) setToken(storedToken);
      } catch (e) {
        console.error("Failed to load token:", e);
      }
    };
    getToken();
  }, []);

  // Fetch initial live orders
  const fetchOrders = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/orders/live`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        const data = await res.json();
        console.log("Fetched orders:", data);
        if (data.success) {
          setOrders(data.orders);
        } else {
          Alert.alert("Error", data.message || "Failed to fetch orders");
        }
      } else {
        const text = await res.text();
        console.error("Non-JSON response:", text);
      }
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "Cannot fetch orders. Check server connection.");
    } finally {
      setLoading(false);
    }
  }, [BACKEND_URL, token]);

  // Handle status change
  const handleStatusChange = async (order_id, newStatus) => {
    if (!token) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/orders/${order_id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (data.success) {
        setOrders((prev) =>
          prev.map((order) =>
            order.order_id === order_id ? { ...order, status: newStatus } : order
          )
        );
        socket?.emit("orderStatusUpdate", { orderId: order_id, status: newStatus });
      } else {
        Alert.alert("Error", data.message || "Failed to update status");
      }
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "Cannot update order status");
    }
  };

  // Setup Socket.IO connection
  useEffect(() => {
    if (!token) return;
    const newSocket = io(BACKEND_URL, {
      transports: ["websocket"],
      auth: { token },
    });
    setSocket(newSocket);

    // Listen for new orders
    newSocket.on("newOrder", (order) => {
      setOrders((prev) => [order, ...prev]);
    });

    // Listen for order status updates
    newSocket.on("orderStatusUpdate", ({ orderId, status }) => {
      setOrders((prev) =>
        prev.map((order) =>
          order.order_id === orderId ? { ...order, status } : order
        )
      );
    });

    return () => {
      newSocket.disconnect();
    };
  }, [BACKEND_URL, token]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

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
        <Text style={[styles.title, { marginTop: 40 }]}>No live orders yet.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Shopkeeper Orders</Text>
      <FlatList
        data={orders}
        keyExtractor={(item, idx) =>
          item?.order_id ? item.order_id.toString() : idx.toString()
        }
        renderItem={({ item }) => (
          <OrderCard order={item} onStatusChange={handleStatusChange} />
        )}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
};

const getStyles = (isDark) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: isDark ? "#0f172a" : "#f9fafb",
      paddingTop: 20,
      paddingHorizontal: 16,
    },
    title: {
      fontSize: 26,
      fontWeight: "bold",
      marginBottom: 16,
      alignSelf: "center",
      color: isDark ? "#f1f5f9" : "#111827",
    },
    listContent: {
      paddingBottom: 24,
    },
  });

export default Orders;
