import { Picker } from "@react-native-picker/picker";
import React, { useState } from "react";
import { Image, StyleSheet, Text, View, useColorScheme } from "react-native";

const statusColors = {
  Pending: "#fbbf24",
  Completed: "#22c55e",
  Cancelled: "#ef4444",
};

const OrderCard = ({ order, onStatusChange }) => {
  const [status, setStatus] = useState(order.status);
  const scheme = useColorScheme(); 

  const handleChange = (newStatus) => {
    setStatus(newStatus);
    onStatusChange(order.id, newStatus);
  };

  const isDark = scheme === "dark";
  const styles = getStyles(isDark);

  return (
    <View style={styles.card}>
      {/* Product image */}
      <Image source={order.productPhoto} style={styles.image} />

      {/* Order details */}
      <View style={styles.info}>
        <Text style={styles.customer}>{order.customer}</Text>
        {order.productName && (
          <Text style={styles.productDetail}>
            Product: <Text style={styles.productName}>{order.productName}</Text>
            {order.quantity !== undefined && (
              <Text style={styles.productQty}>  |  Qty: {order.quantity}</Text>
            )}
          </Text>
        )}
        <Text style={styles.address}>{order.address}</Text>
        <Text style={styles.date}>{order.date}</Text>
    <Text style={styles.total}>{order.total}</Text>

    {/* Status badge */}
        <Text
          style={[
            styles.status,
            { backgroundColor: statusColors[status] || "#9ca3af" },
          ]}
        >
          {status}
        </Text>

        {/* Status Picker */}
        <Picker
          selectedValue={status}
          onValueChange={handleChange}
          style={styles.picker}
          dropdownIconColor={isDark ? "#fff" : "#000"}
        >
          <Picker.Item label="Pending" value="Pending" />
          <Picker.Item label="Completed" value="Completed" />
          <Picker.Item label="Delivered" value="delivered" />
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
      backgroundColor: isDark ? "#1f2937" : "#fff", // dark gray or white
      borderRadius: 12,
      padding: 12,
      marginBottom: 12,
      shadowColor: "#000",
      shadowOpacity: 0.05,
      shadowRadius: 5,
      elevation: 2,
    },
    image: {
      width: 70,
      height: 70,
      borderRadius: 10,
      marginRight: 12,
    },
    info: {
      flex: 1,
    },
    customer: {
      fontSize: 16,
      fontWeight: "bold",
      color: isDark ? "#f9fafb" : "#111827",
    },
    address: {
      fontSize: 13,
      color: isDark ? "#9ca3af" : "#6b7280",
      marginBottom: 4,
    },
    date: {
      fontSize: 12,
      color: isDark ? "#6b7280" : "#9ca3af",
    },
    total: {
      fontSize: 14,
      fontWeight: "600",
      color: "#0ea5e9",
      marginVertical: 4,
    },
    status: {
      color: "#fff",
      fontSize: 12,
      fontWeight: "bold",
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 2,
      alignSelf: "flex-start",
    },
    productDetail: {
      fontSize: 13,
      color: isDark ? '#fbbf24' : '#1e293b',
      marginBottom: 2,
      fontWeight: '500',
    },
    productName: {
      color: isDark ? '#38bdf8' : '#2563eb',
      fontWeight: 'bold',
    },
    productQty: {
      color: isDark ? '#f87171' : '#ef4444',
      fontWeight: 'bold',
    },
  });

export default OrderCard;
