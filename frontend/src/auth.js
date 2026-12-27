// Logged-in user, shared by every page.
import { createContext, useContext } from "react";

export const AuthContext = createContext({ user: null, refresh: async () => {}, logout: async () => {} });

export const useAuth = () => useContext(AuthContext);
