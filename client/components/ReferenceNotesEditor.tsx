import type { PlayType } from "@shared/reference-notes";

type Props = {
  reason: string;
  foresightNote: string;
  playType: PlayType | "";
  onReason: (value: string) => void;
  onForesightNote: (value: string) => void;
  onPlayType: (value: PlayType | "") => void;
  disabled?: boolean;
};

export default function ReferenceNotesEditor(props: Props) {
  return (
    <div className="space-y-4">
      <label className="block text-sm font-semibold">Reason
        <textarea value={props.reason} disabled={props.disabled}
          onChange={(event) => props.onReason(event.target.value)}
          className="mt-2 min-h-24 w-full rounded-lg border border-input bg-background p-3"
          placeholder="Why was this move played or proposed?" />
      </label>
      <label className="block text-sm font-semibold">Foresight note
        <textarea value={props.foresightNote} disabled={props.disabled}
          onChange={(event) => props.onForesightNote(event.target.value)}
          className="mt-2 min-h-24 w-full rounded-lg border border-input bg-background p-3"
          placeholder="What future play does this position set up or prevent?" />
      </label>
      {props.foresightNote.trim() && <label className="block text-sm font-semibold">
        Play type <span className="text-destructive">*</span>
        <select value={props.playType} disabled={props.disabled}
          onChange={(event) => props.onPlayType(event.target.value as PlayType | "")}
          className="mt-2 w-full rounded-lg border border-input bg-background p-3">
          <option value="">Choose Offensive or Defensive</option>
          <option value="offensive">Offensive</option>
          <option value="defensive">Defensive</option>
        </select>
      </label>}
    </div>
  );
}
