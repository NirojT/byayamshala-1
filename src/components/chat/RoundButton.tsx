import { cn } from "@/lib/utils";

/** A round call control (answer, hang up, mute, camera). */
export function RoundButton({
  label,
  tone,
  active,
  onClick,
  children,
}: {
  label: string;
  tone: "danger" | "accept" | "plain";
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn(
        "flex size-13 items-center justify-center rounded-full transition-[background-color,transform] active:scale-95",
        tone === "danger" && "bg-red-500 hover:bg-red-600",
        tone === "accept" && "bg-emerald-500 hover:bg-emerald-600",
        tone === "plain" && (active ? "bg-white text-ink" : "bg-white/12 hover:bg-white/20"),
      )}
    >
      {children}
    </button>
  );
}
