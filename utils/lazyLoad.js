import React from 'react';
import { ActivityIndicator, View } from 'react-native';

/**
 * Lazy load component with loading fallback
 * Reduces initial bundle size by code splitting heavy screens
 */
export const lazyLoadComponent = (importFunc) => {
  const Component = React.lazy(importFunc);
  
  return (props) => (
    <React.Suspense
      fallback={
        <View className="flex-1 items-center justify-center bg-white">
          <ActivityIndicator size="large" color="#0066cc" />
        </View>
      }
    >
      <Component {...props} />
    </React.Suspense>
  );
};
