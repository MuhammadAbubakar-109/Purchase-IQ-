import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api.js";

// One shopping session shared by every predict page, so the form keeps its values when you switch models.
const CustomerContext = createContext(null);
export const useCustomer = () => useContext(CustomerContext);

export function CustomerProvider({ children }) {
  const [options, setOptions] = useState(null);
  const [values, setValues] = useState(null);
  const [actual, setActual] = useState(null); // true / false when the form holds a real customer from the dataset
  const [error, setError] = useState(null);

  useEffect(() => {
    api("/api/options").then((o) => { setOptions(o); setValues(o.defaults); }, setError);
  }, []);

  const setField = useCallback((name, value) => { setValues((v) => ({ ...v, [name]: value })); setActual(null); }, []);
  const reset = useCallback(() => { setValues(options.defaults); setActual(null); }, [options]);
  const loadRandom = useCallback(async (purchased) => {
    const query = purchased === undefined ? "" : `?purchased=${purchased}`;
    const result = await api(`/api/customers/random${query}`);
    setValues(result.customer);
    setActual(result.actual_purchase);
  }, []);

  return (
    <CustomerContext.Provider value={{ options, values, actual, error, setField, reset, loadRandom }}>
      {children}
    </CustomerContext.Provider>
  );
}
