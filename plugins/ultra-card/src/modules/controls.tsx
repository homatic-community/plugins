/** @jsxRuntime classic */
/** @jsx H */
/** @jsxFrag F */
import { H, F } from "../ui.ts";
// Shared control pieces: round icon buttons and labelled rows.
import { useState, type ReactNode } from "react";
import { HStack, Pressable, Slider, Spacer, VStack } from "../ui.ts";
import type { Color } from "../color.ts";
import { Ic, T } from "./common.tsx";

/** A 44 pt icon button. */
export function IconButton({ icon, label, onPress, active, color, disabled, size = 44 }: { icon: string; label: string; onPress: () => void; active?: boolean; color?: Color; disabled?: boolean; size?: number }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} width={size} height={size} cornerRadius={Math.min(24, size / 2)} background={active ? color ?? "accent" : "secondary"} backgroundOpacity={active ? 1 : 0.15} disabled={disabled}>
      <VStack width={size} height={size} align="center"><Spacer minLength={0} /><Ic name={icon} size={size * 0.5} color={active ? "#ffffff" : "primary"} /><Spacer minLength={0} /></VStack>
    </Pressable>
  );
}

type SliderProps = import("@homatic/sdk").SliderProps;

/** A slider that follows the finger (onChange) and reports the final value once (onEnd). */
export function LiveSlider({ value, onEnd, ...rest }: Omit<SliderProps, "onChange" | "onEnd" | "value"> & { value: number; onEnd: (v: number) => void }) {
  const [drag, setDrag] = useState<number | null>(null);
  return (
    <Slider {...rest} value={drag ?? value} onChange={({ value: v }) => setDrag(v)}
      onEnd={({ value: v }) => { setDrag(null); onEnd(v); }} />
  );
}

/** "Label ……… control" */
export function LabeledRow({ label, children }: { label: string; children: ReactNode }) {
  return <HStack spacing={8} fillWidth><T style="caption" color="secondary" lines={1}>{label}</T><Spacer minLength={4} />{children}</HStack>;
}

/** Icon + title + state header of entity control modules. */
export function Header({ icon, color, title, state, children }: { icon?: string; color?: Color; title?: string; state?: string; children?: ReactNode }) {
  return (
    <HStack spacing={10} fillWidth>
      {icon ? <Ic name={icon} size={28} color={color} /> : null}
      <VStack spacing={0} align="leading">
        {title ? <T weight="semibold" lines={1}>{title}</T> : null}
        {state ? <T style="caption" color="secondary" lines={1}>{state}</T> : null}
      </VStack>
      <Spacer minLength={4} />
      {children}
    </HStack>
  );
}
