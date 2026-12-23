const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const elements = new Map();
class Element extends EventTarget {
  children = [];
  set innerHTML(value) { this.html = value; this.children = []; }
  append(...children) { this.children.push(...children); }
  setAttribute(name, value) { this[name] = value; }
  querySelectorAll(tag) { return this.children.flatMap(child => [
    ...(child.localName === tag ? [child] : []),
    ...child.querySelectorAll(tag),
  ]); }
  querySelector(tag) { return this.querySelectorAll(tag)[0]; }
  attachShadow() { this.shadowRoot = new Element(); }
}
const context = {
  HTMLElement: Element,
  CustomEvent: class extends Event {
    constructor(type, options) {
      super(type, options);
      this.detail = options.detail;
    }
  },
  customElements: { get: id => elements.get(id), define: (id, element) => elements.set(id, element) },
  document: { createElement: tag => Object.assign(new (elements.get(tag) || Element)(), { localName: tag }) },
  window: {},
  setTimeout: callback => callback(),
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../scene-folio.js'), 'utf8'), context);
const Card = elements.get('scene-folio');
const ids = Array.from({length: 9}, (_, i) => `scene.test_${i + 1}`);
function fixture(favorites = ids.slice(0, 6)) {
  const calls = [];
  const helper = 'input_text.test_shelf';
  const hass = {
    states: Object.fromEntries([...ids.map(id => [id, { state: 'unknown', attributes: {} }]), [helper, { state: '' }]]),
    callService: async (domain, service, data) => { calls.push({domain, service, data}); if (domain === 'input_text') hass.states[helper] = {state: data.value}; },
  };
  const make = () => {
    const card = new Card();
    card._render = () => {};
    card.setConfig({area: 'test_room', favorites, selection_entity: helper});
    card._hass = hass;
    card._registry = {entities: ids.map(id => ({entity_id: id, area_id: 'test_room', original_name: id})), devices: {}};
    return card;
  };
  return {card: make(), make, hass, calls, helper};
}

test('a new shelf starts without an explicit scene override and follows its chosen room', () => {
  const { card } = fixture();
  const config = Card.getStubConfig();
  card._registry.entities[0].area_id = 'bedroom';
  card.setConfig(config);
  assert.equal(card._scenes().length, 0);
  assert.equal(config.entities, undefined);
  card.setConfig({ ...config, area: 'bedroom' });
  assert.deepEqual(Array.from(card._model().favorites), [ids[0]]);
  card.setConfig({ ...config, area: 'test_room', favorites: [] });
  assert.deepEqual(Array.from(card._model().favorites), ids.slice(1, 7));
});

test('the visual editor loads without card helpers and keeps each shelf’s edits independent', async () => {
  let imports = 0;
  elements.set('hui-tile-card', {
    async getConfigElement() {
      imports++;
      elements.set('ha-form', Element);
    },
  });
  assert.equal(context.window.customCards[0].type, 'scene-folio');
  assert.equal(context.window.customCards[0].name, 'Scene Folio');
  const livingRoom = await Card.getConfigElement();
  const bedroom = await Card.getConfigElement();
  assert.equal(imports, 1);
  assert.notEqual(livingRoom, bedroom);

  const gridOptions = { columns: 'full' };
  livingRoom.hass = bedroom.hass = fixture().hass;
  livingRoom.setConfig({ area: 'living_room', favorites: [ids[0]], scene_colors: { [ids[0]]: 'accent' } });
  bedroom.setConfig({ area: 'bedroom', favorites: [ids[1]], selection_entity: 'input_text.bedroom_shelf', grid_options: gridOptions });
  const forms = bedroom.shadowRoot.querySelectorAll('ha-form');
  const findForm = name => forms.find(form => form.schema.some(field => field.name === name));
  const [favorites, drawer, settings, appearance] = ['slot_0', 'close_on_background', 'surface', 'color'].map(findForm);
  const changes = [];
  bedroom.addEventListener('config-changed', event => {
    changes.push(event.detail.config);
    bedroom.setConfig({ ...event.detail.config });
  });
  const change = (form, value) => form.dispatchEvent(new CustomEvent('value-changed', { detail: { value } }));
  assert.equal(favorites.schema.filter(field => field.name.startsWith('slot_')).length, 6);
  assert.equal(favorites.data.replace_last_favorite, true);
  assert.equal(drawer.data.close_on_background, true);
  assert.equal(drawer.data.close_on_group_heading, true);
  assert.equal(drawer.data.close_on_scene_selection, false);
  assert.equal(settings.data.surface, 'transparent');
  assert.equal(settings.data.density, 'comfortable');
  assert.equal(settings.data.selection_color, 'primary');
  assert.equal(appearance.schema[1].disabled, true);
  change(favorites, { ...favorites.data, slot_1: ids[2] });
  change(favorites, { ...favorites.data, slot_4: ids[3], slot_5: ids[3] });
  assert.equal(favorites.data.slot_2, ids[3]);
  assert.equal(favorites.data.slot_4, '');
  change(favorites, { ...favorites.data, slot_1: '' });
  change(favorites, { ...favorites.data, replace_last_favorite: false });
  change(drawer, { ...drawer.data, close_on_background: false, close_on_scene_selection: true });
  change(appearance, { entity: ids[1] });
  assert.equal(appearance.schema[1].disabled, false);
  change(appearance, { ...appearance.data, color: '#FF8A47' });
  change(settings, { ...settings.data, title: 'Bedroom scenes', surface: 'theme', density: 'compact', selection_color: 'accent' });

  const saved = changes.at(-1);
  assert.equal(saved.area, 'bedroom');
  assert.equal(saved.selection_entity, 'input_text.bedroom_shelf');
  assert.equal(saved.title, 'Bedroom scenes');
  assert.equal(saved.surface, 'theme');
  assert.equal(saved.density, 'compact');
  assert.equal(saved.selection_color, 'accent');
  assert.equal(saved.grid_options, gridOptions);
  assert.deepEqual(Array.from(saved.favorites), [ids[1], ids[3]]);
  assert.equal(saved.replace_last_favorite, false);
  assert.equal(saved.close_on_background, false);
  assert.equal(saved.close_on_group_heading, true);
  assert.equal(saved.close_on_scene_selection, true);
  assert.equal(saved.scene_colors[ids[1]], '#FF8A47');
  assert.equal(livingRoom.shadowRoot.querySelector('ha-form').data.area, 'living_room');
  assert.equal(livingRoom._config.scene_colors[ids[0]], 'accent');
  assert.equal(bedroom.shadowRoot.querySelectorAll('ha-form').find(form => form.schema.some(field => field.name === 'slot_0')), favorites);
});

test('appearance uses the dashboard theme by default and applies per-card overrides independently', () => {
  const { card } = fixture();
  Card.prototype._render.call(card);
  assert.match(card.shadowRoot.html, /data-surface="transparent" data-density="comfortable" style="--folio-selection-color:var\(--primary-color\)"/);
  assert.match(card.shadowRoot.html, /--folio-card-background:var\(--ha-card-background,var\(--card-background-color\)\)/);
  assert.match(card.shadowRoot.html, /style="--scene-color:var\(--primary-color\)"/);

  card.setConfig({ ...card._config, surface: 'theme', density: 'compact', selection_color: 'accent', scene_colors: { [ids[0]]: '#FF8A47' } });
  Card.prototype._render.call(card);
  assert.match(card.shadowRoot.html, /data-surface="theme" data-density="compact" style="--folio-selection-color:var\(--accent-color\)"/);
  assert.match(card.shadowRoot.html, /style="--scene-color:#FF8A47"/);
  assert.match(card.shadowRoot.html, /style="--scene-color:var\(--primary-color\)"/);
});

test('background and group heading clicks respect separate drawer settings', () => {
  const { card } = fixture();
  const click = (...selectors) => {
    card._expanded = true;
    const event = new Event('click');
    event.composedPath = () => selectors.map(selector => ({
      matches: candidates => candidates.split(', ').includes(selector),
    }));
    card.shadowRoot.dispatchEvent(event);
    return card._expanded;
  };
  assert.equal(click('ha-card'), false);
  assert.equal(click('.group', 'ha-card'), false);
  assert.equal(click('ha-icon', 'button', 'ha-card'), true);

  card.setConfig({ ...card._config, close_on_background: false });
  assert.equal(click('ha-card'), true);
  assert.equal(click('.group', 'ha-card'), false);

  card.setConfig({ ...card._config, close_on_background: true, close_on_group_heading: false });
  assert.equal(click('ha-card'), false);
  assert.equal(click('.group', 'ha-card'), true);
});

test('the optional scene click setting closes the drawer after a successful drawer selection', async () => {
  const { card, hass } = fixture();
  card.setConfig({ ...card._config, close_on_scene_selection: true });
  card._expanded = true;
  await card._activate(ids[0]);
  assert.equal(card._expanded, true);
  await card._activate(ids[7]);
  assert.equal(card._expanded, false);
  assert.equal(card._model().saved.selected, ids[7]);

  card._expanded = true;
  hass.callService = async () => { throw new Error('Activation failed'); };
  await card._activate(ids[8]);
  assert.equal(card._expanded, true);
});

test('turning off replacement restores the starting lineup and still activates scenes from the tray', async () => {
  const { card, calls, hass, helper } = fixture(ids.slice(0, 3));
  await card._activate(ids[7]);
  assert.deepEqual(Array.from(card._model().favorites), [ids[0], ids[1], ids[7]]);

  card.setConfig({ ...card._config, replace_last_favorite: false });
  assert.deepEqual(Array.from(card._model().favorites), ids.slice(0, 3));
  assert(card._model().remaining.some(scene => scene.id === ids[7]));
  await card._activate(ids[8]);
  assert.deepEqual(Array.from(card._model().favorites), ids.slice(0, 3));
  const { domain, service, data } = calls.at(-2);
  assert.deepEqual([domain, service, data.entity_id], ['scene', 'turn_on', ids[8]]);
  assert.equal(JSON.parse(hass.states[helper].state).selected, ids[8]);
  assert.equal(JSON.parse(hass.states[helper].state).replacement, ids[7]);

  card.setConfig({ ...card._config, replace_last_favorite: true });
  assert.deepEqual(Array.from(card._model().favorites), [ids[0], ids[1], ids[7]]);
});

test('one admin click creates and links a dedicated helper for every client of the card', async () => {
  const { card, make, hass } = fixture(ids.slice(0, 3));
  const Editor = elements.get('scene-folio-editor');
  const editor = new Editor();
  const entity = 'input_text.scene_folio_test_room_selection_2';
  const calls = [];
  hass.areas = { test_room: { name: 'Test Room' } };
  hass.user = { is_admin: true };
  hass.callWS = async (request) => {
    calls.push({ ...request });
    if (request.type === 'input_text/create') return { id: 'scene_folio_test_room_selection' };
    return [{ platform: 'input_text', unique_id: 'scene_folio_test_room_selection', entity_id: entity }];
  };
  editor.hass = hass;
  const original = { area: 'test_room', favorites: ids.slice(0, 3) };
  editor.setConfig(original);
  const button = editor.shadowRoot.querySelectorAll('button').find(item => item.textContent === 'Remember across devices');
  assert.equal(button.disabled, false);
  assert.equal(calls.length, 0);
  let submissions = 0;
  const changed = new Promise(resolve => editor.addEventListener('config-changed', event => {
    if (++submissions === 1) {
      editor.setConfig({ ...original });
      return;
    }
    editor.setConfig({ ...event.detail.config });
    resolve(event.detail.config);
  }));
  button.dispatchEvent(new Event('click'));
  button.dispatchEvent(new Event('click'));
  const config = await changed;
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(calls, [
    { type: 'input_text/create', name: 'Scene Folio Test Room selection', max: 255 },
    { type: 'config/entity_registry/list' },
  ]);
  assert.equal(config.selection_entity, entity);
  assert.equal(submissions, 2);
  const { button: currentButton, form, mode } = editor._savedSelectionControls;
  assert.equal(currentButton.hidden, true);
  assert.equal(form.hidden, true);
  form.dispatchEvent(new CustomEvent('value-changed', { detail: { value: { selection_entity: undefined } } }));
  assert.equal(editor._config.selection_entity, entity);
  mode.value = 'existing';
  mode.dispatchEvent(new Event('change'));
  assert.equal(form.data.selection_entity, entity);

  hass.states[entity] = { state: '' };
  hass.callService = async (domain, service, data) => {
    if (domain === 'input_text' && service === 'set_value') hass.states[data.entity_id] = { state: data.value };
  };
  card.setConfig(config);
  const secondClient = make();
  secondClient.setConfig(config);
  await card._activate(ids[7]);
  assert.equal(secondClient._model().saved.selected, ids[7]);
  assert.deepEqual(Array.from(secondClient._model().favorites), [ids[0], ids[1], ids[7]]);
});

test('existing helper setup only changes the helper link and explains what is shared', () => {
  const Editor = elements.get('scene-folio-editor');
  const editor = new Editor();
  const hass = fixture().hass;
  hass.user = { is_admin: true };
  hass.callWS = () => assert.fail('Selecting an existing helper must not create a helper');
  editor.hass = hass;
  const config = { area: 'test_room', favorites: [ids[1]], scene_colors: { [ids[1]]: 'accent' } };
  editor.setConfig(config);
  const { mode, button, help, form } = editor._savedSelectionControls;
  assert.equal(mode.value, 'new');
  assert.equal(button.hidden, false);
  assert.equal(form.hidden, true);
  mode.value = 'existing';
  mode.dispatchEvent(new Event('change'));
  assert.equal(button.hidden, true);
  assert.equal(form.hidden, false);
  assert.deepEqual(Array.from(form.schema[0].selector.entity.include_entities), ['input_text.test_shelf']);
  assert.match(help.textContent, /Configure this card’s scenes, favorites, and appearance separately/);
  const selectionEntity = 'input_text.shared_selection';
  form.dispatchEvent(new CustomEvent('value-changed', { detail: { value: { selection_entity: selectionEntity } } }));
  assert.deepEqual({ ...editor._config }, { ...config, selection_entity: selectionEntity });
});

test('cards with different favorites share the active scene without replacing each other’s favorites', async () => {
  const { card, make } = lightingFixture();
  const firstFavorites = ids.slice(1, 4);
  const secondFavorites = ids.slice(0, 3);
  card.setConfig({ ...card._config, favorites: firstFavorites });
  const secondCard = make();
  secondCard.setConfig({ ...secondCard._config, favorites: secondFavorites });
  await card._activate(ids[0]);
  assert.deepEqual(Array.from(card._model().favorites), [ids[1], ids[2], ids[0]]);
  const model = secondCard._model();
  assert.deepEqual(Array.from(model.favorites), secondFavorites);
  assert.equal(model.saved.selected, ids[0]);
  assert.equal(secondCard._matchesScene(ids[0], model.saved), true);
});

test('device sync retries linking a created helper and leaves existing helpers alone', async () => {
  const Editor = elements.get('scene-folio-editor');
  const editor = new Editor();
  const hass = fixture().hass;
  let creates = 0;
  let reads = 0;
  hass.user = { is_admin: false };
  hass.callWS = async ({ type }) => {
    if (type === 'input_text/create') {
      creates++;
      return { id: 'scene_folio_selection' };
    }
    if (++reads === 1) throw new Error('Temporary connection error');
    return [{ platform: 'input_text', unique_id: 'scene_folio_selection', entity_id: 'input_text.scene_folio_selection' }];
  };
  editor.hass = hass;
  editor.setConfig({ area: 'test_room' });
  await editor._linkSelectionHelper();
  assert.equal(creates, 0);

  hass.user = { is_admin: true };
  editor.setConfig({ area: 'test_room', selection_entity: 'input_text.existing_helper' });
  await editor._linkSelectionHelper();
  assert.equal(creates, 0);

  editor.setConfig({ area: 'test_room' });
  await editor._linkSelectionHelper();
  assert.match(editor._savedSelectionControls.status.textContent, /Temporary connection error/);
  assert.equal(editor._config.selection_entity, undefined);
  await editor._linkSelectionHelper();
  assert.equal(creates, 1);
  assert.equal(reads, 2);
  assert.equal(editor._config.selection_entity, 'input_text.scene_folio_selection');
});

test('the editor defaults to area setup and switches between scene sources without losing in-session picks', () => {
  const Editor = elements.get('scene-folio-editor');
  const editor = new Editor();
  editor.hass = fixture().hass;
  editor.setConfig(Card.getStubConfig());
  const mode = editor.shadowRoot.querySelector('select');
  const [area, entities] = editor.shadowRoot.querySelectorAll('ha-form');
  const configChanges = [];
  editor.addEventListener('config-changed', event => {
    configChanges.push(event.detail.config);
    editor.setConfig({ ...event.detail.config });
  });
  const pick = (form, value) => form.dispatchEvent(new CustomEvent('value-changed', { detail: { value } }));
  const switchTo = (source) => {
    mode.value = source;
    mode.dispatchEvent(new Event('change'));
  };
  assert.equal(mode.value, 'area');
  assert.equal(area.hidden, false);
  assert.equal(entities.hidden, true);
  assert.match(area.computeHelper(area.schema[0]), /automatically/);
  pick(area, { area: 'test_room' });
  assert.equal(configChanges.at(-1).area, 'test_room');

  switchTo('entities');
  assert.equal(area.hidden, true);
  assert.equal(entities.hidden, false);
  assert.equal(configChanges.at(-1).area, undefined);
  pick(entities, { entities: [ids[0]] });
  assert.deepEqual(configChanges.at(-1).entities, [ids[0]]);
  switchTo('area');
  assert.equal(configChanges.at(-1).area, 'test_room');
  assert.equal(configChanges.at(-1).entities, undefined);
  switchTo('entities');
  assert.deepEqual(configChanges.at(-1).entities, [ids[0]]);
  pick(entities, { entities: [] });
  assert.equal(configChanges.at(-1).entities, undefined);

  editor.setConfig({ area: 'test_room', entities: [ids[1]] });
  assert.equal(editor.shadowRoot.querySelector('select').value, 'entities');
});
for (const count of [2, 3, 4, 5, 6]) {
  test(`${count} configured favorites keep their count and replace only the last slot`, async () => {
    const configured = ids.slice(0, count).reverse();
    const displaced = configured.at(-1);
    const promoted = ids[7];
    const { card, make, calls } = fixture(configured);
    assert.deepEqual(Array.from(card._model().favorites), configured);
    Card.prototype._render.call(card);
    assert.match(card.shadowRoot.html, new RegExp(`class="favorites" data-count="${count}"`));
    assert.equal((card.shadowRoot.html.match(/class="scene favorite"/g) || []).length, count);
    assert.match(card.shadowRoot.html, new RegExp(`Show ${ids.length - count} more scenes`));
    assert.match(card.shadowRoot.html, /id="remaining" hidden/);

    card._expanded = true;
    await card._activate(promoted);
    const model = card._model();
    const expected = [...configured.slice(0, -1), promoted];
    assert.deepEqual(Array.from(model.favorites), expected);
    assert.deepEqual(Array.from(model.remaining, scene => scene.id), ids.filter(id => !expected.includes(id)));
    assert.equal(model.saved.selected, promoted);
    assert.equal(card._expanded, true);
    assert.equal(calls[0].domain, 'scene');
    assert.equal(calls[1].domain, 'input_text');
    assert(calls[1].data.value.length <= 255);
    assert.deepEqual(Array.from(make()._model().favorites), expected);

    await card._activate(configured[0]);
    assert.deepEqual(Array.from(card._model().favorites), expected);
    assert.equal(card._model().saved.selected, configured[0]);
    await card._activate(displaced);
    assert.deepEqual(Array.from(card._model().favorites), configured);
    assert(card._model().remaining.some(scene => scene.id === promoted));
  });
}
test('a tray with one remaining scene uses a singular expand label', () => {
  const { card } = fixture(ids.slice(0, 3));
  card.setConfig({ ...card._config, entities: ids.slice(0, 4) });
  Card.prototype._render.call(card);
  assert.match(card.shadowRoot.html, />Show 1 more scene<\/span>/);
  card._expanded = true;
  Card.prototype._render.call(card);
  assert.match(card.shadowRoot.html, />Show fewer scenes<\/span>/);
});
test('short configured lists skip ineligible favorites without filling from other scenes', async () => {
  const { card, hass } = fixture(ids.slice(0, 6));
  card.setConfig({ ...card._config, entities: ids.slice(0, 5).concat(ids[7]) });
  card._registry.entities[0].hidden_by = 'user';
  card._registry.entities[1].disabled_by = 'user';
  delete hass.states[ids[2]];
  assert.deepEqual(Array.from(card._model().favorites), [ids[3], ids[4]]);
  await card._activate(ids[7]);
  assert.deepEqual(Array.from(card._model().favorites), [ids[3], ids[7]]);

  card._registry.entities[4].hidden_by = 'user';
  await card._activate(ids[7]);
  assert.deepEqual(Array.from(card._model().favorites), [ids[3]]);
  assert.equal(card._model().saved.selected, ids[7]);
  card._registry.entities[3].hidden_by = 'user';
  assert.deepEqual(Array.from(card._model().favorites), []);
  assert.deepEqual(Array.from(card._model().remaining, scene => scene.id), [ids[7]]);
});
test('existing six-slot helper values carry forward until the starting favorites change', async () => {
  const { card, hass, helper } = fixture();
  hass.states[helper].state = JSON.stringify({ base: card._model().saved.base, selected: ids[7], sixth: ids[7] });
  assert.equal(card._model().favorites[5], ids[7]);
  await card._activate(ids[0]);
  const persisted = JSON.parse(hass.states[helper].state);
  assert.equal(persisted.replacement, ids[7]);
  assert.equal(persisted.sixth, undefined);
  card.setConfig({ ...card._config, favorites: ids.slice(0, 4) });
  assert.deepEqual(Array.from(card._model().favorites), ids.slice(0, 4));
  assert.equal(card._model().saved.replacement, undefined);
});
test('activation failure never promotes or selects the scene', async () => {
  const {card,hass} = fixture();
  hass.callService = async () => {throw new Error('offline');};
  await card._activate(ids[7]);
  assert.equal(card._model().favorites[5],ids[5]);
  assert.equal(card._model().saved.selected,undefined);
  assert.match(card._error,/offline/);
});
test('editing favorites resets the dynamic slot; explicit sets and hidden flags are respected', async () => {
  const {card} = fixture();
  await card._activate(ids[7]);
  card.setConfig({...card._config,favorites:[...ids.slice(0,5),ids[8]]});
  assert.equal(card._model().favorites[5],ids[8]);
  card._config.entities = [ids[1],ids[2]];
  card._registry.entities[1].hidden_by = 'user';
  assert.deepEqual(Array.from(card._scenes().map(s=>s.id)),[ids[2]]);
});
test('native HA entity icons take precedence over registry fallback', () => {
  const {card,hass} = fixture();
  hass.states[ids[0]].attributes.icon = 'ios:moon-stars-fill';
  assert.equal(card._scenes().find(s=>s.id===ids[0]).icon,'ios:moon-stars-fill');
});
function lightingFixture() {
  const fixtureData = fixture();
  const { hass } = fixtureData;
  hass.states[ids[0]].attributes.entity_id = ['light.fixture'];
  hass.states['light.fixture'] = {state:'on',attributes:{brightness:128,color_mode:'color_temp',color_temp_kelvin:3300,effect:'off',dynamics:'none'}};
  return fixtureData;
}
test('saved last selection alone never produces an active checkmark', () => {
  const {card} = lightingFixture();
  assert.equal(card._matchesScene(ids[0],{selected:ids[0]}),false);
});
test('confirmed scene follows live power, brightness and color, including after reload', async () => {
  const {card,hass,make} = lightingFixture();
  await card._activate(ids[0]);
  const saved = card._model().saved;
  assert.equal(card._matchesScene(ids[0],saved),true);
  assert.equal(make()._matchesScene(ids[0],saved),true);
  const light = hass.states['light.fixture'];
  light.state='off';
  hass.states['light.unrelated']={state:'on',attributes:{}};
  assert.equal(card._matchesScene(ids[0],saved),false);
  light.state='on';
  light.attributes.brightness=200;
  assert.equal(card._matchesScene(ids[0],saved),false);
  light.attributes.brightness=128;
  light.attributes.color_temp_kelvin=4200;
  assert.equal(card._matchesScene(ids[0],saved),false);
  light.attributes.color_temp_kelvin=3300;
  assert.equal(card._matchesScene(ids[0],saved),true);
  light.state='unavailable';
  assert.equal(card._matchesScene(ids[0],saved),false);
});
test('all-off reports cannot confirm activation, and hidden group members are checked', async () => {
  const {card,hass} = lightingFixture();
  hass.states['light.fixture'].state='off';
  await card._activate(ids[0]);
  assert.equal(card._matchesScene(ids[0],card._model().saved),false);
  hass.states['light.fixture']={state:'on',attributes:{entity_id:['light.member']}};
  hass.states['light.member']={state:'on',attributes:{brightness:100}};
  await card._activate(ids[0]);
  const saved=card._model().saved;
  assert.equal(card._matchesScene(ids[0],saved),true);
  hass.states['light.member'].state='off';
  assert.equal(card._matchesScene(ids[0],saved),false);
});
test('Hue zones resolve their own group rather than unrelated room lights', () => {
  const {card,hass}=fixture();
  const scene=card._registry.entities[0];
  scene.device_id='zone';
  hass.states[ids[0]].attributes.group_type='zone';
  card._registry.entities.push({entity_id:'light.zone',device_id:'zone',hidden_by:'user'});
  hass.states['light.zone']={state:'off',attributes:{entity_id:['light.member']}};
  hass.states['light.member']={state:'on',attributes:{brightness:100}};
  assert.deepEqual(Array.from(card._sceneMembers(ids[0])),['light.member']);
  assert.equal(typeof card._sceneSnapshot(ids[0]),'string');
  delete hass.states['light.zone'];
  assert.equal(card._sceneSnapshot(ids[0]),null);
});
test('effect colors may animate while manual brightness and effect changes invalidate selection', async () => {
  const {card,hass}=lightingFixture();
  const attrs=hass.states['light.fixture'].attributes;
  attrs.effect='Pink And Blue';attrs.color_mode='hs';attrs.hs_color=[0,100];
  await card._activate(ids[0]);
  const saved=card._model().saved;
  attrs.hs_color=[180,100];
  assert.equal(card._matchesScene(ids[0],saved),true);
  attrs.effect='Other effect';
  assert.equal(card._matchesScene(ids[0],saved),false);
});
test('disabled Hue room groups resolve physical members from the same integration and area', () => {
  const {card,hass}=fixture();
  Object.assign(card._registry.entities[0],{device_id:'room',platform:'hue',config_entry_id:'bridge'});
  card._registry.devices.room={area_id:'test_room'};
  hass.states[ids[0]].attributes.group_type='room';
  card._registry.entities.push(
    {entity_id:'light.disabled_room',device_id:'room',platform:'hue',config_entry_id:'bridge',disabled_by:'user'},
    {entity_id:'light.physical',area_id:'test_room',platform:'hue',config_entry_id:'bridge'},
    {entity_id:'light.other_bridge',area_id:'test_room',platform:'hue',config_entry_id:'other'},
    {entity_id:'light.nanoleaf',area_id:'test_room',platform:'nanoleaf'}
  );
  for(const entity of ['light.physical','light.other_bridge','light.nanoleaf']) hass.states[entity]={state:'on',attributes:{brightness:100}};
  assert.deepEqual(Array.from(card._sceneMembers(ids[0])),['light.physical']);
});

test('the editor saves scene-specific matching rules without changing the underlying scenes', () => {
  const Editor = elements.get('scene-folio-editor');
  const editor = new Editor();
  const { hass } = lightingFixture();
  const scene = ids[0];
  const profile = 'switch.adaptive_lighting_demo';
  const selector = 'select.demo_scene';
  const automation = 'automation.resume_demo_white';
  hass.states[scene].attributes.entity_id.push(selector);
  editor.hass = hass;
  editor.setConfig({ area: 'living_room', favorites: [scene], grid_options: { columns: 'full' } });
  const forms = editor.shadowRoot.querySelectorAll('ha-form');
  const findForm = name => forms.find(form => form.schema.some(field => field.name === name));
  const change = (form, value) => form.dispatchEvent(new CustomEvent('value-changed', { detail: { value } }));
  let saved;
  editor.addEventListener('config-changed', event => {
    saved = event.detail.config;
    editor.setConfig({ ...saved });
  });

  const scope = findForm('profiles');
  change(scope, { profiles: [profile], scenes: [scene, ids[1]] });
  const profileForm = findForm('profile');
  change(profileForm, { profile });
  change(profileForm, { profile, lights: ['light.fixture'], color_switch: 'switch.demo_color' });
  const sceneForm = findForm('resume_automation');
  change(sceneForm, { scene });
  change(sceneForm, { scene, resume_automation: automation, scene_kelvin: 3300 });

  const momentaryForm = findForm('controls');
  change(momentaryForm, { scene });
  assert.deepEqual(Array.from(momentaryForm.schema[1].selector.entity.include_entities), [selector]);
  change(momentaryForm, { scene, controls: [selector] });
  assert.deepEqual(JSON.parse(JSON.stringify(saved.adaptive_white)), {
    profiles: { [profile]: { lights: ['light.fixture'], color_switch: 'switch.demo_color' } },
    scenes: { [scene]: { resume_automation: automation, scene_kelvin: 3300 }, [ids[1]]: {} },
  });
  assert.deepEqual(Array.from(saved.momentary_controls[scene]), [selector]);
  assert.deepEqual(saved.grid_options, { columns: 'full' });
  assert.deepEqual(saved.favorites, [scene]);

  change(scope, { profiles: [profile], scenes: [scene] });
  assert.equal(saved.adaptive_white.scenes[scene].scene_kelvin, 3300);
  assert.equal(saved.adaptive_white.scenes[ids[1]], undefined);
  change(momentaryForm, { scene, controls: [] });
  assert.equal(Object.hasOwn(saved.momentary_controls, scene), false);
});

test('trigger-only switches require opt-in and a verifiable light still has to match', async () => {
  const { card, hass } = lightingFixture();
  const scene = ids[0];
  const trigger = 'switch.trigger';
  hass.states[scene].attributes.entity_id.push(trigger);
  hass.states[trigger] = { state: 'on', attributes: {} };

  await card._activate(scene);
  const strict = card._model().saved;
  assert.equal(card._matchesScene(scene, strict), true);
  hass.states[trigger].state = 'off';
  assert.equal(card._matchesScene(scene, strict), false);

  card.setConfig({ ...card._config, momentary_controls: { [scene]: [trigger, 'light.fixture'] } });
  await card._activate(scene);
  const selected = card._model().saved;
  delete hass.states[trigger];
  assert.equal(card._matchesScene(scene, selected), true);
  hass.states['light.fixture'].state = 'unavailable';
  assert.equal(card._matchesScene(scene, selected), false);
  assert.equal(card._sceneSnapshot(scene), null);
  hass.states[scene].attributes.entity_id = [trigger];
  assert.equal(card._sceneSnapshot(scene), null);
});

test('an opted-in Hue selector follows zone lights and falls back when the zone is missing', async () => {
  const { card, hass } = lightingFixture();
  const scene = ids[0];
  const selector = 'select.hue_zone_scene';
  hass.states[scene].attributes.entity_id.push(selector);
  card._registry.entities.push(
    { entity_id: selector, platform: 'hue', device_id: 'hue_zone' },
    { entity_id: 'light.hue_zone', platform: 'hue', device_id: 'hue_zone' },
  );
  hass.states[selector] = { state: 'Evening', attributes: {} };
  hass.states['light.hue_zone'] = { state: 'on', attributes: { entity_id: ['light.zone_lamp'] } };
  const zone = { brightness: 160, color_mode: 'color_temp', color_temp_kelvin: 3300 };
  hass.states['light.zone_lamp'] = { state: 'on', attributes: zone };
  card.setConfig({ ...card._config, momentary_controls: { [scene]: [selector] } });

  await card._activate(scene);
  const saved = card._model().saved;
  hass.states[selector].state = 'unknown';
  zone.color_temp_kelvin = 3311;
  assert.equal(card._matchesScene(scene, saved), true);
  zone.brightness = 170;
  assert.equal(card._matchesScene(scene, saved), false);
  zone.brightness = 160;
  delete hass.states['light.hue_zone'];
  assert.equal(card._sceneSnapshot(scene), null);
});

test('adaptive white handles scheduled changes and detects a manual override', async () => {
  const { card, hass, make } = lightingFixture();
  const scene = ids[0];
  const profile = 'switch.adaptive_lighting_demo';
  const automation = 'automation.resume_demo_white';
  const config = { ...card._config, adaptive_white: {
    profiles: { [profile]: {} },
    scenes: { [scene]: { resume_automation: automation, scene_kelvin: 3300 } },
  } };
  hass.states[scene].state = '2026-12-22T18:00:00Z';
  hass.states[automation] = { state: 'on', attributes: { current: 1, last_triggered: hass.states[scene].state } };
  hass.states[profile] = { state: 'on', attributes: {
    configuration: { lights: ['light.group'], take_over_control: true },
    manual_control_color: ['light.fixture'],
  } };
  hass.states[profile + '_adapt_color'] = { state: 'on', attributes: {} };
  hass.states['light.group'] = { state: 'on', attributes: { entity_id: ['light.fixture'] } };
  card.setConfig(config);
  await card._activate(scene);
  const saved = card._model().saved;
  assert.equal(card._matchesScene(scene, saved), true);

  hass.states[automation].attributes.current = 0;
  const profileState = hass.states[profile].attributes;
  profileState.manual_control_color = [];
  const light = hass.states['light.fixture'];
  light.attributes.color_temp_kelvin = 2800;
  assert.equal(card._matchesScene(scene, saved), true);
  const secondClient = make();
  secondClient.setConfig(config);
  assert.equal(secondClient._matchesScene(scene, saved), true);

  profileState.manual_control_color = ['light.fixture'];
  assert.equal(card._matchesScene(scene, saved), false);
  profileState.manual_control_color = [];
  light.attributes.brightness = 140;
  assert.equal(card._matchesScene(scene, saved), false);
});

test('adaptive matching falls back to strict state when a profile omits data or goes unavailable', async () => {
  const { card, hass } = lightingFixture();
  const scene = ids[0];
  const profile = 'switch.adaptive_lighting_demo';
  const colorSwitch = 'switch.demo_renamed_color';
  const options = { profiles: { [profile]: { color_switch: colorSwitch } }, scenes: { [scene]: {} } };
  const light = hass.states['light.fixture'].attributes;
  card.setConfig({ ...card._config, adaptive_white: options });
  hass.states[colorSwitch] = { state: 'on', attributes: {} };
  hass.states[profile] = { state: 'on', attributes: { manual_control_color: [] } };
  await card._activate(scene);
  const strict = card._model().saved;
  assert.equal(card._matchesScene(scene, strict), true);
  light.color_temp_kelvin = 3500;
  assert.equal(card._matchesScene(scene, strict), false);

  options.profiles[profile].lights = ['light.fixture'];
  await card._activate(scene);
  const adaptive = card._model().saved;
  light.color_temp_kelvin = 3600;
  assert.equal(card._matchesScene(scene, adaptive), true);
  delete hass.states[profile].attributes.manual_control_color;
  assert.equal(card._matchesScene(scene, adaptive), false);
  hass.states[profile].attributes.manual_control_color = [];
  hass.states[colorSwitch].state = 'unavailable';
  assert.equal(card._matchesScene(scene, adaptive), false);
  hass.states[colorSwitch].state = 'on';
  delete light.color_temp_kelvin;
  assert.equal(card._sceneSnapshot(scene), null);
});
