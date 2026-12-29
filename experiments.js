// This Source Code Form is subject to the terms of the
// GNU General Public License, version 3.0.

"use strict";
var { ExtensionParent } = ChromeUtils.importESModule(
  "resource://gre/modules/ExtensionParent.sys.mjs"
);
var { ExtensionSupport } = ChromeUtils.importESModule(
  "resource:///modules/ExtensionSupport.sys.mjs"
);

const EXTENSION_NAME = "lightningcalendartabs@jlx.84";
var extension = ExtensionParent.GlobalManager.getExtension(EXTENSION_NAME);

function loadStylesheet(url, win) {
  let link = win.document.createElementNS(
    "http://www.w3.org/1999/xhtml",
    "link",
  );
  link.setAttribute("rel", "stylesheet");
  link.setAttribute("type", "text/css");
  link.setAttribute("href", url);

  win.document.documentElement.appendChild(link);
}

var openOptionsDialog;

// Implements the functions defined in the experiments section of schema.json.
var lightningcalendartabs = class extends ExtensionCommon.ExtensionAPI {
  onStartup() {
    const aomStartup = Cc["@mozilla.org/addons/addon-manager-startup;1"]
      .getService(Ci.amIAddonManagerStartup);
    const manifestURI = Services.io.newURI("manifest.json", null, this.extension.rootURI);
    this.chromeHandle = aomStartup.registerChrome(manifestURI, [["content", "lightningcalendartabs", "chrome/content/"]]);
  }

  onShutdown(isAppShutdown) {
    ExtensionSupport.unregisterWindowListener(EXTENSION_NAME);
    for (let win of Services.wm.getEnumerator("mail:3pane")) {
      unpaint(win);
    }
    if (isAppShutdown) return;
    this.chromeHandle.destruct();
    this.chromeHandle = null;
    // Looks like we got uninstalled. Maybe a new version will be installed now.
    // Due to new versions not taking effect (https://bugzilla.mozilla.org/show_bug.cgi?id=1634348)
    // we invalidate the startup cache. That's the same effect as starting with -purgecaches
    // (or deleting the startupCache directory from the profile).
    Services.obs.notifyObservers(null, "startupcache-invalidate");
  }

  getAPI(context) {
    return {
      lightningcalendartabs: {
        addWindowListener() {
          let defaultsBranch = Services.prefs.getDefaultBranch("extensions.lightningcalendartabs.tabs.");
          defaultsBranch.setBoolPref("months.enabled", true);
          defaultsBranch.setBoolPref("months.short_names", false);
          defaultsBranch.setIntPref ("months.future", 6);
          defaultsBranch.setIntPref ("months.past", 3);

          defaultsBranch.setBoolPref("multiweeks.enabled", true);
          defaultsBranch.setBoolPref("multiweeks.show_numbers", false);
          defaultsBranch.setIntPref ("multiweeks.future", 2);
          defaultsBranch.setIntPref ("multiweeks.past", 1);

          defaultsBranch.setBoolPref("weeks.enabled", true);
          defaultsBranch.setBoolPref("weeks.show_numbers", false);
          defaultsBranch.setIntPref ("weeks.future", 2);
          defaultsBranch.setIntPref ("weeks.past", 1);

          defaultsBranch.setBoolPref("days.enabled", true);
          defaultsBranch.setIntPref ("days.future", 7);
          defaultsBranch.setIntPref ("days.past", 2);

          defaultsBranch.setStringPref("text_color_current", "#ff0000");
          defaultsBranch.setStringPref("text_color_past", "#666666");
          defaultsBranch.setStringPref("text_color_future", "#0000ff");

          defaultsBranch.setStringPref("text_color_new_period", "#ff8000");
          defaultsBranch.setBoolPref("show_other_tab", true);

          // Adds a listener to detect new windows.
          ExtensionSupport.registerWindowListener(EXTENSION_NAME, {
            chromeURLs: ["chrome://messenger/content/messenger.xul",
                         "chrome://messenger/content/messenger.xhtml"],
            onLoadWindow: paint,
            onUnloadWindow: unpaint,
          });
        },
        openOptions() {
          openOptionsDialog();
        }
      }
    }
  }
};

function paint(win) {
  loadStylesheet(extension.getURL("chrome/skin/tabs.css"), win);

  // For some unknown reason, addressing the icon via a chrome:// URL doesn't work.
  let icon = extension.getURL("chrome/skin/tabs-16.png");
  let xul = win.MozXULElement.parseXULToFragment(`
    <menuitem id="menu_LCT_options"
              oncommand="openDialog('chrome://lightningcalendartabs/content/options.xhtml', '_blank', 'chrome,centerscreen,titlebar,resizable', null);"
              class="menuitem-iconic"
              image="${icon}"
              label="LCT Options" />
  `);
  let menuItem = win.document.getElementById("calShowUnifinder");
  if (menuItem && menuItem.parentNode) {
    menuItem.parentNode.append(xul);
  }

  win.lightningcalendartabs = {};
  const options = { target: win.lightningcalendartabs, charset: "UTF-8", allowUnsafeURL: true };
  Services.scriptloader.loadSubScriptWithOptions(extension.getURL("chrome/content/tabs.js"), options);
  Services.scriptloader.loadSubScriptWithOptions(extension.getURL("chrome/content/tabs_utils.js"), options);
  Services.scriptloader.loadSubScriptWithOptions(extension.getURL("chrome/content/month_tabs.js"), options);
  Services.scriptloader.loadSubScriptWithOptions(extension.getURL("chrome/content/week_tabs.js"), options);
  Services.scriptloader.loadSubScriptWithOptions(extension.getURL("chrome/content/multiweek_tabs.js"), options);
  Services.scriptloader.loadSubScriptWithOptions(extension.getURL("chrome/content/day_tabs.js"), options);
  Services.scriptloader.loadSubScriptWithOptions(extension.getURL("chrome/content/pref_observer.js"), options);
  Services.scriptloader.loadSubScriptWithOptions(extension.getURL("chrome/content/main.js"), options);
  win.lightningcalendartabs.LightningCalendarTabs.init(win);

  openOptionsDialog = function () {
    win.openDialog('chrome://lightningcalendartabs/content/options.xhtml', '_blank', 'chrome,centerscreen,titlebar,resizable', null);
  };
}

function unpaint(win) {
  let LCTOptions = win.document.getElementById("menu_LCT_options");
  if (LCTOptions) LCTOptions.remove();
  win.lightningcalendartabs.LightningCalendarTabs.cleanup();
  delete win.lightningcalendartabs;
}
