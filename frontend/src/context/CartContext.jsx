import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const CartContext = createContext();

const DEFAULT_RATES = {
  COP: { tasa: 3400, factor_redondeo: 100 },
  MXN: { tasa: 18, factor_redondeo: 1 },
  CLP: { tasa: 950, factor_redondeo: 10 },
  BRL: { tasa: 5.75, factor_redondeo: 0.01 },
  PEN: { tasa: 3.52, factor_redondeo: 0.01 }
};

export function CartProvider({ children }) {
  const [carrito, setCarrito] = useState([]);
  const [moneda, setMonedaState] = useState(() => {
    return localStorage.getItem('gp_selected_currency') || 'ARS';
  });
  const [exchangeRates, setExchangeRates] = useState(DEFAULT_RATES);
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletCurrency, setWalletCurrency] = useState('USD');

  const setMoneda = useCallback((nuevaMoneda) => {
    setMonedaState(nuevaMoneda);
    localStorage.setItem('gp_selected_currency', nuevaMoneda);
  }, []);

  const fetchRates = useCallback(async (force = false) => {
    const CACHE_KEY = 'gp_exchange_rates_cache';
    const CACHE_TTL = 5 * 60 * 1000; // 5 minutos
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        try {
          const { data, ts } = JSON.parse(cached);
          if (data && typeof data === 'object') {
            setExchangeRates(prev => ({ ...prev, ...data }));
            // Si el caché es reciente y no es forzado (ej: admin guardó), no llamar al backend
            if (!force && (Date.now() - ts) < CACHE_TTL) return;
          }
        } catch {}
      }

      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
      const endpoint = API_URL.endsWith('/api') ? `${API_URL}/exchange-rates` : `${API_URL}/api/exchange-rates`;
      const response = await fetch(endpoint);
      if (response.ok) {
        const data = await response.json();
        if (data && typeof data === 'object') {
          setExchangeRates(prev => ({ ...prev, ...data }));
          localStorage.setItem(CACHE_KEY, JSON.stringify({ data, ts: Date.now() }));
        }
      }
    } catch (err) {
      console.error('Error fetching exchange rates', err);
    }
  }, []);

  useEffect(() => {
    fetchRates();
    const handleUpdate = () => fetchRates(true); // forzar fetch cuando admin guarda tarifas
    window.addEventListener('gp_rates_updated', handleUpdate);
    return () => window.removeEventListener('gp_rates_updated', handleUpdate);
  }, [fetchRates]);

  const refreshWallet = useCallback(async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
      const resp = await fetch(`${API_URL}/auth/perfil`, {
        headers: { 'x-auth-token': token }
      });
      if (resp.ok) {
        const data = await resp.json();
        setWalletBalance(data.wallet_balance || 0);
        setWalletCurrency(data.wallet_currency || 'USD');
      }
    } catch (err) {
      console.error('Error fetching wallet', err);
    }
  }, []);

  // Fetch wallet on mount
  useEffect(() => {
    refreshWallet();
  }, [refreshWallet]);

  const agregarAlCarrito = (item) => {
    setCarrito((prev) => [...prev, { ...item, id: Date.now() }]);
  };

  const eliminarDelCarrito = (id) => {
    setCarrito((prev) => prev.filter((item) => item.id !== id));
  };

  const vaciarCarrito = () => setCarrito([]);

  const getPrecioCalculado = (item, tempMoneda = moneda) => {
    if (tempMoneda === 'USD') {
      return (item.precioUSDDescuento != null && item.precioUSDDescuento > 0)
        ? Number(item.precioUSDDescuento)
        : Number(item.precioUSD);
    } else if (tempMoneda === 'ARS') {
      return (item.precioARSDescuento != null && item.precioARSDescuento > 0)
        ? Number(item.precioARSDescuento)
        : Number(item.precioARS);
    } else {
      const baseUSD = (item.precioUSDDescuento != null && item.precioUSDDescuento > 0)
        ? Number(item.precioUSDDescuento)
        : Number(item.precioUSD);

      if (!exchangeRates || !exchangeRates[tempMoneda]) return baseUSD;

      const { tasa, factor_redondeo } = exchangeRates[tempMoneda];
      const precioConvertido = baseUSD * Number(tasa || 1);
      const factor = Number(factor_redondeo);

      if (factor && factor > 0) {
        const resultado = Math.ceil(precioConvertido / factor) * factor;
        return factor < 1 ? Number(resultado.toFixed(2)) : Math.round(resultado);
      }

      return Number(precioConvertido.toFixed(2));
    }
  };

  const getPrecioNormal = (item, tempMoneda = moneda) => {
    if (tempMoneda === 'USD') return Number(item.precioUSD);
    if (tempMoneda === 'ARS') return Number(item.precioARS);

    const baseUSD = Number(item.precioUSD);
    if (!exchangeRates || !exchangeRates[tempMoneda]) return baseUSD;
    const { tasa, factor_redondeo } = exchangeRates[tempMoneda];
    const precioConvertido = baseUSD * Number(tasa || 1);
    const factor = Number(factor_redondeo);

    if (factor && factor > 0) {
      const resultado = Math.ceil(precioConvertido / factor) * factor;
      return factor < 1 ? Number(resultado.toFixed(2)) : Math.round(resultado);
    }

    return Number(precioConvertido.toFixed(2));
  };

  const formatPrice = (value, tempMoneda = moneda) => {
    const num = Number(value);
    if (isNaN(num)) return `$ ${value}`;
    if (tempMoneda === 'USD') return `U$D ${num.toFixed(2)}`;
    if (tempMoneda === 'BRL') return `R$ ${num.toFixed(2)}`;
    if (tempMoneda === 'PEN') return `S/ ${num.toFixed(2)}`;
    if (tempMoneda === 'MXN' || tempMoneda === 'CLP' || tempMoneda === 'COP') {
      return `$ ${Math.round(num)}`;
    }
    return `$ ${value}`;
  };

  const totalCarrito = carrito.reduce((acc, item) => acc + getPrecioCalculado(item), 0);

  return (
    <CartContext.Provider value={{
      carrito, moneda, setMoneda, exchangeRates,
      agregarAlCarrito, eliminarDelCarrito, vaciarCarrito,
      totalCarrito, getPrecioCalculado, getPrecioNormal, formatPrice,
      walletBalance, walletCurrency, setWalletBalance, setWalletCurrency, refreshWallet,
      refreshExchangeRates: fetchRates
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}