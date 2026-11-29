# Scene Folio

Scene Folio puts the Home Assistant scenes you use most one tap away. Keep up to six favorites on the dashboard and open **More scenes** when you need the rest. Use it to switch the living room from Reading to Movie Time, keep a few office lighting presets handy, or collect scenes from several areas in one card.

A scene is a preset for one or more devices. Set up your scenes in Home Assistant, then use Scene Folio to organize and activate them from your dashboard.

![Scene Folio on a demo dashboard with Night Light selected and the More scenes drawer expanded](docs/images/scene-folio-desktop.jpg)

## How it works

1. **Choose where scenes come from.** Under **Scene source**, choose **From an area** to include that area's visible scenes automatically as they change. Choose **Pick specific scenes** to build your own list, including scenes from different areas.
2. **Put your favorites up front.** Choose and order up to six scenes under **Favorites**, or leave the slots empty for automatic favorites. **More scenes** groups the rest by device when available. By default, choosing a scene from the drawer moves it into the last slot when at least two favorites are visible. Turn off **Replace the last favorite** to keep your lineup fixed.
3. **Tap to activate a scene.** For supported lighting scenes, Scene Folio highlights the selection when the lights match the state it observed after activation. The highlight clears if the lighting changes later.

## Install manually

1. Copy [`scene-folio.js`](scene-folio.js) to the `www` folder in your Home Assistant configuration directory.
2. In **Settings → Dashboards → ⋮ → Resources**, add `/local/scene-folio.js` as a **JavaScript module**. For YAML-managed dashboard resources, add that URL to your Lovelace resources with `type: module`.
3. Refresh your dashboard, then choose **Edit dashboard → Add card → By card → Scene Folio**.

In the editor, set your **Scene source** and save. Open **More scenes** to customize what closes the drawer. By default, tapping the card background or a group heading closes it. You can also have it close when you successfully select a scene from the drawer. **Show fewer scenes** always closes it.

For YAML setup, start with [`scene-folio.example.yaml`](scene-folio.example.yaml).

## Remember a selection across devices

To remember the selection across browsers, wall tablets, and Home Assistant restarts, open **Saved selection**. As an administrator, choose **Set up as a new card**, click **Remember across devices**, and save. Scene Folio creates and links a dedicated Text helper.

You can also choose **Use an existing helper** to share the selection with another Scene Folio card. Each card keeps its own scene source, favorites, colors, and drawer settings. A card shows the shared selection when it includes the scene and can confirm the lighting state. The last-favorite replacement is shared when the cards use the same starting favorites in the same order. An existing Text helper should have a maximum length of **255** and no initial value.

![The Scene Folio editor showing Set up as a new card and the Remember across devices button](docs/images/scene-folio-sync-setup.jpg)

## Appearance

Scene Folio follows the active dashboard theme for text, tile and drawer surfaces, borders, and default colors. Customize the title and colors under **Appearance**. The icons come from the scene entities in Home Assistant. **Primary** and **Accent** follow the theme. An explicit color, such as a scene's hex override, stays fixed when the theme changes.

- **Card background** starts transparent. **Themed panel** adds a surrounding card using the theme's surface, border, and shadow.
- **Spacing** starts at **Comfortable**. **Compact** uses shorter tiles and tighter gaps.
- **Selection highlight** defaults to **Primary**. It also colors the keyboard focus ring and **More scenes** button.
- **Default icon color** defaults to **Primary**. You can override it for individual scenes.

![Scene Folio in a compact dark layout with the Evening scene selected](docs/images/scene-folio-mobile.jpg)

## Development

Run the card tests with Node.js.

```sh
node --test tests/scene-folio.test.cjs
```

The validation workflow runs these tests on GitHub. It runs the official HACS validator once the repository is public. The repository includes HACS metadata for packaging Scene Folio as a dashboard card. Marketplace availability starts after the public release and HACS catalog review.

## License

[MIT](LICENSE)
