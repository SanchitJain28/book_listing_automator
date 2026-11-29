import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export function useMultiSelectList({
  open,
  validKeyMap,
  visibleSelectable,
  getKey,
}) {
  const [selectMode, setSelectMode] = useState(false);
  const [selectedSet, setSelectedSet] = useState(() => new Set());
  const lastCheckedRef = useRef(null);
  const selectAllInputRef = useRef(null);

  const visibleSelectableRef = useRef(visibleSelectable);
  visibleSelectableRef.current = visibleSelectable;
  const validKeyMapRef = useRef(validKeyMap);
  validKeyMapRef.current = validKeyMap;
  const getKeyRef = useRef(getKey);
  getKeyRef.current = getKey;

  useEffect(() => {
    if (!open) {
      setSelectMode(false);
      setSelectedSet(new Set());
      lastCheckedRef.current = null;
    }
  }, [open]);

  // Prune selections that vanished after updates or switching files
  const effectiveSelectedSet = useMemo(() => {
    if (selectedSet.size === 0) return selectedSet;
    let changed = false;
    const pruned = new Set();
    for (const key of selectedSet) {
      if (validKeyMap.has(key)) pruned.add(key);
      else changed = true;
    }
    return changed ? pruned : selectedSet;
  }, [selectedSet, validKeyMap]);

  const visibleSelectedCount = useMemo(() => {
    if (effectiveSelectedSet.size === 0) return 0;
    let count = 0;
    for (const item of visibleSelectable) {
      if (effectiveSelectedSet.has(getKeyRef.current(item))) count++;
    }
    return count;
  }, [visibleSelectable, effectiveSelectedSet]);

  useEffect(() => {
    if (selectAllInputRef.current) {
      selectAllInputRef.current.indeterminate =
        visibleSelectedCount > 0 &&
        visibleSelectedCount < visibleSelectable.length;
    }
  }, [visibleSelectedCount, visibleSelectable.length]);

  // 100% stable toggle handler so unchecked rows skip re-render via memo
  const handleToggle = useCallback((key, shiftKey) => {
    setSelectedSet((prev) => {
      const validMap = validKeyMapRef.current;
      const next = new Set();
      for (const existing of prev) {
        if (validMap.has(existing)) next.add(existing);
      }
      const shouldSelect = !next.has(key);

      if (shiftKey && lastCheckedRef.current) {
        const ordered = visibleSelectableRef.current;
        const extractKey = getKeyRef.current;
        let fromIdx = -1;
        let toIdx = -1;
        for (let i = 0; i < ordered.length; i++) {
          const itemKey = extractKey(ordered[i]);
          if (itemKey === lastCheckedRef.current) fromIdx = i;
          if (itemKey === key) toIdx = i;
        }
        if (fromIdx !== -1 && toIdx !== -1) {
          const [start, end] =
            fromIdx <= toIdx ? [fromIdx, toIdx] : [toIdx, fromIdx];
          for (let i = start; i <= end; i++) {
            const itemKey = extractKey(ordered[i]);
            if (shouldSelect) next.add(itemKey);
            else next.delete(itemKey);
          }
          lastCheckedRef.current = key;
          return next;
        }
      }

      if (shouldSelect) next.add(key);
      else next.delete(key);
      lastCheckedRef.current = key;
      return next;
    });
  }, []);

  const handleToggleAllVisible = useCallback(() => {
    const visible = visibleSelectableRef.current;
    if (!visible.length) return;
    const extractKey = getKeyRef.current;
    setSelectedSet((prev) => {
      const validMap = validKeyMapRef.current;
      const next = new Set();
      for (const existing of prev) {
        if (validMap.has(existing)) next.add(existing);
      }
      const allSelected = visible.every((item) => next.has(extractKey(item)));
      for (const item of visible) {
        const itemKey = extractKey(item);
        if (allSelected) next.delete(itemKey);
        else next.add(itemKey);
      }
      return next;
    });
  }, []);

  const removeKeys = useCallback((keys) => {
    setSelectedSet((prev) => {
      const next = new Set(prev);
      for (const key of keys) next.delete(key);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedSet(new Set());
    lastCheckedRef.current = null;
  }, []);

  const exitSelectMode = useCallback(() => {
    setSelectMode(false);
    setSelectedSet(new Set());
    lastCheckedRef.current = null;
  }, []);

  return {
    selectMode,
    setSelectMode,
    effectiveSelectedSet,
    visibleSelectedCount,
    selectAllInputRef,
    handleToggle,
    handleToggleAllVisible,
    removeKeys,
    clearSelection,
    exitSelectMode,
  };
}
