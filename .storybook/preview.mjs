// The toolbar: appearance, language (the story's own, en or hu) and card width, like the built-in page.
import "@homatic/storybook/web/storybook.css";

export default {
  parameters: { layout: "padded", controls: { disable: true }, options: { storySort: { method: "alphabetical" } } },
  globalTypes: {
    scheme: { description: "Appearance", toolbar: { title: "Appearance", icon: "mirror", items: [{ value: "light", title: "Light" }, { value: "dark", title: "Dark" }], dynamicTitle: true } },
    locale: { description: "Language", toolbar: { title: "Language", icon: "globe", items: [{ value: "story", title: "Story's own" }, { value: "en", title: "English" }, { value: "hu", title: "Magyar" }], dynamicTitle: true } },
    width: { description: "Card width", toolbar: { title: "Width", icon: "mobile", items: [{ value: 390, title: "390" }, { value: 600, title: "600" }], dynamicTitle: true } },
  },
  initialGlobals: { scheme: "light", locale: "story", width: 390 },
};
