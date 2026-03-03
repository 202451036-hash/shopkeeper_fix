import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import shopkeeperApi from './api';
import socketService from './socket';

export const useShopkeeperStore = create(
  persist(
    (set, get) => ({
      // Auth state
      isAuthenticated: false,
      shopkeeper: null,
      token: null,

      // Data state
      profile: null,
      orders: [],
      products: [],
      globalProducts: [],
      earnings: null,
      earningsHistory: [],
      stats: null,

      // UI state
      loading: false,
      error: null,

      // Auth actions
      login: async (email, password) => {
        set({ loading: true, error: null });
        try {
          const response = await shopkeeperApi.login(email, password);
          if (response.success) {
            // Persist shopkeeperId for socket fallback (JWE token support)
            try {
              if (response.user?.id != null) {
                await AsyncStorage.setItem('userId', String(response.user.id));
              }
            } catch {}
            set({
              isAuthenticated: true,
              shopkeeper: response.user,
              token: response.token,
              loading: false,
            });
            
            // Connect socket after login
            await socketService.connect();
            
            return response;
          }
        } catch (error) {
          set({ error: error.message, loading: false });
          throw error;
        }
      },

      register: async (formData) => {
        set({ loading: true, error: null });
        try {
          const response = await shopkeeperApi.register(formData);
          if (response.success) {
            // Persist shopkeeperId for socket fallback (JWE token support)
            try {
              if (response.user?.id != null) {
                await AsyncStorage.setItem('userId', String(response.user.id));
              }
            } catch {}
            set({
              isAuthenticated: true,
              shopkeeper: response.user,
              token: response.token,
              loading: false,
            });
            
            await socketService.connect();
            return response;
          }
        } catch (error) {
          set({ error: error.message, loading: false });
          throw error;
        }
      },

      logout: async () => {
        await shopkeeperApi.logout();
        socketService.disconnect();
        try {
          await AsyncStorage.removeItem('userId');
        } catch {}
        set({
          isAuthenticated: false,
          shopkeeper: null,
          token: null,
          profile: null,
          orders: [],
          products: [],
          globalProducts: [],
          earnings: null,
          earningsHistory: [],
          stats: null,
        });
      },

      // Profile actions
      fetchProfile: async () => {
        try {
          const shopkeeperId = get().shopkeeper?.id;
          if (!shopkeeperId) throw new Error('No shopkeeper ID');
          
          const response = await shopkeeperApi.getProfile(shopkeeperId);
          set({ profile: response.user });
          return response;
        } catch (error) {
          set({ error: error.message });
          throw error;
        }
      },

      updateProfile: async (formData) => {
        try {
          const shopkeeperId = get().shopkeeper?.id;
          if (!shopkeeperId) throw new Error('No shopkeeper ID');
          
          const response = await shopkeeperApi.updateProfile(shopkeeperId, formData);
          set({ profile: response.user, shopkeeper: response.user });
          return response;
        } catch (error) {
          set({ error: error.message });
          throw error;
        }
      },

      // Order actions
      fetchOrders: async (status = null) => {
        set({ loading: true });
        try {
          const response = await shopkeeperApi.getOrders(status);
          set({ orders: response.orders, loading: false });
          return response;
        } catch (error) {
          set({ error: error.message, loading: false });
          throw error;
        }
      },

      updateOrderStatus: async (orderId, status) => {
        try {
          const response = await shopkeeperApi.updateOrderStatus(orderId, status);
          
          // Update local state
          const orders = get().orders.map(order =>
            order.order_id === orderId ? { ...order, status } : order
          );
          set({ orders });
          
          return response;
        } catch (error) {
          set({ error: error.message });
          throw error;
        }
      },

      // Product actions
      fetchProducts: async () => {
        try {
          const response = await shopkeeperApi.getProducts();
          set({ products: response.products });
          return response;
        } catch (error) {
          set({ error: error.message });
          throw error;
        }
      },

      addProduct: async (formData) => {
        try {
          const response = await shopkeeperApi.addProduct(formData);
          const products = [...get().products, response.product];
          set({ products });
          return response;
        } catch (error) {
          set({ error: error.message });
          throw error;
        }
      },

      updateProduct: async (productId, formData) => {
        try {
          const response = await shopkeeperApi.updateProduct(productId, formData);
          const products = get().products.map(product =>
            product.id === productId ? response.product : product
          );
          set({ products });
          return response;
        } catch (error) {
          set({ error: error.message });
          throw error;
        }
      },

      deleteProduct: async (productId) => {
        try {
          await shopkeeperApi.deleteProduct(productId);
          const products = get().products.filter(p => p.id !== productId);
          set({ products });
        } catch (error) {
          set({ error: error.message });
          throw error;
        }
      },

      updateStock: async (productId, stock) => {
        try {
          const response = await shopkeeperApi.updateStock(productId, stock);
          const products = get().products.map(product =>
            product.id === productId ? response.product : product
          );
          set({ products });
          return response;
        } catch (error) {
          set({ error: error.message });
          throw error;
        }
      },

      // Global products
      fetchGlobalProducts: async () => {
        try {
          const response = await shopkeeperApi.getGlobalProducts();
          set({ globalProducts: response.products });
          return response;
        } catch (error) {
          set({ error: error.message });
          throw error;
        }
      },

      addFromGlobal: async (globalProductId, price, stock) => {
        try {
          const response = await shopkeeperApi.addFromGlobal(globalProductId, price, stock);
          const products = [...get().products, response.product];
          set({ products });
          return response;
        } catch (error) {
          set({ error: error.message });
          throw error;
        }
      },

      // Earnings actions
      fetchEarnings: async () => {
        try {
          const response = await shopkeeperApi.getEarnings();
          set({ earnings: response.earnings });
          return response;
        } catch (error) {
          set({ error: error.message });
          throw error;
        }
      },

      fetchEarningsHistory: async () => {
        try {
          const response = await shopkeeperApi.getEarningsHistory();
          set({ earningsHistory: response.history });
          return response;
        } catch (error) {
          set({ error: error.message });
          throw error;
        }
      },

      submitPaymentRequest: async (amount, paymentMethod, transactionId) => {
        try {
          const response = await shopkeeperApi.submitPaymentRequest(amount, paymentMethod, transactionId);
          return response;
        } catch (error) {
          set({ error: error.message });
          throw error;
        }
      },

      // Payment Info - Get admin payment credentials
      fetchPaymentInfo: async () => {
        try {
          const response = await shopkeeperApi.getPaymentInfo();
          return response;
        } catch (error) {
          set({ error: error.message });
          throw error;
        }
      },

      // Stats
      fetchStats: async () => {
        try {
          const response = await shopkeeperApi.getStats();
          set({ stats: response });
          return response;
        } catch (error) {
          set({ error: error.message });
          throw error;
        }
      },

      // Real-time updates
      addNewOrder: (orderData) => {
        const orders = [orderData, ...get().orders];
        set({ orders });
      },

      updateOrderStatusRealtime: (orderId, status) => {
        const orders = get().orders.map(order =>
          order.order_id === orderId ? { ...order, status } : order
        );
        set({ orders });
      },

      // Clear error
      clearError: () => set({ error: null }),
    }),
    {
      name: 'shopkeeper-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        shopkeeper: state.shopkeeper,
        token: state.token,
      }),
    }
  )
);

// Setup socket listeners
socketService.on('newOrderReceived', (orderData) => {
  useShopkeeperStore.getState().addNewOrder(orderData);
});

socketService.on('orderStatusUpdated', (updateData) => {
  useShopkeeperStore.getState().updateOrderStatusRealtime(updateData.orderId, updateData.status);
});
