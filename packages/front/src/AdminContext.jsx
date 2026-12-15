import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

// Context to share parsed admin YAML JSON and auth(admin) state across the app
export const AdminContext = createContext({
  yml: null,
  setYml: () => {},
  admin: { token: null },
  setAdmin: () => {},
  popup: null,
  setPopup: () => {},
});

// External setter hook-up so non-React modules (e.g., auth provider) can update admin
let externalSetAdmin = null;
// Updates requested before the provider registered its setter (e.g. checkAuth
// resolving on first page load) are queued and applied on registration.
let pendingAdminUpdates = [];
const toUpdater = (nextAdmin) =>
  typeof nextAdmin === 'function' ? nextAdmin : (prev) => ({ ...prev, ...nextAdmin });

export const setAdminInContext = (nextAdmin) => {
  const updater = toUpdater(nextAdmin);
  if (typeof externalSetAdmin === 'function') {
    externalSetAdmin(updater);
  } else {
    pendingAdminUpdates.push(updater);
  }
};

export const AdminProvider = ({ initialYml = null, custom = null, children }) => {
  const [yml, setYml] = useState(initialYml);
  const [admin, setAdmin] = useState(() => ({
    token: typeof window !== 'undefined' ? (localStorage.getItem('token') || null) : null,
    authority: typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('authority') || 'null') : null,
  }));
  const [popup, setPopup] = useState(null);

  // Register synchronously so calls made during children's first effects aren't lost.
  externalSetAdmin = setAdmin;

  useEffect(() => {
    externalSetAdmin = setAdmin;
    if (pendingAdminUpdates.length) {
      const updates = pendingAdminUpdates;
      pendingAdminUpdates = [];
      updates.forEach((u) => setAdmin(u));
    }
    return () => {
      if (externalSetAdmin === setAdmin) externalSetAdmin = null;
    };
  }, []);

  // Expose YAML fields at the top level for backward compatibility,
  // and also provide `yml` and `admin` namespaces.
  const value = useMemo(
    () => ({ ...(yml || {}), yml, setYml, admin, setAdmin, custom, popup, setPopup }),
    [yml, admin, custom, popup]
  );

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
};

export const useAdminContext = () => {
  return useContext(AdminContext);
};

