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
import OrderCard from "../components/orderscard"; // your OrderCard component

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  const styles = getStyles(isDark);

  const BACKEND_URL = Constants.expoConfig?.extra?.BACKEND_URL || "http://localhost:5000";


  // Retrieve token from AsyncStorage
  const [token, setToken] = useState("");

  useEffect(() => {
    const getToken = async () => {
      try {
        const storedToken = await AsyncStorage.getItem('token');
        if (storedToken) setToken(storedToken);
      } catch (e) {
        console.error('Failed to load token:', e);
      }
    };
    getToken();
  }, []);

  const fetchOrders = useCallback(async () => {
    if (!token) return;
    try {
      const url = `${BACKEND_URL}/api/orders`;
      console.log('Fetching orders from:', url);
      const response = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { "Authorization": `Bearer ${token}` } : {}),
        },
      });
      if (!response.ok) {
        const text = await response.text();
        console.error('Fetch failed:', response.status, text);
        Alert.alert("Error", `Failed to fetch orders: ${response.status}`);
        setOrders([]);
        return;
      }
      const data = await response.json();
      if (data.success) {
        setOrders(data.orders);
      } else {
        console.error('API error:', data);
        Alert.alert("Error", data.message || "Failed to fetch orders");
        setOrders([]);
      }
    } catch (error) {
      console.error('Network or parsing error:', error);
      Alert.alert("Error", "Cannot fetch orders. Check server connection.");
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [BACKEND_URL, token]);

  // Handle status change
  const handleStatusChange = async (id, newStatus) => {
    if (!token) return;
    try {
      const response = await fetch(`${BACKEND_URL}/api/orders/${id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { "Authorization": `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await response.json();
      if (data.success) {
        setOrders((prevOrders) =>
          prevOrders.map((order) =>
            order.id === id ? { ...order, status: newStatus } : order
          )
        );
      } else {
        Alert.alert("Error", data.message || "Failed to update status");
      }
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Cannot update order status");
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders, token]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color="#007bff" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Shopkeeper Orders</Text>

      <FlatList
        data={orders}
        keyExtractor={(item) => item.id.toString()}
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
