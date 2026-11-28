// Gabarit des écrans connectés : le contenu au-dessus, la barre d'onglets en bas.

import { Outlet } from "react-router-dom";
import { TabBar } from "./TabBar";

export function AppLayout() {
  return (
    <div className="coquille">
      <Outlet />
      <TabBar />
    </div>
  );
}
