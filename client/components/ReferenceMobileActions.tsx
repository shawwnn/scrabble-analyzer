import { Grid2X2, Plus, Save, Type } from "lucide-react";
import MobileBoardActionBar, { type MobileBoardActionGroup } from "./MobileBoardActionBar";

type Props = {
  onPick: () => void;
  onSave: () => void;
  onRack: () => void;
  onNew: () => void;
  groups: MobileBoardActionGroup[];
  status: string;
  saving: boolean;
  saveDisabled?: boolean;
};

export default function ReferenceMobileActions({
  onPick, onSave, onRack, onNew, groups, status, saving, saveDisabled,
}: Props) {
  return (
    <div className="reference-mobile-actions lg:hidden">
    <MobileBoardActionBar
      mobileBreakpoint="lg"
      menuAsDrawer
      sticky
      mobileLayout="compact-row"
      secondary={{ id: "reference-pick-tile", label: "Pick tile", icon: Type, iconOnly: true, onClick: onPick }}
      primary={{ id: "reference-save", label: "Save", busyLabel: "Saving", icon: Save,
        busy: saving, disabled: saveDisabled, onClick: onSave }}
      trailingActions={[
        { id: "reference-edit-rack", label: "Rack", icon: Grid2X2, onClick: onRack },
        { id: "reference-new", label: "New", icon: Plus, onClick: onNew },
      ]}
      groups={groups}
      status={<span role="status">{status}</span>}
    />
    </div>
  );
}
