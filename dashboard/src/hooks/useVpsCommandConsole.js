import { useCallback, useEffect, useMemo, useState } from "react";

export function useVpsCommandConsole(hub, initialServerId) {
  const onlineServers = useMemo(
    () => hub.servers.filter((s) => s.status === "online"),
    [hub.servers],
  );
  const [selectedIds, setSelectedIds] = useState(() =>
    initialServerId ? [initialServerId] : [],
  );
  const [command, setCommand] = useState("");
  const [cwd, setCwd] = useState("");
  const [timeoutSec, setTimeoutSec] = useState("300");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState("");
  const [activeRunId, setActiveRunId] = useState(null);
  const [activeTargetId, setActiveTargetId] = useState(null);
  const [dangerPrompt, setDangerPrompt] = useState(null);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [presetName, setPresetName] = useState("");
  const [presetDesc, setPresetDesc] = useState("");

  useEffect(() => {
    if (initialServerId) setSelectedIds([initialServerId]);
  }, [initialServerId]);

  useEffect(() => {
    if (!selectedIds.length && onlineServers.length) {
      setSelectedIds([onlineServers[0].id]);
    }
  }, [onlineServers, selectedIds.length]);

  const activeRun = useMemo(
    () =>
      hub.recentRuns.find((r) => r.id === activeRunId) ||
      hub.recentRuns[0] ||
      null,
    [hub.recentRuns, activeRunId],
  );

  useEffect(() => {
    if (
      activeRun &&
      (!activeTargetId ||
        !activeRun.targets.some((t) => t.serverId === activeTargetId))
    ) {
      setActiveTargetId(activeRun.targets[0]?.serverId || null);
    }
  }, [activeRun, activeTargetId]);

  const toggleServer = useCallback((id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }, []);

  const selectAllOnline = useCallback(() => {
    setSelectedIds(onlineServers.map((s) => s.id));
  }, [onlineServers]);

  const clearSelected = useCallback(() => setSelectedIds([]), []);

  const applyPreset = useCallback((preset) => {
    setCommand(preset.command);
    setCwd(preset.cwd || "");
  }, []);

  const runCommand = useCallback(
    async (confirmDangerous = false) => {
      if (!command.trim() || !selectedIds.length) return;
      setSubmitting(true);
      setErr("");
      try {
        const res = await hub.execCommand({
          command: command.trim(),
          serverIds: selectedIds,
          cwd: cwd.trim(),
          timeoutMs: Math.max(5, Number(timeoutSec) || 300) * 1000,
          confirmDangerous,
        });
        setDangerPrompt(null);
        if (res.run?.id) {
          setActiveRunId(res.run.id);
          setActiveTargetId(res.run.targets?.[0]?.serverId || null);
        }
      } catch (e) {
        if (e.code === "DANGEROUS_COMMAND") {
          setDangerPrompt({ reasons: e.reasons || [e.message] });
        } else {
          setErr(e.message || "Command failed to dispatch.");
        }
      } finally {
        setSubmitting(false);
      }
    },
    [command, selectedIds, cwd, timeoutSec, hub],
  );

  const cancelRun = useCallback(
    async (serverId = null) => {
      if (!activeRun) return;
      try {
        await hub.cancelCommand(activeRun.id, serverId);
      } catch (e) {
        setErr(e.message);
      }
    },
    [activeRun, hub],
  );

  const saveTemplate = useCallback(async () => {
    if (!presetName.trim() || !command.trim()) return;
    try {
      await hub.createSavedCommand({
        name: presetName.trim(),
        command: command.trim(),
        description: presetDesc.trim(),
        cwd: cwd.trim(),
      });
      setSaveDialogOpen(false);
      setPresetName("");
      setPresetDesc("");
    } catch (e) {
      setErr(e.message);
    }
  }, [presetName, command, presetDesc, cwd, hub]);

  const activeTarget =
    activeRun?.targets?.find((t) => t.serverId === activeTargetId) || null;
  const outputKey =
    activeRun && activeTarget
      ? `${activeRun.id}::${activeTarget.serverId}`
      : "";
  const renderedOutput =
    (outputKey && hub.liveOutputs[outputKey]) || activeTarget?.outputTail || "";

  return {
    onlineServers,
    selectedIds,
    toggleServer,
    selectAllOnline,
    clearSelected,
    command,
    setCommand,
    cwd,
    setCwd,
    timeoutSec,
    setTimeoutSec,
    submitting,
    err,
    clearErr: () => setErr(""),
    applyPreset,
    runCommand,
    cancelRun,
    activeRun,
    setActiveRunId,
    activeTargetId,
    setActiveTargetId,
    activeTarget,
    renderedOutput,
    dangerPrompt,
    closeDangerPrompt: () => setDangerPrompt(null),
    saveDialogOpen,
    openSaveDialog: () => setSaveDialogOpen(true),
    closeSaveDialog: () => setSaveDialogOpen(false),
    presetName,
    setPresetName,
    presetDesc,
    setPresetDesc,
    saveTemplate,
  };
}
