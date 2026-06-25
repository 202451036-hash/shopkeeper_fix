/**
 * Socket Service Lazy Loader
 * 
 * This module provides lazy loading for the socket.io-client library,
 * which is a heavy dependency (~200KB). By deferring its load until
 * actually needed, we reduce the initial bundle size.
 * 
 * Benefits:
 * - Reduces initial bundle size by ~200KB
 * - Socket.io-client only loads when socket connection is needed
 * - Improves app startup time
 * - Maintains same API as direct socket service import
 * 
 * Usage:
 * ```javascript
 * import { getSocketService } from '@/services/socketLoader';
 * 
 * // Socket service will be loaded on first call
 * const socketService = await getSocketService();
 * await socketService.connect();
 * ```
 */

let socketServiceInstance = null;
let socketServicePromise = null;

/**
 * Get Socket Service Instance (Lazy Loaded)
 * 
 * Returns a promise that resolves to the socket service instance.
 * The socket.io-client library is only loaded on first call.
 * 
 * @returns {Promise<SocketService>} Socket service instance
 */
export const getSocketService = async () => {
  // Return existing instance if already loaded
  if (socketServiceInstance) {
    return socketServiceInstance;
  }

  // Return existing promise if loading is in progress
  if (socketServicePromise) {
    return socketServicePromise;
  }

  // Start loading socket service
  socketServicePromise = import('./socket')
    .then((module) => {
      socketServiceInstance = module.default;
      socketServicePromise = null;
      return socketServiceInstance;
    })
    .catch((error) => {
      console.error('Failed to load socket service:', error);
      socketServicePromise = null;
      throw error;
    });

  return socketServicePromise;
};

/**
 * Preload Socket Service
 * 
 * Optionally preload the socket service in the background
 * without blocking the main thread. Useful for warming up
 * the socket connection before it's needed.
 * 
 * @returns {Promise<void>}
 */
export const preloadSocketService = async () => {
  try {
    await getSocketService();
  } catch (error) {
    // Silently fail - socket will be loaded when actually needed
    console.warn('Socket service preload failed:', error);
  }
};

/**
 * Check if Socket Service is Loaded
 * 
 * @returns {boolean} True if socket service is already loaded
 */
export const isSocketServiceLoaded = () => {
  return socketServiceInstance !== null;
};
