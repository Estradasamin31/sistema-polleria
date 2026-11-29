import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

export type Role = "cliente" | "cocina" | "repartidor" | "administrador";
type Profile = { id: string; display_name: string; role: Role };
type AuthState = {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  error: string;
  retry: () => void;
};
const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [profileUserId, setProfileUserId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let eventReceived = false;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      eventReceived = true;
      if (active) {
        setSession(next);
        setSessionLoading(false);
      }
    });
    supabase.auth
      .getSession()
      .then(({ data, error: authError }) => {
        if (!active || eventReceived) return;
        setSession(data.session);
        if (authError) setError("No pudimos recuperar tu sesión. Inténtalo otra vez.");
        setSessionLoading(false);
      })
      .catch(() => {
        if (active) {
          setError("No pudimos conectar con Supabase. Revisa tu conexión.");
          setSessionLoading(false);
        }
      });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [attempt]);

  const userId = session?.user.id;
  useEffect(() => {
    let active = true;
    setProfile(null);
    setProfileUserId(null);
    if (!userId) {
      setProfileLoading(false);
      return;
    }
    setProfileLoading(true);
    setError("");
    Promise.resolve(
      supabase.from("profiles").select("id, display_name, role").eq("id", userId).single(),
    )
      .then(({ data, error: profileError }) => {
        if (!active) return;
        if (
          profileError ||
          !data ||
          !["cliente", "cocina", "repartidor", "administrador"].includes(data.role)
        ) {
          setError(
            "No pudimos leer tu perfil. Comprueba la conexión y que el SQL de la fase 1 esté instalado.",
          );
        } else {
          setProfile(data as Profile);
          setProfileUserId(userId);
        }
        setProfileLoading(false);
      })
      .catch(() => {
        if (active) {
          setError("No pudimos cargar tu perfil. Revisa tu conexión.");
          setProfileLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [userId, attempt]);

  return (
    <AuthContext.Provider
      value={{
        session,
        profile: profileUserId === userId ? profile : null,
        loading: sessionLoading || profileLoading || Boolean(userId && !profileUserId && !error),
        error,
        retry: () => {
          setError("");
          setSessionLoading(true);
          setAttempt((n) => n + 1);
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("Falta AuthProvider");
  return auth;
}
