import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  useColorScheme,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { io } from "socket.io-client";

import OrderCard from "../components/orderscard";

const CustomerOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(null);
  const [userId, setUserId] = useState(null);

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
        setOrders(normalizedOrders);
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
      console.log("New order received:", normalizedOrder);
    });

    socket.on("orderStatusUpdate", ({ orderId, status }) => {
      setOrders((prev) =>
        prev.map((o) =>
          Number(o.id) === Number(orderId) ? { ...o, status } : o
        )
      );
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

  // Handler for status change from OrderCard
  const handleStatusChange = async (orderId, newStatus) => {
    // Ensure orderId is a valid positive integer
    const numericId = Number(orderId);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      console.warn("Invalid order ID: ", orderId);
      Alert.alert("Error", `Invalid order ID: ${orderId}`);
      return;
    }
    setOrders((prev) =>
      prev.map((o) =>
        Number(o.id) === numericId ? { ...o, status: newStatus } : o
      )
    );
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
    <OrderCard order={item} onStatusChange={handleStatusChange} />
  );

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>My Orders</Text>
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
      />
    </SafeAreaView>
  );
};

const getStyles = (isDark) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: isDark ? "#0a0a0a" : "#fff", paddingTop: 20, paddingHorizontal: 16 },
    title: { fontSize: 26, fontWeight: "bold", marginBottom: 16, alignSelf: "center", color: isDark ? "#fff" : "#000" },
    listContent: { paddingBottom: 24 },
  });

export default CustomerOrders;
