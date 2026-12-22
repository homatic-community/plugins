// The SDK's primitives and hooks under plain names, and the JSX factory. The bundle isn't minified, so this
// keeps every element a short `H(VStack, …)` call instead of a namespaced runtime call (the 256 KB limit).
import { Fragment, createElement, JSX as ReactJSX, type ReactNode } from "react";
import * as S from "@homatic/sdk";

/** `React.createElement` (classic JSX factory of this plugin's files). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function H(type: any, props: any, ...children: ReactNode[]) {
  return createElement(type, props, ...children);
}
// The JSX types of React, found through the factory.
export declare namespace H {
  export import JSX = ReactJSX;
}
export const F = Fragment;
export const {
  Chart, ChildCard, DatePicker, HStack, Icon, Image, Modal, Path, Picker, Pressable, Progress, ScrollView, Slider, Spacer,
  Swipe, Text, TextField, Toggle, VStack, ZStack,
  arcPath, entityIcon, ringSegments,
  useAction, useConfig, useEntities, useEntity, useForecast, useHistory, useLayout, useLocale, useNow, useService,
  useServiceResponse, useTemplate, useUserMatch,
} = S;
