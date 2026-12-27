import { useState } from "react";
import { Button, HStack, Icon, Modal, Picker, Pressable, ScrollView, Spacer, Text, Toggle, VStack } from "@homatic/sdk";
import { Confirm, Problem, RoundButton, useBambu, type Bambu } from "./common.tsx";
import { buttonOff, isGone, objectsOf } from "./model.ts";

/** Skip is offered for 2–64 objects while a print can still be stopped (like the original). */
export function canSkip(b: Bambu): boolean {
  const objects = b.e("printable_objects")?.attributes.objects;
  const n = objects && typeof objects === "object" ? Object.keys(objects).length : 0;
  return n >= 2 && n <= 64 && !buttonOff(b.e("stop"));
}

/** Speed, skip objects, pause, resume and stop: shared by the print control card and the simple status style. */
export function Controls({ b, compact }: { b: Bambu; compact?: boolean }) {
  const { s } = b;
  const [confirm, setConfirm] = useState<null | "pause" | "stop">(null);
  const [skipOpen, setSkipOpen] = useState(false);
  const [marked, setMarked] = useState<number[]>([]);
  const speedId = b.id("printing_speed");
  const speed = speedId ? b.states[speedId] : undefined;
  const options = (Array.isArray(speed?.attributes.options) ? speed!.attributes.options : ["silent", "standard", "sport", "ludicrous"])
    .filter((o): o is string => typeof o === "string").map((o) => ({ value: o, label: s.speed[o] ?? o }));
  const [pending, setPending] = useState<string | undefined>(undefined);
  const speedValue = pending ?? (isGone(speed) ? undefined : speed!.state);
  const objects = objectsOf(b.e("printable_objects")?.attributes.objects, b.e("skipped_objects")?.attributes.objects);
  const toSkip = marked.filter((id) => objects.some((o) => o.id === id && !o.skipped));
  const gone = (k: string) => buttonOff(b.e(k));

  return (
    <VStack spacing={0} fillWidth>
      <HStack spacing={8} align="center" fillWidth>
        {speedId ? (
          <HStack spacing={4} align="center">
            <Pressable onPress={() => b.more(speedId)} accessibilityLabel={s.speedLabel}><Icon name="mdi:speedometer" size={20} color="secondary" /></Pressable>
            {speedValue !== undefined ? (
              <Picker value={speedValue} options={options} onChange={(e: { value: string }) => { setPending(e.value); b.select(speedId, e.value); setTimeout(() => setPending(undefined), 3000); }} />
            ) : <Text color="secondary">–</Text>}
          </HStack>
        ) : null}
        <Spacer />
        {canSkip(b) ? <RoundButton icon="mdi:debug-step-over" label={s.skip} onPress={() => { setMarked(objects.filter((o) => o.skipped).map((o) => o.id)); setSkipOpen(true); }} /> : null}
        <RoundButton icon="mdi:pause" label={s.pause} disabled={gone("pause")} onPress={() => setConfirm("pause")} />
        <RoundButton icon="mdi:play" label={s.resume} disabled={gone("resume")} onPress={() => b.press(b.id("resume"))} />
        <RoundButton icon="mdi:stop" label={s.stop} color="error" disabled={gone("stop")} onPress={() => setConfirm("stop")} />
      </HStack>
      <Confirm s={s} body={confirm === "pause" ? s.pauseBody : confirm === "stop" ? s.stopBody : null}
        onCancel={() => setConfirm(null)}
        onConfirm={() => { b.press(b.id(confirm === "pause" ? "pause" : "stop")); setConfirm(null); }} />
      <Modal presented={skipOpen} title={s.skipTitle} onDismiss={() => setSkipOpen(false)}>
        <VStack spacing={12} align="leading" padding={4} fillWidth>
          <Text color="secondary" style="caption">{s.skipBody}</Text>
          <ScrollView fillWidth maxHeight={compact ? 240 : 320}>
            <VStack spacing={6} fillWidth>
              {objects.map((o) => (
                <HStack key={o.id} spacing={8} align="center" fillWidth>
                  <VStack spacing={0} align="leading" fillWidth>
                    <Text lineLimit={1}>{o.name}</Text>
                    {o.skipped ? <Text size={11} color="secondary">{s.skipped}</Text> : null}
                  </VStack>
                  <Toggle value={o.skipped || marked.includes(o.id)} disabled={o.skipped}
                    onChange={(e: { value: boolean }) => setMarked((m) => e.value ? [...m.filter((x) => x !== o.id), o.id] : m.filter((x) => x !== o.id))} />
                </HStack>
              ))}
            </VStack>
          </ScrollView>
          <HStack spacing={12} fillWidth>
            <Spacer />
            <Button variant="bordered" onPress={() => setSkipOpen(false)}>{s.cancel}</Button>
            <Button variant="prominent" disabled={toSkip.length === 0}
              onPress={() => { if (b.deviceId) b.call("bambu_lab", "skip_objects", { device_id: b.deviceId, objects: toSkip.join(",") }); setSkipOpen(false); }}>
              {s.skipButton(toSkip.length)}
            </Button>
          </HStack>
        </VStack>
      </Modal>
    </VStack>
  );
}

export default function PrintControlCard() {
  const b = useBambu("printer");
  if (b.error || b.loading) return <Problem b={b} deviceKey="printer" />;
  return <Controls b={b} />;
}
