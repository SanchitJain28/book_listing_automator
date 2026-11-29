import { useCallback, useMemo, useRef, useState } from "react";
import {
  fetchBlockedDomains,
  mutateBlockedDomains,
} from "../utils/manualSearchApi";
import { createDomainBlockMatcher } from "../utils/manualSearchRecords";

export function useBlockedDomains({ onError, onToast, onDomainsBlocked }) {
  const [blockedDomains, setBlockedDomains] = useState([]);
  const [systemDomains, setSystemDomains] = useState([]);
  const [blockedBusy, setBlockedBusy] = useState(false);

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;
  const onDomainsBlockedRef = useRef(onDomainsBlocked);
  onDomainsBlockedRef.current = onDomainsBlocked;

  const loadBlockedList = useCallback(async () => {
    try {
      const data = await fetchBlockedDomains();
      if (!data) return;
      setBlockedDomains(data.blockedDomains || []);
      setSystemDomains(data.systemDomains || []);
    } catch {}
  }, []);

  const blockDomain = useCallback(async (urlOrDomain) => {
    if (!urlOrDomain) return false;
    setBlockedBusy(true);
    try {
      const data = await mutateBlockedDomains(
        { action: "add", urlOrDomain },
        "Could not block domain",
      );
      setBlockedDomains(data.blockedDomains || []);
      setSystemDomains(data.systemDomains || []);
      if (data.domain) {
        onDomainsBlockedRef.current?.([data.domain]);
      }
      onToastRef.current?.(
        data.alreadyBlocked
          ? `${data.domain} is already blocked`
          : `Blocked ${data.domain} in urlFilter.js`,
        data.alreadyBlocked ? null : data.domain,
      );
      return true;
    } catch (err) {
      onErrorRef.current?.(err.message);
      return false;
    } finally {
      setBlockedBusy(false);
    }
  }, []);

  const unblockDomain = useCallback(async (domain) => {
    if (!domain) return;
    setBlockedBusy(true);
    try {
      const data = await mutateBlockedDomains(
        { action: "remove", domain },
        "Could not unblock domain",
      );
      setBlockedDomains(data.blockedDomains || []);
      setSystemDomains(data.systemDomains || []);
      onToastRef.current?.(`Unblocked ${data.domain}`);
    } catch (err) {
      onErrorRef.current?.(err.message);
    } finally {
      setBlockedBusy(false);
    }
  }, []);

  const blockDomains = useCallback(
    async (domains) => {
      const list = [...new Set((domains || []).filter(Boolean))];
      if (!list.length) return;
      if (list.length === 1) return blockDomain(list[0]);
      setBlockedBusy(true);
      try {
        const data = await mutateBlockedDomains(
          { action: "add", domains: list },
          "Could not block domains",
        );
        setBlockedDomains(data.blockedDomains || []);
        setSystemDomains(data.systemDomains || []);
        const added = data.added || [];
        if (added.length) {
          onDomainsBlockedRef.current?.(added);
        }
        onToastRef.current?.(
          added.length
            ? `Blocked ${added.length} website${added.length === 1 ? "" : "s"} in urlFilter.js`
            : "Selected websites are already blocked",
          added.length ? added : null,
        );
      } catch (err) {
        onErrorRef.current?.(err.message);
      } finally {
        setBlockedBusy(false);
      }
    },
    [blockDomain],
  );

  const unblockDomains = useCallback(
    async (domains) => {
      const list = [...new Set((domains || []).filter(Boolean))];
      if (!list.length) return;
      if (list.length === 1) return unblockDomain(list[0]);
      setBlockedBusy(true);
      try {
        const data = await mutateBlockedDomains(
          { action: "remove", domains: list },
          "Could not unblock domains",
        );
        setBlockedDomains(data.blockedDomains || []);
        setSystemDomains(data.systemDomains || []);
        const removed = data.removed || [];
        onToastRef.current?.(
          `Unblocked ${removed.length} website${removed.length === 1 ? "" : "s"}`,
        );
      } catch (err) {
        onErrorRef.current?.(err.message);
      } finally {
        setBlockedBusy(false);
      }
    },
    [unblockDomain],
  );

  const blockedDomainSet = useMemo(
    () => new Set(blockedDomains),
    [blockedDomains],
  );

  const isDomainBlocked = useMemo(
    () => createDomainBlockMatcher(blockedDomains, systemDomains),
    [blockedDomains, systemDomains],
  );

  return {
    blockedDomains,
    systemDomains,
    blockedBusy,
    blockedDomainSet,
    isDomainBlocked,
    loadBlockedList,
    blockDomain,
    unblockDomain,
    blockDomains,
    unblockDomains,
  };
}
