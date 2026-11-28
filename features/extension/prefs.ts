"use client";

import { create } from "zustand";

/** The project open on this device: the one she chose last (several projects, one at a time). */

const STORAGE_KEY = "lanima:extensao:projeto";

export const useChosenProject = create<{ id: string | null; loaded: boolean }>(() => ({ id: null, loaded: false }));

/** Reads the saved choice once on the device (not during server rendering). */
export function loadChosenProject() {
  if (useChosenProject.getState().loaded) return;
  let id: string | null = null;
  try {
    id = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage blocked: the newest project opens.
  }
  useChosenProject.setState({ id, loaded: true });
}

export function chooseProject(id: string | null) {
  useChosenProject.setState({ id, loaded: true });
  try {
    if (id) localStorage.setItem(STORAGE_KEY, id);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // The choice lasts for this visit.
  }
}
