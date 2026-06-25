import { Ionicons } from "@expo/vector-icons";
import React, { useCallback } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  RefreshControl,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useNotifications } from "../context/NotificationContext";

function timeAgo(dateStr) {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = Math.floor((now - then) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

const TYPE_ICONS = {
  order: "cart-outline",
  order_status: "checkmark-circle-outline",
  promo: "pricetag-outline",
  system: "information-circle-outline",
};

const TYPE_COLORS = {
  order: "#f59e0b",
  order_status: "#2EC4B6",
  promo: "#8B5CF6",
  system: "#6B7280",
};

export default function NotificationPanel({ visible, onClose }) {
  const { notifications, unreadCount, loading, refresh, markAsRead, markAllRead } =
    useNotifications();

  const handleMarkAllRead = useCallback(() => {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length > 0) markAllRead();
  }, [notifications, markAllRead]);

  const renderItem = useCallback(({ item }) => {
    const isUnread = !item.is_read;
    const icon = TYPE_ICONS[item.type] || "notifications-outline";
    const color = TYPE_COLORS[item.type] || "#6B7280";

    return (
      <View
        style={{
          flexDirection: "row",
          padding: 16,
          backgroundColor: isUnread ? "#F0F9FF" : "#FFFFFF",
          borderBottomWidth: 1,
          borderBottomColor: "#F0F0F0",
          gap: 12,
        }}
      >
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: `${color}15`,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Ionicons name={icon} size={20} color={color} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <Text
              style={{
                fontSize: 14,
                fontWeight: isUnread ? "700" : "600",
                color: "#1C1C1E",
                flex: 1,
              }}
              numberOfLines={1}
            >
              {item.title}
            </Text>
            {isUnread && (
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: "#f59e0b",
                  marginLeft: 8,
                  marginTop: 4,
                }}
              />
            )}
          </View>
          <Text
            style={{
              fontSize: 13,
              color: "#8E8E93",
              marginTop: 4,
              lineHeight: 18,
            }}
            numberOfLines={2}
          >
            {item.body}
          </Text>
          <Text style={{ fontSize: 11, color: "#C7C7CC", marginTop: 6 }}>
            {timeAgo(item.created_at)}
          </Text>
        </View>
      </View>
    );
  }, []);

  return (
    <Modal
      animationType="slide"
      transparent={true}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.3)" }}>
        <View
          style={{
            flex: 1,
            marginTop: 60,
            backgroundColor: "#FFFFFF",
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            overflow: "hidden",
          }}
        >
          {/* Header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 16,
              paddingVertical: 16,
              borderBottomWidth: 1,
              borderBottomColor: "#F0F0F0",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={{ fontSize: 18, fontWeight: "700", color: "#1C1C1E" }}>
                Notifications
              </Text>
              {unreadCount > 0 && (
                <View
                  style={{
                    backgroundColor: "#f59e0b",
                    borderRadius: 10,
                    paddingHorizontal: 8,
                    paddingVertical: 2,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: "700", color: "#FFFFFF" }}>
                    {unreadCount}
                  </Text>
                </View>
              )}
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              {unreadCount > 0 && (
                <TouchableOpacity onPress={handleMarkAllRead}>
                  <Text style={{ fontSize: 13, fontWeight: "600", color: "#f59e0b" }}>
                    Mark all read
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={24} color="#8E8E93" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Notification List */}
          {loading && notifications.length === 0 ? (
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
              <ActivityIndicator size="large" color="#000" />
            </View>
          ) : notifications.length === 0 ? (
            <View style={{ flex: 1, justifyContent: "center", alignItems: "center", paddingBottom: 80 }}>
              <Ionicons name="notifications-off-outline" size={48} color="#C7C7CC" />
              <Text style={{ fontSize: 14, color: "#8E8E93", marginTop: 12 }}>
                No notifications yet
              </Text>
              <Text style={{ fontSize: 12, color: "#C7C7CC", marginTop: 4 }}>
                New orders and updates will appear here
              </Text>
            </View>
          ) : (
            <FlatList
              data={notifications}
              keyExtractor={(item) => String(item.id)}
              renderItem={renderItem}
              contentContainerStyle={{ paddingBottom: 40 }}
              refreshControl={
                <RefreshControl refreshing={loading} onRefresh={refresh} />
              }
              ListFooterComponent={() =>
                notifications.length > 0 ? (
                  <View style={{ paddingVertical: 20, alignItems: "center" }}>
                    <Text style={{ fontSize: 12, color: "#C7C7CC" }}>
                      {notifications.length} notification{notifications.length !== 1 ? "s" : ""}
                    </Text>
                  </View>
                ) : null
              }
            />
          )}
        </View>
      </View>
    </Modal>
  );
}
