import MobileTilePicker from "./MobileTilePicker";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "./ui/drawer";

export type ReferencePanel = "pick" | "rack" | "details" | null;

type Props = {
  panel: ReferencePanel;
  onClose: () => void;
  rack: string;
  onRack: (value: string) => void;
  selectedLetter: string;
  canUndo: boolean;
  onSelect: (letter: string) => void;
  onClear: () => void;
  onUndo: () => void;
  rackReadOnly?: boolean;
  details?: React.ReactNode;
};

export default function ReferenceQuickEditor(props: Props) {
  const title = props.panel === "pick" ? "Pick a tile" : props.panel === "rack" ? "Edit rack" : "Reference details";
  return (
    <Drawer open={props.panel !== null} onOpenChange={(open) => { if (!open) props.onClose(); }}>
      <DrawerContent standard className="gap-3 overflow-hidden px-4">
        <DrawerHeader className="shrink-0 px-0 pb-0 text-left">
          <DrawerTitle>{title}</DrawerTitle>
        </DrawerHeader>
        <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain pb-8"
          data-vaul-no-drag="">
          {props.panel === "pick" && <MobileTilePicker forceVisible startExpanded
            selectedLetter={props.selectedLetter} canUndo={props.canUndo}
            onSelect={props.onSelect} onClear={props.onClear} onUndo={props.onUndo} />}
          {props.panel === "rack" && <label className="block space-y-2 text-sm font-semibold">
            Rack tiles
            <input aria-label="Rack tiles" value={props.rack} readOnly={props.rackReadOnly}
              onChange={(event) => props.onRack(event.target.value)}
              maxLength={7} className="w-full rounded-lg border border-input bg-background p-3 uppercase" />
          </label>}
          {props.panel === "details" && props.details}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
