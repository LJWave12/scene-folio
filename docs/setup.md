# Set up Scene Folio

Start with a Home Assistant dashboard you can edit and at least one scene you already use. If Scene Folio already appears in your card picker, [skip to adding your first card](#2-add-your-first-card).

## 1. Install Scene Folio

[![Open Scene Folio in Home Assistant Marketplace or HACS](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=LJWave12&repository=scene-folio&category=plugin)

1. Open the button above. It takes you to **Marketplace** on Home Assistant 2026.11 or newer, or to **HACS** on earlier versions with HACS installed.
2. If Home Assistant asks to add Scene Folio as a custom repository, confirm. Connect GitHub if prompted.
3. Choose **Install** in Marketplace or **Download** in HACS. Reload the Home Assistant page or app when installation finishes.

**Check:** On a dashboard you can edit, go to **Edit dashboard → Add card → By card** and search for **Scene Folio**. When you see it, move on to step 2.

<details>
<summary>The install button didn’t take me to Scene Folio</summary>

Copy the [Scene Folio GitHub repository URL](https://github.com/LJWave12/scene-folio). In **Marketplace**, choose **Add from link** and paste it. In **HACS**, open **⋮ → Custom repositories**, paste the URL, and choose **Dashboard**. Then open Scene Folio, install it, and reload.

If you use neither Marketplace nor HACS, follow the [manual installation steps](../README.md#install-manually). If you manage your dashboard resources in YAML, add the resource URL shown by the installer as a JavaScript module before reloading.

</details>

## 2. Add your first card

1. In the card picker, select **Scene Folio**.
2. Under **Scene source**, leave **From an area** selected and pick an area that already has scenes. Your scenes should appear in the preview. Choose **Pick specific scenes** if you want to select scenes yourself or include scenes from several areas.
3. Click **Save**, then try a scene from the dashboard. If you have more scenes than fit in your favorites, open **More scenes** to see the rest.

**Check:** The scene runs when you tap its tile. If the preview is empty, check that the scene itself is assigned to the area in Home Assistant, or select it directly with **Pick specific scenes**.

You can stop here. The card is ready to use. If you want the selection to carry over to another phone, browser, or tablet, continue to step 3.

## 3. Turn on cross-device sync (optional)

Use a Home Assistant administrator account for one-click setup.

1. Edit your Scene Folio card and open **Saved selection**.
2. Choose **Set up as a new card**, then click **Remember across devices**. Scene Folio creates and links a Text helper for this card.
3. When you see **Helper linked. Save the card to finish.**, click **Save**.

If you already have a Scene Folio card and want both cards to share the selection, choose **Use an existing helper** in step 2 and pick that card’s helper. Each card keeps its own scenes, favorites, and appearance settings. Include the scene you want to sync on both cards.

![Scene Folio editor with Set up as a new card selected and the Remember across devices button visible](images/scene-folio-sync-setup.jpg)

**Check:** Open the saved dashboard on a second device. Select a lighting scene on the first device and look for the highlight on the second. The highlight appears for supported lighting scenes while the lights match the state after activation.

If the helper was created and the editor shows **Link created helper**, click it and save the card. If you’re still stuck, [share what happened](https://github.com/LJWave12/scene-folio/issues/new?template=tester-feedback.md).

## If a checkmark clears after a scene runs

Try a scene with one available light first. If the checkmark appears and then clears when Adaptive Lighting changes white temperature, open **Adaptive Lighting** in the card editor and select that profile and scene. If the scene starts a device effect through a switch, button, or selector that resets, open **Momentary controls** and choose that scene and control. Tap the scene again after saving. Scene Folio still needs at least one on light with a state it can verify. [Matching settings and integration requirements](../README.md#keep-the-highlight-through-expected-changes)
