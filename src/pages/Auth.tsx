import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { supabase } from "../lib/supabase";
import { Mascot } from "../components/Art";
import { useAuth } from "../auth/AuthProvider";

type Mode = "login" | "signup" | "forgot" | "reset";
const labels = {
  login: ["Qué bueno verte.", "Ingresa a tu cuenta y prepárate para lo bueno.", "Iniciar sesión"],
  signup: [
    "Un lugar en la mesa.",
    "Crea tu cuenta y sé parte de nuestra familia.",
    "Crear mi cuenta",
  ],
  forgot: [
    "Volvamos a conectar.",
    "Te enviaremos un enlace para recuperar tu contraseña.",
    "Enviar enlace",
  ],
  reset: [
    "Empecemos de nuevo.",
    "Elige una contraseña segura para tu cuenta.",
    "Guardar contraseña",
  ],
};

function explain(code?: string) {
  switch (code) {
    case "invalid_credentials":
      return "El correo o la contraseña no son correctos.";
    case "email_not_confirmed":
      return "Confirma tu correo antes de iniciar sesión. Revisa también la carpeta de spam.";
    case "user_already_exists":
      return "No pudimos crear la cuenta. Si ya tienes una, inicia sesión o recupera tu contraseña.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Se han realizado muchos intentos. Espera unos minutos y vuelve a probar.";
    case "weak_password":
      return "La contraseña es muy débil. Usa al menos 8 caracteres con letras y números.";
    case "signup_disabled":
      return "El registro no está disponible por ahora. Contacta al local.";
    default:
      return "No pudimos completar la solicitud. Revisa tu conexión e inténtalo de nuevo. Si usaste un enlace, puede haber vencido.";
  }
}

