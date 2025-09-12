import React from "react";
import {  ScrollView, StyleSheet, Text, View, useColorScheme } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Summary Card Component
const SummaryCard = ({ title, value, color, theme }) => {
  const isDark = theme === "dark";
  return (
    <View style={[
      styles.card,
      { backgroundColor: color || (isDark ? "#1f2937" : "#fff") },
      isDark && styles.cardDark
    ]}>
      <Text style={[styles.cardTitle, isDark && styles.cardTitleDark]}>{title}</Text>
      <Text style={[styles.cardValue, isDark && styles.cardValueDark]}>{value}</Text>
    </View>
  );
};

export default function Dashboard() {
  const theme = useColorScheme();
  const isDark = theme === "dark";

  // Example stats (replace with real API data)
  const stats = {
    topSellingProduct: { name: "Namkin", sold: 42 },
    totalDelivered: 80,
    totalPending: 20,
    totalCompleted: 60,
    totalCancelled: 10,
    totalSales: 5400,
  };

  // Zinc color palette
  const zinc = {
    50:  '#fafafa',
    100: '#f4f4f5',
    200: '#e4e4e7',
    300: '#d4d4d8',
    400: '#a1a1aa',
    500: '#71717a',
    600: '#52525b',
    700: '#3f3f46',
    800: '#27272a',
    900: '#18181b',
  };
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? zinc[900] : zinc[50] }]}> 
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: isDark ? zinc[100] : zinc[900] }]}> 
            Shopkeeper Dashboard
          </Text>
        </View>

        {/* Summary Cards */}
        <View style={styles.summaryRow}>
          <SummaryCard
            title="Top Selling"
            value={`${stats.topSellingProduct.name} (${stats.topSellingProduct.sold})`}
            color={isDark ? zinc[800] : zinc[100]}
            theme={theme}
          />
          <SummaryCard
            title="Total Sales"
            value={`$${stats.totalSales.toLocaleString()}`}
            color={isDark ? zinc[700] : zinc[200]}
            theme={theme}
          />
          <SummaryCard
            title="Delivered"
            value={stats.totalDelivered}
            color={isDark ? zinc[600] : zinc[300]}
            theme={theme}
          />
          <SummaryCard
            title="Pending"
            value={stats.totalPending}
            color={isDark ? zinc[500] : zinc[200]}
            theme={theme}
          />
          <SummaryCard
            title="Completed"
            value={stats.totalCompleted}
            color={isDark ? zinc[400] : zinc[100]}
            theme={theme}
          />
          <SummaryCard
            title="Cancelled"
            value={stats.totalCancelled}
            color={isDark ? zinc[300] : zinc[50]}
            theme={theme}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { marginBottom: 24, marginTop: 30, alignItems: 'center' },
  headerTitle: { fontSize: 28, fontWeight: "bold" },

  summaryRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },

  card: {
    flexBasis: "48%",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  cardDark: {
    shadowOpacity: 0.3,
  },
  cardTitle: { fontSize: 14, color: "#64748b" },
  cardTitleDark: { color: "#cbd5e1" },
  cardValue: { fontSize: 20, fontWeight: "700", color: "#1e293b", marginTop: 4 },
  cardValueDark: { color: "#f1f5f9" },
});
