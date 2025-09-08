import { Picker } from "@react-native-picker/picker";
import React, { useState } from "react";
import { Image, StyleSheet, Text, View, useColorScheme } from "react-native";

const statusColors = {
  Pending: "#fbbf24",
  Processing: "#3b82f6",
  Delivered: "#22c55e",
  Cancelled: "#ef4444",
};

const OrderCard = ({ order, onStatusChange }) => {
  const [status, setStatus] = useState(order.status);
  const scheme = useColorScheme(); 
  const isDark = scheme === "dark";
  const styles = getStyles(isDark);

  const handleChange = (newStatus) => {
    setStatus(newStatus);
    onStatusChange(order.id, newStatus);
  };

  // Get first product info from items array (if exists)
  const firstItem = Array.isArray(order.items) && order.items.length > 0 ? order.items[0] : {};
  return (
    <View style={styles.card}>
      <Image
        source={{ uri: firstItem.image || order.productPhoto || order.product_photo_url }}
        style={styles.image}
      />
      <View style={styles.info}>
        <Text style={styles.customer}>{order.customer_name || order.customer}</Text>
        <Text style={styles.address}>{order.delivery_address || order.address}</Text>
        <Text style={styles.date}>{order.created_at || order.date}</Text>
        <Text style={styles.total}>₹{order.total_amount || order.total}</Text>
        <Text style={styles.quantity}>Qty: {firstItem.quantity || ''}</Text>
        <Text
          style={[styles.status, { backgroundColor: statusColors[status] || "#9ca3af" }]}
        >
          {status}
        </Text>

        <Picker
          selectedValue={status}
          onValueChange={handleChange}
          style={styles.picker}
          dropdownIconColor={isDark ? "#fff" : "#000"}
        >
          <Picker.Item label="Pending" value="Pending" />
          <Picker.Item label="Processing" value="Processing" />
          <Picker.Item label="Delivered" value="Delivered" />
          <Picker.Item label="Cancelled" value="Cancelled" />
        </Picker>
      </View>
    </View>
  );
};

const getStyles = (isDark) =>
  StyleSheet.create({
    card: {
      flexDirection: "row",
      backgroundColor: isDark ? "#1f2937" : "#fff",
      borderRadius: 12,
      padding: 12,
      marginBottom: 12,
      shadowColor: "#000",
      shadowOpacity: 0.05,
      shadowRadius: 5,
      elevation: 2,
    },
    image: { width: 70, height: 70, borderRadius: 10, marginRight: 12 },
    info: { flex: 1 },
    customer: { fontSize: 16, fontWeight: "bold", color: isDark ? "#f9fafb" : "#111827" },
    address: { fontSize: 13, color: isDark ? "#9ca3af" : "#6b7280", marginBottom: 4 },
    date: { fontSize: 12, color: isDark ? "#6b7280" : "#9ca3af" },
  total: { fontSize: 14, fontWeight: "600", color: "#0ea5e9", marginVertical: 4 },
  quantity: { fontSize: 13, color: isDark ? "#fbbf24" : "#b45309", marginBottom: 2 },
    status: { color: "#fff", fontSize: 12, fontWeight: "bold", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, alignSelf: "flex-start" },
    picker: { height: 40, width: 150, color: isDark ? "#fff" : "#000", marginTop: 8 },
  });

export default OrderCard;
