"use client";

import { createContext, useContext } from "react";

type NexusAccess = {
  unlocked: boolean;
};

const NexusAccessContext = createContext<NexusAccess>({ unlocked: false });

export function useNexusAccess() {
  return useContext(NexusAccessContext);
}

export function NexusGate({ children }: { children: React.ReactNode }) {
  const value = { unlocked: false };

  return (
    <NexusAccessContext.Provider value={value}>
      {children}
    </NexusAccessContext.Provider>
  );
}
