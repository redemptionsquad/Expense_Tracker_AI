import { createContext } from 'react';

// Kept in its own module so React Fast Refresh can treat AuthContext.jsx as a
// component-only file.
export const AuthContext = createContext(null);
