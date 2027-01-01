# ezTripper Paints & Badges — browser extension

Companion extension for Twitch. It reads approved Paint and Badge assignments from the public ezTripper catalogue and decorates matching chat usernames. It does not replace the official 7TV extension and does not interfere with emotes.

## Install in Chromium browsers

1. Download this repository or the `extension/` directory.
2. Open `chrome://extensions` (in Yandex Browser, open its extensions page).
3. Enable Developer mode.
4. Choose **Load unpacked** and select the `extension` folder.
5. Open or reload a Twitch chat.

## Catalogue format

The extension reads these static JSON files from GitHub Pages:

- `data/users.json`
- `data/paints.json`
- `data/badges.json`

All entries must be explicitly marked `"approved": true`. Usernames are Twitch logins in lowercase.

`users.json`:

```json
{
  "users": {
    "example_login": {
      "paintId": "paint_001",
      "badgeIds": ["badge_001"]
    }
  }
}
```

`paints.json`:

```json
[
  {
    "id": "paint_001",
    "name": "Violet",
    "approved": true,
    "style": {
      "backgroundImage": "linear-gradient(90deg, #a855f7, #ec4899)",
      "textShadow": "0 0 5px rgba(168,85,247,.55)",
      "fontWeight": "700"
    }
  }
]
```

`badges.json`:

```json
[
  {
    "id": "badge_001",
    "name": "Creator",
    "approved": true,
    "image": {
      "url": "https://example.com/badge.png",
      "alt": "Creator"
    }
  }
]
```

Badge image URLs must use HTTPS. Images render at 18×18 CSS pixels with `object-fit: contain`.

## Current scope and limitations

- The extension currently applies catalogue assignments to Twitch chat usernames only.
- It does not yet authenticate users, submit moderation requests, assign Paints to Twitch accounts, or sync live edits from the editor.
- Assignments must be published to the JSON catalogue by the repository maintainer.
- This is a companion extension, not a fork or replacement of the official 7TV extension.
- Twitch may change its chat DOM; selectors are isolated in `content.js` and may need updating.

## Security

The extension only reads the static public catalogue. It does not request Twitch OAuth, collect credentials, or send browsing data to a server.
