import React from "react";
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View, useColorScheme } from "react-native";
// ORDERS removed

// statusColors removed

const SummaryCard = ({ title, value, color, theme }) => (
  <View
    style={[
      styles.card,
      color && styles[color],
      theme === 'dark' && styles.cardDark,
    ]}
  >
    <Text style={[styles.cardTitle, theme === 'dark' && styles.cardTitleDark]}>{title}</Text>
    <Text style={[styles.cardValue, theme === 'dark' && styles.cardValueDark]}>{value}</Text>
  </View>
);

// OrderCard removed

export default function Dashboard() {
  const theme = useColorScheme();
  // Example stats (replace with real data as needed)
  const topSellingProduct = {
    name: "React T-Shirt",
    sold: 42,
  };
  const totalDelivered = 80;
  const totalPending = 20;
  const totalCompleted = 60;
  const totalCancelled = 10;
  const totalSales = 5400; // Example total sales in USD

  return (
    <SafeAreaView style={[styles.container, theme === 'dark' && styles.containerDark]}>
      {/* Header */}
      <View style={[styles.header, theme === 'dark' && styles.headerDark]}>
        <Text style={[styles.headerTitle, theme === 'dark' && styles.headerTitleDark]}>Shopkeeper Dashboard</Text>
        <TouchableOpacity style={styles.bellButton}>
          <Text style={styles.bellButtonText}>🔔</Text>
        </TouchableOpacity>
      </View>

      {/* Enhanced Summary Section */}
      <View style={styles.summaryRow}>
        <SummaryCard title="Top Selling" value={`${topSellingProduct.name} (${topSellingProduct.sold})`} color="bg-slate-50" theme={theme} />
        <SummaryCard title="Total Sales" value={`$${totalSales.toLocaleString()}`} color="bg-yellow-50" theme={theme} />
        <SummaryCard title="Delivered" value={totalDelivered} color="bg-green-50" theme={theme} />
        <SummaryCard title="Pending" value={totalPending} color="bg-amber-50" theme={theme} />
        <SummaryCard title="Completed" value={totalCompleted} color="bg-blue-50" theme={theme} />
        <SummaryCard title="Cancelled" value={totalCancelled} color="bg-red-50" theme={theme} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 16,
    paddingTop: 24,
  },
  containerDark: {
    backgroundColor: '#0f172a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  headerDark: {},
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
  },
  headerTitleDark: {
    color: '#f1f5f9',
  },
  bellButton: {
    backgroundColor: '#0ea5e9',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  bellButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 18,
  },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 24,
  },
  card: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginRight: 12,
    marginBottom: 12,
    minWidth: 120,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  cardDark: {
    backgroundColor: '#1e293b',
  },
  cardTitle: {
    color: '#64748b',
    fontSize: 15,
  },
  cardTitleDark: {
    color: '#cbd5e1',
  },
  cardValue: {
    color: '#1e293b',
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 4,
  },
  cardValueDark: {
    color: '#f1f5f9',
  },
  // Optional: add color backgrounds for summary cards if you want to use the color prop
  'bg-slate-50': { backgroundColor: '#f8fafc' },
  'bg-yellow-50': { backgroundColor: '#fefce8' },
  'bg-green-50': { backgroundColor: '#f0fdf4' },
  'bg-amber-50': { backgroundColor: '#fffbeb' },
  'bg-blue-50': { backgroundColor: '#eff6ff' },
  'bg-red-50': { backgroundColor: '#fef2f2' },
});
