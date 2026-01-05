import React from 'react';
import { ActivityIndicator, View, useColorScheme } from 'react-native';

/**
 * Lazy Load Component Utility
 * 
 * Provides a wrapper for React.lazy() with a loading fallback.
 * Useful for manual lazy loading of components when needed.
 * 
 * Note: Expo Router (v6+) automatically lazy loads file-based routes,
 * so this utility is primarily for component-level code splitting.
 * 
 * Usage:
 * ```jsx
 * import { lazyLoadComponent } from '@/utils/lazyLoad';
 * 
 * const HeavyComponent = lazyLoadComponent(() => import('./HeavyComponent'));
 * 
 * function MyScreen() {
 *   return <HeavyComponent />;
 * }
 * ```
 * 
 * Benefits:
 * - Reduces initial bundle size
 * - Improves app startup time
 * - Loads components on-demand
 * - Provides consistent loading UI
 * 
 * @param {Function} importFunc - Dynamic import function
 * @returns {React.Component} Lazy loaded component with Suspense wrapper
 */
export const lazyLoadComponent = (importFunc) => {
  const Component = React.lazy(importFunc);
  
  return (props) => {
    const colorScheme = useColorScheme();
    const isDark = colorScheme === 'dark';
    
    return (
      <React.Suspense
        fallback={
          <View 
            style={{
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isDark ? '#18181b' : '#ffffff',
            }}
          >
            <ActivityIndicator 
              size="large" 
              color={isDark ? '#ffffff' : '#0066cc'} 
            />
          </View>
        }
      >
        <Component {...props} />
      </React.Suspense>
    );
  };
};

/**
 * Lazy Load Component with Custom Loading
 * 
 * Similar to lazyLoadComponent but allows custom loading component.
 * 
 * Usage:
 * ```jsx
 * const HeavyComponent = lazyLoadComponentWithFallback(
 *   () => import('./HeavyComponent'),
 *   <CustomLoadingScreen />
 * );
 * ```
 * 
 * @param {Function} importFunc - Dynamic import function
 * @param {React.ReactNode} fallback - Custom loading component
 * @returns {React.Component} Lazy loaded component with custom Suspense fallback
 */
export const lazyLoadComponentWithFallback = (importFunc, fallback) => {
  const Component = React.lazy(importFunc);
  
  return (props) => (
    <React.Suspense fallback={fallback}>
      <Component {...props} />
    </React.Suspense>
  );
};

/**
 * Lazy Load Module (Non-Component)
 * 
 * Provides lazy loading for non-React modules like services or utilities.
 * Useful for deferring heavy third-party libraries until needed.
 * 
 * Usage:
 * ```javascript
 * import { lazyLoadModule } from '@/utils/lazyLoad';
 * 
 * const getHeavyLibrary = lazyLoadModule(() => import('heavy-library'));
 * 
 * async function useLibrary() {
 *   const lib = await getHeavyLibrary();
 *   lib.doSomething();
 * }
 * ```
 * 
 * Benefits:
 * - Reduces initial bundle size
 * - Defers loading of heavy dependencies
 * - Caches loaded modules for subsequent calls
 * 
 * @param {Function} importFunc - Dynamic import function
 * @returns {Function} Function that returns a promise resolving to the module
 */
export const lazyLoadModule = (importFunc) => {
  let moduleCache = null;
  let loadingPromise = null;

  return async () => {
    // Return cached module if already loaded
    if (moduleCache) {
      return moduleCache;
    }

    // Return existing promise if loading is in progress
    if (loadingPromise) {
      return loadingPromise;
    }

    // Start loading module
    loadingPromise = importFunc()
      .then((module) => {
        moduleCache = module.default || module;
        loadingPromise = null;
        return moduleCache;
      })
      .catch((error) => {
        console.error('Failed to load module:', error);
        loadingPromise = null;
        throw error;
      });

    return loadingPromise;
  };
};

/**
 * Preload Component
 * 
 * Preload a lazy component in the background without rendering it.
 * Useful for warming up components before they're needed.
 * 
 * Usage:
 * ```javascript
 * import { preloadComponent } from '@/utils/lazyLoad';
 * 
 * // Preload in the background
 * preloadComponent(() => import('./HeavyComponent'));
 * ```
 * 
 * @param {Function} importFunc - Dynamic import function
 * @returns {Promise<void>}
 */
export const preloadComponent = async (importFunc) => {
  try {
    await importFunc();
  } catch (error) {
    console.warn('Component preload failed:', error);
  }
};
