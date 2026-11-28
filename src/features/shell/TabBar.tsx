// Barre de navigation du bas, présente sur tous les écrans connectés
// (docs/SPEC-AJUSTEMENTS-1.md §1). Icônes en trait, onglet actif en vert.

import { NavLink } from "react-router-dom";
import type { ReactNode } from "react";
import { fr } from "../../i18n/fr";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const TABS = [
  {
    to: "/accueil",
    label: fr.onglets.accueil,
    icon: (
      <Icon>
        <path d="M4 11 L12 4 L20 11" />
        <path d="M6 10 V20 H18 V10" />
      </Icon>
    ),
  },
  {
    to: "/seances",
    label: fr.onglets.seances,
    icon: (
      <Icon>
        <rect x="2" y="9" width="3" height="6" rx="1" />
        <rect x="19" y="9" width="3" height="6" rx="1" />
        <rect x="5" y="7" width="3" height="10" rx="1" />
        <rect x="16" y="7" width="3" height="10" rx="1" />
        <path d="M8 12 H16" />
      </Icon>
    ),
  },
  {
    to: "/courir",
    label: fr.onglets.courir,
    icon: (
      <Icon>
        <circle cx="14" cy="5" r="2" />
        <path d="M13 8 L9 12 L12 14 L11 19" />
        <path d="M9 12 L7 10 L4 12" />
        <path d="M12 14 L16 16 L19 14" />
      </Icon>
    ),
  },
  {
    to: "/progres",
    label: fr.onglets.progres,
    icon: (
      <Icon>
        <path d="M4 20 V14" />
        <path d="M9 20 V10" />
        <path d="M14 20 V13" />
        <path d="M19 20 V6" />
      </Icon>
    ),
  },
  {
    to: "/profil",
    label: fr.onglets.profil,
    icon: (
      <Icon>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20 C4 16 8 14 12 14 C16 14 20 16 20 20" />
      </Icon>
    ),
  },
] as const;

export function TabBar() {
  return (
    <nav className="onglets" aria-label="Navigation principale">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          className={({ isActive }) =>
            `onglets__onglet${isActive ? " onglets__onglet--actif" : ""}`
          }
        >
          {tab.icon}
          <span>{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
