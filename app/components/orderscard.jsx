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

  // Show all products for this order
  const items = Array.isArray(order.items) ? order.items : [];
  return (
    <View style={styles.card}>
      <View style={{ flex: 1 }}>
        <Text style={styles.customer}>{order.customer_name || order.customer}</Text>
        <Text style={styles.address}>{order.delivery_address || order.address}</Text>
        <Text style={styles.date}>{order.created_at || order.date}</Text>
        <Text style={styles.total}>₹{order.total_amount || order.total}</Text>
        {items.map((item, idx) => (
          <View key={idx} style={styles.productRow}>
            <Image
              source={{ uri: item.image || order.productPhoto || order.product_photo_url }}
              style={styles.image}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.productName}>{item.name}</Text>
              <Text style={styles.quantity}>Qty: {item.quantity || ''}</Text>
              <Text style={styles.price}>₹{item.price}</Text>
            </View>
          </View>
        ))}
        <View style={styles.statusRow}>
          <Text
            style={[styles.status, { backgroundColor: statusColors[status] || "#9ca3af" }]}
          >
            {status}
          </Text>
          <View style={styles.pickerWrapper}>
            <Picker
              selectedValue={status}
              onValueChange={handleChange}
              style={styles.picker}
              dropdownIconColor={isDark ? "#fff" : "#000"}
              itemStyle={styles.pickerItem}
              mode="dropdown"
            >
              <Picker.Item label="Pending" value="Pending" />
              <Picker.Item label="Processing" value="Processing" />
              <Picker.Item label="Delivered" value="Delivered" />
              <Picker.Item label="Cancelled" value="Cancelled" />
            </Picker>
          </View>
        </View>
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
  statusRow: { flexDirection: "row", alignItems: "center", marginBottom: 10, gap: 10, flexWrap: 'wrap' },
  pickerWrapper: { flexShrink: 1, minWidth: 120, maxWidth: 200, marginLeft: 10, borderWidth: 1, borderColor: isDark ? '#334155' : '#cbd5e1', borderRadius: 8, backgroundColor: isDark ? '#1e293b' : '#f1f5f9', overflow: 'hidden', justifyContent: 'center' },
  productRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  pickerItem: { fontSize: 14, color: isDark ? '#f9fafb' : '#111827', textAlign: 'left' },
  image: { width: 50, height: 50, borderRadius: 10, marginRight: 12 },
  productName: { fontSize: 15, fontWeight: "500", color: isDark ? "#f9fafb" : "#111827" },
  price: { fontSize: 13, color: isDark ? "#38bdf8" : "#0ea5e9" },
    info: { flex: 1 },
    customer: { fontSize: 16, fontWeight: "bold", color: isDark ? "#f9fafb" : "#111827" },
    address: { fontSize: 13, color: isDark ? "#9ca3af" : "#6b7280", marginBottom: 4 },
    date: { fontSize: 12, color: isDark ? "#6b7280" : "#9ca3af" },
  total: { fontSize: 14, fontWeight: "600", color: "#0ea5e9", marginVertical: 4 },
  quantity: { fontSize: 13, color: isDark ? "#fbbf24" : "#b45309", marginBottom: 2 },
    status: { color: "#fff", fontSize: 12, fontWeight: "bold", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, alignSelf: "flex-start" },
    picker: { height: 40, width: '100%', color: isDark ? "#fff" : "#000" },
  });

export default OrderCard;
