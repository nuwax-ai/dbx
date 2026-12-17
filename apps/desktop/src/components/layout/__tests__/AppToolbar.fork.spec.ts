// @vitest-environment happy-dom
// nuwax fork: guards the toolbar customizations from FORK.md items 1 / 2 / 3 / 9. Official main
// deleted its own AppToolbar specs (AppToolbar.updateEntry.spec.ts), so without this file nothing
// exercises the merged component at runtime — vue-tsc and vitest both stayed green when the
// 2026-12-17 merge left the SFC structurally broken. The harness mirrors that deleted spec.
import { createApp, nextTick } from "vue";
import { createPinia, setActivePinia } from "pinia";
import { createI18n } from "vue-i18n";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/backend/tauriRuntime", () => ({ isTauriRuntime: () => false }));
vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => undefined) }));
vi.mock("@tauri-apps/api/event", () => ({
  listen: vi.fn(async () => () => {}),
  emit: vi.fn(async () => undefined),
}));
vi.mock("@tauri-apps/api/webviewWindow", () => ({
  getAllWebviewWindows: vi.fn(async () => []),
  WebviewWindow: { getByLabel: vi.fn(async () => null) },
}));
vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({
    label: "main",
    isMaximized: async () => false,
    isFullscreen: async () => false,
    isAlwaysOnTop: async () => false,
    setAlwaysOnTop: async () => {},
    onResized: async () => () => {},
    onFocusChanged: async () => () => {},
    minimize: async () => {},
    toggleMaximize: async () => {},
    startDragging: async () => {},
  }),
}));
vi.mock("@/components/ui/button", () => ({ Button: { name: "ButtonStub", template: `<button><slot /></button>` } }));
vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: { name: "TooltipStub", template: `<span><slot /></span>` },
  TooltipTrigger: { name: "TooltipTriggerStub", template: `<span><slot /></span>` },
  TooltipContent: { name: "TooltipContentStub", template: `<span><slot /></span>` },
}));
vi.mock("@/components/ui/LightDropdown.vue", () => ({
  default: {
    name: "LightDropdownStub",
    props: { items: { type: Array, default: () => [] } },
    template: `<div data-more-dropdown :data-item-values="items.map((item) => item.value).join(',')" />`,
  },
}));
vi.mock("@/components/layout/WindowControls.vue", () => ({ default: { name: "WindowControlsStub", template: `<div />` } }));
vi.mock("@/components/export/ExportProgressPopover.vue", () => ({ default: { name: "ExportProgressPopoverStub", template: `<div />` } }));
vi.mock("@/components/layout/ToolbarUpdateIcon.vue", () => ({
  default: { name: "ToolbarUpdateIconStub", template: `<span data-toolbar-update-idle />` },
}));
vi.mock("@/components/ui/dialog", () => ({
  Dialog: { name: "DialogStub", template: `<div><slot /></div>` },
  DialogContent: { name: "DialogContentStub", template: `<div><slot /></div>` },
  DialogFooter: { name: "DialogFooterStub", template: `<div><slot /></div>` },
  DialogHeader: { name: "DialogHeaderStub", template: `<div><slot /></div>` },
  DialogTitle: { name: "DialogTitleStub", template: `<div><slot /></div>` },
}));
vi.mock("@/components/plugins/PluginShortcutToolbar.vue", () => ({
  default: { name: "PluginShortcutToolbarStub", template: `<div data-plugin-shortcut-stub />` },
}));

import AppToolbar from "../AppToolbar.vue";
import { useSettingsStore } from "@/stores/settingsStore";

const baseProps = {
  showSidebarExpand: false,
  showAiPanel: false,
  activeAiRunCount: 0,
  awaitingAiRunCount: 0,
  showHistory: false,
  showSqlLibrary: false,
  sqlLibrarySaveFeedbackId: 0,
  showSqlFilePanel: false,
  showDriverStore: false,
  showPluginCenter: false,
  showSettingsPage: false,
  checkingUpdates: false,
  hasUpdateAvailable: false,
  isDownloadingUpdate: false,
  downloadProgress: null,
  updateReadyToInstall: false,
  updateReady: false,
  agentDriverUpdateCount: 0,
  hasMcpUpdateAvailable: false,
  hasConnections: false,
  canNewQuery: false,
  hasSqlFileConnections: false,
  immediateSyncing: false,
};

