import { createBrowserRouter, Link, Navigate } from "react-router";
import AuthPage from "../pages/Auth";
import Account, { Protected, SignOut } from "../pages/Account";
import Setup from "../pages/Setup";
import Carta from "../pages/Carta";
import Delivery from "../pages/Delivery";
import Reservas from "../pages/Reservas";
import Administracion from "../pages/Administracion";
import Cocina from "../pages/Cocina";
import Repartidor from "../pages/Repartidor";
export const router = createBrowserRouter([
  { path: "/", element: <Navigate to="/carta" replace /> },
  { path: "/ingresar", element: <AuthPage key="login" mode="login" /> },
  { path: "/registro", element: <AuthPage key="signup" mode="signup" /> },
  { path: "/recuperar", element: <AuthPage key="forgot" mode="forgot" /> },
  { path: "/restablecer", element: <AuthPage key="reset" mode="reset" /> },
  { path: "/configuracion", Component: Setup },
  { path: "/carta", Component: Carta },
  {
    element: <Protected roles={["cliente", "administrador"]} />,
    children: [
      { path: "/delivery", Component: Delivery },
      { path: "/reservas", Component: Reservas },
    ],
  },
  { path: "/salir", Component: SignOut },
  { element: <Protected />, children: [{ path: "/cuenta", Component: Account }] },
  {
    element: <Protected roles={["administrador"]} />,
    children: [{ path: "/administracion", element: <Administracion /> }],
  },
  {
    element: <Protected roles={["cocina", "administrador"]} />,
    children: [{ path: "/cocina", element: <Cocina /> }],
  },
  {
    element: <Protected roles={["repartidor", "administrador"]} />,
    children: [{ path: "/repartidor", element: <Repartidor /> }],
  },
  {
    path: "*",
    element: (
      <div className="state-screen">
        <h1>No encontramos esta página</h1>
        <Link className="text-link" to="/cuenta">
          Volver a mi cuenta
        </Link>
      </div>
    ),
  },
]);
