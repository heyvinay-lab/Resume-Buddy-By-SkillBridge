"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { getBrowserQueryClient } from "@/lib/query/query-client";

const OptionalQueryClientContext = createContext<QueryClient | null>(null);

export function QueryProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState<QueryClient>(() => getBrowserQueryClient());

  return (
    <OptionalQueryClientContext.Provider value={queryClient}>
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </OptionalQueryClientContext.Provider>
  );
}

export function useOptionalQueryClient(): QueryClient | null {
  return useContext(OptionalQueryClientContext);
}
