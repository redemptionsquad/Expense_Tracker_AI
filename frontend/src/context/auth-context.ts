import { createContext } from 'react';
import type { AuthContextValue } from '../types';

// Kept in its own module so React Fast Refresh can treat AuthContext.tsx as a
// component-only file.
export const AuthContext = createContext<AuthContextValue | null>(null);
