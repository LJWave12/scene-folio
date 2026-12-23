# Scene Folio

Scene Folio puts the Home Assistant scenes you use most one tap away. Keep up to six favorites on the dashboard and open **More scenes** when you need the rest. Use it to switch the living room from Reading to Movie Time, keep a few office lighting presets handy, or collect scenes from several areas in one card.

A scene is a preset for one or more devices. Set up your scenes in Home Assistant, then use Scene Folio to organize and activate them from your dashboard.

**[Start the step-by-step setup guide](docs/setup.md)**

![Scene Folio on a demo dashboard with Night Light selected and the More scenes drawer expanded](docs/images/scene-folio-desktop.jpg)

## How it works

1. **Choose where scenes come from.** Under **Scene source**, choose **From an area** to include that area's visible scenes automatically as they change. Choose **Pick specific scenes** to build your own list, including scenes from different areas.
2. **Put your favorites up front.** Choose and order up to six scenes under **Favorites**, or leave the slots empty for automatic favorites. **More scenes** groups the rest by device when available. By default, choosing a scene from the drawer moves it into the last slot when at least two favorites are visible. Turn off **Replace the last favorite** to keep your lineup fixed.
3. **Tap to activate a scene.** For supported lighting scenes, Scene Folio highlights the selection when the lights match the state it observed after activation. The highlight clears if the lighting changes later.

## Install from Home Assistant

<!-- HACS-SECTION-START -->
[![Open Scene Folio in Home Assistant Marketplace or HACS](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=LJWave12&repository=scene-folio&category=plugin)

The button opens **Marketplace** on Home Assistant 2026.11 or later and **HACS** on earlier versions with HACS installed. If prompted, connect GitHub and add Scene Folio as a custom **Dashboard** repository. Choose **Install** in Marketplace or **Download** in HACS.

If you manage dashboard resources in YAML, add the JavaScript module URL shown during installation to your Lovelace resources.
<!-- HACS-SECTION-END -->

Reload your dashboard, then choose **Edit dashboard → Add card → By card → Scene Folio**. Choose an area with scenes and save the card.

## Install manually

1. Copy [`scene-folio.js`](scene-folio.js) to the `www` folder in your Home Assistant configuration directory.
2. In **Settings → Dashboards → ⋮ → Resources**, add `/local/scene-folio.js` as a **JavaScript module**. For YAML-managed dashboard resources, add that URL to your Lovelace resources with `type: module`.
3. Refresh your dashboard, then choose **Edit dashboard → Add card → By card → Scene Folio**.

In the editor, set your **Scene source** and save. Open **More scenes** to customize what closes the drawer. By default, tapping the card background or a group heading closes it. You can also have it close when you successfully select a scene from the drawer. **Show fewer scenes** always closes it.

For YAML setup, start with [`scene-folio.example.yaml`](scene-folio.example.yaml).

Setting up with a coding assistant? Ask it to follow [AGENTS.md](AGENTS.md).

## Remember a selection across devices

To remember the selection across browsers, wall tablets, and Home Assistant restarts, open **Saved selection**. As an administrator, choose **Set up as a new card**, click **Remember across devices**, and save. Scene Folio creates and links a dedicated Text helper.

You can also choose **Use an existing helper** to share the selection with another Scene Folio card. Each card keeps its own scene source, favorites, colors, and drawer settings. A card shows the shared selection when it includes the scene and can confirm the lighting state. The last-favorite replacement is shared when the cards use the same starting favorites in the same order. An existing Text helper should have a maximum length of **255** and no initial value.

![The Scene Folio editor showing Set up as a new card and the Remember across devices button](docs/images/scene-folio-sync-setup.jpg)

## Keep the checkmark through expected changes

Open **Edit dashboard**, edit your **Scene Folio** card, then open one of the sections below. Both settings are optional. Strict matching is the default. Save the card and activate the scene again to save a fresh match.

### Adaptive Lighting

1. Open **Adaptive Lighting** and select each main profile switch under **Adaptive Lighting profiles**.
2. Under **Scenes that follow adaptive white**, select the scenes whose white temperature should follow the profile.
3. If needed, select a **Profile to customize**. Fill in **Managed lights** when the profile does not expose its light list, or select **Color adaptation switch** if that switch was renamed.
4. If a scene sets a fixed white temperature before an automation resumes scheduled white, select the **Scene to customize**, the **Adaptive white follow-up automation**, and the scene's **Starting white temperature**.

The checkmark can stay on through scheduled white changes. Scene Folio still checks power, brightness, color mode, and effects. A manual color override reported by the profile clears it. If the profile, its color switch, or manual-control status is unavailable, Scene Folio checks the reported light state normally.

### Momentary controls

1. Open **Momentary controls** and pick the **Scene to customize**.
2. Under **Trigger-only controls**, choose the switches, buttons, or selectors that start an effect and then reset. An Aqara scene exposed as a Matter switch is one example.

The card still activates the original scene. It checks the lights while ignoring the reset of the configured trigger. For a Philips Hue scene selector, it checks the room or zone lights when Hue exposes their membership. A selector with no resolvable light group still needs to report a matching state.

A scene needs at least one on light that Scene Folio can check. Missing or unavailable tracked lights, or a missing color value for a light's reported color mode, prevent confirmation. Use the same matching settings on cards that share a Text helper. See the [optional YAML settings](scene-folio.example.yaml) for an equivalent setup.

## Appearance

Scene Folio follows the active dashboard theme for text, tile and drawer surfaces, borders, and default colors. Customize the title and colors under **Appearance**. The icons come from the scene entities in Home Assistant. **Primary** and **Accent** follow the theme. An explicit color, such as a scene's hex override, stays fixed when the theme changes.

- **Card background** starts transparent. **Themed panel** adds a surrounding card using the theme's surface, border, and shadow.
- **Spacing** starts at **Comfortable**. **Compact** uses shorter tiles and tighter gaps.
- **Selection highlight** defaults to **Primary**. It also colors the keyboard focus ring and **More scenes** button.
- **Default icon color** defaults to **Primary**. You can override it for individual scenes.

![Scene Folio in a compact dark layout with the Evening scene selected](docs/images/scene-folio-mobile.jpg)

## Help test Scene Folio

Try the install button on a dashboard where Scene Folio has not been installed. Choose an area with a few scenes, then activate a favorite and a scene from **More scenes**. If you want to test cross-device sync, create a Text helper under **Saved selection**, save the card, and open the same dashboard on a second device. Activate a supported lighting scene and check that both devices show the selection.

[Share tester feedback](https://github.com/LJWave12/scene-folio/issues/new?template=tester-feedback.md) if you find a bug or get stuck during setup.

## Development

I designed Scene Folio and used OpenAI Codex to help build and test it.

Run the card tests with Node.js.

```sh
node --test tests/scene-folio.test.cjs
```

The validation workflow runs these tests on GitHub. It runs the official HACS validator once the repository is public. The repository includes HACS metadata for packaging Scene Folio as a dashboard card. The install button works for public releases even while a catalog submission is pending.

## License

[MIT](LICENSE)
