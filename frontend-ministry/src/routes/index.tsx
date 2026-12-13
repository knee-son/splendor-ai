import type { ReactElement } from "react";

import ArenaPage from "@/pages/ArenaPage";
import GalleryPage from "@/pages/GalleryPage";
import LandingPage from "@/pages/LandingPage";
import PlayPage from "@/pages/PlayPage";

interface AppRoute {
  path: string;
  element: ReactElement;
}

export const appRoutes: AppRoute[] = [
  { path: "/", element: <LandingPage /> },
  { path: "/play", element: <PlayPage /> },
  { path: "/arena", element: <ArenaPage /> },
  { path: "/gallery", element: <GalleryPage /> },
  // legacy paths
  { path: "/initial-game-state", element: <PlayPage /> },
  { path: "/train", element: <ArenaPage /> },
  { path: "/cards", element: <GalleryPage /> },
  { path: "/nobles", element: <GalleryPage /> },
];
