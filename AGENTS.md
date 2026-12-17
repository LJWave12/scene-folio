# Scene Folio setup instructions for agents

Use this guide when someone asks for help installing Scene Folio or adding it to a Home Assistant dashboard. Scene Folio is a dashboard card that organizes and activates existing Home Assistant scenes. Its card type is `custom:scene-folio`.

## How to guide someone

- Work through one step at a time. Give the next few clicks and tell the user what they should see. Use the labels they see in their version of Home Assistant.
- Start by asking whether Scene Folio already appears under **Edit dashboard → Add card → By card**. If it does, go straight to adding or configuring the card. Otherwise, ask whether their instance has **Settings → Marketplace**, HACS, or neither. Ask for their Home Assistant version only if it helps resolve a difference.
- If you have authorized access to the user's Home Assistant instance, confirm the target dashboard and desired change before editing. Otherwise, give the user the clicks to perform. Keep their credentials and private configuration out of chat, GitHub, and feedback reports.

## 1. Install the card

### Marketplace or HACS

1. Have the user open the [Scene Folio repository](https://github.com/LJWave12/scene-folio) and click the install button in the README. It opens Marketplace on Home Assistant 2026.11 or newer and HACS on older versions with HACS installed.
2. If Scene Folio is absent from search, add `https://github.com/LJWave12/scene-folio` as a custom **Dashboard** repository. In Marketplace, use **Add from link**. In HACS, use **Custom repositories**. If GitHub authorization is requested, let the user complete it.
3. Choose **Install** in Marketplace or **Download** in HACS. With dashboard resources managed in the UI, use the resource registered by the installer. With YAML-managed resources, add the URL shown by the installer as a JavaScript module in Lovelace resources.
4. Reload the browser or Home Assistant app. Confirm **Scene Folio** is in the card picker before proceeding.

### Manual install

1. Download `scene-folio.js` from the corresponding tag of the [latest published release](https://github.com/LJWave12/scene-folio/releases/latest). Download the JavaScript file itself.
2. Copy it into the `www` folder in the user's Home Assistant configuration directory. Register `/local/scene-folio.js` as a **JavaScript module** under **Settings → Dashboards → ⋮ → Resources**, or in Lovelace resources with `type: module` if the user manages resources in YAML.
3. Reload the dashboard and check the card picker. If Home Assistant does not serve the file after `www` is created for the first time, explain that a restart may be needed and let the user choose when.
4. Keep one resource entry for Scene Folio. When switching installation methods, check for an existing manual entry before changing it.

## 2. Add and configure the first card

1. Open the user's chosen dashboard and select **Edit dashboard → Add card → By card → Scene Folio**.
2. Under **Scene source**, start with **From an area** and pick an area that already has visible Home Assistant scenes. Choose **Pick specific scenes** if the user wants a fixed list or scenes from several areas.
3. Confirm that the expected scenes appear in the preview, then click **Save**. For YAML setup, use [scene-folio.example.yaml](scene-folio.example.yaml) and replace the example area and entity IDs with the user's actual IDs.
4. Ask the user to try a scene they are comfortable activating. Once the first scene works, offer to help order their favorites, adjust **More scenes** or its close controls, or change the **Appearance** settings. The card follows the dashboard theme by default.

## 3. Set up cross-device selection if requested

- For an independent card, have a Home Assistant administrator open **Saved selection → Set up as a new card → Remember across devices**. Wait for **Helper linked. Save the card to finish.**, then click **Save**. The button creates and links a dedicated Text helper.
- To share selection with another Scene Folio card, choose **Use an existing helper**, select the helper in the dropdown, and save. Each card keeps its own scene source, favorites, appearance, and drawer settings. The receiving card needs to include the selected scene. Last-favorite replacement carries over when both cards use the same starting favorites in the same order.
- If a helper has been created and the editor offers **Link created helper**, use it before trying to create another helper. For a manually created helper, use a Text helper with a maximum length of **255** and no initial value. YAML cards link it with `selection_entity: input_text.<helper_id>`.
- To verify sync, open the saved dashboard on two clients. Activate a supported lighting scene on one and confirm it highlights on the other. Reload the second client to check that the saved selection persists. A highlight depends on the current light state still matching the state observed after activation.

## 4. Troubleshoot the next blocker

| What the user sees | What to check |
| --- | --- |
| Scene Folio is missing from the picker or Home Assistant says the custom element does not exist | Confirm the JavaScript module is registered once, its URL serves the installed JavaScript, and the client has been reloaded. |
| No scenes appear for an area | Confirm the scene entities themselves are assigned to the chosen area and are visible. Try **Pick specific scenes** to check an individual scene. |
| **Remember across devices** is unavailable or selection is lost after saving | Check that an administrator created the helper, that the card was saved after the link appeared, and that the saved card still points to that Text helper. |
| A lighting scene runs but its highlight clears or fails to appear | Check that both clients show the same saved card or use the same Text helper, that the scene is present on both cards, and that the light state still matches. |

Close by saying what you verified and what the user still needs to confirm. If the problem persists, link the [tester feedback template](https://github.com/LJWave12/scene-folio/issues/new?template=tester-feedback.md) and suggest including Home Assistant and Scene Folio versions, the install method, and the step where they got stuck.

## Development and verification

- Use `home-assistant-card` for changes to the custom card, its editor, or its Home Assistant configuration contract. Check the current Home Assistant card and editor documentation when changing frontend APIs.
- Keep the registered custom element, dashboard `custom:` type, resource path, and example configuration consistent. When changing the editor, check that it emits the full updated configuration and preserves existing settings. Check behavior with missing or unavailable entities when relevant.
- Run `node --test tests/scene-folio.test.cjs` after card or editor changes. The validation workflow also checks HACS plugin packaging on public repositories. Use it to verify packaging changes.