let pinia: ReturnType<typeof createPinia>;
let mounted: { host: HTMLDivElement; unmount: () => void; warnings: string[] } | null = null;

function mount(props: Record<string, unknown> = {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const warnings: string[] = [];
  const app = createApp(AppToolbar, { ...baseProps, ...props });
  app.config.warnHandler = (message) => warnings.push(String(message));
  app.config.errorHandler = (error) => warnings.push(String(error));
  app.use(pinia);
  app.use(createI18n({ legacy: false, locale: "en", missingWarn: false, fallbackWarn: false, messages: { en: {} } }));
  app.mount(host);
  return {
    host,
    unmount: () => {
      app.unmount();
      host.remove();
    },
    warnings,
  };
}

function menuItemValues(host: HTMLElement): string[] {
  return (host.querySelector("[data-more-dropdown]")?.getAttribute("data-item-values") ?? "").split(",").filter(Boolean);
}

describe("fork toolbar customizations", () => {
  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
  });

  afterEach(() => {
    mounted?.unmount();
    mounted = null;
  });

  it("declares neither the removed props nor the removed emits", () => {
    const props = Object.keys((AppToolbar as unknown as { props: Record<string, unknown> }).props ?? {});
    const emits = (AppToolbar as unknown as { emits: string[] }).emits ?? [];
    for (const removed of ["isDark", "themeMode"]) expect(props).not.toContain(removed);
    for (const removed of ["open-github", "set-theme-mode", "open-plugin-center"]) expect(emits).not.toContain(removed);
    for (const kept of ["open-bookmarks", "check-updates", "open-settings", "toggle-ai"]) expect(emits).toContain(kept);
  });

  it("renders upstream's toolbar items without warnings", async () => {
    mounted = mount({ canNewQuery: true });
    await nextTick();
    expect(mounted.warnings).toEqual([]);
    for (const item of ["newConnection", "newQuery", "driverManager", "exportProgress", "sqlLibrary", "sqlFileTree", "history", "ai", "settings"]) {
      expect(mounted.host.querySelector(`[data-toolbar-item="${item}"]`), item).not.toBeNull();
    }
  });

  it("never renders the update entry, even when checkUpdates is on and an update is available", async () => {
    useSettingsStore().editorSettings.toolbarItems.checkUpdates = true;
    mounted = mount({ hasUpdateAvailable: true, updateVersion: "9.9.9" });
    await nextTick();
    expect(mounted.host.querySelector("[data-toolbar-update-trigger]")).toBeNull();
    expect(mounted.host.querySelector("[data-toolbar-update-idle]")).toBeNull();
    expect(mounted.host.querySelector('[data-toolbar-item="checkUpdates"]')).toBeNull();
    expect(menuItemValues(mounted.host)).not.toContain("checkUpdates");
  });

  it("renders neither the theme / GitHub buttons nor the plugin center button", async () => {
    mounted = mount();
    await nextTick();
    for (const removed of ["theme", "github", "pluginCenter"]) expect(mounted.host.querySelector(`[data-toolbar-item="${removed}"]`)).toBeNull();
    expect(mounted.host.querySelector(".toolbar-theme-icon")).toBeNull();
    expect(mounted.host.textContent).not.toContain("GitHub");
    expect(menuItemValues(mounted.host)).not.toContain("plugin-center");
  });

  it("keeps the plugin shortcut anchor when shortcuts use the plugin-center position", async () => {
    const store = useSettingsStore();
    store.editorSettings.pluginShortcuts.enabled = true;
    store.editorSettings.pluginShortcuts.position = "plugin-center";
    mounted = mount();
    await nextTick();
    const group = mounted.host.querySelector('[data-toolbar-item="pluginCenter"]');
    expect(group).not.toBeNull();
    expect(group?.querySelector("[data-plugin-shortcut-stub]")).not.toBeNull();
    expect(group?.querySelector("button")).toBeNull();
  });
});
