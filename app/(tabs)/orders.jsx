import React from "react";
import {
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  useColorScheme,
} from "react-native";
import OrderCard from "../components/orderscard";

// Demo data
const ORDERS = [
  {
    id: "1",
    customer: "John Doe",
    address: "123 Main St, Springfield, USA",
    date: "2025-09-07",
    status: "Pending",
    total: "$120.00",
    productPhoto: require("../../assets/images/react-logo.png"),
    productName: "React T-Shirt",
    quantity: 2,
  },
  {
    id: "2",
    customer: "Jane Smith",
    address: "456 Oak Ave, Metropolis, USA",
    date: "2025-09-06",
    status: "Completed",
    total: "$80.50",
    productPhoto: require("../../assets/images/partial-react-logo.png"),
    productName: "React Mug",
    quantity: 1,
  },
  {
    id: "3",
    customer: "Alice Johnson",
    address: "789 Pine Rd, Gotham, USA",
    date: "2025-09-05",
    status: "Cancelled",
    total: "$45.00",
    productPhoto: require("../../assets/images/icon.png"),
    productName: "React Sticker Pack",
    quantity: 3,
  },
];

const Orders = () => {
  const scheme = useColorScheme();
  const isDark = scheme === "dark";
  const styles = getStyles(isDark);

  const handleStatusChange = (id, newStatus) => {
    console.log(`Order ${id} status changed to: ${newStatus}`);
    // 👉 Call backend API here
  };

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Orders</Text>

      <FlatList
        data={ORDERS}
        keyExtractor={(item) => item.id}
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
      backgroundColor: isDark ? "#0f172a" : "#f9fafb", // dark blue-gray vs light gray
      paddingTop: 20,
      paddingHorizontal: 16,
    },
    title: {
      fontSize: 26,
      fontWeight: "bold",
      marginBottom: 16,
      alignSelf: "center",
      color: isDark ? "#f1f5f9" : "#111827", // white vs black
    },
    listContent: {
      paddingBottom: 24,
    },
  });

export default Orders;
