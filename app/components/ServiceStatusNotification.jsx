import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  useColorScheme,
  Animated,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const ServiceStatusNotification = ({ status, message, onDismiss }) => {
  const { width } = Dimensions.get('window');
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const [visible, setVisible] = useState(true);
  const [autoHideTimer, setAutoHideTimer] = useState(null);
  const slideAnim = React.useRef(new Animated.Value(0)).current;

  const colors = {
    background: isDark ? '#101014' : '#f8fafc',
    card: isDark ? '#23232a' : '#fff',
    text: isDark ? '#f3f4f6' : '#1e293b',
    subtext: isDark ? '#a1a1aa' : '#64748b',
    error: '#dc2626',
    errorBg: isDark ? '#7f1d1d' : '#fee2e2',
  };

  useEffect(() => {
    if (status === 'offline' && visible) {
      // Slide in animation
      Animated.timing(slideAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();

      // Auto-hide after 5 seconds
      const timer = setTimeout(() => {
        handleDismiss();
      }, 5000);

      setAutoHideTimer(timer);

      return () => {
        if (timer) clearTimeout(timer);
      };
    }
  }, [status, visible]);

  const handleDismiss = () => {
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      setVisible(false);
      if (onDismiss) {
        onDismiss();
      }
    });

    if (autoHideTimer) {
      clearTimeout(autoHideTimer);
    }
  };

  if (!visible || status !== 'offline') {
    return null;
  }

  const translateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-100, 0],
  });

  return (
    <Animated.View
      style={{
        transform: [{ translateY }],
        width: '100%',
      }}
    >
      <View
        style={{
          backgroundColor: colors.errorBg,
          borderBottomWidth: 2,
          borderBottomColor: colors.error,
          paddingHorizontal: 16,
          paddingVertical: 12,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, flex: 1 }}>
            <Ionicons
              name="alert-circle"
              size={20}
              color={colors.error}
              style={{ marginTop: 2 }}
            />
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: '600',
                  color: colors.error,
                  marginBottom: 4,
                }}
              >
                No orders today because our service is off
              </Text>
              {message && (
                <Text
                  style={{
                    fontSize: 12,
                    color: colors.subtext,
                    lineHeight: 18,
                  }}
                  numberOfLines={2}
                >
                  {message}
                </Text>
              )}
            </View>
          </View>

          <TouchableOpacity
            onPress={handleDismiss}
            style={{
              padding: 4,
              marginTop: -4,
            }}
          >
            <Ionicons
              name="close"
              size={20}
              color={colors.error}
            />
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
};

export default ServiceStatusNotification;
