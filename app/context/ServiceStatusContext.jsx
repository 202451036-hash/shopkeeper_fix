import React, { createContext, useContext, useState, useEffect } from 'react';
import serviceStatusService from '../../services/serviceStatusService';
import logger from '../../services/logger';

const ServiceStatusContext = createContext();

export const ServiceStatusProvider = ({ children }) => {
  const [status, setStatus] = useState('online');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Initial status check
    const checkStatus = async () => {
      try {
        setLoading(true);
        const result = await serviceStatusService.getStatus();
        setStatus(result.status);
        setMessage(result.message || '');
        logger.info('Initial service status:', result.status);
      } catch (error) {
        logger.error('Error checking initial status:', error);
        setStatus('online'); // Default to online on error
      } finally {
        setLoading(false);
      }
    };

    checkStatus();

    // Subscribe to status changes
    const unsubscribe = serviceStatusService.subscribe((newStatus) => {
      logger.info('Service status changed:', newStatus.status);
      setStatus(newStatus.status);
      setMessage(newStatus.message || '');
    });

    // Start polling
    serviceStatusService.startPolling(60000); // Poll every 60 seconds

    return () => {
      unsubscribe();
      serviceStatusService.stopPolling();
    };
  }, []);

  const value = {
    status,
    message,
    loading,
    isOffline: status === 'offline',
    isOnline: status === 'online',
    refreshStatus: async () => {
      try {
        const result = await serviceStatusService.fetchStatus();
        setStatus(result.status);
        setMessage(result.message || '');
        return result;
      } catch (error) {
        logger.error('Error refreshing status:', error);
        throw error;
      }
    },
  };

  return (
    <ServiceStatusContext.Provider value={value}>
      {children}
    </ServiceStatusContext.Provider>
  );
};

export const useServiceStatus = () => {
  const context = useContext(ServiceStatusContext);
  if (!context) {
    throw new Error('useServiceStatus must be used within ServiceStatusProvider');
  }
  return context;
};
