# Scene Folio

Scene Folio gives your Home Assistant dashboard a row of favorite scenes and an expandable drawer for the rest. It uses your scene icons and dashboard theme, and you can configure it in the card editor.

## Install manually

1. Copy [`scene-folio.js`](scene-folio.js) to the `www` folder in your Home Assistant configuration directory.
2. In **Settings → Dashboards → ⋮ → Resources**, add `/local/scene-folio.js` as a **JavaScript module**. For YAML-managed dashboard resources, add that URL to your Lovelace resources with `type: module`.
3. Refresh your dashboard, then choose **Edit dashboard → Add card → By card → Scene Folio**.

## Set up your first card

Under **Scene source**, leave **From an area** selected and choose an area. Scene Folio adds visible scenes from that area automatically. Use **Pick specific scenes** to make a fixed list that can span areas.

- **Favorites** sets the order of up to six scenes. Leave the slots empty to select favorites automatically. With **Replace the last favorite** on, a scene chosen from **More scenes** takes the last slot when at least two favorites are visible.
- **More scenes** controls whether a background tap, group heading tap, or successful drawer selection closes the drawer. Background and group heading taps close it by default. **Show fewer scenes** always works.
- **Appearance** changes the title and icon colors. Scene icons come from their Home Assistant entities.
- **Saved selection** keeps the selected scene and favorite replacement across browsers and restarts. Create a separate **Text** helper per card with a maximum length of **255** and no initial value, then select it in the editor.

For YAML setup, start with [`scene-folio.example.yaml`](scene-folio.example.yaml).

## Development

Run the card tests with Node.js.

```sh
node --test tests/scene-folio.test.cjs
```

The repository includes HACS metadata for packaging Scene Folio as a dashboard card. Marketplace availability starts after the public release and HACS catalog review.

## License

[MIT](LICENSE)
