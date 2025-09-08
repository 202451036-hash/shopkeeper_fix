import { Picker } from "@react-native-picker/picker";
import React, { useState } from "react";
import { Image, Platform, StyleSheet, Text, View, useColorScheme } from "react-native";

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
    // ✅ Use order_id consistently
    const orderId = order.order_id || order.id;
    onStatusChange(orderId, newStatus);
  };

  return (
    <View style={styles.card}>
      <View style={{ flex: 1 }}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.customer}>
              {typeof order.customer_name === "object"
                ? order.customer_name?.name
                : order.customer_name || (typeof order.customer === "object" ? order.customer?.name : order.customer)}
            </Text>
            {(order.customer_phone || order.phone) && (
              <Text style={styles.phone}>+91{order.customer_phone || order.phone}</Text>
            )}
          </View>
          <Text style={styles.date}>
            {order.created_at
              ? new Date(order.created_at).toLocaleString()
              : order.date}
          </Text>
        </View>

        <Text style={styles.address}>{order.delivery_address || order.address}</Text>

        <Text style={styles.total}>
          Total:{" "}
          <Text style={styles.totalAmount}>
            ₹{order.total_amount || order.total}
          </Text>
        </Text>

        {/* Items */}
        <View style={styles.productsContainer}>
          {Array.isArray(order.items) &&
            order.items.map((item, idx) => (
              <React.Fragment key={idx}>
                <View style={styles.productRow}>
                  <Image
                    source={{
                      uri:
                        item.image ||
                        order.productPhoto ||
                        order.product_photo_url,
                    }}
                    style={styles.image}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.productName}>{item.name}</Text>
                    <Text style={styles.quantity}>
                      Qty: {item.quantity || ""}
                    </Text>
                    <Text style={styles.price}>₹{item.price}</Text>
                  </View>
                </View>
                {idx < order.items.length - 1 && (
                  <View style={styles.divider} />
                )}
              </React.Fragment>
            ))}
        </View>

        {/* Status + Picker */}
        <View style={styles.statusRow}>
          <Text
            style={[
              styles.status,
              {
                backgroundColor:
                  statusColors[status] ||
                  (isDark ? "#334155" : "#9ca3af"),
                color: isDark ? "#fff" : "#1e293b",
                borderColor: isDark
                  ? "#fbbf24"
                  : statusColors[status] || "#9ca3af",
                borderWidth: 1,
              },
            ]}
          >
            {status}
          </Text>
          <View style={styles.pickerWrapper}>
            <Picker
              selectedValue={status}
              onValueChange={handleChange}
              style={styles.picker}
              dropdownIconColor={isDark ? "#fbbf24" : "#0ea5e9"}
              mode="dropdown"
            >
              <Picker.Item
                label="Pending"
                value="Pending"
                color={isDark ? "#fbbf24" : "#b45309"}
              />
              <Picker.Item
                label="Processing"
                value="Processing"
                color={isDark ? "#38bdf8" : "#2563eb"}
              />
              <Picker.Item
                label="Delivered"
                value="Delivered"
                color={isDark ? "#22c55e" : "#16a34a"}
              />
              <Picker.Item
                label="Cancelled"
                value="Cancelled"
                color={isDark ? "#ef4444" : "#b91c1c"}
              />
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
      flexDirection: "column",
      backgroundColor: isDark ? "#111827" : "#f8fafc",
      borderRadius: 18,
      padding: 16,
      marginBottom: 18,
      shadowColor: isDark ? "#000" : "#94a3b8",
      shadowOpacity: 0.1,
      shadowRadius: 8,
      elevation: 4,
      borderWidth: 1,
      borderColor: isDark ? "#334155" : "#e2e8f0",
    },
    headerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 2,
    },
    productsContainer: {
      marginVertical: 8,
    },
    divider: {
      height: 1,
      backgroundColor: isDark ? "#334155" : "#e5e7eb",
      marginVertical: 4,
      borderRadius: 1,
    },
    statusRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 10,
      gap: 10,
      flexWrap: "wrap",
    },
    pickerWrapper: {
      flexShrink: 1,
      minWidth: 120,
      maxWidth: 220,
      marginLeft: 10,
      borderWidth: 1,
      borderColor: isDark ? "#334155" : "#cbd5e1",
      borderRadius: 8,
      backgroundColor: isDark ? "#1e293b" : "#f9fafb",
      overflow: "hidden",
      justifyContent: "center",
    },
    picker: {
      height: Platform.OS === "ios" ? 180 : 40,
      width: "100%",
      color: isDark ? "#fbbf24" : "#0ea5e9",
      fontSize: 15,
      paddingHorizontal: 4,
    },
    productRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 8,
    },
    image: {
      width: 54,
      height: 54,
      borderRadius: 12,
      marginRight: 14,
      backgroundColor: isDark ? "#1e293b" : "#e0e7ef",
    },
    productName: {
      fontSize: 16,
      fontWeight: "600",
      color: isDark ? "#f9fafb" : "#0f172a",
      marginBottom: 2,
    },
    price: {
      fontSize: 14,
      color: isDark ? "#38bdf8" : "#ed7709",
      fontWeight: "500",
    },
    info: { flex: 1 },
    customer: {
      fontSize: 17,
      fontWeight: "bold",
      color: isDark ? "#ffffff" : "#000000",
      marginBottom: 2,
    },
    phone: {
      fontSize: 13,
      color: isDark ? "#fff" : "#000",
      marginBottom: 2,
    },
    address: {
      fontSize: 14,
      color: isDark ? "#9ca3af" : "#64748b",
      marginBottom: 6,
    },
    date: {
      fontSize: 12,
      color: isDark ? "#6b7280" : "#94a3b8",
      fontWeight: "500",
    },
    total: {
      fontSize: 15,
      fontWeight: "500",
      color: isDark ? "#fbbf24" : "#ed7709",
      marginBottom: 2,
    },
    totalAmount: {
      fontWeight: "bold",
      color: isDark ? "#fbbf24" : "#ed7709",
    },
    quantity: {
      fontSize: 13,
      color: isDark ? "#fbbf24" : "#b45309",
      marginBottom: 2,
    },
    status: {
      fontSize: 13,
      fontWeight: "bold",
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 4,
      alignSelf: "flex-start",
      marginBottom: 2,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
  });

export default OrderCard;
