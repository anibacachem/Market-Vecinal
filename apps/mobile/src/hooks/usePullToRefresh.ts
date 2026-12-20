import { useCallback, useState } from "react";

/** Estado de "tirar para actualizar" propio: el spinner solo aparece por un gesto del usuario, no por recargas en segundo plano. */
export function usePullToRefresh(refetch: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    refetch().finally(() => setRefreshing(false));
  }, [refetch]);
  return { refreshing, onRefresh };
}
