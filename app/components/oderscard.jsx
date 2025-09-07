import { Picker } from "@react-native-picker/picker";
import React, { useState } from "react";
import { Dimensions, StyleSheet, Text, View, useColorScheme } from "react-native";

const statusColors = {
  Pending: "#fbbf24",
  Completed: "#22c55e",
  Cancelled: "#ef4444",
};

const OrderCard = ({ order, onStatusChange }) => {
  const [status, setStatus] = useState(order.status);
  const scheme = useColorScheme(); // "light" or "dark"

  const handleChange = (newStatus) => {
    setStatus(newStatus);
    onStatusChange(order.id, newStatus);
  };

  const isDark = scheme === "dark";
  const { width } = Dimensions.get('window');

  const getStyles = (isDark, width) =>
    StyleSheet.create({
        card: {
          flexDirection: "row",
          backgroundColor: isDark ? "#1f2937" : "#fff",
          borderRadius: 12,
          padding: width < 350 ? 8 : 12,
          marginBottom: 12,
          shadowColor: "#000",
          shadowOpacity: 0.05,
          shadowRadius: 5,
          elevation: 2,
          minWidth: 0,
          width: '100%',
          alignItems: 'center',
        },
        image: {
          width: width < 350 ? 48 : 70,
          height: width < 350 ? 48 : 70,
          borderRadius: 10,
          marginRight: width < 350 ? 8 : 12,
        },
        info: {
          flex: 1,
          minWidth: 0,
        },
        customer: {
          fontSize: width < 350 ? 14 : 16,
          fontWeight: "bold",
          color: isDark ? "#f9fafb" : "#111827",
          flexWrap: 'wrap',
        },
        product: {
          fontSize: width < 350 ? 12 : 14,
          color: isDark ? "#38bdf8" : "#2563eb",
          fontWeight: "600",
          marginBottom: 2,
          flexWrap: 'wrap',
        },
        address: {
          fontSize: width < 350 ? 11 : 13,
          color: isDark ? "#9ca3af" : "#6b7280",
          marginBottom: 4,
          flexWrap: 'wrap',
        },
        date: {
          fontSize: width < 350 ? 10 : 12,
          color: isDark ? "#6b7280" : "#9ca3af",
        },
        total: {
          fontSize: width < 350 ? 12 : 14,
          fontWeight: "600",
          color: "#0ea5e9",
          marginVertical: 4,
        },
        statusRow: {
          flexDirection: 'row',
          alignItems: 'center',
          marginBottom: 6,
          gap: 8,
        },
        status: {
          color: "#fff",
          fontSize: width < 350 ? 10 : 12,
          fontWeight: "bold",
          borderRadius: 6,
          paddingHorizontal: 8,
          paddingVertical: 2,
          marginRight: 8,
          minWidth: 70,
          textAlign: 'center',
        },
        picker: {
          height: 35,
          width: width < 350 ? 110 : 150,
          color: isDark ? "#fff" : "#000",
          backgroundColor: isDark ? "#374151" : "#f3f4f6",
          borderRadius: 8,
          flex: 1,
          minWidth: 90,
        },
    });

  const styles = getStyles(isDark, width);
  return (
    <View style={styles.card}>
      <Text style={[styles.status, { backgroundColor: statusColors[status] }]}>
        {status}
      </Text>
      <View style={styles.statusRow}>
        <Text
          style={[
            styles.status,
            { backgroundColor: statusColors[status] || "#9ca3af" },
          ]}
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
          <Picker.Item label="Completed" value="Completed" />
          <Picker.Item label="Cancelled" value="Cancelled" />
        </Picker>
      </View>
    </View>
  );
};

export default OrderCard;
