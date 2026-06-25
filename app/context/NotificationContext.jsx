import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";

const BACKEND_URL = Constants.expoConfig?.extra?.BACKEND_URL;

const NotificationContext = createContext({
  notifications: [],
  unreadCount: 0,
  loading: false,
  refresh: () => {},
  markAsRead: (ids) => {},
  markAllRead: () => {},
  addNotification: (notif) => {},
});

export function useNotifications() {
  return useContext(NotificationContext);
}

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const socketRef = useRef(null);

  const getToken = useCallback(async () => {
    return await SecureStore.getItemAsync("shopkeeperToken");
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const token = await getToken();
      if (!token) return;
      const res = await fetch(`${BACKEND_URL}/api/shopkeeper/notifications?limit=50`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (err) {
      console.log("Fetch notifications error:", err);
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  const markAsRead = useCallback(async (ids) => {
    try {
      const token = await getToken();
      if (!token) return;
      await fetch(`${BACKEND_URL}/api/shopkeeper/notifications/read`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ids }),
      });
      setNotifications((prev) =>
        prev.map((n) => (ids.includes(n.id) ? { ...n, is_read: 1 } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - ids.length));
    } catch (err) {
      console.log("Mark read error:", err);
    }
  }, [getToken]);

  const markAllRead = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) return;
      await fetch(`${BACKEND_URL}/api/shopkeeper/notifications/read-all`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      setUnreadCount(0);
    } catch (err) {
      console.log("Mark all read error:", err);
    }
  }, [getToken]);

  const addNotification = useCallback((notif) => {
    setNotifications((prev) => [notif, ...prev]);
    setUnreadCount((prev) => prev + 1);
  }, []);

  // Listen to socket events for real-time notifications
  useEffect(() => {
    import("../../services/socket").then(({ default: socketService }) => {
      socketService.connect().then(() => {
        AsyncStorage.getItem("userId").then((id) => {
          if (id) socketService.emit("joinShop", Number(id));
        });
      });

      const onOrderCreated = (data) => {
        addNotification({
          id: Date.now(),
          type: "order",
          title: "New Order Received!",
          body: `Order #${data.orderId} — Rs.${data.totalAmount}`,
          order_id: data.orderId,
          data: data,
          is_read: 0,
          created_at: new Date().toISOString(),
        });
      };

      const onOrderStatusUpdate = (data) => {
        addNotification({
          id: Date.now() + 1,
          type: "order_status",
          title: `Order #${data.orderId} ${data.status}`,
          body: `Order #${data.orderId} status updated to ${data.status}`,
          order_id: data.orderId,
          data: data,
          is_read: 0,
          created_at: new Date().toISOString(),
        });
      };

      socketService.on("orderCreated", onOrderCreated);
      socketService.on("orderStatusUpdated", onOrderStatusUpdate);
      socketService.on("orderStatusUpdate", onOrderStatusUpdate);
      socketRef.current = socketService;

      return () => {
        socketService.off("orderCreated", onOrderCreated);
        socketService.off("orderStatusUpdated", onOrderStatusUpdate);
        socketService.off("orderStatusUpdate", onOrderStatusUpdate);
      };
    });
  }, [addNotification]);

  // Initial fetch
  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        refresh: fetchNotifications,
        markAsRead,
        markAllRead,
        addNotification,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}
