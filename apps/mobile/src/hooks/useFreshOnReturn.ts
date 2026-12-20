import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

/**
 * Devuelve una clave que cambia al salir de la pestaña. Usada como `key` de una lista, hace que al volver
 * se muestre siempre el inicio (el remonte ocurre mientras la pestaña está oculta, sin parpadeo visible).
 */
export function useFreshOnReturn(): number {
  const [n, setN] = useState(0);
  useFocusEffect(useCallback(() => () => setN((v) => v + 1), []));
  return n;
}
