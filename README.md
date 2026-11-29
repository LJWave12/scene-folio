# Scene Folio

Scene Folio gives your Home Assistant dashboard a row of favorite scenes and an expandable drawer for the rest. It uses your scene icons and dashboard theme, and you can configure it in the card editor.

![Scene Folio on a demo dashboard with Night Light selected and the More scenes drawer expanded](docs/images/scene-folio-desktop.jpg)

## Install manually

1. Copy [`scene-folio.js`](scene-folio.js) to the `www` folder in your Home Assistant configuration directory.
2. In **Settings → Dashboards → ⋮ → Resources**, add `/local/scene-folio.js` as a **JavaScript module**. For YAML-managed dashboard resources, add that URL to your Lovelace resources with `type: module`.
3. Refresh your dashboard, then choose **Edit dashboard → Add card → By card → Scene Folio**.

## Set up your first card

Under **Scene source**, leave **From an area** selected and choose an area. Scene Folio adds visible scenes from that area automatically. Use **Pick specific scenes** to make a fixed list that can span areas.

- **Favorites** sets the order of up to six scenes. Leave the slots empty to select favorites automatically. With **Replace the last favorite** on, a scene chosen from **More scenes** takes the last slot when at least two favorites are visible.
- **More scenes** controls whether a background tap, group heading tap, or successful drawer selection closes the drawer. Background and group heading taps close it by default. **Show fewer scenes** always works.
- **Appearance** changes the title, card background, spacing, selection highlight, and icon colors. Scene icons come from their Home Assistant entities.
- **Saved selection** remembers the selected scene and favorite replacement across devices and Home Assistant restarts. Choose **Set up as a new card** and click **Remember across devices** as an administrator to create and link a dedicated helper. Choose **Use an existing helper** and pick a Text helper from the dropdown to share the selection with another card. Save the card to apply the link.

Cards that share a helper still have their own scene source, favorites, colors, and drawer settings. They show the shared selected scene if it’s in their scene list and its state is confirmed. The last-favorite replacement follows the most recent selection only on cards with the same starting favorites in the same order. An existing Text helper should have a maximum length of **255** and no initial value.

## Appearance

Scene Folio follows the active dashboard theme for text, tile and drawer surfaces, borders, and default colors. **Primary** and **Accent** follow the theme. An explicit color, such as a scene's hex override, stays fixed when the theme changes.

- **Card background** starts transparent. **Themed panel** adds a surrounding card using the theme's surface, border, and shadow.
- **Spacing** starts at **Comfortable**. **Compact** uses shorter tiles and tighter gaps.
- **Selection highlight** defaults to **Primary**. It also colors the keyboard focus ring and **More scenes** button.
- **Default icon color** defaults to **Primary**. You can override it for individual scenes.

For YAML setup, start with [`scene-folio.example.yaml`](scene-folio.example.yaml).

## More views

**Compact on mobile**

![Scene Folio in a compact dark layout with the Evening scene selected](docs/images/scene-folio-mobile.jpg)

**Saved selection setup**

![The Scene Folio editor showing Set up as a new card and the Remember across devices button](docs/images/scene-folio-sync-setup.jpg)

## Development

Run the card tests with Node.js.

```sh
node --test tests/scene-folio.test.cjs
```

The validation workflow runs these tests on GitHub. It runs the official HACS validator once the repository is public. The repository includes HACS metadata for packaging Scene Folio as a dashboard card. Marketplace availability starts after the public release and HACS catalog review.

## License

[MIT](LICENSE)
