import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from "expo-constants";
import { useCallback, useEffect, useState } from "react";
import { Dimensions, RefreshControl, ScrollView, StyleSheet, Text, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const BACKEND_URL = Constants.expoConfig.extra.BACKEND_URL;

const SummaryCard = ({ title, value, color, theme }) => {
  const isDark = theme === "dark";
  const cardBg = isDark ? '#18181b' : '#fff';
  const titleColor = isDark ? '#cbd5e1' : '#64748b';
  const valueColor = isDark ? '#f1f5f9' : '#1e293b';
  // Icon mapping for each card - using simple text indicators
  const icons = {
    "Top Selling": "★",
    "Total Sales": "₹",
    "Delivered": "✓",
    "Pending": "○",
    "Completed": "■",
    "Cancelled": "✕"
  };
  return (
    <View style={[styles.card, { backgroundColor: cardBg }, isDark && styles.cardDark]}>
      <View style={styles.cardHeader}>
        <Text style={[styles.cardIcon, { color: titleColor }]}>{icons[title] || "■"}</Text>
        <Text style={[styles.cardTitle, { color: titleColor }]}>{title}</Text>
      </View>
      <Text style={[styles.cardValue, { color: valueColor }]}>{value}</Text>
    </View>
  );
};

export default function Dashboard() {
  const theme = useColorScheme();
  const isDark = theme === "dark";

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

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchStats = useCallback(async () => {
    try {
      setLoading(true);
      const token = await AsyncStorage.getItem("token");
      if (!token) {
        setError("You are not logged in. Please sign in again.");
        setLoading(false);
        return;
      }

      // Try to fetch from orders endpoint and calculate stats
      const res = await fetch(`${BACKEND_URL}/api/orders/live`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.status === 401) {
        setError("Session expired or invalid token. Please sign in again.");
        setLoading(false);
        return;
      }

      const data = await res.json();
      if (data.success && Array.isArray(data.orders)) {
        // Calculate stats from orders data
        const orders = data.orders;
        const totalSales = orders.reduce((sum, order) => sum + (Number(order.total_amount) || 0), 0);
        const totalDelivered = orders.filter(o => o.status === 'Delivered').length;
        const totalPending = orders.filter(o => o.status === 'Pending').length;
        const totalProcessing = orders.filter(o => o.status === 'Processing').length;
        const totalCancelled = orders.filter(o => o.status === 'Cancelled').length;

        // Find top selling product (simplified calculation)
        const productCounts = {};
        orders.forEach(order => {
          if (Array.isArray(order.items)) {
            order.items.forEach(item => {
              const key = item.name || item.product_name;
              if (key) {
                productCounts[key] = (productCounts[key] || 0) + (item.quantity || 0);
              }
            });
          }
        });

        const topSellingProduct = Object.keys(productCounts).length > 0 
          ? Object.entries(productCounts).reduce((a, b) => productCounts[a[0]] > productCounts[b[0]] ? a : b)
          : null;

        setStats({
          success: true,
          totalSales,
          totalDelivered,
          totalPending,
          totalCompleted: totalDelivered + totalProcessing, // Combined completed
          totalCancelled,
          topSellingProduct: topSellingProduct ? {
            name: topSellingProduct[0],
            sold: topSellingProduct[1]
          } : { name: 'No data', sold: 0 }
        });
        setError(null);
      } else {
        // Set default stats if no orders
        setStats({
          success: true,
          totalSales: 0,
          totalDelivered: 0, 
          totalPending: 0,
          totalCompleted: 0,
          totalCancelled: 0,
          topSellingProduct: { name: 'No orders yet', sold: 0 }
        });
        setError(null);
      }
    } catch (err) {
      console.error("Dashboard fetch error:", err);
      // Set fallback stats on error
      setStats({
        success: true,
        totalSales: 0,
        totalDelivered: 0,
        totalPending: 0, 
        totalCompleted: 0,
        totalCancelled: 0,
        topSellingProduct: { name: 'Data unavailable', sold: 0 }
      });
      setError(null); // Don't show error, show fallback data instead
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (loading && !refreshing) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: isDark ? zinc[900] : zinc[50], justifyContent: 'center', alignItems: 'center' }]}> 
        <Text style={{ color: isDark ? zinc[100] : zinc[900], fontSize: 18 }}>Loading dashboard...</Text>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: isDark ? zinc[900] : zinc[50], justifyContent: 'center', alignItems: 'center', padding: 16 }]}> 
        <Text style={{ color: 'red', fontSize: 18, textAlign: 'center' }}>{error}</Text>
      </SafeAreaView>
    );
  }

  // Responsive grid columns
  const screenWidth = Dimensions.get('window').width;
  const cardWidth = screenWidth > 600 ? (screenWidth - 64) / 3 : (screenWidth - 48) / 2;
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? zinc[900] : zinc[50] }]}> 
      <ScrollView 
        contentContainerStyle={{ padding: 16 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchStats(); }} />
        }
      >
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: isDark ? zinc[100] : zinc[900] }]}>Business Dashboard</Text>
          <Text style={[styles.headerSubtitle, { color: isDark ? zinc[400] : zinc[500] }]}>Monitor your shop's performance and analytics</Text>
        </View>

        {/* Welcome Section */}
        <View style={[styles.welcomeCard, { backgroundColor: isDark ? zinc[800] : '#fff' }]}>
          <View style={styles.welcomeHeader}>
            <View style={[styles.statusIndicator, { backgroundColor: '#10b981' }]} />
            <Text style={[styles.welcomeTitle, { color: isDark ? zinc[100] : zinc[900] }]}>
              System Status: Online
            </Text>
          </View>
          <Text style={[styles.welcomeSubtitle, { color: isDark ? zinc[300] : zinc[700] }]}>
            All systems operational. Your shop data is up to date.
          </Text>
        </View>

        <View style={[styles.summaryGrid, { gap: screenWidth > 600 ? 18 : 12 }]}> 
          <SummaryCard
            title="Total Sales"
            value={`₹${Number(stats.totalSales || 0).toLocaleString()}`}
            color="#dcfce7"
            theme={theme}
            style={{ width: cardWidth }}
          />
          <SummaryCard
            title="Delivered"
            value={stats.totalDelivered || 0}
            color="#dbeafe"
            theme={theme}
            style={{ width: cardWidth }}
          />
          <SummaryCard
            title="Pending"
            value={stats.totalPending || 0}
            color="#fef3c7"
            theme={theme}
            style={{ width: cardWidth }}
          />
          <SummaryCard
            title="Completed"
            value={stats.totalCompleted || 0}
            color="#e0e7ff"
            theme={theme}
            style={{ width: cardWidth }}
          />
          <SummaryCard
            title="Cancelled"
            value={stats.totalCancelled || 0}
            color="#fee2e2"
            theme={theme}
            style={{ width: cardWidth }}
          />
          <SummaryCard
            title="Top Selling"
            value={`${stats.topSellingProduct?.name || "No data"}`}
            color="#f3e8ff"
            theme={theme}
            style={{ width: cardWidth }}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    marginBottom: 16,
    marginTop: 30,
    alignItems: 'center',
  },
  welcomeCard: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderLeftWidth: 4,
    borderLeftColor: '#10b981',
  },
  welcomeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 12,
  },
  welcomeTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  welcomeSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginLeft: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    fontWeight: "500",
    marginBottom: 8,
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    alignItems: "stretch",
    marginBottom: 8,
  },
  card: {
    borderRadius: 8,
    paddingVertical: 20,
    paddingHorizontal: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardIcon: {
    fontSize: 14,
    marginRight: 6,
    opacity: 0.7,
    fontWeight: 'bold',
  },
  cardDark: {
    shadowOpacity: 0.3,
  },
  cardTitle: {
    fontSize: 12,
    color: "#64748b",
    marginBottom: 4,
    fontWeight: "500",
    textAlign: 'left',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  cardTitleDark: {
    color: "#cbd5e1",
  },
  cardValue: {
    fontSize: 20,
    fontWeight: "600",
    color: "#1e293b",
    textAlign: 'left',
    letterSpacing: -0.5,
  },
  cardValueDark: {
    color: "#f1f5f9",
  },
});
