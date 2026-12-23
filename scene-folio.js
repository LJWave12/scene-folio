/*! SPDX-License-Identifier: MIT
 * MIT License
 *
 * Copyright (c) 2026 LJWave12
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */
// Scene Folio card for Home Assistant. No external libraries.
(() => {
  const tag = "scene-folio";
  if (customElements.get(tag)) return;
  const maxFavorites = 6;
  const drawerDefaults = {
    close_on_background: true,
    close_on_group_heading: true,
    close_on_scene_selection: false,
  };
  const appearanceDefaults = {
    default_color: "primary",
    selection_color: "primary",
    surface: "transparent",
    density: "comfortable",
  };
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (s) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[s]);
  const unique = (items) => [...new Set(items || [])];
  const signature = (items) => String(items.join("|").split("").reduce((h, c) => Math.imul(31, h) + c.charCodeAt(0) | 0, 0));
  const momentaryDomains = ["button", "input_button", "input_boolean", "select", "switch"];
  const color = (value) => {
    if (!value || value === "primary") return "var(--primary-color)";
    if (value === "accent") return "var(--accent-color)";
    if (/^#[\da-f]{3,8}$/i.test(value)) return value;
    return /^[a-z][a-z-]*$/i.test(value) ? `var(--${value}-color, ${value})` : "var(--primary-color)";
  };

  class SceneFolio extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (event) => {
        if (!this._expanded) return;
        const path = event.composedPath();
        if (path.some((node) => node.matches?.("button, a, input, select, textarea"))) return;
        const setting = path.some((node) => node.matches?.(".group"))
          ? "close_on_group_heading"
          : "close_on_background";
        if (!this._config[setting]) return;
        this._expanded = false;
        this._render();
      });
      this._expanded = false;
      this._busy = false;
      this._registry = null;
      this._unsubs = [];
      this._local = null;
      this._fingerprint = "";
    }
    static async getConfigElement() {
      // Lovelace registers the Tile class even on dashboards without a Tile card.
      // Its editor imports the native form on frontends where it loads lazily.
      if (!customElements.get("ha-form")) {
        await customElements.get("hui-tile-card").getConfigElement();
      }
      return document.createElement(`${tag}-editor`);
    }
    static getStubConfig() {
      return { title: "Scenes", default_color: "primary" };
    }
    setConfig(config) {
      if ((config.favorites || []).some((id) => !id.startsWith("scene."))) throw new Error("Favorites must be scene entities.");
      if (config.selection_entity && !config.selection_entity.startsWith("input_text.")) throw new Error("Saved selection must use an input_text helper.");
      this._config = { title: "Scenes", scene_colors: {}, ...appearanceDefaults, ...drawerDefaults, ...config, favorites: unique(config.favorites).slice(0, maxFavorites) };
      this._local = null;
      this._fingerprint = "";
      this._render();
    }
    set hass(hass) {
      this._hass = hass;
      this._loadRegistry();
      this._render();
    }
    connectedCallback() { if (this._hass) this._loadRegistry(); }
    disconnectedCallback() {
      this._unsubs.splice(0).forEach((unsubscribe) => unsubscribe());
      this._subscribed = false;
    }
    getCardSize() { return this._expanded ? 12 : 4; }
    getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
    async _loadRegistry() {
      if (!this.isConnected || !this._hass || this._loading) return;
      if (!this._subscribed) {
        this._subscribed = true;
        for (const event of ["entity_registry_updated", "device_registry_updated"]) {
          this._hass.connection.subscribeEvents(() => {
            this._registry = null;
            this._loadRegistry();
          }, event).then((unsubscribe) => {
            if (this.isConnected) this._unsubs.push(unsubscribe); else unsubscribe();
          }).catch(() => {});
        }
      }
      if (this._registry) return;
      this._loading = true;
      try {
        const [entities, devices] = await Promise.all([
          this._hass.callWS({ type: "config/entity_registry/list" }),
          this._hass.callWS({ type: "config/device_registry/list" }),
        ]);
        this._registry = { entities, devices: Object.fromEntries(devices.map((d) => [d.id, d])) };
        this._registryError = "";
      } catch (error) {
        this._registryError = `Could not load scenes: ${error.message || error}`;
      } finally {
        this._loading = false;
        this._fingerprint = "";
        this._render();
      }
    }
    _scenes() {
      if (!this._registry) return [];
      const explicit = this._config.entities?.length ? new Set(this._config.entities) : null;
      if (!explicit && !this._config.area) return [];
      return this._registry.entities.filter((e) => {
        if (!e.entity_id.startsWith("scene.") || e.hidden_by || e.disabled_by || !this._hass.states[e.entity_id]) return false;
        return explicit ? explicit.has(e.entity_id) : (e.area_id || this._registry.devices[e.device_id]?.area_id) === this._config.area;
      }).map((e) => {
        const state = this._hass.states[e.entity_id];
        const device = this._registry.devices[e.device_id];
        const group = device?.name_by_user || device?.name || "Custom scenes";
        // Hue's name attribute is the scene label; friendly_name includes the room.
        const name = state.attributes.name || e.name || e.original_name || state.attributes.friendly_name || e.entity_id;
        return { id: e.entity_id, name, group, state, icon: state.attributes.icon || e.icon || "mdi:palette" };
      }).sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
    }
    _saved(base) {
      const hash = signature(base);
      let saved = {};
      try { saved = JSON.parse(this._hass.states[this._config.selection_entity]?.state || "{}"); } catch (_) { /* New or reset helper. */ }
      if (this._local && this._local.raw === this._hass.states[this._config.selection_entity]?.state) saved = this._local.value;
      // Cards can share the active scene while keeping different favorites.
      if (saved?.base !== hash) return { base: hash, selected: saved?.selected, match: saved?.match };
      // Older helpers stored the replacement under the fixed sixth-slot key.
      if (saved.sixth !== undefined) {
        const { sixth, ...selection } = saved;
        return { ...selection, replacement: selection.replacement ?? sixth };
      }
      return saved;
    }
    _deviceLightMembers(deviceId) {
      if (!deviceId) return [];
      const groups = this._registry.entities.filter((entity) => entity.device_id === deviceId && entity.entity_id.startsWith("light."));
      return unique(groups.flatMap((entity) => {
        const members = this._hass.states[entity.entity_id]?.attributes.entity_id;
        return Array.isArray(members) ? members : [];
      }));
    }
    _sceneMembers(id, hueSelectorLights = new Set()) {
      const scene = this._hass.states[id];
      const direct = scene?.attributes.entity_id;
      if (Array.isArray(direct) && direct.length) {
        const excluded = this._config.momentary_controls?.[id];
        if (!Array.isArray(excluded) || !excluded.length) return direct;
        return direct.flatMap((entity) => {
          const domain = entity.split(".")[0];
          if (!excluded.includes(entity) || !momentaryDomains.includes(domain)) return [entity];
          const selector = domain === "select" && this._registry?.entities.find((entry) => entry.entity_id === entity);
          if (selector?.platform !== "hue") return [];
          const lights = this._deviceLightMembers(selector.device_id);
          // A Hue selector may control lights that are not direct members of
          // the scene. Keep matching its state when membership is unavailable.
          lights.forEach((light) => hueSelectorLights.add(light));
          return lights.length ? lights : [entity];
        });
      }
      const registry = this._registry?.entities.find((e) => e.entity_id === id);
      if (!registry) return [];
      // Hue room/zone scenes share their virtual device with a grouped light.
      // Hidden groups still provide membership; never substitute the entire
      // dashboard area for a zone that can span several rooms.
      const members = this._deviceLightMembers(registry.device_id);
      if (members.length) return members;
      // A disabled Hue room group has no state. Its physical Hue lights can
      // still be resolved by integration and inherited room area.
      if (scene?.attributes.group_type !== "room" || registry.platform !== "hue") return [];
      const area = registry.area_id || this._registry.devices[registry.device_id]?.area_id;
      if (!area) return [];
      return this._registry.entities.filter((e) => {
        const state = this._hass.states[e.entity_id];
        return e.platform === "hue" && e.config_entry_id === registry.config_entry_id &&
          e.entity_id.startsWith("light.") && state && !state.attributes.is_hue_group &&
          (e.area_id || this._registry.devices[e.device_id]?.area_id) === area;
      }).map((e) => e.entity_id);
    }
    _adaptiveWhiteLights(id) {
      const config = this._config.adaptive_white;
      const scene = config?.scenes?.[id];
      const lights = new Set();
      if (!scene || !config.profiles) return lights;

      const states = this._hass.states;
      const automation = states[scene.resume_automation];
      const activation = Date.parse(states[id]?.state);
      const resumed = Date.parse(automation?.attributes.last_triggered);
      const starting = automation?.state === "on" && automation.attributes.current > 0 &&
        Math.abs(resumed - activation) < 2000;

      const visit = (entity, members) => {
        if (members.has(entity)) return;
        members.add(entity);
        const children = states[entity]?.attributes.entity_id;
        if (Array.isArray(children)) children.forEach((child) => visit(child, members));
      };
      for (const [profileId, settings] of Object.entries(config.profiles)) {
        const profile = states[profileId];
        const options = profile?.attributes.configuration;
        const profileLights = settings?.lights ?? options?.lights;
        const colorSwitch = settings?.color_switch || `${profileId}_adapt_color`;
        const overrides = profile?.attributes.manual_control_color;
        if (profile?.state !== "on" || states[colorSwitch]?.state !== "on" ||
            options?.take_over_control === false || !Array.isArray(profileLights) || !Array.isArray(overrides)) continue;

        const managed = new Set();
        profileLights.forEach((entity) => visit(entity, managed));
        const manual = new Set();
        overrides.forEach((entity) => visit(entity, manual));
        for (const entity of managed) {
          const kelvin = states[entity]?.attributes.color_temp_kelvin;
          // The scene can set white before its automation returns control to the profile.
          const initialWhite = starting && Number.isFinite(scene.scene_kelvin) &&
            Math.abs(kelvin - scene.scene_kelvin) <= 35;
          if (!manual.has(entity) || initialWhite) lights.add(entity);
        }
      }
      return lights;
    }
    _sceneSnapshot(id) {
      const hueSelectorLights = new Set();
      const roots = this._sceneMembers(id, hueSelectorLights);
      if (!roots.length) return null;
      const adaptiveWhite = this._adaptiveWhiteLights(id);
      const members = new Set();
      const visit = (entity, depth = 0) => {
        if (members.has(entity) || depth > 20) return;
        members.add(entity);
        const children = this._hass.states[entity]?.attributes.entity_id;
        if (Array.isArray(children)) children.forEach((child) => visit(child, depth + 1));
      };
      roots.forEach((entity) => visit(entity));
      let hasOnLight = false;
      const snapshot = [];
      for (const entity of [...members].sort()) {
        const current = this._hass.states[entity];
        if (!current || ["unknown", "unavailable"].includes(current.state)) return null;
        const attrs = current.attributes;
        const values = [entity, current.state];
        if (entity.startsWith("light.") && current.state === "on") {
          if (!attrs.entity_id?.length) hasOnLight = true;
          values.push(attrs.brightness ?? null, attrs.effect ?? null);
          // A running effect controls its own changing colors. Track its name
          // and brightness, rather than invalidating on every animation frame.
          const effect = attrs.effect && !["off", "none"].includes(String(attrs.effect).toLowerCase());
          const dynamic = attrs.dynamics === true || ["dynamic_palette", "dynamic"].includes(attrs.dynamics);
          if (!effect && !dynamic) {
            values.push(attrs.color_mode ?? null);
            const key = { color_temp: "color_temp_kelvin", xy: "xy_color", hs: "hs_color", rgb: "rgb_color", rgbw: "rgbw_color", rgbww: "rgbww_color" }[attrs.color_mode];
            if (key) {
              let value = attrs[key];
              if (value == null) return null;
              if (key === "color_temp_kelvin" && Number.isFinite(value)) {
                if (adaptiveWhite.has(entity)) value = "adaptive_white";
                else if (hueSelectorLights.has(entity)) value = Math.round(value / 50) * 50;
              }
              values.push(value);
            }
          }
        }
        snapshot.push(values);
      }
      // A successful service call alone is not confirmation. Do not capture
      // all-off, missing, or unavailable lighting as an active scene.
      return hasOnLight ? signature([this._hass.states[id]?.state, JSON.stringify(snapshot)]) : null;
    }
    _matchesScene(id, saved) {
      return saved.selected === id && typeof saved.match === "string" && this._sceneSnapshot(id) === saved.match;
    }
    _model() {
      const scenes = this._scenes();
      const ids = new Set(scenes.map((s) => s.id));
      const configured = this._config.favorites;
      const base = configured.length
        ? configured.filter((id) => ids.has(id))
        : scenes.slice(0, maxFavorites).map((scene) => scene.id);
      const saved = this._saved(base);
      const favorites = [...base];
      const canReplace = this._config.replace_last_favorite !== false && favorites.length >= 2;
      const replacement = saved.replacement;
      if (canReplace && ids.has(replacement) && !favorites.slice(0, -1).includes(replacement)) {
        favorites[favorites.length - 1] = replacement;
      }
      return { scenes, saved, favorites, canReplace, remaining: scenes.filter((s) => !favorites.includes(s.id)) };
    }
    async _activate(id) {
      if (this._busy) return;
      const model = this._model();
      const target = model.scenes.find((s) => s.id === id);
      if (!target || target.state.state === "unavailable") return;
      const helper = this._config.selection_entity;
      if (helper && (!this._hass.states[helper] || ["unavailable", "unknown"].includes(this._hass.states[helper].state))) {
        // An empty helper is usually an empty string, not unknown.
        if (!this._hass.states[helper] || this._hass.states[helper].state === "unavailable") {
          this._error = "The saved-selection helper is unavailable. Check the card settings.";
          this._fingerprint = "";
          this._render();
          return;
        }
      }
      this._busy = true;
      this._error = "";
      const next = { ...model.saved, selected: id };
      if (model.canReplace && !model.favorites.includes(id)) next.replacement = id;
      this._render();
      try {
        await this._hass.callService("scene", "turn_on", { entity_id: id });
        // Allow device reports and ordinary scene transitions to settle before
        // recording the actual resulting lights, not the pre-activation state.
        await new Promise((resolve) => setTimeout(resolve, 1500));
        const match = this._sceneSnapshot(id);
        if (match) next.match = match; else delete next.match;
        if (helper) {
          await this._hass.callService("input_text", "set_value", { entity_id: helper, value: JSON.stringify(next) });
        }
        this._local = { raw: this._hass.states[helper]?.state, value: next };
        if (this._config.close_on_scene_selection && !model.favorites.includes(id)) this._expanded = false;
      } catch (error) {
        this._error = `Could not activate or save scene: ${error.message || error}`;
      } finally {
        this._busy = false;
        this._fingerprint = "";
        this._render();
      }
    }
    _button(scene, selected, favorite) {
      const disabled = this._busy || scene.state.state === "unavailable";
      return `<button class="scene ${favorite ? "favorite" : "compact"}" data-entity="${escape(scene.id)}" aria-label="${escape(`${scene.name}, ${scene.group}`)}" aria-pressed="${selected}" ${disabled ? "disabled" : ""} style="--scene-color:${escape(color(this._config.scene_colors[scene.id] || this._config.default_color))}"><span class="icon"><ha-icon icon="${escape(scene.icon)}"></ha-icon></span><span class="label">${escape(scene.name)}</span>${selected ? '<ha-icon class="check" icon="mdi:check"></ha-icon>' : ""}</button>`;
    }
    _render() {
      if (!this._config || !this._hass) return;
      if (!this._config.area && !this._config.entities?.length) {
        this._fingerprint = "";
        this.shadowRoot.innerHTML = "<ha-card style='padding:16px'>Choose an area or pick specific scenes.</ha-card>";
        return;
      }
      const model = this._model();
      const selected = model.saved.selected && this._matchesScene(model.saved.selected, model.saved) ? model.saved.selected : null;
      const key = JSON.stringify([this._config, model.scenes.map((s) => [s.id, s.name, s.group, s.icon, s.state.state]), model.saved, selected, this._expanded, this._busy, this._error, this._registryError]);
      if (key === this._fingerprint) return;
      this._fingerprint = key;
      const focus = this.shadowRoot.activeElement?.dataset.entity || (this.shadowRoot.activeElement?.classList.contains("expand") ? "expand" : null);
      const groups = unique(model.remaining.map((s) => s.group));
      const byId = Object.fromEntries(model.scenes.map((s) => [s.id, s]));
      const remainingCount = model.remaining.length;
      const expandLabel = this._expanded ? "Show fewer scenes" : `Show ${remainingCount} more scene${remainingCount === 1 ? "" : "s"}`;
      const surface = this._config.surface === "theme" ? "theme" : appearanceDefaults.surface;
      const density = this._config.density === "compact" ? "compact" : appearanceDefaults.density;
      const cardAttributes = `data-surface="${surface}" data-density="${density}" style="--folio-selection-color:${escape(color(this._config.selection_color))}"`;
      this.shadowRoot.innerHTML = `<style>
        :host {
          display:block;
          font-family:var(--ha-font-family-body,inherit);
          color:var(--primary-text-color);
          container-type:inline-size;
          --folio-card-background:var(--ha-card-background,var(--card-background-color));
          --folio-card-border:var(--ha-card-border-color,var(--divider-color));
          --folio-card-radius:var(--ha-card-border-radius,var(--ha-border-radius-lg,24px));
        }
        *{box-sizing:border-box}
        ha-card{padding:var(--folio-panel-padding,16px)}
        ha-card[data-surface="transparent"]{background:transparent;backdrop-filter:none;border:0;box-shadow:none;padding:0}
        ha-card[data-density="compact"] {
          --folio-panel-padding:12px;
          --folio-tile-padding:10px;
          --folio-tile-height:64px;
          --folio-tile-gap:8px;
          --folio-drawer-padding:12px;
        }
        header{display:flex;align-items:center;gap:8px;margin:0 0 14px}
        h3{font-size:16px;font-weight:500;margin:0;color:var(--ha-card-header-color,var(--primary-text-color));font-family:var(--ha-card-header-font-family,inherit)}
        header span{font-size:12px;color:var(--secondary-text-color)}
        .favorites{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--folio-tile-gap,12px)}
        .favorites:empty{display:none}.favorites[data-count="1"]{grid-template-columns:minmax(0,1fr)}
        button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
        button:focus-visible{outline:2px solid var(--folio-selection-color);outline-offset:3px}
        button:disabled{cursor:default;opacity:.55}
        .scene{position:relative;display:flex;align-items:center;gap:var(--folio-tile-gap,12px);text-align:left;min-width:0;background:var(--folio-card-background);border:var(--ha-card-border-width,1px) solid var(--folio-card-border);border-radius:var(--folio-card-radius);padding:var(--folio-tile-padding,16px);min-height:var(--folio-tile-height,88px);box-shadow:var(--ha-card-box-shadow,none)}
        .scene:hover:not(:disabled){filter:brightness(1.12)}
        .scene[aria-pressed="true"] {
          --folio-selection-tint:color-mix(in srgb,var(--folio-selection-color) 15%,transparent);
          border-color:var(--folio-selection-color);
          background:linear-gradient(var(--folio-selection-tint),var(--folio-selection-tint)),var(--folio-card-background);
        }
        .icon{display:flex;align-items:center;justify-content:center;flex-shrink:0;width:38px;height:38px;color:var(--scene-color);background:color-mix(in srgb,var(--scene-color) 15%,transparent);border-radius:50%}.icon ha-icon{--mdc-icon-size:22px}
        .label{min-width:0;overflow-wrap:anywhere;font-size:14px;font-weight:500;line-height:1.35}.context{display:block;color:var(--secondary-text-color);font-weight:400;font-size:11px;margin-top:3px}.check{position:absolute;right:9px;top:7px;--mdc-icon-size:14px;color:var(--folio-selection-color)}
        .expand{width:100%;display:flex;align-items:center;justify-content:center;gap:8px;border:0;background:transparent;color:var(--folio-selection-color);min-height:48px;padding:12px;margin-top:8px}.expand ha-icon{--mdc-icon-size:18px}
        .remaining{margin-top:14px;padding:var(--folio-drawer-padding,18px);background:var(--folio-card-background);border:var(--ha-card-border-width,1px) solid var(--folio-card-border);border-radius:var(--folio-card-radius)}
        .remaining[hidden]{display:none}.group{font-size:12px;color:var(--secondary-text-color);margin:18px 0 8px}.group:first-child{margin-top:0}.list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 12px}.compact{padding:8px 4px;gap:8px;min-height:48px;border:1px solid transparent;border-radius:12px;box-shadow:none;background:transparent}.compact .icon{width:30px;height:30px}.compact .icon ha-icon{--mdc-icon-size:19px}.compact .check{display:none}
        .message{color:var(--secondary-text-color);padding:16px}.error{color:var(--error-color);padding:10px 0;font-size:14px}
        @container(max-width:360px){.favorite{flex-direction:column;align-items:flex-start;padding:var(--folio-tile-padding,14px)}.list{grid-template-columns:1fr}}
        @container(min-width:540px){.favorites:is([data-count="3"],[data-count="5"],[data-count="6"]){grid-template-columns:repeat(3,minmax(0,1fr))}}
      </style><ha-card ${cardAttributes}>${this._config.title ? `<header><h3>${escape(this._config.title)}</h3><span>· ${model.scenes.length}</span></header>` : ""}<div class="favorites" data-count="${model.favorites.length}">${model.favorites.map((id) => this._button(byId[id], selected === id, true)).join("")}</div>${!model.scenes.length ? `<div class="message">${escape(this._registryError || (this._registry ? "No visible scenes in this set." : "Loading scenes…"))}</div>` : ""}<div class="remaining" id="remaining" ${this._expanded ? "" : "hidden"}>${groups.map((group) => `<div class="group">${escape(group)}</div><div class="list">${model.remaining.filter((s) => s.group === group).map((s) => this._button(s, selected === s.id, false)).join("")}</div>`).join("")}</div>${remainingCount ? `<button class="expand" aria-expanded="${this._expanded}" aria-controls="remaining"><span>${expandLabel}</span><ha-icon icon="mdi:chevron-${this._expanded ? "up" : "down"}"></ha-icon></button>` : ""}${this._error ? `<div class="error" role="alert">${escape(this._error)}</div>` : ""}</ha-card>`;
      this.shadowRoot.querySelectorAll("[data-entity]").forEach((button) => button.addEventListener("click", () => this._activate(button.dataset.entity)));
      this.shadowRoot.querySelector(".expand")?.addEventListener("click", () => { this._expanded = !this._expanded; this._render(); });
      if (focus) [...this.shadowRoot.querySelectorAll("button")].find((b) => focus === "expand" ? b.classList.contains("expand") : b.dataset.entity === focus)?.focus({ preventScroll: true });
    }
  }

  class SceneFolioEditor extends HTMLElement {
    constructor() { super(); this.attachShadow({ mode: "open" }); }
    setConfig(config) {
      // Lovelace can send the edited config back to the editor. Keep the open
      // sections and picker focus when the config has only been echoed.
      if (JSON.stringify(config) === JSON.stringify(this._config)) return;
      this._config = { ...config };
      this._build();
    }
    set hass(hass) {
      this._hass = hass;
      this.shadowRoot.querySelectorAll("ha-form").forEach((form) => { form.hass = hass; });
      if (!this.shadowRoot.querySelector("ha-form")) this._build();
    }
    _emit(config) {
      this._config = config;
      this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
    }
    _form(parent, schema, data, change) {
      const form = document.createElement("ha-form");
      form.hass = this._hass;
      form.schema = schema;
      form.data = data;
      form.computeLabel = (s) => s.label || s.name;
      form.computeHelper = (s) => s.description;
      form.addEventListener("value-changed", (event) => { event.stopPropagation(); change(event.detail.value); });
      parent.append(form);
      return form;
    }
    _section(title, description, tooltip) {
      const section = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = title;
      summary.title = tooltip;
      const note = document.createElement("p");
      note.textContent = description;
      section.append(summary, note);
      this.shadowRoot.append(section);
      return section;
    }
    _build() {
      if (!this._config || !this._hass) return;
      this.shadowRoot.innerHTML = `<style>
        :host { display: block; }
        h3 { font-size: 16px; margin: 0 0 12px; font-weight: 600; }
        p { color: var(--secondary-text-color); font-size: 14px; margin: 8px 0 16px; }
        p[role="status"]:empty { margin: 0; }
        label, ha-form { display: block; }
        ha-form[hidden] { display: none; }
        select, button {
          font: inherit; color: var(--primary-text-color); background: var(--card-background-color);
          border: 1px solid var(--divider-color); border-radius: 8px; padding: 10px;
        }
        select { display: block; width: 100%; margin: 6px 0; }
        button { color: var(--primary-color); cursor: pointer; margin-top: 12px; }
        button:disabled { color: var(--disabled-text-color); cursor: default; }
        details { margin-top: 12px; border: 1px solid var(--divider-color); border-radius: 8px; }
        details[open] { padding: 0 12px 12px; }
        summary { padding: 12px; font-weight: 600; cursor: pointer; }
        details[open] > summary { padding-inline: 0; }
        ha-form + ha-form:not([hidden]) { margin-top: 12px; }
      </style>`;
      this._buildSource();
      this._buildSavedSelection();
      this._buildAdaptiveWhite();
      this._buildMomentaryControls();

      const favoriteSection = this._section("Favorites",
        "Leave the slots empty to show up to six scenes automatically. To set the order yourself, choose scenes from the source above.",
        "Choose which scenes appear first and whether the last favorite can change.");
      const slots = Array.from({ length: maxFavorites }, (_, i) => `slot_${i}`);
      const favoriteData = (favorites, replaceLast) => ({
        replace_last_favorite: replaceLast,
        ...Object.fromEntries(slots.map((slot, i) => [slot, favorites?.[i] || ""])),
      });
      const favoriteForm = this._form(favoriteSection, [
        { name: "replace_last_favorite", label: "Replace the last favorite",
          description: "With two or more visible favorites, a scene picked from More scenes takes the last spot. Turn this off to keep every favorite fixed.",
          selector: { boolean: {} } },
        ...slots.map((name, i) => ({ name, label: `Favorite ${i + 1}`, selector: { entity: { domain: "scene" } } })),
      ], favoriteData(this._config.favorites, this._config.replace_last_favorite !== false), (value) => {
        const favorites = unique(slots.map((slot) => value[slot]).filter(Boolean));
        const replaceLast = value.replace_last_favorite;
        favoriteForm.data = favoriteData(favorites, replaceLast);
        this._emit({ ...this._config, favorites, replace_last_favorite: replaceLast });
      });

      const drawerSection = this._section("More scenes",
        "Choose what closes the expanded drawer. The Show fewer scenes button is always available.",
        "Set which clicks close the More scenes drawer.");
      const drawerSchema = [
        { name: "close_on_background", label: "Card background and gaps",
          description: "Close when you tap empty space or the card heading.", selector: { boolean: {} } },
        { name: "close_on_group_heading", label: "Scene group headings",
          description: "Close when you tap a device or group heading inside the drawer.", selector: { boolean: {} } },
        { name: "close_on_scene_selection", label: "Scene picked from the drawer",
          description: "Close after successfully activating a scene from More scenes.", selector: { boolean: {} } },
      ];
      const drawerData = Object.fromEntries(drawerSchema.map(({ name }) => [name, this._config[name] ?? drawerDefaults[name]]));
      this._form(drawerSection, drawerSchema, drawerData, (value) => this._emit({ ...this._config, ...value }));

      const appearanceSection = this._section("Appearance",
        "Scene Folio uses the active dashboard theme for its surfaces, text, and default colors. These settings apply to this card.",
        "Customize the surface, spacing, and colors.");
      this._form(appearanceSection, [
        { name: "title", label: "Card title", description: "The heading shown above the shelf. Clear it to hide the heading.", selector: { text: {} } },
        { name: "surface", label: "Card background",
          description: "Blend into the dashboard or wrap the card in a panel styled by your theme.",
          selector: { select: { mode: "dropdown", options: [
            { value: "transparent", label: "Transparent" },
            { value: "theme", label: "Themed panel" },
          ] } } },
        { name: "density", label: "Spacing",
          description: "Compact uses shorter scene tiles and tighter gaps.",
          selector: { select: { mode: "dropdown", options: [
            { value: "comfortable", label: "Comfortable" },
            { value: "compact", label: "Compact" },
          ] } } },
        { name: "selection_color", label: "Selection highlight",
          description: "Colors the selected scene, focus ring, and More scenes button. Primary and Accent follow your theme.",
          selector: { ui_color: {} } },
        { name: "default_color", label: "Default icon color",
          description: "Applies to every scene without its own color. Primary and Accent follow your theme.",
          selector: { ui_color: {} } },
      ], {
        title: this._config.title ?? "Scenes",
        default_color: this._config.default_color ?? appearanceDefaults.default_color,
        selection_color: this._config.selection_color ?? appearanceDefaults.selection_color,
        surface: this._config.surface ?? appearanceDefaults.surface,
        density: this._config.density ?? appearanceDefaults.density,
      },
        (value) => this._emit({ ...this._config, ...value }));
      const appearanceSchema = (entity) => [
        { name: "entity", label: "Scene to customize", description: "Pick a scene to edit its shelf color or open its entity settings.", selector: { entity: { domain: "scene" } } },
        { name: "color", label: "Scene icon color", description: "Clear this color to use the shelf default.", selector: { ui_color: {} }, disabled: !entity },
      ];
      const appearance = this._form(appearanceSection, appearanceSchema(this._editingEntity),
        { entity: this._editingEntity, color: this._config.scene_colors?.[this._editingEntity] }, (value) => {
          if (value.entity !== this._editingEntity) {
            this._editingEntity = value.entity;
            settings.disabled = !value.entity;
            appearance.schema = appearanceSchema(value.entity);
            appearance.data = { entity: value.entity, color: this._config.scene_colors?.[value.entity] };
            return;
          }
          if (!value.entity) return;
          const colors = { ...this._config.scene_colors };
          if (value.color) colors[value.entity] = value.color; else delete colors[value.entity];
          this._emit({ ...this._config, scene_colors: colors });
        });
      const settings = document.createElement("button");
      settings.type = "button";
      settings.textContent = "Open scene in Home Assistant";
      settings.title = "The scene's settings let you change its icon everywhere it appears.";
      settings.disabled = !this._editingEntity;
      settings.addEventListener("click", () => {
        if (this._editingEntity) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: this._editingEntity }, bubbles: true, composed: true }));
      });
      appearanceSection.append(settings);
    }
    _buildAdaptiveWhite() {
      const section = this._section("Adaptive Lighting",
        "Choose profiles and scenes that use scheduled white. Home Assistant manual color overrides still clear the highlight.",
        "Set which scenes can follow changes in white temperature.");
      const adaptive = () => this._config.adaptive_white || {};
      const profiles = () => adaptive().profiles || {};
      const scenes = () => adaptive().scenes || {};
      const save = (changes) => this._emit({ ...this._config, adaptive_white: { ...adaptive(), ...changes } });
      this._form(section, [
        { name: "profiles", label: "Adaptive Lighting profiles",
          description: "Select the main switch for each profile.",
          selector: { entity: { multiple: true, filter: [{ domain: "switch", integration: "adaptive_lighting" }] } } },
        { name: "scenes", label: "Scenes that follow adaptive white",
          selector: { entity: { multiple: true, domain: "scene" } } },
      ], { profiles: Object.keys(profiles()), scenes: Object.keys(scenes()) }, (value) => {
        save({
          profiles: Object.fromEntries((value.profiles || []).map((id) => [id, profiles()[id] || {}])),
          scenes: Object.fromEntries((value.scenes || []).map((id) => [id, scenes()[id] || {}])),
        });
        updateProfile(profileDetails.data.profile);
        updateScene(sceneDetails.data.scene);
      });

      const profileSchema = (profile) => [
        { name: "profile", label: "Profile to customize",
          selector: { entity: { include_entities: Object.keys(profiles()) } } },
        { name: "lights", label: "Managed lights",
          description: "Fill this in if the profile does not expose its light list.",
          selector: { entity: { multiple: true, domain: "light" } }, disabled: !profile },
        { name: "color_switch", label: "Color adaptation switch",
          description: "Select this only if the profile’s color adaptation switch was renamed.",
          selector: { entity: { domain: "switch" } }, disabled: !profile },
      ];
      const profileDetails = this._form(section, [], {}, (value) => {
        const id = value.profile;
        if (id !== profileDetails.data.profile) {
          updateProfile(id);
          return;
        }
        if (!id) return;
        const { lights, color_switch: colorSwitch } = value;
        const settings = {};
        if (lights?.length) settings.lights = unique(lights);
        if (colorSwitch) settings.color_switch = colorSwitch;
        save({ profiles: { ...profiles(), [id]: settings } });
        profileDetails.data = { profile: id, ...settings };
      });
      const updateProfile = (id) => {
        const profile = Object.hasOwn(profiles(), id) ? id : undefined;
        profileDetails.hidden = Object.keys(profiles()).length === 0;
        profileDetails.schema = profileSchema(profile);
        profileDetails.data = { profile, ...profiles()[profile] };
      };

      const sceneSchema = (scene) => [
        { name: "scene", label: "Scene to customize",
          selector: { entity: { include_entities: Object.keys(scenes()) } } },
        { name: "resume_automation", label: "Adaptive white follow-up automation",
          description: "Select this if an automation resumes adaptive white after the scene runs.",
          selector: { entity: { domain: "automation" } }, disabled: !scene },
        { name: "scene_kelvin", label: "Starting white temperature",
          description: "The temperature set by the scene before the follow-up runs.",
          selector: { number: { min: 1000, max: 20000, step: 1, mode: "box", unit_of_measurement: "K" } }, disabled: !scene },
      ];
      const sceneDetails = this._form(section, [], {}, (value) => {
        const id = value.scene;
        if (id !== sceneDetails.data.scene) {
          updateScene(id);
          return;
        }
        if (!id) return;
        const settings = {};
        if (value.resume_automation) settings.resume_automation = value.resume_automation;
        if (Number.isFinite(value.scene_kelvin)) settings.scene_kelvin = value.scene_kelvin;
        save({ scenes: { ...scenes(), [id]: settings } });
        sceneDetails.data = { scene: id, ...settings };
      });
      const updateScene = (id) => {
        const scene = Object.hasOwn(scenes(), id) ? id : undefined;
        sceneDetails.hidden = Object.keys(scenes()).length === 0;
        sceneDetails.schema = sceneSchema(scene);
        sceneDetails.data = { scene, ...scenes()[scene] };
      };
      updateProfile();
      updateScene();
    }
    _buildMomentaryControls() {
      const section = this._section("Momentary controls",
        "Choose a scene and its trigger controls that reset on their own. The card still checks the lights.",
        "Configure switches, buttons, and selectors that only start an effect.");
      const schema = (scene) => {
        const members = this._hass.states[scene]?.attributes.entity_id;
        const controls = Array.isArray(members) && members.length
          ? unique([...members.filter((entity) => momentaryDomains.includes(entity.split(".")[0])), ...(rules()[scene] || [])])
          : null;
        return [
          { name: "scene", label: "Scene to customize", selector: { entity: { domain: "scene" } } },
          { name: "controls", label: "Trigger-only controls", disabled: !scene,
            selector: { entity: {
              multiple: true,
              domain: momentaryDomains,
              ...(controls ? { include_entities: controls } : {}),
            } } },
        ];
      };
      const rules = () => this._config.momentary_controls || {};
      const form = this._form(section, schema(), {}, (value) => {
        const scene = value.scene;
        if (scene !== form.data.scene) {
          form.schema = schema(scene);
          form.data = { scene, controls: rules()[scene] || [] };
          return;
        }
        if (!scene) return;
        const momentary_controls = { ...rules() };
        const controls = unique(value.controls);
        if (controls.length) momentary_controls[scene] = controls; else delete momentary_controls[scene];
        this._emit({ ...this._config, momentary_controls });
        form.data = { scene, controls };
      });
    }
    _buildSavedSelection() {
      const section = this._section("Saved selection",
        "Use a new helper for an independent selection, or share an existing helper with another Scene Folio card. Once saved, your choice works on every device viewing this card.",
        "Choose how this card remembers its selection.");
      section.open = Boolean(this._selectionMode) || (!this._config.area && !this._config.entities?.length);
      const label = document.createElement("label");
      label.textContent = "Card setup";
      const mode = document.createElement("select");
      mode.innerHTML = '<option value="new">Set up as a new card</option><option value="existing">Use an existing helper</option>';
      mode.setAttribute("aria-describedby", "saved-selection-mode-help");
      mode.value = this._selectionMode || (this._config.selection_entity ? "existing" : "new");
      mode.addEventListener("change", () => {
        this._selectionMode = mode.value;
        this._selectionMessage = "";
        this._updateSavedSelection();
      });
      label.append(mode);
      const help = document.createElement("p");
      help.id = "saved-selection-mode-help";
      section.append(label, help);
      const button = document.createElement("button");
      button.type = "button";
      button.addEventListener("click", () => this._linkSelectionHelper());
      const status = document.createElement("p");
      status.setAttribute("role", "status");
      section.append(button, status);
      const form = this._form(section, [
        { name: "selection_entity", label: "Text helper",
          description: "Select the Text helper used by the other Scene Folio card. It needs a maximum length of 255.",
          selector: { entity: { include_entities: [] } } },
      ], { selection_entity: this._config.selection_entity }, (value) => {
        if (mode.value !== "existing" || this._linkingHelper) return;
        this._newHelperEntity = undefined;
        this._selectionMessage = "";
        this._emit({ ...this._config, ...value });
        this._updateSavedSelection();
      });
      this._savedSelectionControls = { mode, help, button, status, form };
      this._updateSavedSelection();
    }
    _updateSavedSelection() {
      const { mode, help, button, status, form } = this._savedSelectionControls;
      const selection = this._config.selection_entity;
      const admin = this._hass.user?.is_admin;
      const busy = Boolean(this._linkingHelper);
      const reuse = mode.value === "existing";
      mode.disabled = busy;
      help.textContent = reuse
        ? "Only the saved selection is shared. Configure this card’s scenes, favorites, and appearance separately. A scene appears selected only if this card includes it. Last-favorite replacement is shared when both cards have the same starting favorites in the same order."
        : "One click creates and links a new Text helper for this card. Save the card to use it.";
      button.hidden = reuse || Boolean(selection && selection === this._newHelperEntity);
      button.disabled = busy || !admin;
      button.textContent = busy ? "Setting up…" : this._newHelperEntity ? "Link created helper" : "Remember across devices";
      form.hidden = !reuse;
      form.disabled = busy;
      if (reuse) {
        const existing = Object.keys(this._hass.states).filter((id) => id.startsWith("input_text."));
        const include_entities = unique([...existing, ...(selection ? [selection] : [])]);
        const [field] = form.schema;
        form.schema = [{ ...field, selector: { entity: { include_entities } } }];
        if (form.data.selection_entity !== selection) form.data = { selection_entity: selection };
      }
      status.textContent = this._selectionMessage || (selection ? "This card uses a Text helper." : "");
      if (!reuse && !admin) status.textContent = "A Home Assistant administrator can create a helper.";
    }
    async _linkSelectionHelper() {
      if (!this._hass.user?.is_admin || this._savedSelectionControls.button.hidden || this._linkingHelper) return;
      this._selectionMode = "new";
      this._linkingHelper = true;
      this._selectionMessage = "";
      this._updateSavedSelection();
      try {
        if (!this._newHelperEntity) {
          if (!this._createdHelperId) {
            const area = this._hass.areas?.[this._config.area]?.name;
            const name = area ? `Scene Folio ${area} selection` : "Scene Folio selection";
            const helper = await this._hass.callWS({ type: "input_text/create", name, max: 255 });
            if (!helper?.id) throw new Error("Home Assistant did not return a helper ID.");
            this._createdHelperId = helper.id;
          }
          const registry = await this._hass.callWS({ type: "config/entity_registry/list" });
          const helper = registry.find((entry) => entry.platform === "input_text" &&
            entry.unique_id === this._createdHelperId && entry.entity_id.startsWith("input_text."));
          if (!helper) throw new Error("The new Text helper has not appeared in the entity registry yet.");
          this._newHelperEntity = helper.entity_id;
          this._createdHelperId = undefined;
        }
        await this._applyNewHelper(this._newHelperEntity);
        this._selectionMessage = "Helper linked. Save the card to finish.";
      } catch (error) {
        this._selectionMessage = `Could not set up device sync. ${error.message || error}`;
      } finally {
        this._linkingHelper = false;
        this._updateSavedSelection();
      }
    }
    async _applyNewHelper(entity) {
      // Helper creation refreshes Home Assistant's frontend. Let Lovelace
      // finish that update before sending the draft, and handle one stale echo.
      const previous = this._config.selection_entity;
      await new Promise((resolve) => setTimeout(resolve, 0));
      for (let attempt = 0; attempt < 2; attempt++) {
        this._emit({ ...this._config, selection_entity: entity });
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (this._config.selection_entity === entity) return;
        if (this._config.selection_entity !== previous) break;
      }
      throw new Error("Home Assistant did not keep the helper link in this draft.");
    }
    _buildSource() {
      const section = document.createElement("section");
      const heading = document.createElement("h3");
      heading.textContent = "Scene source";
      const label = document.createElement("label");
      label.textContent = "Find scenes";
      const mode = document.createElement("select");
      mode.innerHTML = '<option value="area">From an area</option><option value="entities">Pick specific scenes</option>';
      mode.title = "Choose an area that updates automatically or make a fixed list.";
      mode.setAttribute("aria-describedby", "source-description");
      mode.value = this._config.entities?.length ? "entities" : "area";
      label.append(mode);
      const note = document.createElement("p");
      note.id = "source-description";
      section.append(heading, label, note);
      this.shadowRoot.append(section);

      const sourceFields = [
        { name: "area", label: "Area", description: "New scenes in this area appear on the shelf automatically.", selector: { area: {} } },
        { name: "entities", label: "Scenes", description: "Choose the individual scenes to include. You can pick scenes from different areas.", selector: { entity: { domain: "scene", multiple: true } } },
      ];
      const drafts = { area: this._config.area, entities: this._config.entities };
      const save = () => {
        const config = { ...this._config };
        delete config.area;
        delete config.entities;
        const selected = drafts[mode.value];
        if (selected?.length) config[mode.value] = selected;
        this._emit(config);
      };
      const forms = sourceFields.map((field) => this._form(section, [field], { [field.name]: drafts[field.name] }, (value) => {
        drafts[field.name] = value[field.name];
        save();
      }));
      const showMode = () => {
        note.textContent = mode.value === "area"
          ? "Use the visible scenes assigned to one Home Assistant area."
          : "Build a fixed list of visible scenes from anywhere in Home Assistant.";
        forms.forEach((form, index) => { form.hidden = sourceFields[index].name !== mode.value; });
      };
      mode.addEventListener("change", () => { showMode(); save(); });
      showMode();
    }
  }
  customElements.define(tag, SceneFolio);
  customElements.define(`${tag}-editor`, SceneFolioEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: tag, name: "Scene Folio", description: "A curated scene picker for Home Assistant. Pin favorites and expand to browse scenes from an area or a custom list.", preview: true });
})();
