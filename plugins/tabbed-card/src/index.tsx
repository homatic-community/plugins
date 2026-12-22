import { useState } from "react";
import { ChildCard, HStack, Icon, Pressable, ScrollView, Text, VStack, useConfig, useLayout, useLocale, type JSONValue } from "@homatic/sdk";
import { MAX_TABS, attributesOf, cssColor, cssSize, hasCard, startIndex, stylesOf, type Config, type Tab } from "./model.ts";
import { strings, type Strings } from "./strings.ts";

const isTruthy = (v: unknown) => v === true;

export default function TabbedCard() {
  const config = useConfig<Config & Record<string, JSONValue>>();
  const s = strings(useLocale().language);
  const { width } = useLayout();
  const tabs: Tab[] = Array.isArray(config.tabs)
    ? config.tabs.slice(0, MAX_TABS).map((t) => (typeof t === "object" && t !== null && !Array.isArray(t) ? (t as Tab) : {}))
    : [];
  const [picked, setPicked] = useState<number | null>(null);
  if (tabs.length === 0) return <Text color="error">{s.noTabs}</Text>;
  const active = picked !== null && picked < tabs.length ? picked : startIndex(config, tabs.length);
  const current = tabs[active]!;
  // Like mwc-tab-bar: tabs share the width when they fit, else keep their own width and scroll.
  const buttons = (stretch: boolean) => tabs.map((t, i) => <TabButton key={i} tab={t} config={config} index={i} active={i === active} s={s} stretch={stretch} onPress={() => setPicked(i)} />);

  return (
    <VStack spacing={8} align="leading">
      {fits(tabs, config, s, width) ? (
        <HStack spacing={0} fillWidth>{buttons(true)}</HStack>
      ) : (
        <ScrollView axis="horizontal" showsIndicators={false}>{buttons(false)}</ScrollView>
      )}
      {hasCard(current) ? <ChildCard key={active} configPath={`tabs[${active}].card`} /> : <Text style="caption" color="error">{s.noCard(active + 1)}</Text>}
    </VStack>
  );
}

/** Whether every tab fits its natural width into the card (labels measured at ~8.5 pt a character). */
function fits(tabs: Tab[], config: Config, s: Strings, width: number): boolean {
  const total = tabs.reduce((sum, t, i) => {
    const a = attributesOf(config, t);
    const label = typeof a.label === "string" ? a.label : typeof a.icon === "string" && a.icon ? "" : s.tab(i + 1);
    const icon = typeof a.icon === "string" && a.icon !== "" ? 26 : 0;
    return sum + 12 + (a.stacked === true ? Math.max(icon, label.length * 8.5) : icon + label.length * 8.5);
  }, 0);
  return total <= width - 32;
}

function TabButton({ tab, config, index, active, s, stretch, onPress }: { tab: Tab; config: Config; index: number; active: boolean; s: Strings; stretch: boolean; onPress: () => void }) {
  const a = attributesOf(config, tab);
  const css = stylesOf(config, tab);
  const label = typeof a.label === "string" ? a.label : "";
  const icon = typeof a.icon === "string" && a.icon !== "" ? a.icon : "";
  const shown = label || icon ? label : s.tab(index + 1);
  // --mdc-theme-primary colours the active tab and its indicator; --mdc-tab-text-label-color-default the others.
  const on = cssColor(css["--mdc-theme-primary"]) ?? "primary";
  const off = cssColor(css["--mdc-tab-text-label-color-default"]) ?? "secondary";
  const color = active ? on : off;
  const size = cssSize(css["--mdc-typography-button-font-size"]) ?? 14;
  const content = (
    icon && a.stacked === true ? (
      <VStack spacing={2} align="center" padding={6}>
        <Icon name={icon} size={20} color={color} />
        {shown !== "" && <Text size={size} weight={active ? "semibold" : "medium"} color={color} lineLimit={1}>{shown}</Text>}
      </VStack>
    ) : (
      <HStack spacing={6} padding={6}>
        {icon !== "" && <Icon name={icon} size={20} color={color} />}
        {shown !== "" && <Text size={size} weight={active ? "semibold" : "medium"} color={color} lineLimit={1}>{shown}</Text>}
      </HStack>
    )
  );
  // The indicator spans the tab, or only its content with isMinWidthIndicator.
  const bar = <VStack height={2} fillWidth background={active ? on : "none"} backgroundOpacity={1} />;
  const fill = stretch && !isTruthy(a.minWidth);
  return (
    <Pressable onPress={onPress} accessibilityLabel={shown || icon} fillWidth={fill}>
      {isTruthy(a.isMinWidthIndicator) ? (
        <VStack spacing={0} align="center" fillWidth={fill}>
          <VStack spacing={0} align="center">{content}{bar}</VStack>
        </VStack>
      ) : (
        <VStack spacing={0} align="center" fillWidth={fill}>{content}{bar}</VStack>
      )}
    </Pressable>
  );
}
