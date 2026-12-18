import { useEffect, useState } from "react";
import { ChildCard, Icon, Pressable, Spacer, HStack, Text, VStack, ZStack, useConfig, useLayout, useLocale, useStorage, useUserMatch, type JSONValue } from "@homatic/sdk";
import { DEFAULT_ICON, MAX_CARDS, STORAGE_KEY, autoCloseMs, cssColor, cssLength, isCard, isTemplate, rotates, type Config } from "./model.ts";
import { strings } from "./strings.ts";

export default function ExpanderCard() {
  const config = useConfig<Config & Record<string, JSONValue>>();
  const s = strings(useLocale().language);
  const layout0 = useLayout();
  const id = typeof config["storage-id"] === "string" && config["storage-id"] !== "" ? config["storage-id"] : null;
  const [saved, save] = useStorage<Record<string, boolean>>(STORAGE_KEY, {});

  // Users named in `show-button-users` get the button; users in `start-expanded-users` start it open.
  const showList = Array.isArray(config["show-button-users"]);
  const showUsers = useUserMatch(showList ? '["show-button-users"]' : null);
  const startUsers = useUserMatch(Array.isArray(config["start-expanded-users"]) ? '["start-expanded-users"]' : null);
  const showButton = !showList || (showUsers.data !== undefined && showUsers.data.match !== null);

  // `min-width-expanded` / `max-width-expanded` decide `expanded` by the window width when the card appears.
  const [width0] = useState(() => layout0.viewportWidth);
  const minW = typeof config["min-width-expanded"] === "number" ? config["min-width-expanded"] : 0;
  const maxW = typeof config["max-width-expanded"] === "number" ? config["max-width-expanded"] : 0;
  const byWidth = minW || maxW ? (!minW || width0 >= minW) && (!maxW || width0 <= maxW) : undefined;

  // The config's `expanded` starts it, unless the card remembered how the user left it (`storage-id`).
  const configured = byWidth ?? config.expanded === true;
  const start = startUsers.data?.match != null ? true : id !== null && typeof saved[id] === "boolean" ? saved[id]! : configured;
  const [picked, setPicked] = useState<boolean | null>(null);
  const expanded = picked ?? start;
  const set = (v: boolean) => {
    setPicked(v);
    if (id !== null) save({ ...saved, [id]: v }).catch(() => {});
  };

  const closeAfter = autoCloseMs(config["auto-close"]);
  useEffect(() => {
    if (!expanded || closeAfter === 0) return;
    const t = setTimeout(() => set(false), closeAfter);
    return () => clearTimeout(t);
  }, [expanded, closeAfter]);

  const templated = (["title", "icon", "expanded"] as const).filter((k) => isTemplate(config[k]));
  const titleCard = isCard(config["title-card"]);
  const clickable = config["title-card-clickable"] === true;
  const overlay = config["title-card-button-overlay"] === true && titleCard;
  const cards = Array.isArray(config.cards) ? config.cards.slice(0, MAX_CARDS) : [];
  const bad = cards.findIndex((c) => !isCard(c));

  const iconName = typeof config.icon === "string" && !isTemplate(config.icon) && config.icon !== "" ? config.icon : DEFAULT_ICON;
  const turned = expanded && iconName === DEFAULT_ICON && rotates(config);
  const arrow = cssColor(config["arrow-color"]) ?? "primary";
  const headerColor = cssColor(config["header-color"]);
  const buttonBackground = cssColor(config["button-background"]);
  const toggle = () => set(!expanded);
  const label = expanded ? s.collapse : s.expand;

  const button = (
    <Pressable onPress={toggle} accessibilityLabel={label} padding={6} cornerRadius={16}
      {...(buttonBackground ? { background: buttonBackground, backgroundOpacity: 1 } : {})}>
      <Icon name={turned ? "mdi:chevron-up" : iconName} size={22} color={arrow} />
    </Pressable>
  );
  const title = typeof config.title === "string" && !isTemplate(config.title) && config.title !== "" ? config.title : null;
  const titlePad = cssLength(config["title-card-padding"], 32) ?? 0;
  const titleNode = <VStack padding={titlePad} fillWidth><ChildCard configPath='["title-card"]' fillWidth /></VStack>;
  const btn = showButton ? button : null;
  const header = overlay ? (
    <ZStack align="topTrailing">
      {titleNode}
      {clickable && showButton && <Pressable onPress={toggle} fillWidth accessibilityLabel={label}><VStack height={44} fillWidth /></Pressable>}
      {btn && <VStack offsetX={-(cssLength(config["overlay-margin"], 64) ?? 0)}>{btn}</VStack>}
    </ZStack>
  ) : (
    <HStack spacing={8}>
      {titleCard ? titleNode : title !== null ? <Text weight="medium" color={headerColor ?? "primary"} lineLimit={2}>{title}</Text> : null}
      <Spacer />
      {btn}
    </HStack>
  );
  const background = cssColor(expanded ? config["expander-card-background-expanded"] ?? config["expander-card-background"] : config["expander-card-background"]);
  const gap = cssLength(config["expanded-gap"], 64) ?? 10;
  const childPad = cssLength(config["child-padding"], 32) ?? 0;

  return (
    <VStack spacing={8} align="leading" padding={cssLength(config.padding, 32) ?? 16} {...(background ? { background, backgroundOpacity: 1, cornerRadius: 12 } : {})}>
      {!overlay && clickable && showButton ? <Pressable onPress={toggle} fillWidth accessibilityLabel={label}>{header}</Pressable> : header}
      {templated.map((k) => <Text key={k} style="caption" color="warning">{s.template(k)}</Text>)}
      {expanded && (
        <VStack spacing={gap} align="leading" padding={childPad}>
          {cards.map((c, i) => (isCard(c) ? <VStack key={i} fillWidth>{<ChildCard configPath={`cards[${i}]`} fillWidth />}</VStack> : null))}
        </VStack>
      )}
      {expanded && bad >= 0 && <Text style="caption" color="error">{s.badCard(bad + 1)}</Text>}
      {config.cards !== undefined && !Array.isArray(config.cards) && <Text style="caption" color="error">{s.badCards}</Text>}
    </VStack>
  );
}
