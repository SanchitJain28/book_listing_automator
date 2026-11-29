import { useState } from "react";

export function useFileDrop({ onDropFile, onError }) {
  const [dragging, setDragging] = useState(false);

  const dropProps = {
    onDragOver: (event) => {
      event.preventDefault();
      setDragging(true);
    },
    onDragLeave: (event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        setDragging(false);
      }
    },
    onDrop: (event) => {
      event.preventDefault();
      setDragging(false);
      if (event.dataTransfer.files.length !== 1) {
        onError?.("Drop one output file at a time.");
      } else {
        onDropFile?.(event.dataTransfer.files[0]);
      }
    },
  };

  return { dragging, dropProps };
}