export default function AuthPage({ mode }: { mode: Mode }) {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [visible, setVisible] = useState(false);
  const [title, subtitle, action] = labels[mode];
  const hasPassword = mode !== "forgot";
  const urlError =
    new URLSearchParams(window.location.hash.slice(1)).has("error") ||
    new URLSearchParams(window.location.search).has("error");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    const form = event.currentTarget;
    const values = new FormData(form);
    const email = String(values.get("email") || "").trim();
    const password = String(values.get("password") || "");
    try {
      if ((mode === "signup" || mode === "reset") && password !== values.get("confirm")) {
        setError("Las contraseñas no coinciden.");
        return;
      }
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          setError(explain(error.code));
          return;
        }
        navigate("/cuenta", { replace: true });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: String(values.get("name") || "").trim() },
            emailRedirectTo: `${window.location.origin}/cuenta`,
          },
        });
        if (error) {
          setError(explain(error.code));
          return;
        }
        if (data.session) navigate("/cuenta", { replace: true });
        else {
          setMessage(
            "Revisa tu correo para confirmar la cuenta. Si ya tienes una, puedes iniciar sesión o recuperar tu contraseña.",
          );
          form.reset();
        }
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/restablecer`,
        });
        if (error) {
          setError(explain(error.code));
          return;
        }
        setMessage(
          "Si existe una cuenta con ese correo, recibirás un enlace. Revisa también la carpeta de spam.",
        );
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) {
          setError(explain(error.code));
          return;
        }
        setMessage("Tu contraseña se actualizó correctamente. Ya puedes ir a tu cuenta.");
        form.reset();
      }
    } catch {
      setError("No pudimos conectar. Revisa tu conexión e inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
  }

  if (loading)
    return (
      <p className="p-12 text-center" role="status">
        Comprobando tu sesión…
      </p>
    );
  if (session && (mode === "login" || mode === "signup")) return <Navigate to="/cuenta" replace />;

  return (
    <main className="auth-layout">
      <aside className="auth-story">
        <Link to="/ingresar" className="brand">
          BRASA<span>.</span>
          <small>POLLERÍA PERUANA</small>
        </Link>
        <div className="story-copy">
          <span className="eyebrow">AQUÍ SE COMPARTE LO BUENO</span>
          <h1>
            La buena mesa
            <br />
            empieza contigo<span>.</span>
          </h1>
          <p>
            El sabor de siempre. Tu próximo encuentro.
            <br />
            Una cuenta para disfrutarlo todo.
          </p>
          <div className="story-tags">
            <span>Hecho con tradición</span>
            <span>Servido con cariño</span>
          </div>
        </div>
        <Mascot className="story-mascot" />
        <div className="story-footer">
          <span>POLLO A LA BRASA · PERÚ</span>
          <span>DESDE EL PRIMER BOCADO.</span>
        </div>
      </aside>
      <section className="auth-form-side">
        <div className="auth-top">
          <span>Tu mesa te espera</span>
          <Link to="/carta">Ver la carta</Link>
        </div>
        <div className="auth-form-wrap">
          <p className="eyebrow text-[#ad3326]">BIENVENIDO A BRASA</p>
          <h2>{title}</h2>
          <p className="form-subtitle">{subtitle}</p>
          {urlError && (
            <p className="notice error" role="alert">
              El enlace no es válido o ha vencido. Solicita uno nuevo.
            </p>
          )}
          {mode === "reset" && !session ? (
            <div className="notice">
              <p>Necesitas abrir el enlace de recuperación que recibiste por correo.</p>
              <Link to="/recuperar" className="text-link">
                Solicitar un nuevo enlace
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-8 space-y-5">
              {mode === "signup" && (
                <label className="field">
                  Tu nombre
                  <input
                    name="name"
                    required
                    minLength={2}
                    maxLength={120}
                    autoComplete="name"
                    placeholder="¿Cómo te llamas?"
                  />
                </label>
              )}
              {mode !== "reset" && (
                <label className="field">
                  Correo electrónico
                  <input
                    name="email"
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="email"
                    placeholder="tu@correo.com"
                  />
                </label>
              )}
              {hasPassword && (
                <div>
                  <label className="field" htmlFor="password">
                    Contraseña
                  </label>
                  <div className="password-field">
                    <input
                      id="password"
                      name="password"
                      type={visible ? "text" : "password"}
                      required
                      minLength={mode === "login" ? 1 : 8}
                      maxLength={128}
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      placeholder={mode === "login" ? "Tu contraseña" : "Mínimo 8 caracteres"}
                    />
                    <button
                      type="button"
                      onClick={() => setVisible(!visible)}
                      aria-pressed={visible}
                    >
                      {visible ? "Ocultar" : "Mostrar"}
                    </button>
                  </div>
                  {mode === "login" && (
                    <div className="mt-3 text-right">
                      <Link className="text-link" to="/recuperar">
                        ¿Olvidaste tu contraseña?
                      </Link>
                    </div>
                  )}
                </div>
              )}
              {(mode === "signup" || mode === "reset") && (
                <label className="field">
                  Confirma tu contraseña
                  <input
                    name="confirm"
                    type={visible ? "text" : "password"}
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder="Escríbela una vez más"
                  />
                </label>
              )}
              {error && (
                <p className="notice error" role="alert">
                  {error}
                </p>
              )}
              {message && (
                <p className="notice" role="status">
                  {message}
                </p>
              )}
              <button className="primary-button w-full" type="submit" disabled={busy}>
                {busy ? "Procesando…" : action}
                <span aria-hidden="true">→</span>
              </button>
            </form>
          )}
          <p className="mt-7 text-center text-sm text-[#756d62]">
            {mode === "login" ? (
              <>
                ¿Primera vez por aquí?{" "}
                <Link className="text-link" to="/registro">
                  Crea tu cuenta
                </Link>
              </>
            ) : mode === "reset" && session ? (
              <Link className="text-link" to="/cuenta">
                Ir a mi cuenta
              </Link>
            ) : (
              <>
                ¿Ya tienes cuenta?{" "}
                <Link className="text-link" to="/ingresar">
                  Inicia sesión
                </Link>
              </>
            )}
          </p>
          <p className="mt-10 border-t border-[#e6e0d6] pt-5 text-center text-xs leading-5 text-[#8b8277]">
            🍗 Pide delivery, reserva tu mesa y sigue tus pedidos
            <br />
            desde una sola cuenta.
          </p>
        </div>
        <p className="auth-bottom">Sabor peruano. Momentos que se quedan.</p>
      </section>
    </main>
  );
}
