import type { RouteObject } from "react-router";
import App from "./App";
import Home from "./pages/Home";

export const routes: RouteObject[] = [
  {
    element: <App />,
    children: [
      { index: true, element: <Home /> },
      { path: "*", element: <Home /> },
    ],
  },
];
