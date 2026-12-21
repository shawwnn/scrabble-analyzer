import { FileText, Grid2X2, Plus, RotateCcw, Save, Type } from "lucide-react";
import MobileBoardActionBar, { type MobileBoardActionGroup } from "./MobileBoardActionBar";
import { useIsTablet } from "@/hooks/use-tablet";

type Props = {
  onPick: () => void;
  onNotes?: () => void;
  onSave: () => void;
  onRack: () => void;
  onNew: () => void;
  onUndo: () => void;
  canUndo: boolean;
  undoAfterNew?: boolean;
  groups: MobileBoardActionGroup[];
  status: string;
  saving: boolean;
  saveDisabled?: boolean;
  notesAction?: boolean;
};

export default function ReferenceMobileActions({
  onPick, onNotes, onSave, onRack, onNew, onUndo, canUndo, undoAfterNew,
  groups, status, saving, saveDisabled, notesAction,
}: Props) {
  const isTablet = useIsTablet();
  const undo = { id: "reference-undo", label: "Undo", icon: RotateCcw,
    disabled: !canUndo, onClick: onUndo };
  const create = { id: "reference-new", label: "New", icon: Plus, onClick: onNew };
  return (
    <div className={`reference-mobile-actions ${isTablet ? "" : "lg:hidden"}`}>
      <MobileBoardActionBar
      mobileBreakpoint="lg"
      compactOnTablet
      menuAsDrawer
      sticky
      mobileLayout="compact-row"
      secondary={notesAction
        ? { id: "reference-turn-notes", label: "Turn notes", icon: FileText, iconOnly: true,
          onClick: onNotes ?? onPick }
        : { id: "reference-pick-tile", label: "Pick tile", icon: Type, iconOnly: true, onClick: onPick }}
      primary={{ id: "reference-save", label: "Save", busyLabel: "Saving", icon: Save,
        busy: saving, disabled: saveDisabled, onClick: onSave }}
      trailingActions={[
        { id: "reference-edit-rack", label: "Rack", icon: Grid2X2, onClick: onRack },
        ...(undoAfterNew ? [create, undo] : [undo, create]),
      ]}
      groups={groups}
      status={<span role="status">{status}</span>}
      />
    </div>
  );
}
